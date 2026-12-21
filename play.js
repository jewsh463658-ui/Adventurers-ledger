"use strict";
// ================= Hit points =================
function openHP(){
 if(!S) return;
 const d=D();
 let h='<h2>Hit points</h2><p class="mut sm">'+S.hp+' of '+d.maxHP+(S.temp?' plus '+S.temp+' temporary':'')+'</p>';
 h+='<input class="dlg-in" id="hpIn" type="number" inputmode="numeric" min="0" placeholder="Amount" aria-label="Amount">';
 h+='<div class="grid g3" style="margin-top:10px"><button class="btn red" id="hpD">Damage</button><button class="btn pri" id="hpH">Heal</button><button class="btn" id="hpT">Temp HP</button></div>';
 h+='<div class="acts"><button class="btn sm" id="hpFull">Set to full</button><button class="btn sm" id="hpSave">Damage with a save for half</button></div>';
 if(S.conc) h+='<p class="sm">You are concentrating on <b>'+esc(S.conc)+'</b>. Each time you take damage the app asks for a Constitution save (DC 10, or half the damage if higher).</p>';
 openSheet(h);
 const amt=()=>Math.max(0,parseInt($("hpIn").value)||0);
 setTimeout(()=>$("hpIn")?.focus(),250);
 $("hpD").onclick=()=>{ const a=amt(); if(!a) return; damageFlow(a); };
 $("hpH").onclick=()=>{ const a=amt(); if(!a) return; heal(a,"Healed "+a); closeSheet(); };
 $("hpT").onclick=()=>{ const a=amt(); if(!a) return; act("Temporary HP: "+Math.max(a,S.temp),()=>{ S.temp=Math.max(S.temp,a); }); closeSheet(); };
 $("hpFull").onclick=()=>{ act("Back to full HP",()=>{ S.hp=D().maxHP; S.death={s:0,f:0}; }); closeSheet(); };
 $("hpSave").onclick=()=>saveForHalf(amt());
}
function heal(a,msg){ act(msg,()=>{ const wasDown=S.hp<=0; S.hp=Math.min(D().maxHP,S.hp+a); if(S.hp>0){ S.death={s:0,f:0}; if(wasDown) S.conds=S.conds.filter(c=>c!=="Unconscious"); } }); }
function reactionFree(){ return !(S.cbt&&S.cbt.on&&S.cbt.used.r); }
// Damage from a source: who hit you decides whether Uncanny Dodge can help
let DM=null;
function damageFlow(a){ DM={a,src:"seen"}; openDamage(); }
function openDamage(){
 const d=D(), a=DM.a;
 const ud=d.rogue>=5;
 let h='<h2>Take '+a+' damage</h2><p class="mut sm">What dealt it?</p><div class="cond" id="dmSrc">'+
  [["seen","An attack I can see"],["unseen","An attack I can't see"],["save","A spell or effect (save)"],["other","Something else"]].map(([k,l])=>'<button class="chip'+(DM.src===k?' on':'')+'" data-k="'+k+'">'+l+'</button>').join("")+'</div>';
 const canUD=ud&&DM.src==="seen"&&reactionFree()&&!INCAP.some(c=>S.conds.includes(c));
 if(ud){
  h+='<div class="rvt"><b>Uncanny Dodge</b><p class="sm" style="margin:4px 0 0">'+(canUD?'Use your reaction to halve this hit: you take <b>'+Math.floor(a/2)+'</b> instead of '+a+'.':DM.src!=="seen"?'Only against an attack from an attacker you can see.':'Your reaction is already used, or you can\'t take reactions right now.')+'</p></div>';
 }
 h+='<div class="grid g2" style="margin-top:12px">'+(canUD?'<button class="btn pri" id="dmUD">Uncanny Dodge: take '+Math.floor(a/2)+'</button>':'')+'<button class="btn red" id="dmAll">Take '+a+'</button></div>';
 openSheet(h);
 document.querySelectorAll("#dmSrc button").forEach(b=>b.onclick=()=>{ DM.src=b.dataset.k; if(DM.src==="save") return saveForHalf(a); openDamage(); });
 $("dmAll").onclick=()=>applyDamage(a);
 if($("dmUD")) $("dmUD").onclick=()=>{ if(S.cbt&&S.cbt.on) S.cbt.used.r=1; applyDamage(Math.floor(a/2),"Uncanny Dodge halved it"); };
}
function applyDamage(a,why){
 let left=a; const before=S.hp;
 act("Took "+a+" damage"+(why?" ("+why+")":""),()=>{ const t=Math.min(S.temp,left); S.temp-=t; left-=t; S.hp=Math.max(0,S.hp-left);
  if(S.hp===0){ const over=left-before; if(before>0&&over>=D().maxHP){ S.death={s:0,f:3}; } else if(before===0&&a>0){ S.death.f=Math.min(3,S.death.f+1); } if(!S.conds.includes("Unconscious")) S.conds.push("Unconscious"); if(S.conc) S.conc=null; } });
 if(S.hp>0&&S.conc&&a>0) concSave(a); else closeSheet();
}
function concSave(a){
 const dc=Math.max(10,Math.floor(a/2)); const c=S.conc;
 rollSave("CON",{label:"Concentration save ("+c+")",dc,
  after:[{l:"Drop concentration",red:1,when:r=>r.total<dc,fn:()=>{ act("Stopped concentrating on "+c,()=>S.conc=null); closeSheet(); }},{l:"Keep concentrating",pri:1,when:r=>r.total>=dc,fn:closeSheet}],
  onDone:r=>{ if(r.total<dc){ snap(); S.conc=null; persist(); renderAll(); toast("Concentration on "+c+" ended",true); } }});
}
// A save for half (Fireball etc.). Evasion: DEX save, success none, failure half.
let SV=null;
function saveForHalf(a){ SV={a:a||0,ab:"DEX",dc:null,half:true,res:null}; openSaveHalf(); }
function openSaveHalf(){
 const d=D(); const ev=(d.rogue>=7||d.monk>=7)&&SV.ab==="DEX"&&SV.half&&!INCAP.some(c=>S.conds.includes(c));
 const take=ok=>SV.half?(ev?(ok?0:Math.floor(SV.a/2)):(ok?Math.floor(SV.a/2):SV.a)):(ok?0:SV.a);
 let h='<h2>Save against damage</h2><div class="row" style="margin:8px 0"><span class="sp">Damage rolled</span><input class="in n" id="svA" type="number" inputmode="numeric" value="'+(SV.a||"")+'"></div>';
 h+='<div class="row"><span class="sp">Saving throw</span><select id="svAb">'+AB.map(x=>'<option'+(x===SV.ab?' selected':'')+'>'+x+'</option>').join("")+'</select></div>';
 h+='<div class="row" style="margin-top:8px"><span class="sp">DC (optional)</span><input class="in n" id="svDC" type="number" inputmode="numeric" value="'+(SV.dc||"")+'"></div>';
 h+='<div class="cond" style="margin-top:8px"><button class="chip'+(SV.half?' on':'')+'" id="svHalf">Half damage on a success</button></div>';
 if(ev) h+='<p class="sm good" style="margin:8px 0 0"><b>Evasion:</b> success means no damage, failure means half.</p>';
 h+='<div class="rvt"><div class="row"><span class="sp">Success: take <b>'+take(true)+'</b> \u00b7 Failure: take <b>'+take(false)+'</b></span></div></div>';
 h+='<div class="grid g3" style="margin-top:10px"><button class="btn pri" id="svRoll">Roll save '+sg(saveBonus(SV.ab))+'</button><button class="btn" id="svOk">I passed</button><button class="btn" id="svNo">I failed</button></div>';
 openSheet(h);
 const rd=()=>{ SV.a=parseInt($("svA").value)||0; SV.dc=parseInt($("svDC").value)||null; };
 $("svA").onchange=()=>{ rd(); reopen(openSaveHalf); }; $("svDC").onchange=rd;
 $("svAb").onchange=e=>{ rd(); SV.ab=e.target.value; reopen(openSaveHalf); };
 $("svHalf").onclick=()=>{ rd(); SV.half=!SV.half; reopen(openSaveHalf); };
 $("svOk").onclick=()=>{ rd(); finishSave(take(true),true); };
 $("svNo").onclick=()=>{ rd(); finishSave(take(false),false); };
 $("svRoll").onclick=()=>{ rd(); const dc=SV.dc; rollSave(SV.ab,{dc:dc||undefined,after:[{l:"I passed",pri:1,when:r=>!dc||r.total>=dc,fn:()=>finishSave(take(true),true)},{l:"I failed",red:1,when:r=>!dc||r.total<dc,fn:()=>finishSave(take(false),false)}]}); };
}
function finishSave(n,ok){ if(n<=0){ closeSheet(); return toast((ok?"Saved":"Failed")+": no damage taken",false); } applyDamage(n,ok?"saved":"failed the save"); }

// ================= Death saves =================
function deathSave(){
 roll({label:"Death saving throw",d20:true,kind:"death",dc:10,onDone:r=>{
  snap(); touch();
  if(r.nat===20){ S.hp=1; S.death={s:0,f:0}; S.conds=S.conds.filter(c=>c!=="Unconscious"); }
  else if(r.nat===1) S.death.f=Math.min(3,S.death.f+2);
  else if(r.nat>=10) S.death.s=Math.min(3,S.death.s+1); else S.death.f=Math.min(3,S.death.f+1);
  persist(); renderAll(); if(typeof fxDeathSave==="function"){ const nat=r.nat, dd=Object.assign({},S.death); setTimeout(()=>fxDeathSave(nat,dd),900); } },
  note:r=>r.nat===20?"Natural 20: you regain 1 hit point and wake up.":r.nat===1?"Natural 1 counts as two failures.":S.death.s>=3?"Three successes: you're stable.":S.death.f>=3?"Three failures: your character dies.":""});
}

// ================= Weapons and attacks =================
function weaponList(){
 const d=D(); const out=[];
 S.items.filter(i=>i.kind==="weapon").forEach(i=>{
  const b=IX().weapons.get(i.base)||{};
  const props=(i.props!=null&&i.props!==""?i.props:b.props)||"";
  out.push({id:i.id,n:i.n||i.base,base:i.base,dmg:i.dmg||b.dmg||"1d4",type:i.type||b.type||"bludgeoning",props,vers:b.vers,
   finesse:/finesse/i.test(props)||!!b.finesse,ranged:!!b.ranged||/ammunition/i.test(props),thrown:/thrown/i.test(props)||!!b.thrown,light:/light/i.test(props)||!!b.light,
   twoHanded:/two-handed/i.test(props)||!!b.twoHanded,range:b.range||"",magic:+((i.bonus&&i.bonus.atk)||0),magicD:+((i.bonus&&i.bonus.dmg)||0),eq:i.eq,cat:b.cat||"",item:i,noProf:!!i.noProf});
 });
 out.push({id:"unarmed",n:"Unarmed strike",base:"Unarmed Strike",dmg:"1",type:"bludgeoning",props:"",magic:0,magicD:0,unarmed:true,cat:"Simple Melee"});
 return out;
}
function wFind(id){ return weaponList().find(w=>w.id===id); }
function wStats(w,o={}){
 const d=D();
 const monkW=d.monk>0&&(w.unarmed||(/Simple Melee/.test(w.cat)&&!w.twoHanded&&!/heavy/i.test(w.props))||w.base==="Shortsword");
 const useDex=(w.ranged&&!w.thrownMelee)||((w.finesse||monkW)&&d.m.DEX>=d.m.STR)||(w.ranged);
 const a=w.ranged&&!o.thrown?"DEX":useDex?"DEX":"STR";
 const ranged=w.ranged||o.thrown;
 const arch=ranged?d.atkBonus.ranged:0;
 const hit=d.m[a]+(w.noProf?0:d.prof)+w.magic+arch;
 let die=w.dmg;
 if(monkW){ const ma=d.sv("martial-arts"); if(ma){ const md=parseInt(ma.replace(/^1?d/,"")); const cur=parseDice(die).groups[0]; if(!cur||cur.s<md) die="1"+ma.replace(/^1/,""); } }
 let dm=d.m[a]+w.magicD;
 if(w.unarmed&&!monkW){ die=""; dm=1+d.m.STR; }
 if(o.off&&d.m[a]>0&&!allPicks().some(p=>/Two-Weapon/.test(p.o.n))) dm=w.magicD;
 if(d.dueling&&!ranged&&!w.twoHanded&&!o.off) dm+=2;
 const raging=S.cbt&&S.cbt.rage&&a==="STR"&&!ranged; if(raging) dm+=parseInt(d.sv("rage-damage"))||0;
 return {a,hit,die,dm,arch,raging,sneakOk:!!(w.ranged||w.finesse)};
}
const dmgText=(st)=>(st.die||"")+(st.dm?(st.die?sg(st.dm).replace("\u2212","-"):String(Math.max(1,st.dm))):"")||"1";
let AT=null;
function cbtOn(){ return !!(S.cbt&&S.cbt.on); }
function myTurn(){ return cbtOn()&&S.cbt.turn==="act"; }
function sneakUsed(){ return cbtOn()&&!!S.cbt.sneak; }
function attack(id,mode){
 const w=wFind(id); if(!w) return;
 mode=mode||(myTurn()?"a":"free");
 AT={id,mode,thrown:false,ally:!!(S.cbt&&S.cbt.ally),allyInc:false,adv:S.adv,res:null,atk:null,nat:null,dmg:null,sneak:null,spent:false,sneakDone:false,tgt:(typeof tableOn==="function"&&tableOn())?S.tgt||null:null,wait:false,sent:null};
 openAtk();
}
function sneakEligible(){
 const w=wFind(AT.id); const st=wStats(w,{thrown:AT.thrown});
 if(!st.sneakOk) return [false,"Sneak Attack needs a finesse or ranged weapon."];
 if(AT.adv===-1) return [false,"You have disadvantage, so no Sneak Attack."];
 if(AT.adv===1) return [true,"You have advantage."];
 if(AT.ally&&!AT.allyInc) return [true,"Another enemy of the target is within 5 ft of it and isn't incapacitated."];
 if(AT.ally&&AT.allyInc) return [false,"The ally next to the target is incapacitated, so it doesn't count."];
 return [false,"Needs advantage, or another enemy of the target within 5 ft of it (and no disadvantage)."];
}
const modeLabel=m=>({a:"Attack action",oa:"Opportunity attack (reaction)",off:"Off-hand attack (bonus action)",free:"Outside combat",ready:"Readied attack (reaction)"})[m]||"";
function spendAttack(){
 if(AT.spent) return; AT.spent=true;
 const w=wFind(AT.id); const c=S.cbt; snap(); touch();
 if(cbtOn()){
  if(AT.mode==="a"){ if(c.atkLeft>0) c.atkLeft--; else { c.used.a=Math.min(c.acts,c.used.a+1); c.atkLeft=D().attacks-1; } if(w.light&&!w.ranged&&!AT.thrown) c.offhand=1; }
  else if(AT.mode==="oa"||AT.mode==="ready") c.used.r=1;
  else if(AT.mode==="off"){ c.used.b=1; c.offhand=0; }
 }
 if(w.item&&w.item.ammo>0&&w.ranged){ w.item.ammo--; }
 persist(); renderAll();
}
function openAtk(){
 const w=wFind(AT.id); if(!w){ AT=null; return closeSheet(); }
 const d=D(), st=wStats(w,{thrown:AT.thrown,off:AT.mode==="off"});
 const rogue=d.sneak>0;
 let h='<div class="row"><h2 class="sp">'+esc(w.n)+(AT.thrown?' (thrown)':'')+'</h2><span class="tag">'+esc(modeLabel(AT.mode))+'</span></div>';
 h+='<p class="mut sm" style="margin:4px 0 10px">'+sg(st.hit)+' to hit'+(st.arch?' (Archery +'+st.arch+')':'')+' \u00b7 '+dmgText(st)+' '+esc(w.type)+(st.raging?' (rage included)':'')+(w.range?' \u00b7 '+esc(w.range)+' ft':'')+' \u00b7 crits on '+(d.critOn<20?d.critOn+'\u201320':'20')+'</p>';
 if(w.item&&w.item.ammo!=null&&w.ranged) h+='<p class="sm" style="margin:-4px 0 10px">Ammunition left: <b>'+w.item.ammo+'</b></p>';
 h+='<div class="row" style="margin-bottom:8px"><span class="sp sm"><b>Roll with</b></span><div class="seg" id="atAdv"><button data-v="-1" class="'+(AT.adv===-1?'on':'')+'">Dis</button><button data-v="0" class="'+(AT.adv===0?'on':'')+'">Normal</button><button data-v="1" class="'+(AT.adv===1?'on':'')+'">Adv</button></div></div>';
 const TB=typeof tableOn==="function"&&tableOn();
 if(TB) h+='<p class="sm" style="margin:0"><b>Target</b> <span class="mut">'+(AT.tgt?'(your DM\'s app calls hit or miss)':'(pick one so your DM\'s app can call hit or miss)')+'</span></p>'+tblChips(AT.tgt?[AT.tgt]:[],"data-attg");
 else h+='<div class="row" style="margin-bottom:8px"><span class="sp sm"><b>Target AC</b> <span class="mut">(optional, to call hit or miss)</span></span><div class="counter"><button class="cbtn" id="acM">\u2212</button><b style="min-width:44px">'+(S.tAC==null?'?':S.tAC)+'</b><button class="cbtn" id="acP">+</button></div></div>';
 if(w.thrown&&!w.ranged) h+='<div class="cond" style="margin-bottom:8px"><button class="chip'+(AT.thrown?' on':'')+'" id="atThrow">Throw it'+(w.range?' ('+esc(w.range)+' ft)':'')+'</button></div>';
 const [el,why]=rogue?sneakEligible():[false,""]; const used=sneakUsed();
 if(rogue){
  if(AT.sneak===null) AT.sneak=el&&!used;
  h+='<div class="rvt"><div class="row"><b class="sp">Sneak Attack '+d.sneak+'d6</b><span class="chip'+(used?' warn':' on')+'">'+(used?'Used this turn':'Ready this turn')+'</span></div>'+
   '<div class="cond" style="margin-top:6px"><button class="chip'+(AT.adv===1?' on':'')+'" id="saAdv">I have advantage</button><button class="chip'+(AT.ally?' on':'')+'" id="saAlly">Ally within 5 ft of the target</button>'+(AT.ally?'<button class="chip'+(AT.allyInc?' on':'')+'" id="saInc">That ally is incapacitated</button>':'')+'</div>'+
   '<p class="sm '+(el?'good':'mut')+'" style="margin:6px 0 0">'+esc(why)+(el&&used?' But Sneak Attack is already used this turn.':'')+'</p></div>';
 }
 if(AT.atk!=null){
  const r=AT.res;
  h+='<div class="rvt"><div class="row rvl"><span class="sp">Attack: <b>'+AT.atk+'</b> (d20 '+AT.nat+')'+(r?' \u00b7 <b class="'+(r==="miss"?'bad':'good')+'">'+(r==="crit"?'critical hit':r==="hit"?'hit':'miss')+'</b>':'')+'</span>'+
   (AT.wait?'<span class="sm mut">Checking with your DM\u2026</span>':r?(AT.tgt&&TB?'':'<button class="btn sm" id="atChange">Change</button>'):'<button class="btn sm pri" id="atHit">Hit</button><button class="btn sm" id="atCrit">Crit</button><button class="btn sm" id="atMiss">Miss</button>')+'</div>';
  if(r==="hit"||r==="crit"){
   const can=rogue&&el&&(!used||AT.sneakDone);
   if(rogue) h+='<div class="row rvl"><button class="chip'+(AT.sneak&&can?' on':'')+'" id="atSneak"'+(can?'':' disabled')+'>Add Sneak Attack '+(r==="crit"?2*d.sneak:d.sneak)+'d6</button></div>';
   h+='<div class="row rvl"><span class="sp sm">'+(AT.dmg!=null?'Damage: <b>'+AT.dmg+'</b>':'Damage: '+dmgText(st)+(r==="crit"?' with the dice doubled':''))+(AT.sent?' \u00b7 <b class="good">'+esc(AT.sent)+'</b>':'')+'</span>'+(AT.sent?'':'<button class="btn sm'+(AT.dmg==null?' pri':'')+'" id="atDmg">'+(AT.dmg==null?'Roll damage':'Reroll')+'</button>')+'</div>';
  }
  h+='</div>';
 }
 const more=cbtOn()&&AT.mode==="a"&&AT.spent&&(S.cbt.atkLeft>0||S.cbt.used.a<S.cbt.acts);
 h+='<div class="acts">'+(AT.atk==null?'<button class="btn pri" id="atRoll" style="flex:1">Roll attack '+sg(st.hit)+'</button>':'<button class="btn" id="atRoll">Roll again</button>')+(more?'<button class="btn" id="atNext">Next attack</button>':'')+'<button class="btn'+(AT.atk!=null?' pri':'')+'" id="atDone" style="margin-left:auto">Done</button></div>';
 if(cbtOn()&&AT.mode==="a"&&!AT.spent&&S.cbt.used.a>=S.cbt.acts&&S.cbt.atkLeft<1) h+='<p class="sm warn">Your action is already used this turn.</p>';
 openSheet(h);
 const re=()=>reopen(openAtk);
 document.querySelectorAll("#atAdv button").forEach(b=>b.onclick=()=>{ AT.adv=+b.dataset.v; AT.sneak=null; re(); });
 if($("acM")) $("acM").onclick=()=>{ S.tAC=S.tAC==null?15:Math.max(1,S.tAC-1); persist(); re(); };
 if($("acP")) $("acP").onclick=()=>{ S.tAC=S.tAC==null?15:S.tAC+1; persist(); re(); };
 document.querySelectorAll("[data-attg]").forEach(b=>b.onclick=()=>{ if(AT.atk!=null&&AT.tgt) return toast("Already rolled against "+tblName(AT.tgt)+". Roll again for a new target.",false); AT.tgt=AT.tgt===b.dataset.attg?null:b.dataset.attg; S.tgt=AT.tgt; persist(); re(); });
 if($("atThrow")) $("atThrow").onclick=()=>{ AT.thrown=!AT.thrown; AT.sneak=null; re(); };
 if($("saAdv")) $("saAdv").onclick=()=>{ AT.adv=AT.adv===1?0:1; AT.sneak=null; re(); };
 if($("saAlly")) $("saAlly").onclick=()=>{ AT.ally=!AT.ally; if(!AT.ally) AT.allyInc=false; if(S.cbt) S.cbt.ally=AT.ally; AT.sneak=null; re(); };
 if($("saInc")) $("saInc").onclick=()=>{ AT.allyInc=!AT.allyInc; AT.sneak=null; re(); };
 $("atRoll").onclick=atRoll;
 if($("atHit")) $("atHit").onclick=()=>{ AT.res="hit"; re(); };
 if($("atCrit")) $("atCrit").onclick=()=>{ AT.res="crit"; re(); };
 if($("atMiss")) $("atMiss").onclick=()=>{ AT.res="miss"; re(); };
 if($("atChange")) $("atChange").onclick=()=>{ AT.res=null; AT.dmg=null; re(); };
 if($("atSneak")) $("atSneak").onclick=()=>{ AT.sneak=!AT.sneak; re(); };
 if($("atDmg")) $("atDmg").onclick=atDamage;
 if($("atNext")) $("atNext").onclick=()=>attack(AT.id,"a");
 $("atDone").onclick=()=>{ AT=null; closeSheet(); };
}
function atRoll(force){
 const w=wFind(AT.id), d=D(), st=wStats(w,{thrown:AT.thrown,off:AT.mode==="off"});
 spendAttack();
 AT.res=null; AT.dmg=null; AT.sneakDone=false;
 const adv=AT.adv;
 roll({label:w.n+(AT.thrown?" (thrown)":"")+" attack",d20:true,adv,kind:"atk",mods:[{l:"To hit",v:st.hit}],critOn:d.critOn,ac:S.tAC,force:Array.isArray(force)?force:undefined,
  onDone:r=>{ AT.atk=r.total; AT.nat=r.nat; AT.sent=null;
   if(typeof tableOn==="function"&&tableOn()&&AT.tgt){ AT.res=r.fumble?"miss":null; if(!r.fumble){ AT.wait=true; const me=AT; if(!tableAsk("atk",{target:AT.tgt,total:r.total,nat:r.nat,crit:!!r.crit,label:w.n},x=>{ me.wait=false; me.res=x.res; if(AT===me) tblShowWhenRolled(openAtk); toast((x.res==="miss"?"Miss: ":x.res==="crit"?"Critical hit on ":"Hit on ")+(x.tn||"the target"),false); })) AT.wait=false; } return; }
   AT.res=r.crit?"crit":r.fumble?"miss":S.tAC!=null?(r.total>=S.tAC?"hit":"miss"):null; },
  after:[{l:"Roll damage",pri:1,when:()=>AT.res==="hit"||AT.res==="crit",fn:()=>atDamage()},
   {l:"It hits",pri:1,when:()=>AT.res==null,fn:()=>{ AT.res="hit"; openAtk(); }},
   {l:"It misses",when:()=>AT.res==null,fn:()=>{ AT.res="miss"; openAtk(); }},
   {l:"Back to the attack",fn:openAtk}]});
}
function atDamage(force){
 const w=wFind(AT.id), d=D(), st=wStats(w,{thrown:AT.thrown,off:AT.mode==="off"}), crit=AT.res==="crit";
 const p=parseDice(st.die||"0"); p.groups.forEach(g=>g.type=w.type);
 const groups=[...p.groups];
 const [el]=d.sneak?sneakEligible():[false];
 const sn=d.sneak&&AT.sneak&&el&&(!sneakUsed()||AT.sneakDone);
 if(sn) groups.push({n:d.sneak,s:6,type:"Sneak Attack"});
 const flat=(st.die?st.dm:Math.max(1,st.dm))+p.mod;
 const mods=flat?[{l:"Bonus",v:flat}]:[];
 roll({label:(crit?"Critical ":"")+w.n+" damage"+(sn?" + Sneak Attack":""),groups,mods,crit,force:Array.isArray(force)?force:undefined,
  onDone:r=>{ AT.dmg=r.total; if(sn&&cbtOn()&&!S.cbt.sneak){ snap(); S.cbt.sneak=1; AT.sneakDone=true; persist(); renderAll(); }
   if(typeof tableOn==="function"&&tableOn()&&AT.tgt&&!AT.sent){ const me=AT, tn=tblName(AT.tgt); if(tableAsk("dmg",{hits:[{target:AT.tgt,amt:r.total}],label:w.n,type:w.type},x=>{ const o=(x.res||[])[0]; me.sent="Sent "+r.total+" to "+tn+(o&&o.band?" ("+o.band.toLowerCase()+")":o&&o.hp!=null?" ("+o.hp+" HP left)":""); if(AT===me&&$("atDone")) openAtk(); })) me.sent="Sending "+r.total+" to "+tn+"\u2026"; } },
  after:[{l:"Back to the attack",pri:1,fn:openAtk},{l:"Done",fn:()=>{ AT=null; closeSheet(); }}]});
}

// ================= Combat =================
const CBT0=()=>({on:false,round:1,init:null,turn:"wait",used:{a:0,b:0,r:0,o:0},acts:1,atkLeft:0,surged:0,move:0,dash:0,sneak:0,offhand:0,ally:false,spells:[],rage:false});
const STD_ACTIONS=[["Dash","Gain extra movement equal to your speed this turn."],["Disengage","Your movement doesn't provoke opportunity attacks this turn."],["Dodge","Attacks against you have disadvantage and you have advantage on DEX saves until your next turn."],["Help","Give an ally advantage on their next check, or on an attack against a creature within 5 ft of you."],["Hide","Make a Stealth check to hide."],["Ready","Pick a trigger and an action; you use your reaction when it happens."],["Search","Make a Perception or Investigation check."],["Use an object","Use an item that needs your action."],["Grapple or shove","Athletics contest against the target's Athletics or Acrobatics."]];
function cbt(){ if(!S.cbt) S.cbt=CBT0(); return S.cbt; }
function cbtLeft(){ const c=cbt(),d=D(); return (d.speed*(1+c.dash))-c.move; }
function rollInit(){
 rollCheck("Initiative",D().init,{onDone:r=>{ act("Combat started \u00b7 initiative "+r.total,()=>{ const keep=S.cbt&&S.cbt.on; if(!keep) S.cbt=CBT0(); S.cbt.on=true; S.cbt.init=r.total; },true); if(tab!=="play") go("play"); setTimeout(()=>{ const el=$("combat"); if(el) el.scrollIntoView({behavior:"smooth",block:"start"}); },60); }});
}
function startTurn(){
 const c=S.cbt, d=D();
 act("Round "+(c.turn==="done"?c.round+1:c.round)+": your turn",()=>{
  if(c.turn==="done") c.round++;
  c.turn="act"; c.used={a:0,b:0,r:0,o:0}; c.acts=1; c.atkLeft=0; c.surged=0; c.move=0; c.dash=0; c.sneak=0; c.offhand=0; c.spells=[];
  // Champion Survivor
  const ch=d.cls.find(x=>x.c==="Fighter"&&x.subName==="Champion"&&x.lvl>=18);
  if(ch&&S.hp>0&&S.hp<=Math.floor(d.maxHP/2)) S.hp=Math.min(d.maxHP,S.hp+5+d.m.CON);
 },true);
}
function useResSheet(r,econ){
 if(isSlotRec(r)) return openSlotRecovery(r);
 const d=D(); const left=resLeft(r);
 let h='<div class="row"><h2 class="sp">'+esc(r.n)+'</h2><span class="tag">'+esc(r.src||"")+'</span></div>';
 h+='<p class="sm mut">'+(r.inf?'Unlimited':left+' of '+r.max+' left')+' \u00b7 back on a '+(r.rest==="short"?"short or long rest":r.rest==="dawn"?"new dawn":"long rest")+(r.die?' \u00b7 '+r.die:'')+'</p>';
 if(r.note) h+='<p class="desc">'+esc(r.note)+'</p>';
 if(cbtOn()) h+='<p class="sm mut">Spend from this turn:</p><div class="cond" id="rsEcon">'+[["",'Nothing'],["a","Action"],["b","Bonus action"],["r","Reaction"]].map(([k,l])=>'<button class="chip'+((econ||"")===k?' on':'')+'" data-k="'+k+'"'+(k&&S.cbt.used[k]&&!(k==="a"&&S.cbt.used.a<S.cbt.acts)?' disabled':'')+'>'+l+'</button>').join("")+'</div>';
 h+='<div class="acts"><button class="btn pri" id="rsUse"'+(left<1&&!r.inf?' disabled':'')+'>Use one'+(r.roll?' and roll '+esc(r.roll):r.die?' and roll '+r.die:'')+'</button><button class="btn" id="rsBack"'+((S.used[r.key]||0)<1&&!r.item?' disabled':'')+'>Give one back</button></div>';
 openSheet(h);
 let e=econ||"";
 document.querySelectorAll("#rsEcon button").forEach(b=>b.onclick=()=>useResSheet(r,b.dataset.k));
 $("rsBack").onclick=()=>{ act(r.n+": one back",()=>giveRes(r)); closeSheet(); };
 $("rsUse").onclick=()=>{
  act(r.n+" used",()=>{ if(!r.inf) useRes(r); if(e&&cbtOn()){ if(e==="a") S.cbt.used.a=Math.min(S.cbt.acts,S.cbt.used.a+1); else S.cbt.used[e]=1; }
   if(r.key.endsWith(":action-surge")&&cbtOn()&&!S.cbt.surged){ S.cbt.surged=1; S.cbt.acts++; }
   if(r.key.endsWith(":rage")&&cbtOn()) S.cbt.rage=true; },true);
  const expr=r.roll||(r.die?"1"+r.die:"");
  if(expr){ const heal=r.rollType==="healing"; const p=parseDice(expr); p.groups.forEach(g=>g.type=heal?"healing":r.n);
   roll({label:r.n,groups:p.groups,mods:p.mod?[{l:"Bonus",v:p.mod}]:[],heal,after:heal?[{l:"Heal me by this",pri:1,fn:x=>{ heal_(x.total,r.n); closeSheet(); }}]:[]}); }
  else closeSheet();
 };
}
function heal_(n,why){ heal(n,why+": healed "+n); }
function combatCard(){
 const c=S.cbt, d=D(); if(!c||!c.on) return '';
 const act1=c.turn==="act";
 const aUsed=c.used.a>=c.acts&&c.atkLeft<1;
 const aTxt=aUsed?'Used':!act1?'On your turn':c.atkLeft>0?c.atkLeft+' attack'+(c.atkLeft>1?'s':'')+' left':c.acts>1?(c.acts-c.used.a)+' of '+c.acts+' left':'Ready';
 const pill=(k,lbl,txt,used)=>'<button class="rsc'+(used?' used':'')+'" data-rsc="'+k+'"><b>'+lbl+'</b><small>'+txt+'</small></button>';
 const chip=(id,lbl,dis,title)=>'<button class="chip" data-cx="'+esc(id)+'"'+(dis?' disabled':'')+(title?' title="'+esc(title)+'"':'')+'>'+esc(lbl)+'</button>';
 const TB=typeof tableOn==="function"&&tableOn();
 let h='<div class="card cbt" id="combat"><div class="row"><h2 class="sp">Combat \u00b7 round '+c.round+'</h2>'+(TB?'<span class="tag">Your DM runs the turns</span>':'<div class="counter"><button class="cbtn" id="rdM" aria-label="Previous round">\u2212</button><button class="cbtn" id="rdP" aria-label="Next round">+</button></div>')+'</div>';
 h+='<p class="mut sm" style="margin:2px 0 10px">'+(c.init!=null?'Initiative '+c.init+' \u00b7 ':'')+(act1?'Your turn':TB?'Waiting for your turn':c.turn==="done"?'Turn ended. Start your next turn when it comes around.':'Waiting for your turn')+(c.rage?' \u00b7 <b class="warn">raging</b>':'')+'</p>';
 if(!TB) h+='<div class="grid g2" style="margin-bottom:10px">'+(act1?'<button class="btn pri" id="cEnd" style="grid-column:1/-1">End turn</button>':'<button class="btn pri" id="cStart">'+(c.turn==="done"?'Start next turn':'Start my turn')+'</button><button class="btn" id="cRoll">Roll initiative again</button>')+'</div>';
 h+='<div class="rscs">'+pill("a",c.acts>1?"Actions \u00d7"+c.acts:"Action",aTxt,aUsed)+pill("b","Bonus",c.used.b?'Used':act1?'Ready':'On your turn',c.used.b)+pill("r","Reaction",c.used.r?'Used':'Ready',c.used.r)+pill("o","Object",c.used.o?'Used':act1?'Ready':'On your turn',c.used.o)+'</div>';
 if(d.sneak) h+='<button class="cbcount" id="cSneak" style="margin-bottom:8px"><span class="cbh" style="margin:0">Sneak Attack '+d.sneak+'d6 \u00b7 once per turn</span><span class="sm">'+(c.sneak?'<b class="warn">Used this turn.</b> It comes back on the next creature\'s turn, so a reaction attack can still use it then.':'<b class="good">Ready.</b> Finesse or ranged weapon, with advantage or an ally beside the target.')+'</span></button>';
 if(c.spells.length) h+='<p class="sm mut" style="margin:0 0 8px">Spells this turn: '+c.spells.map(s=>esc(s.n)+' ('+(s.lv?ord(s.lv):'cantrip')+', '+esc(s.e==="b"?"bonus action":s.e==="r"?"reaction":"action")+')').join(", ")+'</p>';
 const left=cbtLeft();
 h+='<div class="slot"><span class="lv" style="width:auto">Move</span><span class="sp sm"><b>'+left+' ft left</b> of '+(d.speed*(1+c.dash))+(c.dash?' (dashed)':'')+'</span><div class="counter"><button class="cbtn" id="mvM" aria-label="Move 5 ft">\u22125</button><button class="cbtn" id="mvP" aria-label="Give back 5 ft">+5</button></div></div>';
 const sec=(t,used,body)=>'<div class="cbsec'+(used?' dim':'')+'"><div class="cbh">'+t+'</div><div class="cond">'+body+'</div></div>';
 const aDis=!act1||aUsed, bDis=!act1||c.used.b, rDis=c.used.r, oDis=!act1||c.used.o;
 const ws=weaponList().filter(w=>w.eq||w.unarmed);
 let A=ws.map(w=>chip("atk:"+w.id,w.n+" "+sg(wStats(w).hit),aDis)).join("");
 const surge=findRes("action-surge"); if(surge) A+=chip("res:"+surge.key,"Action Surge ("+resLeft(surge)+" left)",!act1||resLeft(surge)<1||c.surged);
 if(d.casters.length) A+=chip("spells","Cast a spell",!act1);
 A+=STD_ACTIONS.map(x=>chip("std:"+x[0],x[0],aDis,x[1])).join("");
 let B='';
 if(d.rogue>=2) B+=["Dash","Disengage","Hide"].map(x=>chip("cun:"+x,"Cunning Action: "+x,bDis)).join("");
 const off=weaponList().filter(w=>w.eq&&w.light&&!w.ranged);
 B+=off.map(w=>chip("off:"+w.id,"Off-hand "+w.n,bDis||!c.offhand)).join("");
 if(d.casters.length) B+=chip("spells","Bonus-action spell",bDis);
 let R='';
 if(d.rogue>=5) R+=chip("ud","Uncanny Dodge: halve a hit",rDis);
 R+=ws.filter(w=>!w.ranged).map(w=>chip("oa:"+w.id,"Opportunity attack: "+w.n,rDis)).join("");
 if(d.casters.length) R+=chip("spells","Reaction spell",rDis);
 const feats=d.res.filter(r=>!r.item&&!r.key.endsWith(":action-surge"));
 let F=feats.map(r=>chip("res:"+r.key,r.n+" ("+(r.inf?"\u221e":resLeft(r))+")",!r.inf&&resLeft(r)<1)).join("");
 const O=chip("obj:Draw or stow a weapon","Draw or stow a weapon",oDis)+chip("obj:Open a door or grab an item","Open a door or grab an item",oDis);
 h+=sec(c.atkLeft>0?"Action \u00b7 "+c.atkLeft+" more attack"+(c.atkLeft>1?"s":"")+" from your Attack action":"Action"+(d.attacks>1?" \u00b7 "+d.attacks+" attacks per Attack action":""),aUsed,A)+sec("Bonus action",c.used.b,B||'<span class="mut sm">Nothing listed. Bonus-action features are below.</span>')+sec("Reaction \u00b7 back at the start of your turn",c.used.r,R)+(F?sec("Features and resources",false,F):'')+sec("Free object interaction",c.used.o,O);
 h+='<div class="acts">'+(TB?'':'<button class="btn sm red" id="cOff">End combat</button>')+(findRes("rage")?'<button class="btn sm" id="cRage">'+(c.rage?'Stop raging':'Raging: off')+'</button>':'')+'</div></div>';
 return h;
}
function bindCombat(){
 const c=S.cbt; if(!c||!c.on||!$("combat")) return;
 if($("rdM")) $("rdM").onclick=()=>act("",()=>c.round=Math.max(1,c.round-1),true);
 if($("rdP")) $("rdP").onclick=()=>act("",()=>c.round++,true);
 if($("cStart")) $("cStart").onclick=startTurn;
 if($("cEnd")) $("cEnd").onclick=()=>act("Turn ended",()=>{ c.turn="done"; c.sneak=0; c.offhand=0; c.spells=[]; },true);
 if($("cRoll")) $("cRoll").onclick=rollInit;
 if($("cSneak")) $("cSneak").onclick=()=>{ if(c.sneak) act("Sneak Attack ready again (new creature's turn)",()=>c.sneak=0,true); };
 if($("cRage")) $("cRage").onclick=()=>act(c.rage?"Rage ended":"",()=>c.rage=false,true);
 if($("cOff")) $("cOff").onclick=()=>act("Combat over",()=>{ S.cbt=CBT0(); },true);
 $("mvM").onclick=()=>{ if(cbtLeft()<5) return toast("No movement left",false); act("",()=>c.move+=5,true); };
 $("mvP").onclick=()=>act("",()=>c.move=Math.max(0,c.move-5),true);
 document.querySelectorAll("[data-rsc]").forEach(b=>b.onclick=()=>act("",()=>{ const k=b.dataset.rsc; if(k==="a"){ if(c.used.a>=c.acts&&c.atkLeft<1){ c.used.a=0; c.atkLeft=0; } else { c.used.a=c.acts; c.atkLeft=0; } } else c.used[k]=c.used[k]?0:1; },true));
 document.querySelectorAll("[data-cx]").forEach(b=>b.onclick=()=>{
  const k=b.dataset.cx, kind=k.split(":")[0], rest=k.slice(k.indexOf(":")+1);
  if(kind==="atk") return attack(rest,"a");
  if(kind==="oa") return attack(rest,"oa");
  if(kind==="off") return attack(rest,"off");
  if(kind==="spells") return go("spells");
  if(kind==="res"){ const r=D().res.find(x=>x.key===rest); if(r) useResSheet(r,r.key.endsWith(":action-surge")?"":""); return; }
  if(kind==="std"){ const x=STD_ACTIONS.find(y=>y[0]===rest); act(rest+": "+x[1],()=>{ c.used.a=Math.min(c.acts,c.used.a+1); c.atkLeft=0; if(rest==="Dash") c.dash++; },true); if(rest==="Hide") rollSkill("Stealth"); if(rest==="Search") rollSkill("Perception"); if(rest==="Grapple or shove") rollSkill("Athletics"); return; }
  if(kind==="cun"){ act("Cunning Action: "+rest,()=>{ c.used.b=1; if(rest==="Dash") c.dash++; },true); if(rest==="Hide") rollSkill("Stealth"); return; }
  if(k==="ud") return openHP();
  if(kind==="obj"){ act(rest,()=>c.used.o=1,true); return; }
 });
}

// ================= Rests =================
function hitDieButtons(){ const mx=hdMax(); return Object.keys(mx).sort((a,b)=>b-a).map(s=>'<button class="btn sm" data-hd="'+s+'"'+(hdLeft(s)<1?' disabled':'')+'>Spend a d'+s+' ('+hdLeft(s)+' left)</button>').join(""); }
function bindHitDice(back){
 document.querySelectorAll("[data-hd]").forEach(b=>b.onclick=()=>{ const s=+b.dataset.hd; const d=D();
  roll({label:"Hit die d"+s,groups:[{n:1,s,type:"healing"}],mods:[{l:"CON",v:d.m.CON}],heal:1,min:0,onDone:r=>{ snap(); S.hdUsed[s]=(S.hdUsed[s]||0)+1; S.hp=Math.min(D().maxHP,S.hp+r.total); if(S.hp>0) S.death={s:0,f:0}; persist(); renderAll(); },after:[{l:"Back to the rest",pri:1,fn:back}]}); });
}
function restSnap(){ const c=clone(S); c.log=null; c.restUndo=null; return c; }
function undoRest(){ if(!S.restUndo) return; const p=S.restUndo; const log=S.log; Object.keys(S).forEach(k=>delete S[k]); Object.assign(S,p); S.log=log; S.restUndo=null; persist(); renderAll(); toast("Rest undone: everything is back as it was",false); }
function openShortRest(){
 if(typeof tableLocked==="function"&&tableLocked()) return toast("No resting while your DM has you locked in combat",false);
 const d=D();
 const back=d.res.filter(r=>r.rest==="short"&&!r.item&&(S.used[r.key]||0)>0).map(r=>r.n);
 if(d.pact&&S.pactUsed) back.push("Pact Magic slots");
 let h='<h2>Short rest</h2><p class="sm">At least an hour of light activity. You can spend Hit Dice to heal (each die + CON).</p><div class="acts">'+hitDieButtons()+'</div>';
 h+='<p class="sm"><b>Comes back:</b> '+(back.length?esc(back.join(", ")):'nothing is used right now')+'.</p>';
 const rec=slotRecRes()[0];
 if(rec&&slotRecSpent().length) h+='<p class="sm"><b>'+esc(rec.n)+':</b> you\'ll pick slots to recover after the rest.</p>';
 h+='<div class="grid g2"><button class="btn" id="srNo">Cancel</button><button class="btn pri" id="srYes">Take the short rest</button></div>';
 openSheet(h); bindHitDice(openShortRest);
 $("srNo").onclick=closeSheet;
 $("srYes").onclick=()=>{ const pre=restSnap(); act("Short rest taken",()=>{ D().res.forEach(r=>{ if(r.rest==="short"&&!r.item) S.used[r.key]=0; }); S.pactUsed=0; if(S.cbt) S.cbt=CBT0(); S.restUndo=pre; },true); toast("Short rest taken",undoRest); const r2=slotRecRes()[0]; if(r2&&slotRecSpent().length) openSlotRecovery(r2,true); else closeSheet(); };
}
function openLongRest(){
 if(typeof tableLocked==="function"&&tableLocked()) return toast("No resting while your DM has you locked in combat",false);
 const d=D();
 let h='<h2>Long rest</h2><p class="sm">Eight hours. You regain all hit points, every spell slot and every resource, and half your total Hit Dice (at least one).</p>';
 h+='<div class="cond"><button class="chip on" id="lrFood">Had food and drink (removes one exhaustion level)</button></div>';
 const dawn=S.items.filter(i=>i.chMax>0&&(i.rech==="dawn"||!i.rech));
 if(dawn.length) h+='<p class="sm mut">Items that recharge at dawn will roll their recharge: '+esc(dawn.map(i=>i.n+(i.rechRoll?' ('+i.rechRoll+')':' (full)')).join(", "))+'.</p>';
 h+='<div class="grid g2" style="margin-top:10px"><button class="btn" id="lrNo">Cancel</button><button class="btn pri" id="lrYes">Take the long rest</button></div>';
 openSheet(h);
 let food=true;
 $("lrFood").onclick=()=>{ food=!food; $("lrFood").classList.toggle("on",food); };
 $("lrNo").onclick=closeSheet;
 $("lrYes").onclick=()=>{
  const pre=restSnap(); const notes=[];
  act("Long rest taken",()=>{
   const dd=D();
   S.used={}; S.slotUsed=[0,0,0,0,0,0,0,0,0]; S.slotExtra=[0,0,0,0,0,0,0,0,0]; S.pactUsed=0; S.death={s:0,f:0};
   const mx=hdMax(); const tot=Object.values(mx).reduce((a,b)=>a+b,0); let give=Math.max(1,Math.floor(tot/2));
   Object.keys(mx).sort((a,b)=>b-a).forEach(s=>{ const u=S.hdUsed[s]||0, g=Math.min(u,give); S.hdUsed[s]=u-g; give-=g; });
   S.items.forEach(i=>{ if(i.chMax>0&&(i.rech==="dawn"||!i.rech||i.rech==="long")){ if(i.rechRoll){ const p=parseDice(i.rechRoll); let v=p.mod; p.groups.forEach(g=>{ for(let k=0;k<g.n;k++) v+=rnd(g.s); }); i.ch=Math.min(i.chMax,(+i.ch||0)+v); notes.push(i.n+" +"+v); } else i.ch=i.chMax; } });
   if(food&&S.exh>0) S.exh--;
   S.conc=null; S.cbt=null; S.conds=S.conds.filter(c=>c!=="Unconscious");
   S.hp=D().maxHP; S.restUndo=pre;
  },true);
  toast("Long rest taken"+(notes.length?" \u00b7 "+notes.join(", "):""),undoRest); closeSheet();
 };
}

// ================= Slot recovery (Arcane Recovery, Natural Recovery) =================
const isSlotRec=r=>!!r&&!r.item&&/:(arcane-recovery|natural-recovery)$/.test(r.key);
const slotRecBudget=r=>Math.ceil((r.lvl||1)/2);
function slotRecRes(){ return D().res.filter(r=>isSlotRec(r)&&resLeft(r)>0); }
function slotRecSpent(){ const d=D(); return [1,2,3,4,5].filter(l=>d.slots[l-1]&&S.slotUsed[l-1]>0); }
function openSlotRecovery(r,afterRest){
 const budget=slotRecBudget(r); const sel=[0,0,0,0,0,0,0,0,0];
 const draw=()=>{
  const d=D(); const spentLv=slotRecSpent(); const total=sel.reduce((a,n,i)=>a+n*(i+1),0);
  let h='<div class="row"><h2 class="sp">'+esc(r.n)+'</h2><span class="tag">'+esc(r.src||"")+'</span></div>';
  h+='<p class="sm">Pick spent slots to get back: up to <b>'+budget+'</b> combined slot level'+(budget>1?'s':'')+', none 6th or higher. Once per long rest, at the end of a short rest.</p>';
  if(resLeft(r)<1) h+='<p class="sm mut">Already used since your last long rest.</p>';
  else if(!spentLv.length) h+='<p class="sm mut">You have no spent slots of 5th level or lower to recover.</p>';
  else h+=spentLv.map(l=>{ const left=budget-total; const canAdd=sel[l-1]<S.slotUsed[l-1]&&l<=left;
   return '<div class="rsrc"><span class="sp"><b>'+ord(l)+' level</b><small>'+S.slotUsed[l-1]+' spent \u00b7 '+l+' level'+(l>1?'s':'')+' each</small></span><div class="counter"><button class="cbtn" data-rcm="'+l+'" aria-label="One fewer"'+(sel[l-1]<1?' disabled':'')+'>\u2212</button><b style="min-width:40px;font-size:20px">'+sel[l-1]+'</b><button class="cbtn" data-rcp="'+l+'" aria-label="One more"'+(canAdd?'':' disabled')+'>+</button></div></div>'; }).join("");
  if(resLeft(r)>0&&spentLv.length) h+='<p class="sm mut">Using '+total+' of '+budget+'.</p>';
  h+='<div class="grid g2"><button class="btn" id="rcNo">'+(afterRest?'Skip':'Cancel')+'</button><button class="btn pri" id="rcYes"'+(total>0&&resLeft(r)>0?'':' disabled')+'>Recover slots</button></div>';
  openSheet(h);
  document.querySelectorAll("[data-rcp]").forEach(b=>b.onclick=()=>{ sel[+b.dataset.rcp-1]++; draw(); });
  document.querySelectorAll("[data-rcm]").forEach(b=>b.onclick=()=>{ const i=+b.dataset.rcm-1; sel[i]=Math.max(0,sel[i]-1); draw(); });
  $("rcNo").onclick=closeSheet;
  $("rcYes").onclick=()=>{ const got=[]; sel.forEach((n,i)=>{ for(let k=0;k<n;k++) got.push(ord(i+1)); });
   act(r.n+": regained "+got.join(", "),()=>{ sel.forEach((n,i)=>{ S.slotUsed[i]=Math.max(0,S.slotUsed[i]-n); }); useRes(r); },true); closeSheet(); };
 };
 draw();
}

// ================= Slots =================
function slotAvail(l){ const d=D(); return d.slots[l-1]-S.slotUsed[l-1]+S.slotExtra[l-1]; }
function useSlot(l){ if(S.slotExtra[l-1]>0) S.slotExtra[l-1]--; else S.slotUsed[l-1]=Math.min(D().slots[l-1],S.slotUsed[l-1]+1); }
function pactAvail(){ const p=D().pact; return p?Math.max(0,p[0]-S.pactUsed):0; }
function slotsCard(){
 const d=D(); if(!d.slots.some(x=>x)&&!d.pact) return '';
 let h='<div class="card"><div class="row"><h2 class="sp">Spell slots</h2><span class="mut sm">Tap a slot to mark it</span></div>';
 d.slots.forEach((n,i)=>{ if(!n&&!S.slotExtra[i]) return; const used=S.slotUsed[i];
  h+='<div class="slot"><span class="lv">'+ord(i+1)+'</span><div class="pips">'+Array.from({length:n},(_,k)=>'<button class="pip'+(k<n-used?' full':'')+'" data-sl="'+(i+1)+'" data-k="'+k+'" aria-label="'+ord(i+1)+' level slot"></button>').join("")+Array.from({length:S.slotExtra[i]},()=>'<span class="pip x full" title="Extra slot"></span>').join("")+'</div></div>'; });
 if(d.pact){ h+='<div class="slot"><span class="lv">Pact</span><div class="pips">'+Array.from({length:d.pact[0]},(_,k)=>'<button class="pip pact'+(k<d.pact[0]-S.pactUsed?' full':'')+'" data-pk="'+k+'"></button>').join("")+'</div><span class="mut sm">'+ord(d.pact[1])+' level \u00b7 short rest</span></div>'; }
 return h+'</div>';
}
function bindSlots(){
 document.querySelectorAll("[data-sl]").forEach(b=>b.onclick=()=>{ const l=+b.dataset.sl, k=+b.dataset.k, n=D().slots[l-1]; act("",()=>{ const avail=n-S.slotUsed[l-1]; S.slotUsed[l-1]=k<avail?n-k:n-k-1; S.slotUsed[l-1]=Math.max(0,Math.min(n,S.slotUsed[l-1])); },true); });
 document.querySelectorAll("[data-pk]").forEach(b=>b.onclick=()=>{ const k=+b.dataset.pk, n=D().pact[0]; act("",()=>{ const avail=n-S.pactUsed; S.pactUsed=k<avail?n-k:n-k-1; S.pactUsed=Math.max(0,Math.min(n,S.pactUsed)); },true); });
}

// ================= Play tab =================
function renderPlay(){
 const v=$("v-play");
 if(!S){ v.innerHTML=welcomeCard(); bindWelcome(); return; }
 const d=D();
 let h='';
 if(!S.classes.length) h+='<div class="card"><h2>Start building</h2><p class="sm">This character has no class yet. The Build tab walks you through race, class, background, ability scores, skills, feats, spells and gear.</p><button class="btn pri" id="goBuild">Open Build</button></div>';
 if(S.hp<=0&&S.classes.length){
  h+='<div class="card" style="border-color:var(--ember)"><div class="row"><h2 class="sp" style="color:var(--ember)">'+(S.death.f>=3?'Dead':S.death.s>=3?'Stable at 0 HP':'Down and dying')+'</h2><button class="btn sm red" id="dsRoll"'+(S.death.f>=3||S.death.s>=3?' disabled':'')+'>Roll death save</button></div>';
  h+='<div class="row" style="margin-top:8px"><span>Successes</span>'+[0,1,2].map(i=>'<span class="pip'+(i<S.death.s?' full':'')+'" style="width:24px;height:24px"></span>').join("")+'<span class="sp"></span><span>Failures</span>'+[0,1,2].map(i=>'<span class="pip'+(i<S.death.f?' full':'')+'" style="width:24px;height:24px;border-color:var(--ember);'+(i<S.death.f?'background:var(--ember)':'')+'"></span>').join("")+'</div></div>';
 }
 const TB=typeof tableOn==="function"&&tableOn();
 if(TB) h+=encCard();
 h+='<div class="grid g3 g3w" style="margin-bottom:12px">'+
  '<button class="stat" id="stAC"><b>'+d.ac+'</b><small>Armor class</small></button>'+
  '<button class="stat" id="stInit"><b>'+sg(d.init)+'</b><small>Initiative</small></button>'+
  '<div class="stat"><b>'+d.speed+'</b><small>Speed (ft)</small></div>'+
  '<div class="stat"><b>'+sg(d.prof)+'</b><small>Proficiency</small></div>'+
  (d.sc?'<div class="stat"><b>'+d.sc.dc+'</b><small>Spell save DC</small></div><div class="stat"><b>'+sg(d.sc.atk)+'</b><small>Spell attack</small></div>':'<div class="stat"><b>'+d.passPer+'</b><small>Passive Perception</small></div><button class="stat" id="stInsp"><b>'+(S.insp?'Yes':'No')+'</b><small>Inspiration</small></button>')+'</div>';
 if(!cbtOn()&&!TB) h+='<button class="btn pri cbton" id="cbStart">Roll initiative<small>Starts combat and opens the combat tracker</small></button>';
 h+=combatCard();
 // attacks
 const ws=weaponList().filter(w=>w.eq||w.unarmed);
 h+='<div class="card"><div class="row"><h2 class="sp">Attacks</h2><button class="btn sm" id="toGear">Gear</button></div>'+ws.map(w=>{ const st=wStats(w); return '<button class="sp-item" data-atk="'+esc(w.id)+'"><span class="ic">'+(w.item?icon(w.item,38):'\u270a')+'</span><span class="sp"><span class="nm">'+esc(w.n)+'</span><span class="meta">'+esc(dmgText(st))+' '+esc(w.type)+(w.range?' \u00b7 '+esc(w.range)+' ft':'')+'</span></span><span class="q">'+sg(st.hit)+'</span></button>'; }).join("")+(ws.length<2?'<p class="mut sm">Add weapons on the Gear tab and mark them as carried.</p>':'')+'</div>';
 h+=slotsCard();
 // resources
 if(d.res.length){
  h+='<div class="card"><h2>Resources</h2>'+d.res.map(r=>'<div class="rsrc"><span class="sp"><b>'+esc(r.n)+(r.die?' \u00b7 '+r.die:'')+'</b><small>'+esc(r.src)+' \u00b7 '+(r.rest==="short"?"short rest":r.rest==="dawn"?"dawn":"long rest")+(r.note?' \u00b7 '+esc(r.note):'')+'</small></span><div class="counter"><button class="cbtn" data-rm="'+esc(r.key)+'" aria-label="Use one">\u2212</button><b style="min-width:58px;font-size:20px">'+(r.inf?'\u221e':resLeft(r)+'/'+r.max)+'</b><button class="cbtn" data-rp="'+esc(r.key)+'" aria-label="Give one back">+</button></div><button class="btn sm" data-ru="'+esc(r.key)+'">Use</button></div>').join("")+'</div>';
 }
 // scales
 const scl=d.scales.filter(s=>s.id!=="attacks");
 if(scl.length) h+='<div class="card"><h2>Class numbers</h2><div class="cond">'+scl.map(s=>/\d*d\d+/.test(s.v)?'<button class="chip" data-scale="'+esc(s.v)+'" data-sn="'+esc(s.n)+'">'+esc(s.n)+': <b>'+esc(s.v)+'</b></button>':'<span class="chip">'+esc(s.n)+': <b>'+esc(s.v)+'</b></span>').join("")+'</div></div>';
 // conditions etc
 h+='<div class="card"><div class="row"><h2 class="sp">Conditions</h2>'+(S.conc?'<button class="chip warn" id="concX">Concentrating: '+esc(S.conc)+' \u2715</button>':'')+'</div><div class="cond" style="margin-top:8px">'+CONDITIONS.map(c=>'<button class="chip'+(S.conds.includes(c[0])?' on':'')+'" data-cond="'+c[0]+'" title="'+esc(c[1])+'">'+c[0]+'</button>').join("")+'</div>';
 const on=CONDITIONS.filter(c=>S.conds.includes(c[0]));
 if(on.length) h+='<ul class="list sm" style="margin-top:8px">'+on.map(c=>'<li><b>'+c[0]+':</b> '+esc(c[1])+'</li>').join("")+'</ul>';
 h+='<div class="row" style="margin-top:10px"><span class="sp"><b>Exhaustion</b> <span class="mut sm">'+(S.exh?esc(EXH.slice(1,S.exh+1).join("; ")):"none")+'</span></span><div class="counter"><button class="cbtn" id="exM">\u2212</button><b>'+S.exh+'</b><button class="cbtn" id="exP">+</button></div></div>';
 if(S.exh>=6) h+='<p class="bad sm"><b>Exhaustion 6: death.</b></p>';
 h+='</div>';
 h+='<div class="card"><h2>Rest</h2><div class="grid g2"><button class="btn" id="sr">Short rest</button><button class="btn" id="lr">Long rest</button></div><p class="mut sm" style="margin:8px 0 0">Hit Dice: '+Object.entries(hdMax()).map(([s,n])=>hdLeft(s)+'/'+n+' d'+s).join(", ")+'</p>'+(S.restUndo?'<button class="btn sm" id="undoRest" style="margin-top:8px">Undo the last rest</button>':'')+'</div>';
 h+='<div class="card"><h2>Quick rolls</h2><div class="grid g3">'+AB.map(a=>'<button class="btn sm" data-sv="'+a+'">'+a+' save '+sg(saveBonus(a))+'</button>').join("")+'</div></div>';
 v.innerHTML=h;
 bindPlay();
}
function bindPlay(){
 const q=(id,f)=>{ const e=$(id); if(e) e.onclick=f; };
 q("goBuild",()=>go("build")); q("dsRoll",deathSave); q("cbStart",rollInit); q("toGear",()=>go("gear"));
 q("stInit",rollInit); q("stAC",()=>toast("AC "+D().ac+" from "+D().acNote,false)); q("stInsp",()=>act("",()=>S.insp=!S.insp));
 q("sr",openShortRest); q("lr",openLongRest); q("undoRest",undoRest);
 q("concX",()=>act("Stopped concentrating",()=>S.conc=null));
 q("exM",()=>act("Exhaustion "+Math.max(0,S.exh-1),()=>S.exh=Math.max(0,S.exh-1)));
 q("exP",()=>act("Exhaustion "+Math.min(6,S.exh+1)+": "+EXH[Math.min(6,S.exh+1)],()=>{ S.exh=Math.min(6,S.exh+1); if(S.exh>=6){ S.hp=0; S.death={s:0,f:3}; } }));
 document.querySelectorAll("[data-atk]").forEach(b=>b.onclick=()=>attack(b.dataset.atk));
 document.querySelectorAll("[data-cond]").forEach(b=>b.onclick=()=>{ const c=b.dataset.cond; act("",()=>{ if(S.conds.includes(c)) S.conds=S.conds.filter(x=>x!==c); else { S.conds.push(c); if(INCAP.includes(c)&&S.conc){ toast("Concentration on "+S.conc+" ends: you're "+c.toLowerCase(),true); S.conc=null; } } }); });
 document.querySelectorAll("[data-rm]").forEach(b=>b.onclick=()=>{ const r=D().res.find(x=>x.key===b.dataset.rm); if(isSlotRec(r)) return openSlotRecovery(r); if(r&&(r.inf||resLeft(r)>0)) act(r.n+": "+(resLeft(r)-1)+" left",()=>useRes(r)); });
 document.querySelectorAll("[data-rp]").forEach(b=>b.onclick=()=>{ const r=D().res.find(x=>x.key===b.dataset.rp); if(r) act("",()=>giveRes(r)); });
 document.querySelectorAll("[data-ru]").forEach(b=>b.onclick=()=>{ const r=D().res.find(x=>x.key===b.dataset.ru); if(r) useResSheet(r); });
 document.querySelectorAll("[data-scale]").forEach(b=>b.onclick=()=>{ const v=b.dataset.scale.replace(/^d/,"1d"); dmgRoll(b.dataset.sn,v,""); });
 document.querySelectorAll("[data-sv]").forEach(b=>b.onclick=()=>rollSave(b.dataset.sv));
 bindSlots(); bindCombat(); if(typeof bindEncCard==="function") bindEncCard();
}
