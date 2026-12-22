"use strict";
// ================= Table combat: the DM's encounter on every player's phone =================
// The DM's app sends the encounter (order, turn, round, health) to every player's app.
// Players pick a target and roll; the DM's app checks the roll against the target's AC
// (which players never see), rolls monsters' saves, and applies damage to its encounter.
// When the DM starts combat with "lock", players' apps stay on combat screens until the DM ends it,
// and only the DM moves turns and rounds.

// ----- DM side -----
const encBand=(hp,max)=>hp<=0?"Down":hp>=max?"Unhurt":hp/max>0.5?"Hurt":hp/max>0.25?"Bloodied":"Near death";
function encSnapshot(){
 const dm=DB.dm;
 return {on:!!dm.fight,lock:!!(dm.fight&&dm.lock),round:dm.round||0,cur:dm.cur||null,name:dm.campName||"",
  list:dmOrder().map(({e,v})=>{ const o={id:e.id,n:v.n,side:e.side||(v.pc?"party":"foe"),init:e.init??null,conds:v.conds||[],pc:!!v.pc};
   if(e.rc) o.cid=e.rc;
   if(v.pc){ o.hp=v.hp; o.max=v.max; o.temp=v.temp||0; }
   if(v.hp<=0) o.dead=v.dead;
   if(!v.pc) { o.band=v.dead?"Dead":encBand(v.hp,v.max); o.pct=v.hp<=0?0:Math.max(5,Math.min(100,Math.round(v.hp/v.max*10)*10)); }
   return o; })};
}
let encLastSent="";
function encBroadcast(force){
 dmDeaths();
 if(typeof hostConns==="undefined"||!DB.dm.camp) return;
 const enc=encSnapshot(), s=JSON.stringify(enc);
 if(!force&&s===encLastSent) return; encLastSent=s;
 hostConns.forEach(h=>{ if(h.conn.open) try{ h.conn.send({t:"enc",enc}); }catch(e){} });
}
const dmByCid=cid=>DB.dm.list.find(e=>e.rc===cid||e.cid===cid);
const dmById=id=>DB.dm.list.find(e=>e.id===id);
function tableHost(conn,m){
 const who=dmByCid(String(m.cid||"")); const name=who?dmView(who).n:((DB.dm.copies||{})[m.cid]||{}).name||"A player";
 if(m.t==="init"){ const v=Math.round(+m.v); if(!who||!Number.isFinite(v)) return true; dmAct("",()=>{ who.init=v; }); toast(name+" rolled "+v+" for initiative",false); return true; }
 if(m.t==="endturn"){ toast(name+" is done"+(who&&DB.dm.cur===who.id?". Tap Next turn when you're ready.":""),false); return true; }
 if(m.t==="atk"){
  const t=dmById(m.target); if(!t) return true; const v=dmView(t);
  const tot=Math.round(+m.total)||0, nat=Math.round(+m.nat)||0;
  const res=m.crit||nat===20?"crit":nat===1?"miss":tot>=(+v.ac||0)?"hit":"miss";
  try{ conn.send({t:"atkres",aid:m.aid,res,tn:v.n}); }catch(e){}
  toast(name+(res==="miss"?" misses ":res==="crit"?" crits ":" hits ")+v.n+(m.label?" with "+String(m.label).slice(0,40):"")+" ("+tot+" vs AC "+v.ac+")",false);
  return true;
 }
 if(m.t==="save"){
  const ab=AB.includes(m.ab)?m.ab:"DEX", dc=Math.round(+m.dc)||10;
  const results=(Array.isArray(m.targets)?m.targets:[]).slice(0,12).map(id=>{ const t=dmById(id); if(!t) return null; const v=dmView(t); const b=+((v.sv||{})[ab]??0)||0, dis=(Array.isArray(m.dis)?m.dis:[]).includes(id), r=dis?Math.min(rnd(20),rnd(20)):rnd(20), auto=(Array.isArray(m.auto)?m.auto:[]).includes(id); return {id,n:v.n,roll:auto?"auto":r+b,ok:auto||r+b>=dc}; }).filter(Boolean);
  try{ conn.send({t:"saveres",aid:m.aid,results}); }catch(e){}
  if(results.length) toast(name+"'s "+String(m.label||"spell").slice(0,40)+": "+results.map(x=>x.n+(x.ok?" saves":" fails")).join(", "),false);
  return true;
 }
 // grapple or shove: the target rolls the better of Athletics or Acrobatics
 if(m.t==="contest"){
  const t=dmById(m.target); if(!t) return true; const v=dmView(t), what=String(m.label||"Contest").slice(0,20);
  const b=defendMod(t), r=rnd(20)+b, win=(Math.round(+m.total)||0)>r;
  try{ conn.send({t:"contres",aid:m.aid,n:v.n,roll:r,win}); }catch(e){}
  toast(name+": "+what+" "+v.n+", "+Math.round(+m.total)+" vs "+r+(win?" (succeeds)":" (fails)"),false); return true;
 }
 if(m.t==="cond"){
  const c=String(m.c||""); if(!CONDITIONS.some(([n])=>n===c)) return true;
  const ts=(Array.isArray(m.targets)?m.targets:[]).slice(0,12).map(dmById).filter(Boolean); if(!ts.length) return true;
  const note=x=>dmView(x).n+" is "+c.toLowerCase()+" ("+name+(m.label?"'s "+String(m.label).slice(0,40):"")+")", notes=ts.map(note);
  dmAct(notes.join(" \u00b7 "),()=>ts.forEach((t,i)=>dmChange(t,o=>{ if(!o.conds.includes(c)) o.conds.push(c); },notes[i],{k:"cond",c,on:true}))); return true;
 }
 // something with no numbers for the tracker: the DM sees it, and so does any player it's aimed at
 if(m.t==="use"){
  const ts=(Array.isArray(m.targets)?m.targets:[]).slice(0,12).map(dmById).filter(Boolean), lbl=String(m.label||"something").slice(0,60), info=String(m.info||"").slice(0,120);
  const txt=name+" uses "+lbl+(ts.length?" on "+ts.map(t=>dmView(t).n).join(", "):"")+(info?": "+info:""); toast(txt,false);
  ts.filter(t=>t.rc&&t.rc!==String(m.cid)).forEach(t=>campSend(t.rc,{k:"note"},txt)); return true;
 }
 // Power Word Kill and the like: no roll, the target's current HP decides
 if(m.t==="fate"){
  const spell=String(m.spell||""); if(!FATE[spell]) return true;
  const res=dmFate((Array.isArray(m.targets)?m.targets:[]).slice(0,12),spell,name); try{ conn.send({t:"fateres",aid:m.aid,res}); }catch(e){} return true;
 }
 if(m.t==="dmg"){
  let hits=(Array.isArray(m.hits)?m.hits:[]).slice(0,12).map(h=>({t:dmById(h.target),amt:Math.max(0,Math.min(999,Math.floor(+h.amt||0))),heal:!!h.heal,temp:!!h.temp})).filter(h=>h.t&&h.amt>0), dead=hits.filter(h=>(h.heal||h.temp)&&dmView(h.t).dead);
  if(dead.length){ hits=hits.filter(h=>!dead.includes(h)); if(!hits.length) toast(dead.map(h=>dmView(h.t).n).join(", ")+": healing can't bring back the dead",false); }
  if(!hits.length){ try{ conn.send({t:"dmgres",aid:m.aid,res:[],dead:dead.map(h=>dmView(h.t).n)}); }catch(e){} return true; }
  const lbl=String(m.label||"").slice(0,40), typ=String(m.type||"").slice(0,20);
  const notes=hits.map(h=>{ const n=dmView(h.t).n; return h.temp?name+" gives "+n+" "+h.amt+" temporary HP":h.heal?name+" heals "+n+" for "+h.amt:name+(lbl?"'s "+lbl:"")+" deals "+h.amt+(typ?" "+typ:"")+" damage to "+n; });
  dmAct(notes.join(" \u00b7 "),()=>hits.forEach((h,i)=>{ if(h.temp) dmChange(h.t,o=>{ o.temp=Math.max(o.temp,h.amt); },notes[i],{k:"temp",amt:h.amt}); else if(h.heal) dmHeal(h.t,h.amt,notes[i]); else dmDamage(h.t,h.amt,notes[i],{fin:lbl==="Disintegrate"}); }));
  try{ conn.send({t:"dmgres",aid:m.aid,res:hits.map(h=>{ const v=dmView(h.t); return {n:v.n,hp:v.pc?v.hp:null,band:v.pc?null:v.dead?"Dead":encBand(v.hp,v.max)}; })}); }catch(e){}
  return true;
 }
 return false;
}
function openDMFight(){
 const npcs=DB.dm.list.filter(e=>!e.rc&&!e.cid).length, players=DB.dm.list.filter(e=>e.rc).length;
 let lock=true;
 const draw=()=>{ openSheet('<h2>Start combat</h2><p class="sm">Rolls initiative for '+npcs+' monster'+(npcs===1?'':'s')+' and NPC'+(npcs===1?'':'s')+(DB.dm.list.some(e=>e.cid)?' and your own characters':'')+', and asks '+(players?players+' player'+(players===1?'':'s'):'your players')+' to roll theirs. You can also type a player\'s number on their row.</p><p class="sm">Everyone in the campaign sees the encounter, and players can pick targets and attack. You move the turns and rounds.</p><label class="row" style="gap:8px;margin:10px 0"><input type="checkbox" id="dfLock"'+(lock?' checked':'')+'><span><b>Lock players\' apps to combat</b><br><span class="sm mut">Building, gear, rests and switching characters are off until you end combat or unlock.</span></span></label><div class="grid g2"><button class="btn" id="dfNo">Cancel</button><button class="btn pri" id="dfGo">Start combat</button></div>');
  $("dfLock").onchange=e=>{ lock=e.target.checked; };
  $("dfNo").onclick=closeSheet;
  $("dfGo").onclick=()=>{ dmAct("Combat started"+(lock?": players are locked in":""),()=>{ DB.dm.fight=true; DB.dm.lock=lock; DB.dm.round=0; DB.dm.cur=null; dmClearTurns(); DB.dm.list.forEach(e=>{ const v=dmView(e); e.init=e.rc?null:rnd(20)+v.initMod; }); }); closeSheet(); encBroadcast(true); };
 };
 draw();
}
function dmEndFight(){ dmAct("Combat over"+(DB.dm.lock?": players are unlocked":""),()=>{ DB.dm.fight=false; DB.dm.lock=false; DB.dm.round=0; DB.dm.cur=null; dmClearTurns(); DB.dm.list.forEach(e=>e.init=null); }); encBroadcast(true); }
function dmToggleLock(){ const on=!DB.dm.lock; dmAct(on?"Players are locked to combat":"Players are unlocked",()=>{ DB.dm.lock=on; }); encBroadcast(true); }

// ----- player side -----
let ENC={}, TBL={n:0,wait:{},askedInit:null};
const tblCode=()=>S&&S.camp&&S.camp.code;
function tblEnc(){ if(PIL) return Object.assign(encSnapshot(),{on:true}); const c=tblCode(); return c?ENC[c]||null:null; }
function tblMine(){ const e=tblEnc(); if(PIL) return e.list.find(x=>x.id===PIL.eid)||null; return e&&S?e.list.find(x=>x.cid===S.id)||null:null; }
function tableOn(){ const e=tblEnc(); return !!(e&&e.on&&tblMine()); }
function tableLocked(){ if(PIL) return false; const e=tblEnc(); if(!(e&&e.on&&e.lock&&tblMine())) return false; const k=pconn[tblCode()]; return !!(k&&Date.now()-(k.heard||0)<60000); }
const LOCK_TABS=["play","spells","powers","feat","skills"];
function tableAllowTab(t){ return !tableLocked()||LOCK_TABS.includes(t); }
function tableNav(){
 const L=tableLocked(); document.body.classList.toggle("locked",L);
 const btns=[...$("nav").querySelectorAll("button")]; let n=0;
 const pw=typeof pwHasTab==="function"&&pwHasTab();
 btns.forEach(b=>{ if(b.dataset.t==="powers"&&pw){ const l=pwNavLabel(); if(b.lastChild.textContent!==l) b.lastChild.textContent=l; } const hide=(L&&!LOCK_TABS.includes(b.dataset.t))||(b.dataset.t==="powers"&&!pw); b.style.display=hide?"none":""; if(!hide) n++; });
 $("nav").style.gridTemplateColumns="repeat("+n+",minmax(0,1fr))";
 $("nav").classList.toggle("n9",n>8);
 if((L&&!LOCK_TABS.includes(tab))||(tab==="powers"&&dataReady&&!pw)) go("play");
}
function tableSend(m){ if(PIL) return pilotSend(m); const code=tblCode(); const k=code&&pconn[code]; if(!k||!k.conn||!k.conn.open){ toast("Not connected to your DM right now",false); return false; } try{ k.conn.send(Object.assign({cid:S.id},m)); return true; }catch(e){ return false; } }
// send something that the DM's app answers; fn gets the answer
function tableAsk(t,m,fn){ const aid=++TBL.n+"-"+Date.now(); TBL.wait[aid]=fn; if(!tableSend(Object.assign({t,aid},m))){ delete TBL.wait[aid]; return false; } setTimeout(()=>{ if(TBL.wait[aid]){ delete TBL.wait[aid]; toast("The DM's app didn't answer. Try again in a moment.",false); } },10000); return true; }
function tablePlayer(code,m){
 if(m.t==="enc"&&m.enc&&Array.isArray(m.enc.list)){ const prev=ENC[code]; ENC[code]=m.enc; tableSync(code,prev); return true; }
 if(/^(atkres|saveres|dmgres|contres|fateres)$/.test(m.t)){ const f=TBL.wait[m.aid]; if(f){ delete TBL.wait[m.aid]; f(m); } return true; }
 return false;
}
function tableSync(code,prev){
 const enc=ENC[code]; const same=prev&&JSON.stringify(prev)===JSON.stringify(enc);
 const c=S; if(!c||!c.camp||c.camp.code!==code){ if(!same) tableNav(); return; }
 if(prev&&prev.on&&enc.on){ const fell=enc.list.filter(x=>x.dead&&x.cid!==c.id&&prev.list.some(y=>y.id===x.id&&!y.dead)); if(fell.length) fxFall(fell); if(c.tgt&&enc.list.some(x=>x.id===c.tgt&&x.dead)) c.tgt=null; }
 const mine=enc.list.find(x=>x.cid===c.id), wasIn=!!(prev&&prev.on&&prev.list.some(x=>x.cid===c.id));
 let changed=false;
 if(enc.on&&mine){
  if(!c.cbt||!c.cbt.on||!c.cbt.dm){ c.cbt=CBT0(); c.cbt.on=true; c.cbt.dm=true; c.cbt.turn="wait"; changed=true; showFx("combat",{title:"Roll for initiative!",sub:enc.lock?"Combat has begun. Your DM has locked your app to combat.":"Combat has begun.",ms:2800}); }
  const rd=Math.max(1,enc.round||1); if(c.cbt.round!==rd){ c.cbt.round=rd; changed=true; }
  if(c.cbt.init!==mine.init){ c.cbt.init=mine.init; changed=true; }
  const now=enc.round>0&&enc.cur===mine.id;
  if(now&&c.cbt.turn!=="act"){ Object.assign(c.cbt,{turn:"act",used:{a:0,b:0,r:0,o:0},flurry:0,acts:1,atkLeft:0,surged:0,move:0,dash:0,sneak:0,offhand:0,spells:[]}); changed=true; toast("Your turn! Round "+enc.round,false); try{ navigator.vibrate&&navigator.vibrate([120,60,120]); }catch(e){} }
  else if(!now&&c.cbt.turn==="act"){ c.cbt.turn="done"; c.cbt.sneak=0; c.cbt.offhand=0; changed=true; }
  if(mine.init==null&&TBL.askedInit!==code+"-"+c.id){ TBL.askedInit=code+"-"+c.id; setTimeout(tableAskInit,3000); }
 } else if(!enc.on) TBL.askedInit=null;
 if(!(enc.on&&mine)&&wasIn&&c.cbt&&c.cbt.dm){ c.cbt=CBT0(); changed=true; S.tgt=null; showFx("end",{title:"Combat is over",sub:"Catch your breath. Your app is unlocked."}); }
 if(changed){ _D=null; persist(); }
 if(changed||!same){ if(tab==="play"&&!$("sheet").classList.contains("on")) renderAll(); else { renderHeader(); tableNav(); if(tab==="play") renderTab(); } }
}
function tableAskInit(){
 const mine=tblMine(); if(!mine||mine.init!=null) return;
 openSheet('<h2>Roll initiative</h2><p class="sm">Your DM started combat. Roll initiative '+sg(D().init)+' and it goes straight to the DM\'s encounter.</p><div class="grid g2"><button class="btn" id="tiLater">Later</button><button class="btn pri" id="tiGo">Roll initiative</button></div>');
 $("tiLater").onclick=closeSheet; $("tiGo").onclick=tableRollInit;
}
function tableRollInit(){ rollCheck("Initiative",D().init,{onDone:r=>{ if(tableSend({t:"init",v:r.total})) toast("Sent initiative "+r.total+" to your DM",false); }}); }
// the encounter as players see it, at the top of Play
function encCard(){
 const enc=tblEnc(), mine=tblMine(); if(!enc||!enc.on||!mine) return '';
 const cur=enc.list.find(x=>x.id===enc.cur);
 let h='<div class="card enc" id="encCard"><div class="row"><h2 class="sp">Encounter</h2>'+(enc.round?'<span class="tag">Round '+enc.round+'</span>':'')+(enc.lock?'<span class="tag">Locked by your DM</span>':'')+'</div>';
 h+='<p class="sm" style="margin:4px 0 8px">'+(!enc.round?'Waiting for the DM to begin round 1.':cur?(cur.id===mine.id?'<b class="good">Your turn.</b> Tap Action, Bonus or Reaction to see everything you can do.':'<b>'+esc(cur.n)+'</b>\'s turn.'):'')+'</p>';
 h+=enc.list.map(x=>{ const me=x.id===mine.id, on=enc.cur===x.id, tg=S.tgt===x.id, pct=x.pc?Math.max(0,Math.min(100,x.max?x.hp/x.max*100:0)):x.pct, down=x.pc?x.hp<=0:!x.pct;
  return '<button class="dmrow'+(on?' on':'')+(tg?' tgt':'')+(down?' down':'')+(x.dead?' dead':'')+fellCls(x.id,x.dead)+' s-'+esc(x.side||"foe")+'" data-etg="'+esc(x.id)+'"'+fellAt(x.id)+(me?' data-me="1"':'')+'><span class="ini">'+(x.init??'\u2013')+'</span><span class="sp"><b>'+esc(x.n)+(me?' <span class="tag">You</span>':'')+(tg?' <span class="tag">Target</span>':'')+(x.dead?' <span class="tag dtag">Dead</span>':'')+'</b><small>'+(x.conds&&x.conds.length?'<span class="ctr">'+esc(x.conds.join(", "))+'</span>':(x.pc?'':esc(x.band||"")))+'</small><i class="hpb"><i style="width:'+pct+'%"></i></i></span><span class="hp">'+(x.pc?'<b>'+x.hp+(x.temp?'<em>+'+x.temp+'</em>':'')+'</b><small>of '+x.max+'</small>':'<small>'+esc(x.band||"")+'</small>')+'</span></button>'; }).join("");
 h+='<div class="acts">'+(mine.init==null?'<button class="btn sm pri" id="encInit">Roll initiative</button>':'')+(S.tgt?'<button class="btn sm" id="encClr">Clear target</button>':'')+'</div>';
 h+='<p class="sm mut" style="margin:0">Each action asks who it affects. Tap a creature here to set your usual target. Your DM\'s app checks hits against AC and applies the results.</p></div>';
 return h;
}
function bindEncCard(){
 if(!$("encCard")) return;
 document.querySelectorAll("[data-etg]").forEach(b=>b.onclick=()=>{ if(b.dataset.me) return toast("That's you",false); const id=b.dataset.etg; S.tgt=S.tgt===id?null:id; persist(); renderTab(); });
 if($("encInit")) $("encInit").onclick=tableRollInit;
 if($("encClr")) $("encClr").onclick=()=>{ S.tgt=null; persist(); renderTab(); };
}
// show a sheet once the dice on screen have finished (or now, if no dice are rolling)
function tblShowWhenRolled(fn){ const go2=()=>{ const st=$("stage"), brk=$("brk"); if(st&&brk&&!brk.innerHTML) return setTimeout(go2,150); fn(); }; go2(); }
// target chips used inside the attack and spell sheets
function tblTargets(){ const enc=tblEnc(), mine=tblMine(); return enc&&mine?enc.list.filter(x=>x.id!==mine.id):[]; }
const tblName=id=>{ const x=(tblEnc()||{list:[]}).list.find(y=>y.id===id); return x?x.n:"the target"; };
function tblChips(sel,attr){ return '<div class="cond" style="margin:4px 0 10px">'+tblTargets().filter(x=>!x.dead||sel.includes(x.id)).map(x=>'<button class="chip'+(sel.includes(x.id)?' on':'')+'" '+attr+'="'+esc(x.id)+'">'+esc(x.n)+(x.pc?'':' \u00b7 '+esc(x.band||""))+'</button>').join("")+'</div>'; }
