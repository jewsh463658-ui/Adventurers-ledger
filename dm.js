"use strict";
// ================= DM tab: party, players and monsters with initiative =================
// Entries are one of three kinds:
//  - a character saved in this app (cid): HP and conditions write to that character
//  - a player's character in a live campaign (rc): changes go to the player's app
//  - an NPC or monster (n, hp, ...), optionally with a stat block (mref)
function statsFor(c){
 const kS=S,kD=_D,kK=_Dkey;
 try{ S=c; _D=null; const d=D(); const sv={}; AB.forEach(a=>sv[a]=saveBonus(a)); return {max:d.maxHP,ac:d.ac,init:d.init,pp:d.passPer,score:d.score,sv,dc:d.casters.length?d.dc:null}; }
 catch(e){ return {max:c.hp||1,ac:10,init:0,pp:10,score:c.base,sv:{},dc:null}; }
 finally{ S=kS; _D=kD; _Dkey=kK; }
}
const dmFromChar=c=>({id:uid(),cid:c.id,side:"party",init:null,conds:[],note:""});
const dmChar=e=>e.cid?DB.chars.find(c=>c.id===e.cid):null;
const svParse=s=>{ const o={}; String(s||"").split(",").forEach(p=>{ const m=p.trim().match(/^([A-Z]{3})\s*([+-]\d+)/i); if(m) o[m[1].toUpperCase()]=+m[2]; }); return o; };
// one view of an entry, whatever its kind
// what happens at 0 HP: monsters and NPCs die, characters fall unconscious and make death saves. The DM can switch it (z0)
const zeroDies=(e,v)=>(e.z0||(v.kind==="npc"||(v.kind==="local"&&e.npc)?"die":"fall"))==="die";
const isDead=(e,v)=>v.hp<=0&&(!!e.slain||zeroDies(e,v)||deathOf(v.death).f>=3);
function dmView(e){ const v=dmView0(e); v.dead=isDead(e,v); return v; }
const downTag=v=>v.hp>0?"":v.dead?"Dead":v.pc&&deathOf(v.death).s>=3?"Stable":v.pc?"Dying":"Knocked out";
function dmView0(e){
 const c=dmChar(e);
 if(c){ const st=dataReady?statsFor(c):{max:c.hp,ac:"?",init:0,pp:"?",sv:{}}; return {kind:"local",n:c.name,hp:c.hp,max:st.max,temp:c.temp||0,ac:st.ac,initMod:st.init,pp:st.pp,sv:st.sv,line:charLine(c),conds:c.conds||[],death:c.death,pc:true,c}; }
 if(e.rc){ const r=REMOTE[e.rc]||e.cache||{}; return {kind:"remote",n:r.name||"Player",hp:r.hp??0,max:r.max||1,temp:r.temp||0,ac:r.ac??"?",initMod:r.init||0,pp:r.pp??null,sv:r.sv||{},line:(r.line||"")+(r.pending?" \u00b7 "+r.pending+" update"+(r.pending>1?"s":"")+" on the way":"")+(REMOTE[e.rc]||!campDMReady?"":" \u00b7 not in your campaign now"),conds:r.conds||[],death:r.death,pc:true,live:!!REMOTE[e.rc]}; }
 const m=e.stat||(e.mref?MON(e.mref):null);
 const sv={}; if(m){ const p=svParse(m.sv); AB.forEach((a,i)=>sv[a]=p[a]??mod(m.ab[i])); }
 return {kind:"npc",n:e.n,hp:e.hp,max:e.max,temp:e.temp||0,ac:e.ac,initMod:+e.initMod||0,pp:null,sv,line:e.note||"",conds:e.conds||[],pc:false,m};
}
function dmOrder(){ return DB.dm.list.map((e,i)=>({e,i,v:dmView(e)})).filter(x=>!(x.e.cid&&!x.v.c)).sort((a,b)=>((b.e.init??-99)-(a.e.init??-99))||(b.v.initMod-a.v.initMod)||(a.i-b.i)); }

// ----- undo (tracker, local party HP, and players' HP) -----
const dmUndo=[]; let dmTouched=null;
function dmAct(msg,fn){
 dmTouched=[];
 const snap={dm:JSON.stringify({list:DB.dm.list,round:DB.dm.round,cur:DB.dm.cur}),hp:JSON.stringify(DB.chars.map(c=>[c.id,c.hp,c.temp,c.conds,c.death,c.conc]))};
 fn(); snap.remote=dmTouched; dmTouched=null; pilotRefresh();
 dmUndo.push(snap); if(dmUndo.length>30) dmUndo.shift();
 persist(); renderAll(); if(typeof encBroadcast==="function") encBroadcast();
 if(msg) toast(msg,dmUndoLast);
}
function dmUndoLast(){
 const p=dmUndo.pop(); if(!p) return;
 Object.assign(DB.dm,JSON.parse(p.dm));
 JSON.parse(p.hp).forEach(([id,hp,temp,conds,death,conc])=>{ const c=DB.chars.find(x=>x.id===id); if(c&&(c.hp!==hp||c.temp!==temp||JSON.stringify(c.conds)!==JSON.stringify(conds)||JSON.stringify(c.death)!==JSON.stringify(death))){ if(hp>0&&c.hp<=0) c.conc=conc; c.hp=hp; c.temp=temp; c.conds=conds; c.death=death; c.savedAt=Date.now(); } });
 (p.remote||[]).forEach(([rc,inv])=>campSend(rc,inv,"The DM undid their last change"));
 if(PIL){ const e=dmEnt(PIL.eid); if(!e) dmSelect(null); else { e.cbt=S.cbt; pilotRefresh(); } }
 _D=null; persist(); renderAll(); if(typeof encBroadcast==="function") encBroadcast(); toast("Undone",false);
}
function touchChar(c){ c.savedAt=Date.now(); if(S&&S.id===c.id) _D=null; }
// change an entry's hp/temp/conditions, whatever its kind. fn(o) edits {hp,temp,conds,death}
function dmChange(e,fn,note,req){
 const v=dmView(e);
 if(v.kind==="local"){ const c=v.c; const o={hp:c.hp,temp:c.temp||0,conds:[...(c.conds||[])],death:c.death}; fn(o,v); if(o.hp>0) o.death=D0(); else { c.conc=null; if(zeroDies(e,v)) o.death={s:0,f:3}; } Object.assign(c,o); touchChar(c); return; }
 if(v.kind==="remote"){ const r=REMOTE[e.rc]||e.cache; if(!r) return; const prev={hp:r.hp,temp:r.temp||0,conds:[...(r.conds||[])],death:deathOf(r.death)};
  const o=clone(prev); fn(o,v);
  // what undo would send: the reverse of just this change, so the player's own changes since stay
  if(dmTouched) dmTouched.push([e.rc,{k:"adj",hp:prev.hp-o.hp,temp:prev.temp-o.temp,on:prev.conds.filter(c=>!o.conds.includes(c)),off:o.conds.filter(c=>!prev.conds.includes(c)),death:prev.death}]);
  if(!req) req=Object.assign({k:"set"},o);
  campSend(e.rc,req,note); return; }
 const o={hp:e.hp,temp:e.temp||0,conds:[...(e.conds||[])],death:{s:0,f:e.slain?3:0}}; fn(o,v);
 if(o.hp<=0&&deathOf(o.death).f>=3) e.slain=true; else delete e.slain;
 // a dead monster isn't also unconscious
 if(isDead(e,{kind:"npc",hp:o.hp})&&!v.conds.includes("Unconscious")) o.conds=o.conds.filter(c=>c!=="Unconscious");
 delete o.death; Object.assign(e,o); if(e.hp<=0){ delete e.conc; delete e.concDC; }
}
// opt: crit (two failed death saves if it's down), fin (dropping to 0 HP kills)
const dmDamage=(e,a,note,opt)=>{ opt=opt||{}; dmChange(e,(o,v)=>{ if(v.kind==="npc"&&o.hp>0){ e.lastHit=a; delete e.fort; } hurt(o,a,v.max,v.kind==="npc"?{}:opt); if(v.kind==="npc"&&v.hp>0) o.death=D0(); },note,Object.assign({k:"dmg",amt:a},opt.crit?{crit:1}:{},opt.fin?{fin:1}:{})); if(e.conc&&a>0) e.concDC=Math.max(e.concDC||0,10,Math.floor(a/2)); };
const dmKill=(e,note)=>dmChange(e,o=>slay(o),note,{k:"kill"});
const dmHeal=(e,a,note)=>dmChange(e,(o,v)=>mend(o,a,v.max),note,{k:"heal",amt:a});

// dies at 0 HP, or only falls? Changing it on someone already at 0 HP takes effect at once
function dmZero(e,z){ const n=dmView(e).n; dmAct(z==="die"?n+" dies at 0 HP":n+(dmView(e).pc?" makes death saves at 0 HP":" is knocked out at 0 HP, not killed"),()=>{ e.z0=z; if(dmView(e).hp<=0) dmChange(e,o=>{ o.death={s:0,f:z==="die"?3:0}; if(z==="fall"&&!o.conds.includes("Unconscious")) o.conds.push("Unconscious"); if(z==="die"&&!e.cid) o.conds=o.conds.filter(c=>c!=="Unconscious"); }); }); }
// a trait that goes off when this creature drops, if it hasn't been dealt with
function dieTrait(e,v){ const t=((v.m||{}).tr||[]); if(e.fort) return null; const f=!e.slain&&t.find(x=>/^Undead Fortitude/i.test(x.n)); return f||t.find(x=>/^Death (Burst|Throes)/i.test(x.n))||null; }

// ----- spells that act on current HP with no damage roll -----
// each looks at the target and says what happens to it: kill, conds, or raise (HP it comes back with)
const FATE={
 "Power Word Kill":v=>v.hp<=100?{kill:1}:null,
 "Power Word Stun":v=>v.hp<=150?{conds:["Stunned"]}:null,
 "Divine Word":v=>v.hp<=20?{kill:1}:v.hp<=30?{conds:["Blinded","Deafened","Stunned"]}:v.hp<=40?{conds:["Blinded","Deafened"]}:v.hp<=50?{conds:["Deafened"]}:null,
 "Revivify":()=>({raise:1}),"Raise Dead":()=>({raise:1}),"Resurrection":v=>({raise:v.max}),"True Resurrection":v=>({raise:v.max})};
const RAISES=["Revivify","Raise Dead","Resurrection","True Resurrection"], fateNow=n=>!!FATE[n]&&n!=="Divine Word"; // Divine Word waits for saves
function dmFate(ids,spell,by){
 const f=FATE[spell]; if(!f) return []; const raise=RAISES.includes(spell), jobs=[], res=[];
 ids.map(dmEnt).filter(Boolean).forEach(t=>{ const v=dmView(t), say=x=>{ res.push({id:t.id,n:v.n,txt:x}); return by+"'s "+spell+": "+x; };
  if(raise!==v.dead){ say(v.n+(raise?" isn't dead, so nothing happens":" is already dead")); return; }
  const r=f(v); if(!r){ say(v.n+" has too many hit points, so nothing happens"); return; }
  if(r.kill){ const m=say(v.n+" dies"); jobs.push(()=>dmKill(t,m)); }
  else if(r.raise){ const m=say(v.n+" returns to life with "+r.raise+" HP"); jobs.push(()=>dmHeal(t,r.raise,m)); }
  else { const m=say(v.n+" is "+r.conds.join(", ").toLowerCase()); r.conds.filter(c=>!v.conds.includes(c)).forEach(c=>jobs.push(()=>dmChange(t,o=>{ if(!o.conds.includes(c)) o.conds.push(c); },m,{k:"cond",c,on:true}))); } });
 const msg=by+"'s "+spell+": "+res.map(r=>r.txt).join("; "); if(jobs.length) dmAct(msg,()=>jobs.forEach(j=>j())); else if(res.length) toast(msg,false);
 return res;
}
// play the death animation for anyone who has just died, however it happened
let DEADS=null;
function dmDeaths(){ const now=new Map(dmOrder().map(({e,v})=>[e.id,v.dead])); if(DEADS){ const fell=[]; now.forEach((d,id)=>{ if(d&&DEADS.get(id)===false) fell.push({id,n:dmView(dmEnt(id)).n}); }); DEADS=now; if(fell.length) fxFall(fell); } else DEADS=now; }

// ----- the tab -----
function renderDM(){
 const v=$("v-dm"); const dm=DB.dm;
 if(!MONS) loadMons();
 if(DMSEL){ const e=dmEnt(DMSEL); if(!e||!dmCanRun(e)) dmSelect(null); else if(dmView(e).pc&&!PIL) pilotStart(e); }
 $("v-play").innerHTML=""; // the combat card can sit here too, and ids must stay unique
 const ord=dmOrder(); dmDeaths();
 let h='<div class="card"><div class="row"><h2 class="sp">Encounter</h2>'+(dm.round?'<span class="tag">Round '+dm.round+'</span>':'')+'</div>';
 if(!ord.length) h+='<p class="sm mut" style="margin:8px 0 0">Track your party, other players and monsters in one list: hit points, AC, conditions and turn order. Add your party, then add monsters from the list below.</p>';
 else {
  if(!dm.fight) h+='<div class="acts" style="margin:10px 0 6px"><button class="btn sm pri" id="dmFight">Start combat</button></div>';
  else { const wait=ord.filter(x=>x.e.rc&&x.e.init==null).map(x=>x.v.n.split(" ")[0]);
   h+='<div class="acts" style="margin:10px 0 6px"><button class="btn sm pri" id="dmNext">'+(dm.round?'Next turn':'Begin round 1')+'</button><button class="btn sm" id="dmLock">'+(dm.lock?'Unlock players':'Lock players')+'</button><button class="btn sm" id="dmInit">Reroll initiative</button><button class="btn sm red" id="dmEnd">End combat</button></div>';
   h+='<p class="sm mut" style="margin:0 0 8px">'+(dm.lock?'Players\' apps are locked to combat. ':'')+(wait.length?'Waiting on initiative from '+esc(wait.join(", "))+'.':'Everyone has initiative.')+'</p>'; }
  h+='<p class="sm mut" style="margin:0 0 8px">Tap a creature to run it. Characters a connected player is running open their details instead.</p>';
  h+=ord.map(({e,v})=>{ const on=dm.cur===e.id, down=v.hp<=0, pct=Math.max(0,Math.min(100,v.max?v.hp/v.max*100:0));
   const sel=DMSEL===e.id, held=dmHeld(e,v); return '<button class="dmrow'+(sel?' sel':'')+(on?' on':'')+(down?' down':'')+(v.dead?' dead':'')+fellCls(e.id,v.dead)+' s-'+esc(e.side||"foe")+'" data-dme="'+e.id+'"'+fellAt(e.id)+(held?'':' aria-expanded="'+sel+'"')+'><span class="ini">'+(e.init??'\u2013')+'</span><span class="sp"><b>'+esc(v.n)+(v.kind==="remote"?' <span class="tag">'+(held?'Player':'Player away')+'</span>':'')+(on?' <span class="tag">Turn</span>':'')+(down?' <span class="tag dtag">'+downTag(v)+'</span>':'')+'</b><small>AC '+esc(String(v.ac))+(v.pp!=null?' \u00b7 PP '+v.pp:'')+(v.conds.length?' \u00b7 <span class="ctr">'+esc(v.conds.join(", "))+'</span>':'')+((e.tags||[]).length?' \u00b7 '+esc(e.tags.join(", ")):'')+(e.conc?' \u00b7 concentrating':'')+(v.dead&&dieTrait(e,v)?' \u00b7 <span class="ctr">'+esc(dieTrait(e,v).n)+': tap to resolve</span>':'')+(v.line?' \u00b7 '+esc(v.line):'')+'</small><i class="hpb"><i style="width:'+pct+'%"></i></i></span><span class="hp"><b>'+v.hp+(v.temp?'<em>+'+v.temp+'</em>':'')+'</b><small>of '+v.max+'</small></span></button>'+(sel?dmPanel(e,v):''); }).join("");
 }
 h+='<div class="acts"><button class="btn sm" id="dmParty">Add party</button><button class="btn sm" id="dmNpc">Quick NPC</button><button class="btn sm" id="dmRand">Random character</button><button class="btn sm" id="dmRandM">Random monsters</button>'+(ord.some(x=>x.v.kind==="npc")?'<button class="btn sm red" id="dmClear">Clear NPCs</button>':'')+'</div></div>';
 h+=monCard();
 h+=campCard();
 h+='<div class="card"><h2>DM notes</h2><textarea class="in" id="dmNotes" placeholder="Plot threads, loot, who owes whom" style="margin-top:8px">'+esc(dm.notes||"")+'</textarea></div>';
 v.innerHTML=h;
 document.querySelectorAll("[data-dme]").forEach(b=>b.onclick=()=>{ const id=b.dataset.dme, e=dmEnt(id); if(!e) return; if(!dmCanRun(e)) return openDMEntry(id); dmSelect(DMSEL===id?null:id); renderAll(); if(DMSEL) { const r=document.querySelector('[data-dme="'+id+'"]'); if(r) r.scrollIntoView({behavior:reduced?"auto":"smooth",block:"start"}); } });
 bindDmPanel();
 if($("dmInit")) $("dmInit").onclick=openDMInit;
 if($("dmNext")) $("dmNext").onclick=dmNextTurn;
 if($("dmEnd")) $("dmEnd").onclick=()=>confirmSheet("End combat?","Clears initiative and the round"+(DB.dm.lock?", and unlocks players' apps":"")+". Hit points and conditions stay.","End combat",dmEndFight);
 if($("dmFight")) $("dmFight").onclick=openDMFight;
 if($("dmLock")) $("dmLock").onclick=dmToggleLock;
 $("dmParty").onclick=openDMParty;
 $("dmNpc").onclick=()=>openDMNpc(null);
 $("dmRand").onclick=()=>openRandom(true);
 $("dmRandM").onclick=openRandomMons;
 if($("dmClear")) $("dmClear").onclick=()=>confirmSheet("Clear NPCs?","Removes every NPC and monster from the encounter. Party members and players stay.","Clear",()=>dmAct("NPCs cleared",()=>{ DB.dm.list=DB.dm.list.filter(e=>e.cid||e.rc); if(!DB.dm.list.some(e=>e.id===DB.dm.cur)) DB.dm.cur=null; }),true);
 $("dmNotes").onchange=e=>{ DB.dm.notes=e.target.value; persist(); };
 bindMonCard(); bindCampCard();
}
function openDMParty(){
 const inL=new Set(DB.dm.list.map(e=>e.cid).filter(Boolean)), inR=new Set(DB.dm.list.map(e=>e.rc).filter(Boolean));
 const remote=Object.values(REMOTE);
 let h='<div class="row"><h2 class="sp">Add party</h2><button class="btn sm pri" id="dpAll">Add all</button></div>';
 if(remote.length){ h+='<h3 style="margin:10px 0 6px">Players in '+esc(DB.dm.campName||DB.dm.camp)+'</h3>';
  h+=remote.map(r=>'<button class="pick'+(inR.has(r.cid)?' on':'')+'" data-dpr="'+esc(r.cid)+'"><span class="sp"><b>'+esc(r.name)+'</b><small>'+esc(r.line||"")+' \u00b7 '+r.hp+' of '+r.max+' HP</small></span><span class="q">'+(inR.has(r.cid)?'\u2713':'+')+'</span></button>').join(""); }
 h+='<h3 style="margin:10px 0 6px">Your characters</h3><p class="sm mut" style="margin:0 0 6px">Saved in this app. Their HP stays in step with their own sheets.</p>';
 h+=DB.chars.map(c=>'<button class="pick'+(inL.has(c.id)?' on':'')+'" data-dpc="'+c.id+'"><span class="av" style="width:40px;height:40px">'+avatarHTML(c)+'</span><span class="sp"><b>'+esc(c.name)+'</b><small>'+esc(charLine(c))+'</small></span><span class="q">'+(inL.has(c.id)?'\u2713':'+')+'</span></button>').join("")||'<p class="mut sm">No characters yet.</p>';
 h+='<div class="acts"><button class="btn" id="dpDone" style="margin-left:auto">Done</button></div>';
 openSheet(h);
 $("dpDone").onclick=closeSheet;
 $("dpAll").onclick=()=>{ dmAct("Party added",()=>{ remote.forEach(r=>{ if(!inR.has(r.cid)) DB.dm.list.push({id:uid(),rc:r.cid,cache:Object.assign({},r,{sheet:undefined}),side:"party",init:null}); }); DB.chars.forEach(c=>{ if(!inL.has(c.id)&&!c.camp) DB.dm.list.push(dmFromChar(c)); }); }); reopen(openDMParty); };
 document.querySelectorAll("[data-dpc]").forEach(b=>b.onclick=()=>{ const id=b.dataset.dpc; const c=DB.chars.find(x=>x.id===id);
  if(inL.has(id)) dmAct("Removed "+c.name,()=>{ DB.dm.list=DB.dm.list.filter(e=>e.cid!==id); }); else dmAct("Added "+c.name,()=>DB.dm.list.push(dmFromChar(c)));
  reopen(openDMParty); });
 document.querySelectorAll("[data-dpr]").forEach(b=>b.onclick=()=>{ const id=b.dataset.dpr; const r=REMOTE[id];
  if(inR.has(id)) dmAct("Removed "+r.name,()=>{ DB.dm.list=DB.dm.list.filter(e=>e.rc!==id); }); else dmAct("Added "+r.name,()=>DB.dm.list.push({id:uid(),rc:id,cache:Object.assign({},r,{sheet:undefined}),side:"party",init:null}));
  reopen(openDMParty); });
}
// HP like "2d8+2" rolls for each copy; a plain number is used as is
function hpRoll(s){ s=String(s||"").trim(); if(/d/i.test(s)){ return Math.max(1,rollX(s).t); } return Math.max(1,parseInt(s,10)||1); }
function rollX(expr,crit){ const p=parseDice(expr); let t=p.mod; const parts=[]; p.groups.forEach(g=>{ const n=crit?g.n*2:g.n; const rs=[]; for(let k=0;k<n;k++) rs.push(rnd(g.s)); const s=rs.reduce((a,b)=>a+b,0); t+=g.neg?-s:s; parts.push(n+"d"+g.s+" ("+rs.join(", ")+")"); }); return {t:Math.max(0,t),txt:parts.join(" + ")+(p.mod?" "+sg(p.mod):"")}; }
function openDMNpc(id){
 const e=id?DB.dm.list.find(x=>x.id===id):null;
 let h='<h2>'+(e?'Edit '+esc(e.n):'Quick NPC')+'</h2>'+(e?'':'<p class="sm mut">For a full stat block with attacks you can roll, use Monsters below instead.</p>');
 h+='<label class="fld"><span>Name</span><input class="in" id="dnN" maxlength="60" placeholder="Bandit" value="'+esc(e?e.n:"")+'"></label>';
 h+='<div class="f2"><label class="fld"><span>'+(e?'Max HP':'HP (a number, or dice like 2d8+2)')+'</span><input class="in" id="dnHP" value="'+esc(e?String(e.max):"")+'" placeholder="11 or 2d8+2"></label><label class="fld"><span>Armor class</span><input class="in" id="dnAC" type="number" inputmode="numeric" value="'+esc(e?String(e.ac):"12")+'"></label></div>';
 h+='<div class="f2"><label class="fld"><span>Initiative bonus</span><input class="in" id="dnI" type="number" inputmode="numeric" value="'+esc(e?String(e.initMod||0):"0")+'"></label>'+(e?'':'<label class="fld"><span>How many</span><input class="in" id="dnCt" type="number" inputmode="numeric" min="1" max="20" value="1"></label>')+'</div>';
 h+='<div class="fld"><span class="sm"><b>Side</b></span><div class="seg" id="dnSide" style="margin-top:4px">'+[["foe","Enemy"],["ally","Ally"],["neutral","Neutral"]].map(([k,l])=>'<button data-v="'+k+'" class="'+(((e&&e.side)||"foe")===k?'on':'')+'">'+l+'</button>').join("")+'</div></div>';
 h+='<label class="fld"><span>Note</span><input class="in" id="dnNote" placeholder="Scimitar +4, 1d6+2" value="'+esc(e?e.note:"")+'"></label>';
 h+='<div class="grid g2"><button class="btn" id="dnNo">Cancel</button><button class="btn pri" id="dnYes">'+(e?'Save':'Add')+'</button></div>';
 openSheet(h);
 let side=(e&&e.side)||"foe";
 document.querySelectorAll("#dnSide button").forEach(b=>b.onclick=()=>{ side=b.dataset.v; document.querySelectorAll("#dnSide button").forEach(x=>x.classList.toggle("on",x===b)); });
 $("dnNo").onclick=()=>e?openDMEntry(e.id):closeSheet();
 $("dnYes").onclick=()=>{
  const n=$("dnN").value.trim(); if(!n) return toast("Give it a name",false);
  const ac=parseInt($("dnAC").value,10)||10, im=parseInt($("dnI").value,10)||0, note=$("dnNote").value.trim(), hpS=$("dnHP").value;
  if(e){ dmAct("Saved "+n,()=>{ const mx=hpRoll(hpS); Object.assign(e,{n,ac,initMod:im,note,side,max:mx,hp:Math.min(e.hp,mx)}); }); return openDMEntry(e.id); }
  const ct=Math.max(1,Math.min(20,parseInt($("dnCt").value,10)||1));
  dmAct(ct>1?"Added "+ct+" "+n:"Added "+n,()=>addNpcs({n,hpS,ac,im,side,note},ct));
  closeSheet();
 };
}
function addNpcs(o,ct){
 const taken=new Set(DB.dm.list.map(e=>e.n)); let k=0;
 for(let i=0;i<ct;i++){
  let name=o.n; if(ct>1||taken.has(o.n)){ do{ k++; name=o.n+" "+k; }while(taken.has(name)); } taken.add(name);
  const mx=hpRoll(o.hpS);
  DB.dm.list.push({id:uid(),n:name,hp:mx,max:mx,temp:0,ac:o.ac,initMod:o.im,side:o.side||"foe",init:DB.dm.round||o.late?rnd(20)+o.im:null,conds:[],note:o.note||"",mref:o.mref||null,stat:o.stat||undefined});
 }
}
function openDMEntry(id,amt){
 const e=DB.dm.list.find(x=>x.id===id); if(!e) return closeSheet();
 const v=dmView(e);
 let h='<div class="row">'+(v.kind==="local"?'<span class="av" style="width:48px;height:48px">'+avatarHTML(v.c)+'</span>':'')+'<span class="sp"><h2>'+esc(v.n)+'</h2><p class="sm mut" style="margin:2px 0 0">AC '+esc(String(v.ac))+' \u00b7 initiative '+sg(v.initMod)+(v.pp!=null?' \u00b7 passive Perception '+v.pp:'')+'</p></span></div>';
 if(v.kind==="remote") h+='<p class="sm">'+(v.live?'This is a live copy from the player\'s app, refreshed every 5 seconds. What you do here is sent as a request; their app applies it within about 5 seconds if it\'s open, otherwise when they next open it.':'This character isn\'t in your running campaign, so changes here can\'t reach it.')+'</p>';
 if(v.line&&v.kind!=="remote") h+='<p class="sm">'+esc(v.line)+'</p>';
 h+='<div class="rsrc"><span class="sp"><b style="font-size:26px">'+v.hp+(v.temp?' <span class="sm">+'+v.temp+' temp</span>':'')+'</b><small>of '+v.max+' HP</small></span><input class="in" id="deAmt" type="number" inputmode="numeric" min="0" placeholder="Amount" value="'+(amt||"")+'" style="width:110px"></div>';
 h+='<div class="grid g3" style="margin:8px 0"><button class="btn red" id="deDmg">Damage</button><button class="btn" id="deHeal">Heal</button><button class="btn" id="deTemp">Temp HP</button></div>';
 if(dmCanRun(e,v)) h+='<div class="acts"><button class="btn pri" id="deRun" style="flex:1">Combat options</button>'+(v.m?'<button class="btn" id="deStat">Stat block</button>':'')+'</div>';
 h+='<div class="f2"><label class="fld"><span>Initiative</span><input class="in" id="deInit" type="number" inputmode="numeric" value="'+(e.init??"")+'" placeholder="Roll or type"></label><div class="fld"><span>&nbsp;</span><button class="btn" id="deRoll" style="width:100%">Roll d20 '+sg(v.initMod)+'</button></div></div>';
 if(v.kind!=="remote") h+='<div class="fld"><span>At 0 HP</span><div class="seg" id="deZero">'+[["die","Dies"],["fall",v.pc?"Makes death saves":"Knocked out"]].map(([k,l])=>'<button data-v="'+k+'" class="'+((zeroDies(e,v)?"die":"fall")===k?'on':'')+'">'+l+'</button>').join("")+'</div></div>';
 h+='<h3 style="margin-top:6px">Conditions</h3><div class="cond" style="margin-top:6px">'+CONDITIONS.map(([c])=>'<button class="chip'+(v.conds.includes(c)?' on':'')+'" data-dec="'+esc(c)+'">'+esc(c)+'</button>').join("")+'</div>';
 h+='<div class="acts">'+(v.kind==="local"?'<button class="btn" id="dePlay">Open sheet</button>':v.kind==="remote"?'<button class="btn" id="deSheet">View sheet</button>':v.kind==="npc"?'<button class="btn" id="deEdit">Edit</button><button class="btn" id="deCopy">Copy</button>':'')+'<button class="btn red" id="deDel">Remove</button><button class="btn pri" id="deDone" style="margin-left:auto">Done</button></div>';
 openSheet(h);
 const n=()=>Math.max(0,parseInt($("deAmt").value,10)||0);
 const hp=(fn,msg)=>{ const a=n(); if(!a) return toast("Type an amount first",false); dmAct(msg(a),()=>fn(e,a,msg(a))); reopen(()=>openDMEntry(id)); };
 $("deDmg").onclick=()=>hp(dmDamage,a=>v.n+" takes "+a+" damage");
 $("deHeal").onclick=()=>hp(dmHeal,a=>v.n+" heals "+a);
 $("deTemp").onclick=()=>hp((e2,a,m)=>dmChange(e2,o=>{ o.temp=Math.max(o.temp,a); },m,{k:"temp",amt:a}),a=>v.n+" gets "+a+" temp HP");
 $("deInit").onchange=ev=>{ const x=ev.target.value===""?null:parseInt(ev.target.value,10); dmAct("",()=>e.init=Number.isFinite(x)?x:null); };
 $("deRoll").onclick=()=>{ const r=rnd(20), t=r+v.initMod; dmAct(v.n+" initiative "+t+" (rolled "+r+")",()=>e.init=t); reopen(()=>openDMEntry(id)); };
 document.querySelectorAll("[data-dec]").forEach(b=>b.onclick=()=>{ const c=b.dataset.dec, on=v.conds.includes(c);
  dmAct(v.n+(on?" is no longer ":" is now ")+c.toLowerCase(),()=>dmChange(e,o=>{ const i=o.conds.indexOf(c); if(i>=0) o.conds.splice(i,1); else o.conds.push(c); },v.n+(on?" is no longer ":" is now ")+c.toLowerCase(),{k:"cond",c,on:!on}));
  reopen(()=>openDMEntry(id,$("deAmt")&&$("deAmt").value)); });
 document.querySelectorAll("#deZero button").forEach(b=>b.onclick=()=>{ dmZero(e,b.dataset.v); reopen(()=>openDMEntry(id)); });
 if($("deRun")) $("deRun").onclick=()=>{ closeSheet(); dmSelect(id); go("dm"); };
 if($("deStat")) $("deStat").onclick=()=>openMonster(v.m.n,{m:v.m,back:()=>openDMEntry(id)});
 $("deDel").onclick=()=>{ dmAct("Removed "+v.n,()=>{ DB.dm.list=DB.dm.list.filter(x=>x.id!==id); if(DB.dm.cur===id) DB.dm.cur=null; }); closeSheet(); };
 $("deDone").onclick=closeSheet;
 if($("dePlay")) $("dePlay").onclick=()=>{ useChar(v.c.id); persist(); closeSheet(); go("play"); renderHeader(); toast("Now playing "+v.c.name,false); };
 if($("deEdit")) $("deEdit").onclick=()=>openDMNpc(id);
 if($("deSheet")) $("deSheet").onclick=()=>openRemoteSheet(e.rc,()=>openDMEntry(id));
 if($("deCopy")) $("deCopy").onclick=()=>{ dmAct("Copied "+e.n,()=>addNpcs({n:e.n.replace(/\s\d+$/,""),hpS:e.mref&&MON(e.mref)?MON(e.mref).hd:String(e.max),ac:e.ac,im:+e.initMod||0,side:e.side,note:e.note,mref:e.mref,stat:e.stat&&clone(e.stat)},1)); closeSheet(); };
}
function openDMInit(){
 openSheet('<h2>Roll initiative</h2><p class="sm">Rolls d20 plus each one\'s initiative bonus, sorts the list and starts round 1.</p><div class="grid g2" style="margin-top:10px"><button class="btn" id="diNpc">NPCs only</button><button class="btn pri" id="diAll">Everyone</button></div><p class="sm mut">Players rolling their own? Choose NPCs only, then tap each party member to type their number.</p>');
 const go1=all=>{ dmAct("Initiative rolled",()=>{ DB.dm.list.forEach(e=>{ const v=dmView(e); if(all||!v.pc) e.init=rnd(20)+v.initMod; }); dmClearTurns(); DB.dm.round=1; const o=dmOrder(); DB.dm.cur=o.length?o[0].e.id:null; if(o.length) dmSelect(o[0].e.id); }); closeSheet(); };
 $("diNpc").onclick=()=>go1(false); $("diAll").onclick=()=>go1(true);
}
function dmNextTurn(){
 const o=dmOrder(); if(!o.length) return;
 // the next one who can still act: the dead, and monsters at 0 HP, are passed over. A dying character still gets a turn
 const up=x=>!x.v.dead&&(x.v.pc||x.v.hp>0), any=o.some(up), at=o.findIndex(x=>x.e.id===DB.dm.cur); let k=at, round=DB.dm.round||1;
 do{ k++; if(k>=o.length){ k=0; round++; } }while(any&&!up(o[k]));
 const nx=o[k];
 let notes=[]; if(PIL) pilotStop(); DMSEL=null;
 dmAct("",()=>{ DB.dm.cur=nx.e.id; const nr=round!==DB.dm.round; DB.dm.round=round; notes=dmTurnStart(nx.e); if(nr) notes.unshift("round "+round); });
 // whoever the DM is running opens by itself; a connected player's turn doesn't
 dmSelect(nx.e.id); renderAll(); toast(nx.v.n+"'s turn"+(notes.length?" \u00b7 "+notes.join(" \u00b7 "):""),dmUndoLast);
 const r=document.querySelector('[data-dme="'+nx.e.id+'"]'); if(r&&tab==="dm") r.scrollIntoView({behavior:reduced?"auto":"smooth",block:"start"});
}
