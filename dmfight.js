"use strict";
// ================= The DM's combat console =================
// Tap anyone in the encounter that no connected player is running and their combat options open under
// their row: monsters and NPCs from their stat block, characters (yours, or a player's who has dropped
// out) with the same Action, Bonus, Reaction and Free menus a player gets.
// Turn bookkeeping lives on the encounter entry, so it goes away with the encounter:
//   eco {a,b,r,l} what's been used this turn (l: legendary actions this round)   rch {name:1} recharging
//   uses {name:n} limited uses   sl [n] spell slots used   conc a spell   tags ["Dodging"]   cbt a character's turn
let DMSEL=null, PIL=null, CLV=0;
const dmEnt=id=>DB.dm.list.find(e=>e.id===id)||null;
const dmHeld=(e,v)=>{ v=v||dmView(e); return v.kind==="remote"&&v.live&&!(REMOTE[e.rc]||{}).away; }; // a connected player runs it
const dmCanRun=(e,v)=>{ v=v||dmView(e); if(dmHeld(e,v)) return false; return v.kind!=="remote"||!!(REMOTE[e.rc]&&REMOTE[e.rc].sheet); };
const dmTeam=s=>s==="party"||s==="ally";
const ecoOf=e=>Object.assign({a:0,b:0,r:0,l:0},e.eco||{});

// ----- running a character from the DM's app -----
// S becomes that character while it's selected, and everything a player's app would send to the DM comes
// straight here instead. For a player who has dropped out it's a copy: what changes is queued for their app.
const OWN_KEYS=["slotUsed","slotExtra","pactUsed","used","conc"];
function ownState(c){ const o={}; OWN_KEYS.forEach(k=>o[k]=clone(c[k]??null)); o.items=(c.items||[]).filter(i=>i.chMax>0||i.ammo!=null||i.heal).map(i=>({id:i.id,qty:i.qty??1,ch:i.ch??null,ammo:i.ammo??null})); return o; }
function applyOwn(c,o){
 if(!o||typeof o!=="object") return; const nums=a=>Array.isArray(a)&&a.length===9&&a.every(n=>Number.isFinite(n)&&n>=0&&n<100);
 if(nums(o.slotUsed)) c.slotUsed=[...o.slotUsed]; if(nums(o.slotExtra)) c.slotExtra=[...o.slotExtra];
 if(Number.isFinite(o.pactUsed)) c.pactUsed=Math.max(0,o.pactUsed);
 if(o.used&&typeof o.used==="object") c.used=Object.fromEntries(Object.entries(o.used).filter(([k,v])=>Number.isFinite(v)&&k.length<120).slice(0,200));
 c.conc=typeof o.conc==="string"?o.conc.slice(0,80):null;
 if(Array.isArray(o.items)){ const m=new Map(o.items.filter(Boolean).map(i=>[i.id,i])); c.items=(c.items||[]).filter(i=>{ const n=m.get(i.id); if(!n) return !i.heal; if(Number.isFinite(n.qty)) i.qty=n.qty; if(Number.isFinite(n.ch)) i.ch=n.ch; if(Number.isFinite(n.ammo)) i.ammo=n.ammo; return true; }); }
}
function pilotStart(e){
 if(PIL) pilotStop(); const v=dmView(e); let c, remote=false;
 if(v.kind==="local") c=v.c;
 else if(v.kind==="remote"&&REMOTE[e.rc]&&REMOTE[e.rc].sheet){ remote=true; c=fixChar(clone(REMOTE[e.rc].sheet)); c.id=e.rc; delete c.camp;
  const own=(((DB.dm.out||{})[e.rc]||{}).reqs||[]).filter(r=>r.k==="own"&&r.seq>(REMOTE[e.rc].done||0)).pop(); if(own) applyOwn(c,own.own); }
 if(!c) return false;
 PIL={eid:e.id,id:c.id,remote,keep:c.cbt||null}; S=c; _D=null; undoStack.length=0;
 S.cbt=Object.assign(CBT0(),e.cbt||{},{on:true,dm:true,turn:"act",round:Math.max(1,DB.dm.round||1),init:e.init}); e.cbt=S.cbt; S.tgt=e.tgt||null;
 pilotRefresh(); return true;
}
function pilotStop(){
 if(!PIL) return; const e=dmEnt(PIL.eid), p=PIL; PIL=null;
 if(e&&S&&S.id===p.id){ e.cbt=S.cbt; e.tgt=S.tgt||null; } if(S&&!p.remote&&S.id===p.id) S.cbt=p.keep;
 S=DB.chars.find(c=>c.id===DB.cur)||DB.chars[0]||null; _D=null; undoStack.length=0; AT=null; RV=null; PW=null; CAST=null;
}
// take HP and conditions from the encounter after something there changed them
function pilotRefresh(){
 if(!PIL||!PIL.remote||!S) return; const e=dmEnt(PIL.eid); if(!e) return; const v=dmView(e);
 S.hp=v.hp; S.temp=v.temp; S.conds=[...v.conds]; S.death=deathOf(v.death); if(S.hp<=0) S.conc=null; PIL.base={death:JSON.stringify(S.death),hp:S.hp,temp:S.temp||0,conds:[...S.conds],own:JSON.stringify(ownState(S))}; _D=null;
}
// send what the DM did with an absent player's character to that player's app
function pilotSync(){
 if(!PIL||!PIL.remote||!S||S.id!==PIL.id||!PIL.base) return; const b=PIL.base, rc=PIL.id, note="Your DM played "+S.name+" while you were away";
 const now={death:JSON.stringify(deathOf(S.death)),hp:S.hp,temp:S.temp||0,conds:[...(S.conds||[])],own:JSON.stringify(ownState(S))}, on=now.conds.filter(c=>!b.conds.includes(c)), off=b.conds.filter(c=>!now.conds.includes(c));
 const hp=now.hp-b.hp, temp=now.temp-b.temp, ownCh=now.own!==b.own, dth=now.death!==b.death; PIL.base=now;
 if(hp||temp||on.length||off.length||dth) campSend(rc,Object.assign({k:"adj",hp,temp,on,off},dth?{death:deathOf(S.death)}:{}),note);
 if(ownCh){ const out=(DB.dm.out||{})[rc]; if(out) out.reqs=out.reqs.filter(r=>r.k!=="own"); campSend(rc,{k:"own",own:JSON.parse(now.own)},note); }
}
const pilConn={send:m=>setTimeout(()=>tablePlayer(null,m),40)};
function pilotSend(m){ tableHost(pilConn,Object.assign({cid:PIL.id},m)); pilotRefresh(); return true; }
function dmSelect(id){ if(PIL) pilotStop(); const e=id&&dmEnt(id); DMSEL=e&&dmCanRun(e)?id:null; if(DMSEL&&dmView(e).pc) pilotStart(e); }
// a player whose character the DM was running has come back
function dmRelease(cid){ const e=DB.dm.list.find(x=>x.rc===cid); if(!e||DMSEL!==e.id) return; const n=dmView(e).n; dmSelect(null); closeSheet(); renderAll(); toast(n+"'s player is back and has control",false); }

// ----- whose turn: reset what they've used, roll recharges -----
function dmTurnStart(e){
 const v=dmView(e), out=[];
 if(v.pc){ if(PIL&&PIL.eid===e.id) pilotStop(); const o=e.cbt||{}; e.cbt=Object.assign(CBT0(),{rage:!!o.rage,ally:!!o.ally}); return out; }
 e.eco={a:0,b:0,r:0,l:0}; e.tags=[];
 Object.keys(e.rch||{}).forEach(n=>{ const lo=e.rch[n], r=rnd(6); if(r>=lo){ delete e.rch[n]; out.push(n+" recharged ("+r+")"); } else out.push(n+" not recharged ("+r+")"); });
 return out;
}
function dmClearTurns(){ if(PIL) pilotStop(); DMSEL=null; DB.dm.list.forEach(e=>{ ["cbt","eco","tags","rch","tgt"].forEach(k=>delete e[k]); }); }

// ================= Reading a stat block =================
const AB_FULL={strength:"STR",dexterity:"DEX",constitution:"CON",intelligence:"INT",wisdom:"WIS",charisma:"CHA"};
const FULL_RE="(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)";
// a saving throw written in a description: who saves, and the damage or conditions that hang on it
function txtSave(x){
 const m=String(x||"").match(new RegExp("DC (\\d+) "+FULL_RE+" saving throw","i")); if(!m) return null; const rest=x.slice(m.index);
 const d=rest.match(/tak(?:e|ing) (?:\d+ \(([^)]+)\)|(\d+)) (\w+) damage/i);
 return {dc:[AB_FULL[m[2].toLowerCase()],+m[1]],dmg:d?[[(d[1]||d[2]).replace(/\s/g,""),d[3].toLowerCase()]]:[],half:/half as much/i.test(rest)};
}
function txtConds(x){ const t=String(x||""), out=[]; CONDITIONS.forEach(([n])=>{ if(new RegExp("\\b(?:be|is|are|become|becomes|and|or|knocked|falls?)\\s+(?:magically\\s+|knocked\\s+|both\\s+)?"+n+"\\b","i").test(t)&&!new RegExp("(?:immune to being|can't be|while|if the target is|already) "+n,"i").test(t)) out.push(n); }); return out; }
// the NPC's own attacks: from its note ("Scimitar +4, 1d6+2 slashing") and any the DM added
function noteActs(s){ return [...String(s||"").matchAll(/([A-Za-z][A-Za-z' ]*?)\s*([+-]\d+)[,:]?\s*(?:to hit,?\s*)?(\d*d\d+(?:\s*[+-]\s*\d+)?)\s*([a-z]+)?/g)].map(m=>({n:m[1].trim(),hit:+m[2],dmg:[[m[3].replace(/\s/g,""),DTYPES.includes(m[4])?m[4]:""]],x:""})); }
function linked(m,a){ // "The dragon makes a tail attack" means the Tail action
 if(a.hit!=null||a.dc||(a.dmg&&a.dmg.length)) return null; const t=(a.x||"").toLowerCase(), n=a.n.toLowerCase();
 return (m.act||[]).find(q=>(q.hit!=null||q.dc)&&(t.includes(q.n.toLowerCase())||n.startsWith(q.n.toLowerCase())))||null;
}
const legCost=a=>+((a.n.match(/Costs? (\d+)/i)||[])[1]||1);
const cleanName=n=>n.replace(/\s*\(Costs? \d+ Actions?\)/i,"");
// every action this creature has: {key,g,n,a,sub,cost,off}
function monList(e,v){
 const m=v.m, out=[]; const add=(key,g,a,o)=>out.push(Object.assign({key,g,n:cleanName(a.n),a},o));
 const grp=(k,g)=>((m&&m[k])||[]).forEach((a,i)=>{
  if(k==="act"&&/^Multiattack/i.test(a.n)) return;
  if(/one of the following/i.test(a.x||"")&&a.x.includes("\n")){ a.x.split("\n").slice(1).forEach((l,j)=>{ const q=l.match(/^[-\s]*([^.]+)\.\s*(.+)/); if(!q) return; const s=txtSave(q[2])||{}; add(k+":"+i+":"+j,g,Object.assign({n:q[1],x:q[2],rech:a.rech,shared:a.n},s)); }); return; }
  const l=k==="leg"?linked(m,a):null; add(k+":"+i,g,l?Object.assign({},l,{n:a.n,x:l.x}):a,k==="leg"?{cost:legCost(a)}:{});
 });
 grp("act","Actions"); noteActs(e.note&&!m?e.note:"").forEach((a,i)=>add("note:"+i,"Actions",a)); (e.acts||[]).forEach((a,i)=>add("own:"+i,"Actions",a));
 grp("bon","Bonus actions"); grp("rea","Reactions"); grp("leg","Legendary actions");
 ((m&&m.tr)||[]).forEach((a,i)=>{ if(/spellcasting/i.test(a.n)) return; const s=txtSave(a.x); if(s) add("tr:"+i,"Traits",Object.assign({n:a.n,x:a.x},s)); });
 return out;
}
const actUses=(e,q)=>{ const p=q.a.per&&parseInt(q.a.per,10); return p?{max:p,left:Math.max(0,p-((e.uses||{})[q.n]||0))}:null; };
const rechKey=a=>a.shared||a.n;
function actSum(a){ const d=(a.dmg||[]).map(([x,t])=>x+(t?" "+t:"")).join(" + "); return [a.hit!=null?sg(a.hit)+" to hit":a.dc?a.dc[0]+" DC "+a.dc[1]:"",d].filter(Boolean).join(" \u00b7 "); }
// ----- spells -----
function monSpells(v){
 const m=v.m; if(!m) return null; const lists=[]; let dc=null, atk=null, lvl=0, ab="CHA";
 (m.tr||[]).filter(t=>/spellcasting/i.test(t.n)).forEach(t=>{
  const x=t.x.replace(/\s+(At will:|\d+\/day(?: each)?:)/gi,"\n$1"); const a=x.match(new RegExp("spellcasting ability is "+FULL_RE,"i")); if(a) ab=AB_FULL[a[1].toLowerCase()];
  const l=x.match(/(\d+)(?:st|nd|rd|th)-level spellcaster/i); if(l) lvl=+l[1]; const bonus=mod(m.ab[AB.indexOf(ab)])+(m.pb||2);
  dc=+((x.match(/spell save DC (\d+)/i)||[])[1])||8+bonus; atk=+((x.match(/([+-]\d+) to hit with spell/i)||[])[1])||bonus;
  x.split("\n").forEach(row=>{ const q=row.match(/^[-\s]*(Cantrips?|\d+(?:st|nd|rd|th) level|At will|\d+\/day)([^:]*):\s*(.+)$/i); if(!q) return; const h=q[1].toLowerCase(), sl=+((q[2].match(/(\d+) slots?/)||[])[1])||0;
   const per=/day/.test(h)?parseInt(h,10):0, lv=/level/.test(h)?parseInt(h,10):0;
   q[3].split(",").forEach(s=>{ const self=/self only/i.test(s), nm=s.replace(/\(.*?\)|\*/g,"").trim().replace(/\.$/,"").toLowerCase(); if(!nm) return; const all=[...IX().spells.values()], sp=all.find(z=>z.n.toLowerCase()===nm)||all.find(z=>z.n.toLowerCase().endsWith("'s "+nm)); lists.push({n:sp?sp.n:cap(nm),sp,lv,slots:sl,per,self}); }); });
  if(!lists.length){ const q=x.match(/innately cast ([a-z' ]+?)(?:,| \(|\.)/i), sp=q&&[...IX().spells.values()].find(z=>z.n.toLowerCase()===q[1].trim().toLowerCase()); if(sp) lists.push({n:sp.n,sp,lv:0,slots:0,per:+((t.n.match(/(\d+)\/day/i)||x.match(/(\d+)\/day/i)||[])[1]||1),self:false}); }
 });
 return lists.length?{dc,atk,lvl:lvl||Math.max(1,Math.round(crNum(m.cr))),ab,mod:mod(m.ab[AB.indexOf(ab)]),lists}:null;
}
const slLeft=(e,s)=>Math.max(0,s.slots-((e.sl||[])[s.lv]||0));
// turn a spell from the rules data into an action this console can resolve
function spellAct(v,sc,s,lv){
 const sp=s.sp, a={n:s.n,x:sp?sp.x:"",spell:s,lv}; if(!sp) return a; const keep=CLV; CLV=sc.lvl;
 try{ (sp.roll||[]).forEach(q=>{
  if(q.atk){ a.hit=sc.atk; a.count=beams(sp,q,lv); } else if(q.save){ a.dc=[q.save,sc.dc]; a.half=!!q.half; }
  else if(q.dmg||q.heal||q.temp){ const key=q.dmg?"dmg":q.heal?"heal":"temp", d=scaleDice(sp,q,lv,key), n=q.count&&!a.count?beams(sp,q,lv):1, flat=(d.flat+(q.mod?sc.mod:0))*n; const t=d.groups.map(g=>g.n*n+"d"+g.s).join("+")+(flat?(flat>0?"+":"")+flat:""); if(key==="dmg") (a.dmg=a.dmg||[]).push([t,q.type||""]); else a[key]=t; }
 }); const nd=spellNeed(sp,lv); a.need=s.self?"":nd.t; a.max=nd.max; a.help=nd.side==="ally"; } finally{ CLV=keep; }
 if(fateNow(sp.n)&&!RAISES.includes(sp.n)){ delete a.dc; a.fate=sp.n; a.need="one"; a.conds=[]; a.conc=sp.conc; return a; }
 a.conds=a.dc?txtConds("be "+(spellCond(sp)||"")).slice(0,1):[]; a.conc=sp.conc; return a;
}

// ================= The panel under a selected row =================
function dmPanel(e,v){
 let h='<div class="dmpanel" id="dmPanel"><div class="row" style="gap:7px;flex-wrap:nowrap"><input class="in n" id="dpAmt" style="width:62px" type="number" inputmode="numeric" min="0" placeholder="HP" aria-label="Amount of damage or healing"><button class="btn sm red" id="dpDmg">Damage</button><button class="btn sm" id="dpHeal">Heal</button><span class="sp"></span><button class="btn sm" id="dpMore">Details</button></div>';
 if(v.pc){
  if(!PIL||PIL.eid!==e.id) return h+'<p class="sm mut">Loading\u2026</p></div>';
  if(PIL.remote) h+='<p class="sm" style="margin:8px 0 0">'+esc(v.n)+'\'s player isn\'t connected, so you\'re running the character. Slots, uses and HP go to their app when they\'re back.</p>';
  if(v.hp<=0){ const d=deathOf(v.death); return h+'<div class="downbox"><b>'+(v.dead?'Dead':d.s>=3?'Stable at 0 HP':'Down and dying')+'</b><p class="sm" style="margin:2px 0 8px">'+(v.dead?'Healing here brings '+esc(v.n)+' back.':'Death saves: '+d.s+' passed, '+d.f+' failed.')+'</p>'+(v.dead||d.s>=3?'':'<button class="btn sm pri" id="dpDS">Roll death save</button>')+(DB.dm.cur===e.id&&DB.dm.fight?'<button class="btn sm" id="dpNext" style="margin-left:6px">End turn</button>':'')+'</div></div>'; }
  return h+combatCard()+'</div>';
 }
 if(v.hp<=0) return h+dmDownBox(e,v)+'</div>';
 const L=monList(e,v), eco=ecoOf(e), sc=monSpells(v), m=v.m, multi=m&&(m.act||[]).find(a=>/^Multiattack/i.test(a.n)), hasLeg=L.some(q=>q.g==="Legendary actions");
 const pill=(k,l,t,u)=>'<button class="rsc'+(u?' used':'')+'" data-deco="'+k+'" aria-pressed="'+!!u+'"><b>'+l+'</b><small>'+t+'</small></button>';
 h+='<div class="rscs" style="margin-top:10px;grid-template-columns:repeat('+(hasLeg?4:3)+',minmax(0,1fr))">'+pill("a","Action",eco.a?'Used':'Ready',eco.a)+pill("b","Bonus",eco.b?'Used':'Ready',eco.b)+pill("r","Reaction",eco.r?'Used':'Ready',eco.r)+(hasLeg?pill("l","Legendary",Math.max(0,3-eco.l)+' of 3 left',eco.l>=3):'')+'</div>';
 if(v.conds.some(c=>INCAP.includes(c))) h+='<p class="sm warn" style="margin:4px 0">'+esc(v.conds.filter(c=>INCAP.includes(c)).join(", "))+': can\'t take actions or reactions.</p>';
 if((e.tags||[]).length) h+='<p class="sm" style="margin:4px 0"><b>'+esc(e.tags.join(", "))+'</b> until its next turn.</p>';
 if(e.conc) h+='<div class="row sm" style="margin:6px 0"><span class="sp">Concentrating on <b>'+esc(e.conc)+'</b></span>'+(e.concDC?'<button class="btn sm pri" id="dpCon">CON save, DC '+e.concDC+'</button>':'')+'<button class="btn sm" id="dpConX">End</button></div>';
 const btn=q=>{ const rc=(e.rch||{})[rechKey(q.a)], u=actUses(e,q), spent=rc||(u&&!u.left)||(q.cost&&eco.l+q.cost>3), tag=[q.cost?q.cost+(q.cost>1?' actions':' action'):'',q.a.rech?(rc?'Recharging':'Recharge '+q.a.rech):'',u?u.left+' of '+u.max+' left':''].filter(Boolean).join(" \u00b7 ");
  return '<button class="mact'+(spent?' off':'')+'" data-dmact="'+esc(q.key)+'"><b>'+esc(q.n)+'</b><small>'+esc(actSum(q.a)||"See text")+'</small>'+(tag?'<small class="'+(spent?'warn':'')+'">'+esc(tag)+'</small>':'')+'</button>'; };
 ["Actions","Bonus actions","Legendary actions","Reactions","Traits"].forEach(g=>{ const l=L.filter(q=>q.g===g); if(!l.length&&g!=="Actions") return;
  h+='<h3 class="acth">'+g+'</h3>'+(g==="Actions"&&multi?'<p class="sm" style="margin:0 0 8px"><b>Multiattack.</b> '+esc(multi.x)+'</p>':'')+'<div class="macts">'+l.map(btn).join("")+(g==="Actions"?'<button class="mact add" id="dpAdd"><b>Add an attack</b><small>Type its numbers</small></button>':'')+'</div>'; });
 if(sc){ h+='<h3 class="acth">Spells <span class="sm mut">DC '+sc.dc+' \u00b7 '+sg(sc.atk)+' to hit</span></h3>'; const by={}; sc.lists.forEach((s,i)=>{ const k=s.per?s.per+" a day each":s.lv?ord(s.lv)+" level":"At will"; (by[k]=by[k]||[]).push([s,i]); });
  h+=Object.entries(by).map(([k,l])=>{ const s0=l[0][0]; return '<p class="sm mut" style="margin:8px 0 4px">'+k+(s0.slots?' \u00b7 '+slLeft(e,s0)+' of '+s0.slots+' slot'+(s0.slots>1?'s':'')+' left':'')+'</p><div class="cond">'+l.map(([s,i])=>{ const left=s.per?s.per-((e.uses||{})["sp:"+s.n]||0):1; return '<button class="chip" data-dmact="sp:'+i+'"'+(left<1?' disabled':'')+'>'+esc(s.n)+(s.per?' ('+left+')':'')+'</button>'; }).join("")+'</div>'; }).join(""); }
 const lr=m&&(m.tr||[]).find(t=>/^Legendary Resistance/i.test(t.n)), rg=m&&(m.tr||[]).find(t=>/^Regeneration/i.test(t.n)), rgN=rg&&+((rg.x.match(/regains (\d+) hit points/i)||[])[1]);
 h+='<h3 class="acth">Other</h3><div class="cond">'+["Dash","Disengage","Dodge","Hide","Help"].map(x=>'<button class="chip" data-dstd="'+x+'">'+x+'</button>').join("")+'<button class="chip" data-dgr="Grappled">Grapple</button><button class="chip" data-dgr="Prone">Shove</button>'+(lr?'<button class="chip" id="dpLR"'+(((e.uses||{}).LR||0)>=3?' disabled':'')+'>Legendary Resistance ('+Math.max(0,3-((e.uses||{}).LR||0))+')</button>':'')+(rgN?'<button class="chip" id="dpReg">Regenerate '+rgN+'</button>':'')+'</div>';
 const tr=m&&(m.tr||[]).filter(t=>!/spellcasting/i.test(t.n)); if(tr&&tr.length) h+='<details><summary class="sm">Traits ('+tr.length+')</summary>'+tr.map(t=>'<p class="sm"><b>'+esc(t.n)+'.</b> '+esc(t.x)+'</p>').join("")+'</details>';
 h+='<div class="acts">'+(m?'<button class="btn sm" id="dpStat">Stat block</button>':'')+(DB.dm.cur===e.id&&DB.dm.fight?'<button class="btn sm pri" id="dpNext" style="margin-left:auto">End turn</button>':'')+'</div>';
 return h+'</div>';
}
// a monster at 0 HP: what goes off when it drops, and whether it's dead or only out cold
function dmDownBox(e,v){
 const t=dieTrait(e,v), f=t&&/^Undead Fortitude/i.test(t.n), k=t&&!f&&monList(e,v).find(q=>q.g==="Traits"&&q.a.n===t.n), dc=5+(e.lastHit||0);
 return '<div class="downbox"><b>'+(v.dead?'Dead':'Knocked out')+'</b>'+(t?'<p class="sm" style="margin:4px 0 8px"><b>'+esc(t.n)+'.</b> '+esc(t.x)+'</p><div class="acts" style="margin:0 0 8px">'+(f?'<button class="btn sm pri" id="dpFort" data-dc="'+dc+'">CON save, DC '+dc+'</button>':(k?'<button class="btn sm pri" data-dmact="'+esc(k.key)+'">'+esc(t.n)+'</button>':'')+'')+'<button class="btn sm" id="dpFortX">'+(f?'Radiant or a crit: no save':'Done with it')+'</button></div>':'<p class="sm" style="margin:2px 0 8px">Turns skip it. Healing brings it back.</p>')+
 '<div class="acts" style="margin:0"><button class="btn sm" id="dpZero">'+(v.dead?'Only knocked out':'It\'s dead')+'</button>'+(v.m?'<button class="btn sm" id="dpStat">Stat block</button>':'')+(DB.dm.cur===e.id&&DB.dm.fight?'<button class="btn sm pri" id="dpNext" style="margin-left:auto">End turn</button>':'')+'</div></div>';
}
function bindDmPanel(){
 const e=DMSEL&&dmEnt(DMSEL); if(!e||!$("dmPanel")) return; const v=dmView(e), id=e.id, root=$("dmPanel"), all=(q,f)=>root.querySelectorAll("["+q+"]").forEach(b=>b.onclick=()=>f(b.getAttribute(q)));
 const hp=(fn,msg)=>{ const a=Math.max(0,parseInt($("dpAmt").value,10)||0); if(!a) return toast("Type an amount first",false); $("dpAmt").blur(); dmAct(msg(a),()=>fn(e,a,msg(a))); };
 $("dpDmg").onclick=()=>hp(dmDamage,a=>v.n+" takes "+a+" damage"); $("dpHeal").onclick=()=>hp(dmHeal,a=>v.n+" heals "+a); $("dpMore").onclick=()=>openDMEntry(id);
 if(v.pc){ bindCombat(); if($("dpDS")) $("dpDS").onclick=deathSave; if($("dpNext")) $("dpNext").onclick=dmNextTurn; return; }
 const q=(i,f)=>{ if($(i)) $(i).onclick=f; };
 all("data-deco",k=>dmAct("",()=>{ const c=ecoOf(e); c[k]=k==="l"?(c.l>=3?0:c.l+1):c[k]?0:1; e.eco=c; }));
 all("data-dmact",k=>runAct(id,k)); all("data-dstd",x=>dmStd(id,x)); all("data-dgr",c=>dmGrapple(id,c));
 q("dpAdd",()=>openOwnAct(id)); q("dpStat",()=>openMonster(v.m.n,{m:v.m,back:closeSheet})); q("dpNext",dmNextTurn);
 q("dpZero",()=>dmZero(e,v.dead?"fall":"die")); q("dpFortX",()=>dmAct("",()=>{ e.fort=1; }));
 q("dpFort",()=>{ const dc=+$("dpFort").dataset.dc, r=rnd(20)+(+v.sv.CON||0), ok=r>=dc; dmAct(v.n+" rolls "+r+" vs DC "+dc+(ok?": it stays up with 1 HP":": it stays dead"),()=>{ e.fort=1; if(ok) dmHeal(e,1); }); });
 q("dpConX",()=>dmAct(v.n+" stops concentrating",()=>{ delete e.conc; delete e.concDC; }));
 q("dpCon",()=>{ const b=+(v.sv.CON||0), r=rnd(20), ok=r+b>=e.concDC; dmAct(v.n+" rolls "+(r+b)+(ok?" and keeps ":" and loses ")+e.conc,()=>{ delete e.concDC; if(!ok) delete e.conc; }); });
 q("dpLR",()=>dmAct(v.n+" uses Legendary Resistance: the save succeeds",()=>{ e.uses=Object.assign({},e.uses); e.uses.LR=(e.uses.LR||0)+1; }));
 q("dpReg",()=>{ const n=+$("dpReg").textContent.match(/\d+/)[0]; dmAct(v.n+" regenerates "+n,()=>dmHeal(e,n)); });
}

// ================= Using a monster's action =================
let MA=null;
function actOf(e,v,key){
 if(key.startsWith("sp:")){ const sc=monSpells(v), s=sc&&sc.lists[+key.slice(3)]; if(!s) return null; return {key,g:"Spells",n:s.n,sc,s}; }
 return monList(e,v).find(q=>q.key===key)||null;
}
function maAct(e,v,q){ return q.s?spellAct(v,q.sc,q.s,MA.lv||(q.s.sp?q.s.sp.l:0)):q.a; }
const needOf=a=>a.need!=null?a.need:a.hit!=null?(a.count>1?"many":"one"):a.dc?"many":(a.dmg||[]).length||a.heal?"one":"";
const dmInfo=id=>{ const x=dmEnt(id), t=x&&dmView(x); return t?"AC "+t.ac+" \u00b7 "+t.hp+" HP":""; };
function dmPick(e,o,fn){
 const enc=encSnapshot(); if(!enc.list.some(x=>x.id!==e.id)) return fn([]);
 pickTarget(Object.assign({enc,mine:enc.list.find(x=>x.id===e.id)||{id:e.id,side:e.side||"foe"},sel:e.tgt&&!o.side?[e.tgt]:[],info:dmInfo},o),ids=>{ if(ids.length&&!o.side) e.tgt=ids[0]; fn(ids); });
}
function runAct(eid,key){
 const e=dmEnt(eid), v=e&&dmView(e), q=v&&actOf(e,v,key); if(!q) return;
 MA={eid,key,adv:0,tg:[],res:null,spent:false,lv:q.s&&q.s.lv?q.s.lv:q.s&&q.s.sp?q.s.sp.l:0};
 const a=maAct(e,v,q), nd=needOf(a); if(!nd){ drawAct(); return; }
 const me=MA; dmPick(e,{title:q.n+": choose "+(nd==="many"?"targets":"a target"),many:nd==="many",max:a.max||(a.hit!=null&&a.count>1?a.count:0),side:a.help||a.heal?"ally":undefined,self:!!(a.help||a.heal),back:closeSheet},ids=>{ MA=me; MA.tg=ids; drawAct(); });
}
const openMonAction=(eid,k,i)=>runAct(eid,k+":"+i);
// advantage and disadvantage that conditions give, as a starting point the DM can change
function advHint(e,v,a){
 const t=MA.tg.length&&dmEnt(MA.tg[0]); let ad=[], di=[]; const ranged=/^\s*Ranged/i.test(a.x||"")||(a.spell&&/ft|feet/.test((a.spell.sp||{}).r||""));
 v.conds.forEach(c=>{ if(["Blinded","Frightened","Poisoned","Prone","Restrained"].includes(c)) di.push(v.n+" is "+c.toLowerCase()); if(c==="Invisible") ad.push(v.n+" is invisible"); });
 if(t){ const tv=dmView(t); tv.conds.forEach(c=>{ if(["Blinded","Paralyzed","Petrified","Restrained","Stunned","Unconscious"].includes(c)) ad.push(tv.n+" is "+c.toLowerCase()); if(c==="Prone") (ranged?di:ad).push(tv.n+" is prone"); if(c==="Invisible") di.push(tv.n+" is invisible"); }); if((t.tags||[]).includes("Dodging")) di.push(tv.n+" is dodging"); }
 return {v:ad.length&&!di.length?1:di.length&&!ad.length?-1:0,why:[...ad,...di].join("; ")};
}
function drawAct(){
 const e=dmEnt(MA.eid), v=e&&dmView(e), q=v&&actOf(e,v,MA.key); if(!q) return closeSheet(); const a=maAct(e,v,q), nd=needOf(a), u=q.a?actUses(e,q):null, rc=q.a&&(e.rch||{})[rechKey(q.a)], eco=ecoOf(e);
 const hint=a.hit!=null?advHint(e,v,a):{v:0,why:""}; if(!MA.advSet) MA.adv=hint.v;
 let h='<div class="row"><h2 class="sp">'+esc(v.n)+': '+esc(q.n)+'</h2><span class="tag">'+esc(q.g.replace(/s$/,""))+'</span></div><p class="sm" style="margin:6px 0">'+esc(a.x||autoDesc(a))+'</p>';
 if(q.s&&q.s.lv&&!MA.spent){ const o=[...new Set(q.sc.lists.filter(s=>s.slots&&s.lv>=q.s.lv).map(s=>s.lv))].map(l=>{ const s=q.sc.lists.find(z=>z.slots&&z.lv===l); return [l,slLeft(e,s)]; }); h+='<div class="lvpick">'+o.map(([l,n])=>'<button data-mlv="'+l+'" class="'+(MA.lv===l?'on':'')+'"'+(n<1?' disabled':'')+'>'+ord(l)+' ('+n+')</button>').join("")+'</div>'; }
 if(nd) h+='<p class="sm"><b>Target'+(MA.tg.length>1?'s':'')+':</b> '+(MA.tg.map(id=>dmEnt(id)).filter(Boolean).map(t=>{ const x=dmView(t); return esc(x.n)+(a.hit!=null?' (AC '+x.ac+')':''); }).join(", ")||'none')+' <button class="btn sm" id="maTg" style="margin-left:6px">Change</button></p>';
 if(a.hit!=null&&!MA.res) h+='<div class="seg" id="maAdv">'+[[-1,"Disadvantage"],[0,"Normal"],[1,"Advantage"]].map(([k,l])=>'<button data-v="'+k+'" class="'+(MA.adv===k?'on':'')+'">'+l+'</button>').join("")+'</div>'+(hint.why?'<p class="sm mut" style="margin:4px 0 0">'+esc(hint.why)+'.</p>':'');
 const w=[]; if(!MA.spent){ if(rc) w.push("Still recharging. It rolls a d6 at the start of its turn."); if(u&&!u.left) w.push("No uses left today."); if(q.g==="Actions"&&eco.a) w.push("Its action is already marked used (fine for Multiattack)."); if(q.g==="Bonus actions"&&eco.b) w.push("Its bonus action is used."); if(q.g==="Reactions"&&eco.r) w.push("Its reaction is used."); if(q.cost&&eco.l+q.cost>3) w.push("Not enough legendary actions left this round."); if(q.s&&q.s.slots&&!q.sc.lists.some(s=>s.slots&&s.lv===MA.lv&&slLeft(e,s)>0)) w.push("No slot left at that level."); }
 if(w.length&&!MA.res) h+='<p class="sm warn">'+esc(w.join(" "))+'</p>';
 if(MA.res) h+=resHTML(e,v,a);
 const rolls=a.hit!=null||a.dc||(a.dmg||[]).length||a.heal||a.temp, go=a.hit!=null?'Roll '+(a.count>1?a.count+' attacks':'attack'):a.dc?((a.dmg||[]).length?'Roll saves and damage':'Roll saves'):rolls?'Roll it':'Use it';
 h+='<div class="acts">'+(MA.res?'':'<button class="btn" id="maX">Back</button><button class="btn pri" id="maGo" style="flex:1">'+go+'</button>')+(MA.res&&(MA.res.done||!MA.res.rows.length)?'<button class="btn" id="maAgain">Again</button>'+(nd?'<button class="btn" id="maOther">New target</button>':'')+'<button class="btn pri" id="maX" style="margin-left:auto">Done</button>':'')+'</div>';
 openSheet(h);
 const re=()=>reopen(drawAct), me=MA, Q=(i,f)=>{ if($(i)) $(i).onclick=f; };
 document.querySelectorAll("[data-mlv]").forEach(b=>b.onclick=()=>{ MA.lv=+b.dataset.mlv; re(); });
 document.querySelectorAll("#maAdv button").forEach(b=>b.onclick=()=>{ MA.adv=+b.dataset.v; MA.advSet=true; re(); });
 const pick=()=>dmPick(e,{title:q.n+": choose "+(nd==="many"?"targets":"a target"),many:nd==="many",max:a.max||(a.hit!=null&&a.count>1?a.count:0),sel:MA.tg,side:a.help||a.heal?"ally":undefined,self:!!(a.help||a.heal),back:()=>{ MA=me; drawAct(); }},ids=>{ MA=me; MA.tg=ids; MA.res=null; MA.advSet=false; drawAct(); });
 Q("maTg",pick); Q("maOther",pick); Q("maX",()=>{ MA=null; closeSheet(); }); Q("maAgain",()=>{ MA.res=null; MA.advSet=false; re(); }); Q("maGo",()=>goAct(e,v,q,a));
 bindRes(e,v,a);
}
function goAct(e,v,q,a){
 const rows=resolveAct(v,a); MA.res={rows,done:false};
 const names=MA.tg.map(id=>dmEnt(id)).filter(Boolean).map(t=>dmView(t).n).join(", "), quiet=a.hit!=null||rows.length||(a.fate&&MA.tg.length);
 dmAct(quiet?"":v.n+" uses "+q.n+(names?" on "+names:""),()=>{ if(MA.spent) return; MA.spent=true; const c=ecoOf(e);
  if(q.g==="Actions"||q.s) { if(q.s&&/bonus/i.test((q.s.sp||{}).t||"")) c.b=1; else if(q.s&&/reaction/i.test((q.s.sp||{}).t||"")) c.r=1; else c.a=1; } else if(q.g==="Bonus actions") c.b=1; else if(q.g==="Reactions") c.r=1; else if(q.cost) c.l=Math.min(3,c.l+q.cost); e.eco=c;
  if(a.rech&&!q.s){ e.rch=Object.assign({},e.rch); e.rch[rechKey(q.a)]=parseInt(a.rech,10)||6; }
  if((q.a&&q.a.per)||(q.s&&q.s.per)){ const k=q.s?"sp:"+q.s.n:q.n; e.uses=Object.assign({},e.uses); e.uses[k]=(e.uses[k]||0)+1; }
  if(q.s&&q.s.lv){ e.sl=[...(e.sl||[])]; while(e.sl.length<10) e.sl.push(0); e.sl[MA.lv]++; }
  if(a.conc){ e.conc=q.n; delete e.concDC; }
 });
 if(a.fate&&MA.tg.length){ const ids=MA.tg; MA=null; closeSheet(); dmFate(ids,a.fate,v.n); return; }
 if(!quiet){ MA=null; return closeSheet(); }
 reopen(drawAct);
}
// roll everything; rows are what the DM can adjust before applying
function resolveAct(v,a){
 const tg=MA.tg.map(id=>dmEnt(id)).filter(Boolean), rows=[], base=a.dmg||[], pt=d=>dmgTxt(d);
 if(a.hit!=null){
  const s=txtSave(a.x)&&!a.spell?txtSave(a.x):null, extra=s?s.dmg:[]; // damage that hangs on a save isn't part of the hit
  const main=base.filter(([d,t])=>!extra.some(([d2,t2])=>d===d2&&t===t2)), conds=a.spell?[]:txtConds(a.x);
  const n=Math.max(1,a.count||1);
  for(let k=0;k<n;k++){ const t=tg.length?tg[k%tg.length]:null, tv=t&&dmView(t), r1=rnd(20), r2=rnd(20), d20=MA.adv>0?Math.max(r1,r2):MA.adv<0?Math.min(r1,r2):r1, tot=d20+a.hit, melee=!/^\s*Ranged/i.test(a.x||"")&&!a.spell;
   const auto=melee&&tv&&tv.conds.some(c=>c==="Paralyzed"||c==="Unconscious"), hit=d20===20||(d20!==1&&(!tv||tot>=(+tv.ac||0))), crit=d20===20||(hit&&auto), d=hit&&main.length?dmgRollAll({dmg:main},crit):null;
   const row={id:t&&t.id,n:tv?tv.n:"No target",ok:hit,txt:'<b class="'+(hit?'good':'bad')+'">'+(crit?'Critical hit':hit?'Hit':'Miss')+'</b> \u00b7 '+tot+(tv?' vs AC '+tv.ac:'')+' <span class="mut">(d20 '+(MA.adv?r1+', '+r2:d20)+' '+sg(a.hit)+')</span>',amt:d?d.total:0,parts:d?pt(d):"",conds:[],pick:[],word:crit?"crits":"hits"};
   if(hit&&s){ const b=tv?+(tv.sv[s.dc[0]]||0):0, r=rnd(20)+b, ok=r>=s.dc[1], x=s.dmg.length?dmgRollAll({dmg:s.dmg},false):null; const add=x?(ok?(s.half?Math.floor(x.total/2):0):x.total):0;
    row.txt+='<br>DC '+s.dc[1]+' '+s.dc[0]+' save: '+r+' <b class="'+(ok?'':'bad')+'">'+(ok?'saved':'failed')+'</b>'; if(add){ row.amt+=add; row.parts+=(row.parts?" + ":"")+add+" "+s.dmg[0][1]; } row.conds=conds; row.pick=ok?[]:[...conds]; }
   else if(hit&&conds.length){ row.conds=conds; row.pick=[...conds]; }
   rows.push(row); }
 } else {
  const kind=a.heal?"heal":a.temp?"temp":"dmg", d=a.heal||a.temp?dmgRollAll({dmg:[[a.heal||a.temp,""]]},false):base.length?dmgRollAll(a,false):null, conds=a.conds||(a.spell?[]:txtConds(a.x));
  tg.forEach(t=>{ const tv=dmView(t); let ok=false, txt="", amt=d?d.total:0;
   if(a.dc){ const b=+(tv.sv[a.dc[0]]||0), auto=["STR","DEX"].includes(a.dc[0])&&tv.conds.some(c=>["Paralyzed","Stunned","Unconscious","Petrified"].includes(c)), r=rnd(20)+b; ok=!auto&&r>=a.dc[1]; if(ok&&d) amt=a.half?Math.floor(d.total/2):0; txt=a.dc[0]+' save '+(auto?'fails automatically ':r+' ')+'vs DC '+a.dc[1]+': <b class="'+(ok?'':'bad')+'">'+(ok?'saved':'failed')+'</b>'; }
   rows.push({id:t.id,n:tv.n,ok:!ok,txt,amt,kind,parts:d?pt(d):"",conds:a.dc||conds.length?conds:[],pick:a.dc&&!ok?[...conds]:[],word:"hits"}); });
  if(!tg.length&&d) rows.push({id:null,n:kind==="heal"?"Healing":"Damage",ok:true,txt:"",amt:d.total,kind,parts:pt(d),conds:[],pick:[]});
 }
 return rows;
}
function resHTML(e,v,a){
 const R=MA.res; return '<div class="gain">'+R.rows.map((r,i)=>'<div class="rvt"><div class="row"><span class="sp"><b>'+esc(r.n)+'</b><br><span class="sm">'+r.txt+'</span></span>'+(r.amt||r.parts?(R.done||!r.id?'<b style="font-size:22px">'+r.amt+'</b>':'<input class="in n" type="number" inputmode="numeric" min="0" data-ram="'+i+'" value="'+r.amt+'" aria-label="Amount for '+esc(r.n)+'"><button class="btn sm" data-rhf="'+i+'" aria-label="Halve it">\u00bd</button>'):'')+'</div>'+(r.parts?'<p class="sm mut" style="margin:4px 0 0">'+r.parts+'</p>':'')+(r.id&&r.conds.length?'<div class="cond" style="margin-top:6px">'+r.conds.map(c=>'<button class="chip'+(r.pick.includes(c)?' on':'')+'" data-rcd="'+i+':'+c+'"'+(R.done?' disabled':'')+'>'+c+'</button>').join("")+'</div>':'')+'</div>').join("")+
 (R.done?'<p class="sm good" style="margin:8px 0 0"><b>'+esc(R.done)+'</b></p>':resAny()?'<button class="btn red" id="maApply" style="width:100%;margin-top:6px">Apply</button><button class="btn sm" id="maSkip" style="width:100%;margin-top:6px">Don\'t apply</button>':'')+'</div>';
}
const resAny=()=>MA.res.rows.some(r=>r.id&&(r.amt>0||r.pick.length));
function bindRes(e,v,a){
 if(!MA||!MA.res) return; const R=MA.res; if(!R.done&&!resAny()&&R.rows.length){ R.done=R.rows.every(r=>!r.id)?"Rolled with no target":"Nothing to apply"; return drawAct(); }
 document.querySelectorAll("[data-ram]").forEach(x=>x.onchange=()=>{ R.rows[+x.dataset.ram].amt=Math.max(0,Math.min(999,parseInt(x.value,10)||0)); });
 document.querySelectorAll("[data-rhf]").forEach(b=>b.onclick=()=>{ const r=R.rows[+b.dataset.rhf]; r.amt=Math.floor(r.amt/2); reopen(drawAct); });
 document.querySelectorAll("[data-rcd]").forEach(b=>b.onclick=()=>{ const [i,c]=b.dataset.rcd.split(":"), r=R.rows[+i], j=r.pick.indexOf(c); if(j>=0) r.pick.splice(j,1); else r.pick.push(c); reopen(drawAct); });
 if($("maSkip")) $("maSkip").onclick=()=>{ R.done="Not applied"; reopen(drawAct); };
 if($("maApply")) $("maApply").onclick=()=>{ const nm=cleanName(a.n), msgs=[], jobs=[];
  R.rows.forEach(r=>{ const t=r.id&&dmEnt(r.id); if(!t) return; const c=r.pick.filter(x=>!dmView(t).conds.includes(x));
   if(r.amt>0){ const m=r.kind==="heal"?v.n+" heals "+r.n+" for "+r.amt:r.kind==="temp"?v.n+" gives "+r.n+" "+r.amt+" temporary HP":v.n+(a.hit!=null?" "+r.word+" "+r.n+" with "+nm:"'s "+nm+" hits "+r.n)+" for "+r.amt; msgs.push(m); jobs.push(()=>r.kind==="heal"?dmHeal(t,r.amt,m):r.kind==="temp"?dmChange(t,o=>{ o.temp=Math.max(o.temp,r.amt); },m,{k:"temp",amt:r.amt}):dmDamage(t,r.amt,m,{crit:r.word==="crits",fin:nm==="Disintegrate"})); }
   c.forEach(x=>{ const m=r.n+" is "+x.toLowerCase()+" ("+v.n+")"; msgs.push(m); jobs.push(()=>dmChange(t,o=>{ if(!o.conds.includes(x)) o.conds.push(x); },m,{k:"cond",c:x,on:true})); }); });
  R.done="Applied: "+R.rows.filter(r=>r.id&&(r.amt||r.pick.length)).map(r=>r.n+(r.amt?" "+r.amt:"")+(r.pick.length?" "+r.pick.join(", ").toLowerCase():"")).join("; "); dmAct(msgs.join(" \u00b7 "),()=>jobs.forEach(f=>f())); reopen(drawAct); };
}
// ----- standard actions, grapple and shove, and attacks typed in by hand -----
function dmStd(eid,x){
 const e=dmEnt(eid), v=dmView(e), go2=ids=>{ closeSheet(); const t=ids[0]&&dmEnt(ids[0]); let extra=""; if(x==="Hide"){ const r=rnd(20)+skillMod(e,v,"Stealth"); extra=": Stealth "+r; }
  dmAct(v.n+" uses "+x+(t?" for "+dmView(t).n:"")+extra,()=>{ const c=ecoOf(e); c.a=1; e.eco=c; if(x==="Dodge") e.tags=[...new Set([...(e.tags||[]),"Dodging"])]; if(x==="Disengage") e.tags=[...new Set([...(e.tags||[]),"Disengaged"])]; }); };
 if(x==="Help") return dmPick(e,{title:"Help: choose an ally",side:"ally",back:closeSheet},go2); go2([]);
}
// a skill bonus for anyone in the encounter: stat block, or the character's sheet
function skillMod(e,v,sk){
 const ab=(SKILLS.find(s=>s[0]===sk)||[0,"DEX"])[1];
 if(v.m){ const q=String(v.m.sk||"").match(new RegExp(sk+"\\s*([+-]\\d+)","i")); return q?+q[1]:mod(v.m.ab[AB.indexOf(ab)]); }
 const c=v.kind==="local"?v.c:v.kind==="remote"&&REMOTE[e.rc]&&REMOTE[e.rc].sheet?fixChar(clone(REMOTE[e.rc].sheet)):null; if(!c||!dataReady) return +(v.sv||{})[ab]||0;
 const kS=S,kD=_D,kK=_Dkey; try{ S=c; _D=null; return D().skill(sk); }catch(err){ return 0; }finally{ S=kS; _D=kD; _Dkey=kK; }
}
const defendMod=e=>{ const v=dmView(e); return Math.max(skillMod(e,v,"Athletics"),skillMod(e,v,"Acrobatics")); };
function dmGrapple(eid,cond){
 const e=dmEnt(eid), v=dmView(e), what=cond==="Prone"?"Shove":"Grapple";
 dmPick(e,{title:what+": choose a target",back:closeSheet},ids=>{ const t=dmEnt(ids[0]); if(!t) return closeSheet(); const tv=dmView(t), r=rnd(20)+skillMod(e,v,"Athletics"), d=rnd(20)+defendMod(t), win=r>d;
  dmAct("",()=>{ const c=ecoOf(e); c.a=1; e.eco=c; });
  openSheet('<h2>'+what+' '+esc(tv.n)+'</h2><p class="desc">'+esc(v.n)+' rolls Athletics <b>'+r+'</b>. '+esc(tv.n)+' rolls <b>'+d+'</b>. <b class="'+(win?'good':'bad')+'">'+(win?'It works.':'It fails.')+'</b></p>'+(tv.pc?'<p class="sm mut">If the player would rather roll their own, go by that instead.</p>':'')+'<div class="acts"><button class="btn'+(win?' pri':'')+'" id="dgOk">'+(cond==="Prone"?'Knock prone':'Apply Grappled')+'</button><button class="btn" id="dgX" style="margin-left:auto">Done</button></div>');
  $("dgX").onclick=closeSheet; $("dgOk").onclick=()=>{ const m=tv.n+" is "+cond.toLowerCase()+" ("+v.n+")"; dmAct(m,()=>dmChange(t,o=>{ if(!o.conds.includes(cond)) o.conds.push(cond); },m,{k:"cond",c:cond,on:true})); closeSheet(); }; });
}
function openOwnAct(eid){
 const e=dmEnt(eid), v=dmView(e), f=(id,l,ph,n)=>'<label class="fld"><span>'+l+'</span><input class="in" id="'+id+'"'+(n?' type="number" inputmode="numeric"':'')+' placeholder="'+ph+'"></label>';
 openSheet('<h2>Add an attack for '+esc(v.n)+'</h2>'+f("oaN","Name","Rusty cleaver")+'<div class="f2">'+f("oaH","To hit (attacks)","+5",1)+f("oaD","Damage","2d6+3")+'</div><div class="f2"><label class="fld"><span>Damage type</span><select class="in" id="oaT"><option value=""></option>'+DTYPES.map(t=>'<option>'+t+'</option>').join("")+'</select></label><div class="f2">'+f("oaDC","Save DC","13",1)+'<label class="fld"><span>Save</span><select class="in" id="oaA">'+AB.map(a=>'<option>'+a+'</option>').join("")+'</select></label></div></div><p class="sm mut">Fill in To hit for an attack, or Save DC for something they save against (half damage on a success). It stays with this creature until the encounter is cleared.</p>'+((e.acts||[]).length?'<div class="cond">'+e.acts.map((a,i)=>'<button class="chip" data-oax="'+i+'">Remove '+esc(a.n)+'</button>').join("")+'</div>':'')+'<div class="grid g2" style="margin-top:10px"><button class="btn" id="oaNo">Cancel</button><button class="btn pri" id="oaGo">Add</button></div>');
 $("oaNo").onclick=closeSheet; document.querySelectorAll("[data-oax]").forEach(b=>b.onclick=()=>{ dmAct("Removed",()=>{ e.acts=e.acts.filter((_,i)=>i!==+b.dataset.oax); }); closeSheet(); });
 $("oaGo").onclick=()=>{ const hit=parseInt($("oaH").value,10), dc=parseInt($("oaDC").value,10), d=$("oaD").value.replace(/\s/g,""); if(!Number.isFinite(hit)&&!dc) return toast("Give it a to-hit bonus or a save DC",false); if(d&&!/^\d*d?\d+([+-]\d*d?\d+)*$/i.test(d)) return toast("Write damage like 2d6+3",false);
  const a={n:$("oaN").value.trim()||"Attack",x:""}; if(Number.isFinite(hit)) a.hit=hit; else { a.dc=[$("oaA").value,dc]; a.half=1; } if(d) a.dmg=[[d,$("oaT").value]]; dmAct("Added "+a.n,()=>{ e.acts=[...(e.acts||[]),a]; }); closeSheet(); };
}

// ================= Random monsters =================
// Rolled for this encounter only: the stat block sits on the encounter entry, not in anyone's lists.
const TWISTS=[
 {n:"Frostbound",el:"cold"},{n:"Emberheart",el:"fire"},{n:"Stormtouched",el:"lightning"},{n:"Venomous",el:"poison"},{n:"Gravetouched",el:"necrotic"},{n:"Mindwarped",el:"psychic"},
 {n:"Hulking",f:m=>{ grow(m,0,4); hpX(m,1.4); },x:"Unusually large and strong."},{n:"Ironhide",f:m=>{ m.ac+=2; m.acn="thickened hide"; hpX(m,1.15); },x:"Its hide turns blades: +2 AC."},
 {n:"Fleet",f:m=>{ grow(m,1,4); m.sp=m.sp.replace(/\d+/,n=>+n+20); m.bon=[...(m.bon||[]),{n:"Dart Away",x:"It takes the Dash or Disengage action."}]; },x:"Faster than it should be, and hard to pin down."},
 {n:"Regenerating",f:(m,c)=>{ const k=Math.max(3,Math.round(c*1.5)); m.tr=[...(m.tr||[]),{n:"Regeneration",x:"It regains "+k+" hit points at the start of its turn if it has at least 1 hit point."}]; }},
 {n:"Bloodfrenzied",f:m=>{ (m.act||[]).forEach(a=>{ if(a.hit!=null) a.hit+=1; if(a.dmg&&a.dmg[0]) a.dmg[0][0]=plus(a.dmg[0][0],2); }); m.tr=[...(m.tr||[]),{n:"Blood Frenzy",x:"It has advantage on melee attack rolls against any creature that doesn't have all its hit points."}]; }},
 {n:"Dreadful",f:(m,c)=>{ const dc=8+(m.pb||2)+Math.max(1,mod(m.ab[5]),mod(m.ab[0])-1); m.act=[...(m.act||[]),{n:"Dread Howl",x:"Each creature of its choice within 30 feet that can hear it must succeed on a DC "+dc+" Wisdom saving throw or become frightened until the end of its next turn.",dc:["WIS",dc],rech:"5-6"}]; }}];
const plus=(d,n)=>{ const p=parseDice(d), t=p.mod+n; return p.groups.map(g=>g.n+"d"+g.s).join("+")+(t?(t>0?"+":"")+t:""); };
const grow=(m,i,n)=>{ const b=mod(m.ab[i]); m.ab[i]=Math.min(30,m.ab[i]+n); const k=mod(m.ab[i])-b; (m.act||[]).forEach(a=>{ if(a.hit!=null){ a.hit+=k; if(a.dmg&&a.dmg[0]) a.dmg[0][0]=plus(a.dmg[0][0],k); a.x=""; } }); };
const hpX=(m,x)=>{ m.hp=Math.max(1,Math.round(m.hp*x)); m.hd=""; };
const pickOf=a=>a[Math.floor(Math.random()*a.length)];
function twistMon(src){
 const m=clone(src), t=pickOf(TWISTS), c=crNum(m.cr); delete m.srd; delete m.src;
 // attack text is rebuilt from the numbers, keeping anything it does beyond damage
 (m.act||[]).forEach(a=>{ if(a.hit!=null) a.rider=(a.x||"").split(/damage\.\s*/)[1]||(/saving throw|grappled|restrained/i.test(a.x)?(a.x.split(/, and /)[1]||""):""); });
 if(t.el){ const die=(c<1?"1d4":c<5?"1d6":c<11?"2d6":"3d6"); let n=0; (m.act||[]).forEach(a=>{ if(a.hit!=null&&(a.dmg||[]).length&&n<3){ a.dmg=[...a.dmg,[die,t.el]]; n++; } }); m.res=[m.res,t.el].filter(Boolean).join(", "); m.tr=[...(m.tr||[]),{n:t.n,x:"Its attacks deal an extra "+die+" "+t.el+" damage, and it resists "+t.el+" damage."}]; hpX(m,1.1); }
 else { t.f(m,c); if(t.x) m.tr=[...(m.tr||[]),{n:t.n,x:t.x}]; }
 (m.act||[]).forEach(a=>{ if(a.hit!=null){ const r=/^\s*Ranged/i.test(a.x||""); a.x=(r?"Ranged ":"")+autoDesc(Object.assign({},a,{x:""}))+(a.rider?" "+cap(a.rider):""); } delete a.rider; });
 m.n=t.n+" "+src.n; m.base=src.n; m.custom=1; return m;
}
// XP a party of these levels can take on, per character level: easy, medium, hard, deadly
const XP_LV=[[25,50,75,100],[50,100,150,200],[75,150,225,400],[125,250,375,500],[250,500,750,1100],[300,600,900,1400],[350,750,1100,1700],[450,900,1400,2100],[550,1100,1600,2400],[600,1200,1900,2800],[800,1600,2400,3600],[1000,2000,3000,4500],[1100,2200,3400,5100],[1250,2500,3800,5700],[1400,2800,4300,6400],[1600,3200,4800,7200],[2000,3900,5900,8800],[2100,4200,6300,9500],[2400,4900,7300,10900],[2800,5700,8500,12700]];
const DIFF=["Easy","Medium","Hard","Deadly"], xpMul=n=>n<2?1:n<3?1.5:n<7?2:n<11?2.5:n<15?3:4;
function partyLevels(){ return DB.dm.list.filter(e=>dmTeam(e.side||"foe")&&(e.cid||e.rc)).map(e=>{ const v=dmView(e), c=v.c||(REMOTE[e.rc]&&REMOTE[e.rc].sheet); return c?(c.classes||[]).reduce((a,x)=>a+(+x.lvl||0),0):0; }).filter(Boolean); }
let RM={mode:"party",diff:1,n:4,lv:3,type:"",lo:"0",hi:"3",ct:1,twist:"some",list:null};
const monTypes=()=>[...new Set(MONS.map(m=>m.type.split(/[ (]/)[0]))].filter(t=>t!=="swarm").sort();
function rollMons(){
 const ok=m=>(!RM.type||m.type.split(/[ (]/)[0]===RM.type)&&!/swarm/i.test(m.type)&&(m.act||[]).some(a=>a.hit!=null||a.dc), pool=MONS.filter(ok), tw=m=>RM.twist==="all"||(RM.twist==="some"&&Math.random()<0.4)?twistMon(m):m;
 if(RM.mode==="cr"){ const lo=crNum(RM.lo), hi=Math.max(lo,crNum(RM.hi)), p=pool.filter(m=>crNum(m.cr)>=lo&&crNum(m.cr)<=hi); RM.list=p.length?Array.from({length:RM.ct},()=>({m:tw(pickOf(p)),q:1})):[]; return; }
 const lv=partyLevels(), L=lv.length?lv:Array(RM.n).fill(RM.lv), bud=L.reduce((a,l)=>a+XP_LV[Math.min(20,Math.max(1,l))-1][RM.diff],0), top=Math.max(...L);
 let best=null; for(let k=0;k<400;k++){ const kinds=1+rnd(2)%2, out=[]; let total=0,cnt=0; const want=1+rnd(Math.max(2,Math.min(8,L.length+3)));
  for(let j=0;j<kinds;j++){ const m=pickOf(pool); if(!m||crNum(m.cr)>top+(RM.diff>2?2:1)) continue; const q=Math.max(1,Math.round(want/kinds)); out.push({m,q}); total+=(m.xp||10)*q; cnt+=q; }
  if(!cnt) continue; const adj=total*xpMul(cnt), off=Math.abs(adj-bud)/bud+(adj>bud*1.15?0.5:0); if(!best||off<best.off) best={off,out,adj}; if(off<0.08) break; }
 RM.list=best?best.out.map(o=>({m:tw(o.m),q:o.q})):[]; RM.note=best?"About "+Math.round(best.adj).toLocaleString()+" XP of difficulty for a "+DIFF[RM.diff].toLowerCase()+" budget of "+bud.toLocaleString()+" ("+L.length+" character"+(L.length>1?"s":"")+", level "+(Math.min(...L)===top?top:Math.min(...L)+"\u2013"+top)+")":"";
}
function openRandomMons(){
 if(!MONS){ loadMons(); return toast("Still loading the monsters. Try again in a moment.",false); } if(!MONS.length) return toast("The monster list couldn't load",false);
 const lv=partyLevels(), seg=(id,o,cur)=>'<div class="seg" id="'+id+'" style="margin:4px 0 8px;display:flex;flex-wrap:wrap">'+o.map(([k,l])=>'<button data-v="'+k+'" class="'+(String(cur)===String(k)?'on':'')+'">'+l+'</button>').join("")+'</div>', num=(id,l,v,mx)=>'<label class="fld"><span>'+l+'</span><input class="in" id="'+id+'" type="number" inputmode="numeric" min="1" max="'+mx+'" value="'+v+'"></label>', crs=(id,l,v)=>'<label class="fld"><span>'+l+'</span><select class="in" id="'+id+'">'+CRS.map(c=>'<option'+(v===c?' selected':'')+'>'+c+'</option>').join("")+'</select></label>';
 let h='<h2>Random monsters</h2><p class="sm mut">For this fight only. They get turns, attacks and spells you run from the Encounter, and they\'re gone when you clear them.</p>'+seg("rmMode",[["party","Match the party"],["cr","Pick by CR"]],RM.mode);
 if(RM.mode==="party") h+=seg("rmDiff",DIFF.map((d,i)=>[i,d]),RM.diff)+(lv.length?'<p class="sm">Uses the '+lv.length+' character'+(lv.length>1?'s':'')+' in the encounter (level '+lv.join(", ")+').</p>':'<div class="f2">'+num("rmN","Characters",RM.n,10)+num("rmLv","Their level",RM.lv,20)+'</div>');
 else h+='<div class="f3">'+crs("rmLo","Lowest CR",RM.lo)+crs("rmHi","Highest CR",RM.hi)+num("rmCt","How many",RM.ct,12)+'</div>';
 h+='<div class="f2"><label class="fld"><span>Type</span><select class="in" id="rmType"><option value="">Any type</option>'+monTypes().map(t=>'<option'+(RM.type===t?' selected':'')+' value="'+t+'">'+cap(t)+'</option>').join("")+'</select></label><label class="fld"><span>Twists</span><select class="in" id="rmTw">'+[["some","Some of them"],["all","All of them"],["none","None, by the book"]].map(([k,l])=>'<option value="'+k+'"'+(RM.twist===k?' selected':'')+'>'+l+'</option>').join("")+'</select></label></div><p class="sm mut" style="margin:0">A twist changes a monster a little: frost in its blows, a thicker hide, a howl that frightens.</p>';
 if(RM.list) h+='<div class="gain"><h3>Rolled</h3>'+(RM.list.map((o,i)=>'<button class="pick" data-rmv="'+i+'"><span class="sp"><b>'+(o.q>1?o.q+" \u00d7 ":"")+esc(o.m.n)+'</b><small>'+esc(monLine(o.m))+'</small></span><span class="q">View</span></button>').join("")||'<p class="sm">Nothing fits that. Widen the CR or pick another type.</p>')+(RM.mode==="party"&&RM.note&&RM.list.length?'<p class="sm mut">'+esc(RM.note)+(RM.list.some(o=>o.m.base)?'. Twists make it slightly harder.':'.')+'</p>':'')+'</div>';
 h+='<div class="acts"><button class="btn" id="rmNo">Cancel</button><button class="btn'+(RM.list&&RM.list.length?'':' pri')+'" id="rmRoll">'+(RM.list?'Reroll':'Roll monsters')+'</button>'+(RM.list&&RM.list.length?'<button class="btn pri" id="rmAdd" style="flex:1">Add to the encounter</button>':'')+'</div>';
 openSheet(h);
 const grab=()=>{ const n=(i,d,mx)=>$(i)?Math.max(1,Math.min(mx,parseInt($(i).value,10)||d)):d; RM.n=n("rmN",RM.n,10); RM.lv=n("rmLv",RM.lv,20); RM.ct=n("rmCt",RM.ct,12); if($("rmLo")){ RM.lo=$("rmLo").value; RM.hi=$("rmHi").value; } RM.type=$("rmType").value; RM.twist=$("rmTw").value; }, re=()=>reopen(openRandomMons);
 [["rmMode","mode"],["rmDiff","diff"]].forEach(([i,k])=>document.querySelectorAll("#"+i+" button").forEach(b=>b.onclick=()=>{ grab(); RM[k]=k==="diff"?+b.dataset.v:b.dataset.v; RM.list=null; re(); }));
 $("rmNo").onclick=()=>{ RM.list=null; closeSheet(); }; $("rmRoll").onclick=()=>{ grab(); rollMons(); re(); };
 document.querySelectorAll("[data-rmv]").forEach(b=>b.onclick=()=>{ const o=RM.list[+b.dataset.rmv]; openMonster(o.m.n,{m:o.m,back:openRandomMons}); });
 if($("rmAdd")) $("rmAdd").onclick=()=>{ const L=RM.list; RM.list=null; dmAct("Added "+L.map(o=>(o.q>1?o.q+" ":"")+o.m.n).join(", "),()=>L.forEach(({m,q})=>addNpcs({n:m.n,hpS:m.hd&&m.hp>8?m.hd:String(m.hp),ac:m.ac,im:mod(m.ab[1]),side:"foe",note:"CR "+m.cr,mref:m.base?null:m.n,stat:m.base?m:null,late:!!DB.dm.fight},q))); closeSheet(); };
}
