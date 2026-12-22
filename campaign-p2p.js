"use strict";
// ================= Live campaign, peer to peer (standalone version) =================
// The DM's app hosts the campaign under its code; players' apps connect straight to it (WebRTC
// through PeerJS; a free public service only introduces the devices to each other). If they can't reach
// each other, relay.js carries the same messages, encrypted, over an ordinary web connection.
// Nobody's app changes anyone else's data:
//  - a player's app sends a live copy of its character to the DM every 5 seconds and on change
//  - the DM's app keeps those copies and sends requests (damage, healing, temp HP, conditions)
//  - the player's app applies the requests to its own character and sends its new copy back
// Requests wait in the DM's app until the player's app confirms it has taken them.
const CAMP_POLL=5000, PEER_PREFIX="adv-ledger-";
const PEER_OPTS=Object.assign({debug:0},window.LEDGER_PEER||{});
const DEVICE=(()=>{ try{ let d=localStorage.getItem("adv-ledger-device"); if(!d){ d=uid()+uid(); localStorage.setItem("adv-ledger-device",d); } return d; }catch(e){ return uid()+uid(); } })();
let REMOTE={}, campDMReady=false, campLast=0, campStarted=false;
let host=null, hostState="off", hostConns=new Map();
let ppeer=null, pconn={}, pendingJoin=null, campSig={};
const peerOK=()=>typeof Peer!=="undefined";
const campOK=()=>peerOK()||relayOK();
const campCode=()=>{ const a="ABCDEFGHJKMNPQRSTUVWXYZ23456789"; let s=""; for(let i=0;i<6;i++) s+=a[Math.floor(Math.random()*a.length)]; return s; };
const cleanCode=c=>String(c||"").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,8);
const peerIdFor=code=>PEER_PREFIX+code.toLowerCase();
// a background refresh leaves the page alone while someone is typing in it
function redrawDM(){ if(tab!=="dm") return; const a=document.activeElement; if(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&$("v-dm").contains(a)) return; renderDM(); }
function saveLocal(){ try{ localStorage.setItem(LS,JSON.stringify(DB)); }catch(e){} }

// ----- applying a request (the player's app, and the DM's app to show ones still on the way) -----
// a character losing or regaining HP, by the rules: 0 HP is unconscious, damage while down is a failed death
// save (two on a critical hit), and damage left over equal to the HP maximum kills outright
const D0=()=>({s:0,f:0}), deathOf=x=>({s:Math.max(0,Math.min(3,+(x&&x.s)||0)),f:Math.max(0,Math.min(3,+(x&&x.f)||0))});
function hurt(o,a,max,opt){
 const was=o.hp, t=Math.min(o.temp,a), n=a-t; o.temp-=t; o.hp=Math.max(0,was-n); if(o.hp>0||n<=0) return;
 const d=deathOf(o.death), left=was>0?n-was:n; if((opt&&opt.fin)||left>=max) d.f=3; else if(was<=0&&d.f<3){ d.s=0; d.f=Math.min(3,d.f+(opt&&opt.crit?2:1)); }
 o.death=d; if(!o.conds.includes("Unconscious")) o.conds.push("Unconscious");
}
function mend(o,a,max){ const was=o.hp; o.hp=Math.min(max,o.hp+a); if(was<=0&&o.hp>0){ o.death=D0(); o.conds=o.conds.filter(c=>c!=="Unconscious"); } }
function slay(o){ o.hp=0; o.temp=0; o.death={s:0,f:3}; if(!o.conds.includes("Unconscious")) o.conds.push("Unconscious"); }
function applyReq(o,r,max){
 const a=Math.max(0,Math.floor(+r.amt||0));
 if(r.k==="dmg") hurt(o,a,max,r);
 else if(r.k==="heal") mend(o,a,max);
 else if(r.k==="kill") slay(o);
 else if(r.k==="temp") o.temp=Math.max(o.temp,a);
 else if(r.k==="cond"&&CONDITIONS.some(([n])=>n===r.c)){ const i=o.conds.indexOf(r.c); if(r.on&&i<0) o.conds.push(r.c); if(!r.on&&i>=0) o.conds.splice(i,1); }
 else if(r.k==="adj"){ o.hp=Math.max(0,Math.min(max,o.hp+(+r.hp||0))); o.temp=Math.max(0,o.temp+(+r.temp||0)); (r.on||[]).forEach(c=>{ if(CONDITIONS.some(([n])=>n===c)&&!o.conds.includes(c)) o.conds.push(c); }); (r.off||[]).forEach(c=>{ const i=o.conds.indexOf(c); if(i>=0) o.conds.splice(i,1); }); if(r.death) o.death=deathOf(r.death); }
 else if(r.k==="set"){ o.hp=Math.max(0,Math.min(max,+r.hp||0)); o.temp=Math.max(0,+r.temp||0); o.conds=(Array.isArray(r.conds)?r.conds:[]).filter(x=>CONDITIONS.some(([n])=>n===x)); }
 if(o.hp>0) o.death={s:0,f:0};
 return o;
}

// ================= DM side =================
function campShow(cid){
 const base=DB.dm.copies&&DB.dm.copies[cid]; if(!base) return null;
 const v=Object.assign({},base,{conds:[...(base.conds||[])]});
 const out=(DB.dm.out||{})[cid]; const pend=out?out.reqs.filter(r=>r.seq>(base.done||0)):[];
 pend.forEach(r=>applyReq(v,r,v.max||1));
 v.pending=pend.length; v.away=Date.now()-(base.seen||0)>15000;
 return v;
}
function campRebuild(){ REMOTE={}; Object.keys(DB.dm.copies||{}).forEach(k=>{ const v=campShow(k); if(v) REMOTE[k]=v; }); DB.dm.list.forEach(e=>{ if(e.rc&&REMOTE[e.rc]) e.cache=Object.assign({},REMOTE[e.rc],{sheet:undefined}); }); }
function hostConn(conn){
 const up=()=>{ hostConns.set(conn.peer,{conn,cids:new Set()}); conn.send({t:"welcome",name:DB.dm.campName||DB.dm.camp,code:DB.dm.camp}); if(typeof encSnapshot==="function") try{ conn.send({t:"enc",enc:encSnapshot()}); }catch(e){} };
 conn.on("open",up);
 conn.on("data",m=>hostData(conn,m));
 conn.on("close",()=>{ hostConns.delete(conn.peer); redrawDM(); });
 conn.on("error",()=>{});
}
function hostStart(code){
 if(!campOK()) return;
 relayHost(code,hostConn);
 if(!peerOK()){ campDMReady=true; return; }
 // a computer that slept, or a tab left in the background, can fall off the introduction service: get back on
 if(host&&host._code===code&&!host.destroyed){ if(host.disconnected&&Date.now()-(host._re||0)>8000){ host._re=Date.now(); try{ host.reconnect(); }catch(e){} } return; }
 if(host){ try{ host.destroy(); }catch(e){} } hostState="connecting";
 const p=new Peer(peerIdFor(code),PEER_OPTS); p._code=code; host=p;
 p.on("open",()=>{ hostState="open"; campDMReady=true; redrawDM(); });
 p.on("connection",hostConn);
 p.on("disconnected",()=>{ if(host===p&&!p.destroyed){ p._re=Date.now(); setTimeout(()=>{ if(!p.destroyed&&p.disconnected) try{ p.reconnect(); }catch(e){} },1500); } });
 p.on("error",e=>{
  if(e.type==="unavailable-id"){ hostState="taken"; setTimeout(()=>{ if(DB.dm.camp===code&&hostState==="taken"&&host===p){ try{ p.destroy(); }catch(x){} host=null; hostStart(code); } },8000); }
  else if(/network|server-error|socket|browser-incompatible/.test(e.type)) hostState=e.type==="browser-incompatible"?"nobrowser":"offline";
  redrawDM();
 });
 campDMReady=true;
}
function hostStop(){ if(host){ try{ host.destroy(); }catch(e){} } host=null; relayHostStop(); hostConns.clear(); hostState="off"; }
const hostReady=()=>hostState==="open"||relayUp();
function hostData(conn,m){
 if(!m||typeof m!=="object") return;
 const h=hostConns.get(conn.peer);
 if(/^(init|endturn|atk|save|dmg|cond|use|contest|fate)$/.test(m.t)){ if(typeof tableHost==="function") tableHost(conn,m); return; }
 if(m.t==="alive"){ const cp=(DB.dm.copies||{})[m.cid]; if(cp){ cp.seen=Date.now(); cp.peer=conn.peer; hostSendPending(m.cid); } campLast=Date.now(); return; }
 if(m.t==="state"&&m.p&&typeof m.p==="object"&&m.p.cid){
  const p=m.p, cid=String(p.cid).slice(0,40); if(h) h.cids.add(cid);
  DB.dm.copies=DB.dm.copies||{}; const isNew=!DB.dm.copies[cid];
  const copy=Object.assign({},p,{cid,name:String(p.name||"Player").slice(0,60),line:String(p.line||"").slice(0,120),seen:Date.now(),at:Date.now(),peer:conn.peer});
  if(m.join){ DB.dm.out=DB.dm.out||{}; const out=DB.dm.out[cid]; const seq=out?out.seq:0; copy.done=seq; conn.send({t:"seq",cid,seq,name:DB.dm.campName||DB.dm.camp}); }
  DB.dm.copies[cid]=copy; campRebuild(); campLast=Date.now(); dmRelease(cid);
  if(isNew&&campDMReady) toast(copy.name+" joined "+(DB.dm.campName||""),false);
  hostSendPending(cid); saveLocal(); redrawDM();
 } else if(m.t==="leave"&&m.cid&&DB.dm.copies){ const n=(DB.dm.copies[m.cid]||{}).name; delete DB.dm.copies[m.cid]; campRebuild(); saveLocal(); redrawDM(); if(n) toast(n+" left the campaign",false); }
}
function hostSendPending(cid){
 const copy=(DB.dm.copies||{})[cid]; const out=(DB.dm.out||{})[cid]; if(!copy||!out) return;
 const pend=out.reqs.filter(r=>r.seq>(copy.done||0)); if(!pend.length) return;
 const h=hostConns.get(copy.peer); if(h&&h.conn.open) try{ h.conn.send({t:"reqs",cid,reqs:pend}); }catch(e){}
}
// a request from the DM for a player's character: k is dmg | heal | kill | temp | cond | adj | set
function campSend(cid,req,note){
 if(!DB.dm.camp) return toast("Start or resume your campaign first",false);
 DB.dm.out=DB.dm.out||{}; const out=DB.dm.out[cid]=DB.dm.out[cid]||{seq:0,reqs:[]};
 out.seq++; out.reqs.push(Object.assign({},req,{seq:out.seq,at:Date.now(),m:String(note||"").slice(0,160)}));
 if(out.reqs.length>40) out.reqs=out.reqs.slice(-40);
 campRebuild(); hostSendPending(cid);
}
function campCreate(name){
 name=((name||"").trim()||"Our campaign").slice(0,60);
 DB.dm.camp=campCode(); DB.dm.campName=name; DB.dm.copies={}; DB.dm.out={}; campDMReady=false;
 persist(); hostStart(DB.dm.camp); closeSheet(); renderAll(); toast("Campaign started. Share the code "+DB.dm.camp+" with your players.",false);
}
function campStop(){ confirmSheet("Stop hosting "+(DB.dm.campName||"this campaign")+"?","Players' apps lose their connection to you. Their characters stay theirs, and you can host it again with the code "+DB.dm.camp+".","Stop",()=>{ DB.dm.oldCamp=DB.dm.camp; DB.dm.oldName=DB.dm.campName; DB.dm.camp=null; hostStop(); REMOTE={}; persist(); renderAll(); },true); }
function campResume(){ DB.dm.camp=DB.dm.oldCamp; DB.dm.campName=DB.dm.oldName||DB.dm.campName; campDMReady=false; persist(); hostStart(DB.dm.camp); renderAll(); toast("Hosting "+(DB.dm.campName||DB.dm.camp)+" again",false); }

// ================= Player side =================
function campPayload(c){ const st=statsFor(c); const sheet=clone(c); ["portrait","avatar","log","restUndo","camp"].forEach(k=>delete sheet[k]);
 return {cid:c.id,owner:DEVICE,name:c.name,line:charLine(c),hp:c.hp,max:st.max,temp:c.temp||0,ac:st.ac,init:st.init,pp:st.pp,sv:st.sv,conds:c.conds||[],death:c.death||{s:0,f:0},done:(c.camp&&c.camp.done)||0,sheet}; }
function playerPeer(){
 if(ppeer&&!ppeer.destroyed) return ppeer;
 ppeer=new Peer(PEER_OPTS);
 ppeer.on("disconnected",()=>{ if(ppeer&&!ppeer.destroyed) try{ ppeer.reconnect(); }catch(e){} });
 ppeer.on("error",e=>{
  // the DM can still be there on the backup route, so go straight to it
  if(e.type==="peer-unavailable"){ const m=String(e.message||"").match(/adv-ledger-([a-z0-9]+)/i), code=m?m[1].toUpperCase():null; if(code&&pconn[code]&&pconn[code].state!=="open"){ pconn[code].nohost=true; playerRelay(code); } }
  else if(/network|server-error|socket|browser-incompatible/.test(e.type)) Object.keys(pconn).forEach(c=>{ if(pconn[c].state!=="open") playerRelay(c); });
  redrawDM();
 });
 return ppeer;
}
// use whichever route opens first for this code
function playerAdopt(code,rec,conn){
 if(pconn[code]!==rec||rec.state==="open"){ try{ conn.close(); }catch(e){} return; }
 rec.conn=conn; rec.state="open"; rec.heard=Date.now(); rec.relay=!!conn.relay; playerOpened(code); redrawDM();
}
function playerWire(code,rec,conn){
 conn.on("data",m=>{ if(rec.conn===conn||rec.state!=="open") playerData(code,m); });
 conn.on("close",()=>{ if(pconn[code]===rec&&rec.conn===conn){ rec.state="closed"; rec.since=0; redrawDM(); } });
 conn.on("error",()=>{});
}
function playerRelay(code){ const rec=pconn[code]; if(!rec||rec.relayTried||rec.state==="open") return; rec.relayTried=true; redrawDM(); relayJoin(code,conn=>{ playerWire(code,rec,conn); playerAdopt(code,rec,conn); },()=>pconn[code]===rec&&rec.state!=="open"); }
function playerConnect(code){
 if(!campOK()) return;
 const cur=pconn[code];
 if(cur&&cur.conn&&cur.conn.open&&cur.state==="open") return;
 if(cur&&cur.state==="connecting"&&Date.now()-cur.since<20000) return;
 const rec=pconn[code]={conn:null,state:"connecting",since:Date.now(),name:cur&&cur.name};
 // straight to the backup route if that's what worked last time, otherwise after four seconds
 if(!peerOK()||(cur&&cur.relay)) playerRelay(code); else setTimeout(()=>{ if(pconn[code]===rec) playerRelay(code); },4000);
 setTimeout(()=>{ if(pconn[code]===rec&&rec.state==="connecting"){ rec.state=rec.nohost?"nohost":"closed"; redrawDM(); } },19000);
 if(!peerOK()) return;
 const P=playerPeer();
 const go=()=>{ if(pconn[code]!==rec||rec.state==="open") return; const conn=P.connect(peerIdFor(code),{reliable:true}); if(!conn) return playerRelay(code); playerWire(code,rec,conn); conn.on("open",()=>playerAdopt(code,rec,conn)); };
 if(P.open) go(); else P.once("open",go);
}
function playerOpened(code){
 if(pendingJoin&&pendingJoin.code===code){ const c=DB.chars.find(x=>x.id===pendingJoin.cid); pendingJoin=null;
  if(c){ c.camp={code,name:(pconn[code]&&pconn[code].name)||code,done:0}; c.savedAt=Date.now(); joinCode=""; persist(); playerSend(c,true); closeSheet(); renderAll(); toast(c.name+" joined "+c.camp.name,false); return; } }
 DB.chars.filter(c=>c.camp&&c.camp.code===code).forEach(c=>playerSend(c,false,true));
}
function playerSend(c,join,force){
 const k=c.camp&&pconn[c.camp.code]; if(!k||!k.conn||!k.conn.open) return false;
 const p=campPayload(c), s=JSON.stringify(p);
 if(!join&&!force&&campSig[c.id]===s){ try{ k.conn.send({t:"state",p}); }catch(e){} return true; }
 try{ k.conn.send({t:"state",p,join:!!join}); campSig[c.id]=s; campLast=Date.now(); return true; }catch(e){ return false; }
}
function playerData(code,m){
 if(!m||typeof m!=="object") return;
 campLast=Date.now(); if(pconn[code]) pconn[code].heard=Date.now();
 if(m.name&&/^(ping|welcome|seq)$/.test(m.t)){ const name=String(m.name).slice(0,60); if(pconn[code]) pconn[code].name=name; let ch=false; DB.chars.forEach(c=>{ if(c.camp&&c.camp.code===code&&c.camp.name!==name){ c.camp.name=name; ch=true; } }); if(ch){ persist(); redrawDM(); } }
 if(m.t==="ping"||m.t==="welcome") return;
 if(typeof tablePlayer==="function"&&tablePlayer(code,m)) return;
 const c=DB.chars.find(x=>x.id===m.cid&&x.camp&&x.camp.code===code); if(!c) return;
 if(m.t==="seq"){ c.camp.done=Math.max(c.camp.done||0,+m.seq||0); persist(); return; }
 if(m.t==="reqs"&&Array.isArray(m.reqs)){
  const reqs=m.reqs.filter(r=>r&&(+r.seq||0)>(c.camp.done||0)).sort((a,b)=>a.seq-b.seq); if(!reqs.length) return;
  const max=statsFor(c).max; const o={hp:c.hp,temp:c.temp||0,conds:[...(c.conds||[])],death:c.death||{s:0,f:0}};
  reqs.forEach(r=>{ applyReq(o,r,max); if(r.k==="own") applyOwn(c,r.own); });
  const gone=deathOf(c.death).f<3&&o.hp<=0&&deathOf(o.death).f>=3; if(o.hp<=0) c.conc=null;
  Object.assign(c,o); c.camp.done=reqs[reqs.length-1].seq; c.savedAt=Date.now(); if(S&&S.id===c.id) _D=null;
  persist(); renderAll(); playerSend(c,false,true);
  const notes=reqs.map(r=>String(r.m||"").slice(0,160)).filter(Boolean);
  toast("DM: "+(notes.length>1?notes.length+" updates. Latest: ":"")+(notes[notes.length-1]||"updated "+c.name),false);
  if(gone) showFx("dead",{title:c.name.split(" ")[0]+" has fallen",sub:notes[notes.length-1]||"",ms:4200});
 }
}
function campJoin(code,cid){
 code=cleanCode(code); if(code.length<4) return toast("Type the campaign code your DM gave you",false);
 if(!campOK()) return toast("Live play couldn't load. Check your internet connection.",false);
 pendingJoin={code,cid}; toast("Looking for the DM. This can take up to 20 seconds\u2026",false);
 if(pconn[code]&&pconn[code].conn&&pconn[code].conn.open) return playerOpened(code);
 if(pconn[code]) pconn[code].since=0;
 playerConnect(code);
 setTimeout(()=>{ if(pendingJoin&&pendingJoin.code===code){ pendingJoin=null; campJoinFail(code); } },20000);
}
function campLeave(cid){
 const c=DB.chars.find(x=>x.id===cid); if(!c||!c.camp) return; const code=c.camp.code;
 const k=pconn[code]; if(k&&k.conn&&k.conn.open) try{ k.conn.send({t:"leave",cid}); }catch(e){}
 delete c.camp; c.savedAt=Date.now(); persist();
 if(!DB.chars.some(x=>x.camp&&x.camp.code===code)&&k){ setTimeout(()=>{ try{ k.conn.close(); }catch(e){} },300); delete pconn[code]; }
 renderAll(); toast(c.name+" left the campaign",false);
}
function campJoinFail(code){
 openSheet('<h2>Couldn\'t reach '+esc(code)+'</h2><p class="sm">It tried a direct connection and the backup route. Check these, then try again:</p><ul class="list sm"><li>The DM\'s app is open on its DM tab and says players can join.</li><li>The code is exactly '+esc(code)+'. A new campaign has a new code.</li><li>Both devices use the same web address, with the newest version: reload the page on each. The Claude version of the Ledger can\'t join a campaign hosted on the website.</li><li>This device is online.</li></ul><div class="acts"><button class="btn" id="cfX">Close</button><button class="btn pri" id="cfR" style="margin-left:auto">Try again</button></div>');
 $("cfX").onclick=closeSheet; $("cfR").onclick=()=>openJoin(code);
}
// shown on the DM tab so two devices can be compared; index.html sets it on every script
const APP_VER=((document.querySelector('script[src*="?v="]')||{}).src||"").split("?v=")[1]||"";
const inviteLink=code=>location.origin+location.pathname+"#join-"+code;
let campPushT=0;
function campPush(){ clearTimeout(campPushT); campPushT=setTimeout(()=>DB.chars.forEach(c=>{ if(c.camp){ const k=pconn[c.camp.code]; if(k&&k.conn&&k.conn.open){ const s=JSON.stringify(campPayload(c)); if(s!==campSig[c.id]) playerSend(c); } } }),400); }

// ================= the 5-second loop =================
function campTick(){
 if(!campOK()||!dataReady) return;
 if(DB.dm.camp){ hostStart(DB.dm.camp); campDMReady=true; hostConns.forEach(h=>{ if(h.conn.open) try{ h.conn.send({t:"ping",name:DB.dm.campName||DB.dm.camp}); }catch(e){} }); if(typeof encBroadcast==="function") encBroadcast(true); Object.keys(DB.dm.copies||{}).forEach(hostSendPending); campRebuild(); }
 const codes=[...new Set(DB.chars.filter(c=>c.camp).map(c=>c.camp.code))];
 codes.forEach(code=>{ const k=pconn[code];
  if(k&&k.conn&&k.conn.open&&Date.now()-(k.heard||0)>12000){ try{ k.conn.close(); }catch(e){} k.state="closed"; k.since=0; }
  if(k&&k.conn&&k.conn.open&&k.state==="open") DB.chars.filter(c=>c.camp&&c.camp.code===code).forEach(c=>playerSend(c)); else playerConnect(code); });
 const el=$("cpSync"); if(el) el.textContent=campSyncText();
 if(tab==="dm"&&DB.dm.camp) redrawDM();
}
const campSyncText=()=>"Checks in every 5 seconds"+(campLast?" \u00b7 last "+Math.max(0,Math.round((Date.now()-campLast)/1000))+"s ago":"");

// ----- a read-only look at a player's character from its live copy -----
function openRemoteSheet(cid,back){
 const r=REMOTE[cid]; if(!r||!r.sheet) return toast("No copy of that character yet",false);
 const c=fixChar(clone(r.sheet)); const st=statsFor(c);
 let h='<div class="row"><span class="sp"><h2>'+esc(r.name)+'</h2><p class="sm mut" style="margin:2px 0 0">'+esc(r.line||"")+'</p></span><span class="tag">Live copy</span></div>';
 h+='<p class="sm">'+r.hp+(r.temp?' +'+r.temp:'')+' of '+r.max+' HP \u00b7 AC '+esc(String(r.ac))+' \u00b7 initiative '+sg(+r.init||0)+' \u00b7 passive Perception '+esc(String(r.pp))+(r.conds&&r.conds.length?' \u00b7 <span class="ctr">'+esc(r.conds.join(", "))+'</span>':'')+'</p>';
 h+='<div class="f3" style="margin:10px 0">'+AB.map(a=>'<div class="abil"><small>'+a+'</small><div class="m">'+st.score[a]+'</div><span class="sm mut">save '+sg(+(r.sv||{})[a]||0)+'</span></div>').join("")+'</div>';
 if((c.skills||[]).length) h+='<p class="sm"><b>Skills:</b> '+esc(c.skills.join(", "))+'</p>';
 if((c.feats||[]).length) h+='<p class="sm"><b>Feats:</b> '+esc(c.feats.join(", "))+'</p>';
 const eq=(c.items||[]).filter(i=>i.eq).map(i=>i.n); if(eq.length) h+='<p class="sm"><b>Equipped:</b> '+esc(eq.join(", "))+'</p>';
 if((c.spells||[]).length) h+='<p class="sm"><b>Spells:</b> '+esc(c.spells.map(s=>s.n).join(", "))+'</p>';
 h+='<p class="sm mut">'+(r.away?'The player\'s app is closed. This is the last copy it sent.':'Updated every 5 seconds. The character itself stays on the player\'s phone.')+'</p>';
 h+='<div class="acts">'+(back?'<button class="btn" id="rsBack">Back</button>':'')+'<button class="btn pri" id="rsDone" style="margin-left:auto">Done</button></div>';
 openSheet(h); $("rsDone").onclick=closeSheet; if($("rsBack")) $("rsBack").onclick=back;
}

// ----- the card on the DM tab -----
const HOST_TXT={connecting:"Connecting\u2026",open:"",offline:"Can't reach the connection service. Check your internet; it keeps trying.",taken:"This code is already being hosted, maybe in another tab or on another device of yours. Trying again\u2026",nobrowser:"This browser can't do live play. Try Chrome or Safari.",off:""};
const PLAYER_TXT={connecting:"Connecting to the DM\u2026",open:"Connected to the DM",closed:"Reconnecting\u2026",nohost:"The DM isn't hosting right now. It reconnects when the DM's app is open.",offline:"Can't reach the connection service. Check your internet."};
function campCard(){
 let h='<div class="card"><h2>Play online</h2>';
 if(!campOK()) return h+'<p class="sm mut" style="margin:6px 0 0">Live play couldn\'t load. Check your internet connection and reload.</p></div>';
 if(DB.dm.camp||DB.chars.some(c=>c.camp)) h+='<p class="sm mut" id="cpSync" style="margin:4px 0 8px">'+campSyncText()+'</p>';
 if(DB.dm.camp){ const on=Object.values(REMOTE).filter(r=>!r.away).length, all=Object.keys(REMOTE).length;
  h+='<div class="rsrc"><span class="sp"><b>You\'re hosting '+esc(DB.dm.campName||"")+'</b><small>'+(hostReady()?on+' of '+all+' player'+(all===1?'':'s')+' connected. Add them to the encounter with Add party.':esc(HOST_TXT[hostState]||""))+'</small></span><span class="camp-code">'+esc(DB.dm.camp)+'</span></div>';
  h+='<p class="sm mut" style="margin:6px 0 0">Keep the Ledger open while you play: players stay connected only while your app is open.</p><p class="sm" style="margin:6px 0 0">'+(hostState==="open"?'<b class="good">Direct connections ready</b>':'Direct connections: '+(hostState==="connecting"?'connecting\u2026':'not available'))+' \u00b7 '+(relayUp()?'<b class="good">backup route ready</b>':'backup route: '+(relayOK()?'connecting\u2026':'not available'))+'</p>';
  h+='<div class="acts"><button class="btn sm pri" id="cpLink">Copy invite link</button><button class="btn sm" id="cpCopy">Copy code</button><button class="btn sm red" id="cpStop">Stop hosting</button></div>';
 } else h+='<p class="sm mut" style="margin:6px 0 8px">Run a game: host a campaign and give your players its code. Play in one: join with your DM\'s code. Phones connect directly; no accounts needed.</p><div class="acts"><button class="btn sm pri" id="cpStart">Host a campaign</button>'+(DB.dm.oldCamp?'<button class="btn sm" id="cpResume">Host '+esc(DB.dm.oldName||DB.dm.oldCamp)+' again</button>':'')+'</div>';
 const mine=DB.chars.filter(c=>c.camp);
 h+='<h3 style="margin:10px 0 6px">Your characters in campaigns</h3>';
 h+=mine.map(c=>{ const k=pconn[c.camp.code]; const st=k?(PLAYER_TXT[k.state]||""):PLAYER_TXT.connecting; return '<div class="rsrc"><span class="sp"><b>'+esc(c.name)+'</b><small>In '+esc(c.camp.name)+' ('+esc(c.camp.code)+') \u00b7 '+esc(st)+(k&&k.state==="open"&&k.relay?' (backup route)':'')+'</small></span><button class="btn sm" data-cpl="'+c.id+'">Leave</button></div>'; }).join("")||'<p class="sm mut">None yet.</p>';
 h+='<div class="acts"><button class="btn sm" id="cpJoin">Join a campaign</button></div>';
 if(APP_VER) h+='<p class="sm mut" style="margin:0">Version '+esc(APP_VER)+'. Every device in a campaign should show the same one; reload to update.</p>';
 return h+'</div>';
}
function bindCampCard(){
 if(!campOK()) return;
 if($("cpStart")) $("cpStart").onclick=()=>{ openSheet('<h2>Host a campaign</h2><label class="fld"><span>Campaign name</span><input class="in" id="cpN" maxlength="60" placeholder="Curse of the Coldfin"></label><p class="sm mut">You get a short code. Players type it under Join a campaign and pick a character. While your app is open, it keeps a live copy of each one and can send them damage, healing, temp HP and conditions, including from monster attacks.</p><div class="grid g2"><button class="btn" id="cpNo">Cancel</button><button class="btn pri" id="cpGo">Host</button></div>'); $("cpNo").onclick=closeSheet; $("cpGo").onclick=()=>campCreate($("cpN").value); };
 if($("cpResume")) $("cpResume").onclick=campResume;
 if($("cpStop")) $("cpStop").onclick=campStop;
 if($("cpLink")) $("cpLink").onclick=()=>{ const t=inviteLink(DB.dm.camp); try{ navigator.clipboard.writeText(t).then(()=>toast("Invite link copied. Open it on the other device.",false),()=>toast(t,false)); }catch(e){ toast(t,false); } };
 if($("cpCopy")) $("cpCopy").onclick=()=>{ const t=DB.dm.camp; try{ navigator.clipboard.writeText(t).then(()=>toast("Copied "+t,false),()=>toast("The code is "+t,false)); }catch(e){ toast("The code is "+t,false); } };
 document.querySelectorAll("[data-cpl]").forEach(b=>b.onclick=()=>{ const c=DB.chars.find(x=>x.id===b.dataset.cpl); confirmSheet("Leave "+c.camp.name+"?",esc(c.name)+" stops connecting to the DM. Nothing on the sheet changes.","Leave",()=>campLeave(c.id),true); });
 if($("cpJoin")) $("cpJoin").onclick=()=>openJoin("");
}
function openJoin(preset){
 if(!campOK()) return toast("Live play couldn't load. Check your internet connection.",false);
 if(!DB.chars.length){ // nothing on this device to bring: characters are saved per device
  openSheet('<h2>Join a campaign</h2><p class="sm">You need a character on this device first. Characters are saved on each device separately, so one you made on your computer isn\'t here yet.</p><button class="pick" id="ojR"><span class="sp"><b>Bring one from another device</b><small>There: Build, Import &amp; backup, Copy. Here: paste it.</small></span></button><button class="pick" id="ojA"><span class="sp"><b>Roll a random character</b><small>Quickest way to try it out</small></span></button><button class="pick" id="ojN"><span class="sp"><b>Make a character</b><small>Step by step in Build</small></span></button>'+(preset?'<p class="sm mut">Then come back to the DM tab and tap Join a campaign. The code is <b>'+esc(preset)+'</b>.</p>':''));
  if(preset) joinCode=preset; $("ojR").onclick=openRestore; $("ojA").onclick=()=>openRandom(false); $("ojN").onclick=newCharFlow; return; }
 preset=preset||joinCode;
 let pick=(S&&!S.camp?S.id:(DB.chars.find(c=>!c.camp)||DB.chars[0]).id);
  const draw=()=>{ const code=$("cjCode")?$("cjCode").value:preset||""; openSheet('<h2>Join a campaign</h2><label class="fld"><span>Code from your DM</span><input class="in" id="cjCode" maxlength="8" autocapitalize="characters" placeholder="K7QX2M" value="'+esc(code)+'" style="text-transform:uppercase;letter-spacing:.15em;font-weight:800"></label><h3 style="margin:8px 0 6px">Which character?</h3>'+DB.chars.map(c=>'<button class="pick'+(c.id===pick?' on':'')+'" data-cjc="'+c.id+'"><span class="av" style="width:40px;height:40px">'+avatarHTML(c)+'</span><span class="sp"><b>'+esc(c.name)+'</b><small>'+esc(charLine(c))+(c.camp?' \u00b7 in '+esc(c.camp.name):'')+'</small></span><span class="q">'+(c.id===pick?'\u2713':'')+'</span></button>').join("")+'<p class="sm mut">The DM\'s app has to be open. Yours sends a live copy of this character to the DM every 5 seconds. The DM can send it damage, healing, temp HP and conditions, which your app applies, with a message each time. If you drop out mid-fight, the DM can run the character until you\'re back, and your app picks up the slots and items used.</p><div class="grid g2"><button class="btn" id="cjNo">Cancel</button><button class="btn pri" id="cjGo">Join</button></div>');
   document.querySelectorAll("[data-cjc]").forEach(b=>b.onclick=()=>{ pick=b.dataset.cjc; draw(); });
   $("cjNo").onclick=closeSheet; $("cjGo").onclick=()=>campJoin($("cjCode").value,pick); };
  draw(); }
let joinCode="";

// ----- start -----
(function campBoot(){ const t=setInterval(()=>{ if(!dataReady) return; clearInterval(t); campStarted=true; campRebuild(); campTick(); setInterval(campTick,CAMP_POLL); document.addEventListener("visibilitychange",()=>{ if(!document.hidden) campTick(); }); redrawDM(); },300); })();
