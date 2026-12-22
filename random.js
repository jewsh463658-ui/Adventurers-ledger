"use strict";
// ================= Random character =================
// Rolls up a complete, playable character from the app's own rules data:
// race, subrace, background, class and subclass, scores placed for the class,
// skills, expertise, improvements or feats, class choices, spells and starting gear.
const RZ_ORDER={Barbarian:["STR","CON","DEX"],Bard:["CHA","DEX","CON"],Cleric:["WIS","CON","STR"],Druid:["WIS","CON","DEX"],Monk:["DEX","WIS","CON"],
 Paladin:["STR","CHA","CON"],Ranger:["DEX","WIS","CON"],Rogue:["DEX","CON","INT"],Sorcerer:["CHA","CON","DEX"],Warlock:["CHA","CON","DEX"],Wizard:["INT","CON","DEX"],Artificer:["INT","CON","DEX"]};
const RZ_GEAR={Barbarian:{w:["Greataxe","Handaxe"],a:[],p:"Explorer's Pack"},Bard:{w:["Rapier","Dagger"],a:["Leather"],p:"Entertainer's Pack"},
 Cleric:{w:["Mace"],a:["Scale Mail","Shield"],p:"Priest's Pack"},Druid:{w:["Scimitar"],a:["Leather","Shield"],p:"Explorer's Pack"},
 FighterSTR:{w:["Longsword","Javelin"],a:["Chain Mail","Shield"],p:"Dungeoneer's Pack"},FighterDEX:{w:["Longbow","Shortsword"],a:["Leather"],p:"Explorer's Pack"},
 Monk:{w:["Shortsword","Dart"],a:[],p:"Explorer's Pack"},Paladin:{w:["Longsword","Javelin"],a:["Chain Mail","Shield"],p:"Priest's Pack"},
 Ranger:{w:["Longbow","Shortsword"],a:["Leather"],p:"Explorer's Pack"},Rogue:{w:["Rapier","Shortbow","Dagger"],a:["Leather"],p:"Burglar's Pack"},
 Sorcerer:{w:["Crossbow, light","Dagger"],a:[],p:"Explorer's Pack"},Warlock:{w:["Crossbow, light","Dagger"],a:["Leather"],p:"Scholar's Pack"},
 Wizard:{w:["Quarterstaff","Dagger"],a:[],p:"Scholar's Pack"},Artificer:{w:["Crossbow, light","Club"],a:["Scale Mail","Shield"],p:"Dungeoneer's Pack"}};
const RZ_UPGRADE={5:{"Leather":"Studded Leather","Scale Mail":"Breastplate"},9:{"Leather":"Studded Leather","Scale Mail":"Half Plate","Chain Mail":"Splint"},13:{"Leather":"Studded Leather","Scale Mail":"Half Plate","Chain Mail":"Plate"}};
const RZ_FIRST=["Aela","Bram","Cora","Dorn","Elara","Fen","Garrick","Hessa","Ivo","Jora","Kael","Lira","Maren","Nyx","Orin","Pella","Quill","Rook","Sable","Tamsin","Ulric","Vesna","Wren","Xan","Yara","Zev","Ashka","Brin","Corwin","Dessa","Eldon","Finch","Greta","Hollis","Isolde","Jasper","Kestra","Lorcan","Mira","Nessa","Oswin","Petra","Rhys","Selka","Thorne","Una","Varis","Wynn"];
const RZ_LAST=["Ashdown","Blackthorn","Coldwater","Duskmantle","Emberfall","Frostvale","Greenbough","Hollowell","Ironfoot","Juniper","Kettleburn","Longstride","Moonwhisper","Nightbreeze","Oakheart","Pebblebrook","Quickwater","Ravenscar","Stonehelm","Thistledown","Underhill","Valewind","Whitlock","Yarrow"];
const RZ_ALIGN=["Lawful good","Neutral good","Chaotic good","Lawful neutral","Neutral","Chaotic neutral","Lawful evil","Neutral evil","Chaotic evil"];
const rzPick=a=>a[Math.floor(Math.random()*a.length)];
const rzShuffle=a=>{ a=[...a]; for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
const rzN=(a,n)=>rzShuffle(a).slice(0,Math.max(0,n));
const rz4d6=()=>{ const r=[rnd(6),rnd(6),rnd(6),rnd(6)].sort((a,b)=>a-b); return r[1]+r[2]+r[3]; };
function rzOrder(c,fighterStyle){
 let p=RZ_ORDER[c.name];
 if(c.name==="Fighter") p=fighterStyle==="DEX"?["DEX","CON","WIS"]:["STR","CON","DEX"];
 if(!p){ const a=c.ability||(c.mc&&c.mc.req&&c.mc.req[0]&&c.mc.req[0][0])||rzPick(AB); p=[a,"CON",a==="DEX"?"WIS":"DEX"]; }
 return [...p,...rzShuffle(AB.filter(a=>!p.includes(a)))];
}
function rzItem(t,n){
 const I=IX(); const it={id:uid(),n,qty:1,eq:true,note:""};
 if(t==="w"){ const w=I.weapons.get(n); if(!w) return null; it.kind="weapon"; it.base=n; if(w.ranged&&/ammunition/i.test(w.props||"")) it.ammo=20; if(/^(Handaxe|Javelin|Dart)$/.test(n)) it.qty=n==="Dart"?10:n==="Javelin"?4:2; }
 else if(t==="a"){ const a=I.armor.get(n); if(!a) return null; it.kind=a.type==="Shield"?"shield":"armor"; it.base=n; }
 else { const g=I.gear.get(n); if(!g) return null; it.kind="gear"; it.eq=false; it.note=g.x||""; }
 return it;
}
// opt: {name, max, exact, cls, race, scores:"roll"|"std"}
function randomChar(opt){
 const I=IX();
 const races=[...I.races.values()], bgs=[...I.bgs.values()], classes=[...I.classes.values()];
 const lvl=opt.exact?opt.max:1+Math.floor(Math.random()*opt.max);
 const C=(opt.cls&&I.classes.get(opt.cls))||rzPick(classes);
 const R=(opt.race&&I.races.get(opt.race))||rzPick(races);
 const SR=(R.subraces||[]).length?rzPick(R.subraces):null;
 const B=rzPick(bgs);
 const style=Math.random()<.6?"STR":"DEX";
 const order=rzOrder(C,style);
 const c=newChar((opt.name||"").trim()||rzPick(RZ_FIRST)+" "+rzPick(RZ_LAST));
 c.race=R.n; c.subrace=SR?SR.n:""; c.bg=B.n; c.align=rzPick(RZ_ALIGN);
 c.classes=[{c:C.name,lvl,sub:""}];
 if(C.subclassAt&&lvl>=C.subclassAt&&(C.subclasses||[]).length) c.classes[0].sub=rzPick(C.subclasses).n;
 // scores: best values to the class's key abilities
 const vals=(opt.scores==="std"?[...STD_ARRAY]:AB.map(rz4d6)).sort((a,b)=>b-a);
 order.forEach((a,i)=>c.base[a]=vals[i]);
 const kS=S,kD=_D,kK=_Dkey;
 try{
  S=c; _D=null;
  // race bonuses that are chosen rather than fixed
  const fixed={}; [R,SR].forEach(o=>{ if(o&&o.asi) for(const k in o.asi) fixed[k]=(fixed[k]||0)+o.asi[k]; });
  const flex=R.flexible||(SR&&SR.flexible); const ch=(SR&&SR.asiChoice)||R.asiChoice;
  if(flex||!Object.keys(fixed).length){ c.raceAsi[order[0]]=2; c.raceAsi[order[1]]=1; }
  else if(ch&&ch.count){ order.filter(a=>!(ch.not||[]).includes(a)&&!fixed[a]).slice(0,ch.count).forEach(a=>c.raceAsi[a]=(c.raceAsi[a]||0)+(ch.amt||1)); }
  // skills: race, background, class, then any free picks
  const addSk=s=>{ if(s&&!c.skills.includes(s)) c.skills.push(s); };
  [R,SR].forEach(o=>((o&&o.prof&&o.prof.skills)||[]).forEach(addSk));
  (B.skills||[]).forEach(addSk);
  const allSk=SKILLS.map(s=>s[0]);
  if(B.skillChoice) rzN(allSk.filter(s=>!c.skills.includes(s)),B.skillChoice).forEach(addSk);
  [R,SR].forEach(o=>{ const q=o&&o.skillChoice; if(q&&q.count) rzN((q.from&&q.from.length?q.from:allSk).filter(s=>!c.skills.includes(s)),q.count).forEach(addSk); });
  if(C.skills){ const from=(C.skills.from&&C.skills.from.length?C.skills.from:allSk).filter(s=>!c.skills.includes(s)); rzN(from,C.skills.count||2).forEach(addSk); }
  const exp=(C.name==="Rogue"?[[1,2],[6,2]]:C.name==="Bard"?[[3,2],[10,2]]:[]).reduce((n,[l,k])=>n+(lvl>=l?k:0),0);
  if(exp) c.expertise=rzN(c.skills,exp);
  // Ability Score Improvements: mostly raise the main score, sometimes take a feat
  const feats=[...I.feats.values()].filter(f=>!f.pre);
  (C.asi||[]).filter(l=>l<=lvl).forEach(()=>{
   _D=null; const sc=D().score;
   const fOpts=f=>{ const asi=f.asi||""; return asi==="any"?AB:asi?asi.split("|"):[]; };
   const okF=feats.filter(f=>!c.feats.includes(f.n)&&(!fOpts(f).length||fOpts(f).some(a=>sc[a]<20)));
   if(Math.random()<.3&&okF.length){ const f=rzPick(okF); c.feats.push(f.n); const opts=fOpts(f); if(opts.length) c.featAsi[f.n]=order.find(x=>opts.includes(x)&&sc[x]<20)||opts.find(x=>sc[x]<20); return; }
   const room=order.filter(a=>sc[a]<20);
   if(!room.length) return;
   if(sc[room[0]]<=18) c.abAdd[room[0]]=(+c.abAdd[room[0]]||0)+2;
   else { c.abAdd[room[0]]=(+c.abAdd[room[0]]||0)+1; const b=room[1]||room[0]; c.abAdd[b]=(+c.abAdd[b]||0)+1; }
  });
  _D=null;
  // class choices: fighting styles, invocations, metamagic and the like
  choiceSlots().forEach(({ch,n})=>{ const opts=(ch.options||[]).filter(o=>!o.min||o.min<=lvl).map(o=>o.n); c.picks[ch.id]=rzN(opts,n); });
  // spells
  _D=null; const d=D(); const pool=[...I.spells.values()];
  d.casters.forEach(x=>{
   const onList=s=>(s.cls||[]).includes(x.list)||(s.cls||[]).includes(x.c);
   const have=new Set(c.spells.map(e=>e.n));
   const take=(l,n,prep)=>{ for(let k=0;k<n;k++){ const lv=l==null?1+Math.floor(Math.random()*Math.max(1,x.maxL)):l; let opts=pool.filter(s=>s.l===lv&&onList(s)&&!have.has(s.n)); if(!opts.length&&l==null) opts=pool.filter(s=>s.l>=1&&s.l<=x.maxL&&onList(s)&&!have.has(s.n)); if(!opts.length) return; const s=rzPick(opts); have.add(s.n); c.spells.push({n:s.n,c:x.c,prep}); } };
   if(x.cantrips) take(0,x.cantrips,true);
   if(!x.maxL) return;
   if(x.prepares==="spellbook"){ const book=6+2*(x.lvl-1); const before=c.spells.length; take(null,book,false); c.spells.slice(before).slice(0,x.prepMax||0).forEach(e=>e.prep=true); }
   else if(x.prepares==="prepared") take(null,x.prepMax||1,true);
   else take(null,x.known||0,true);
  });
  // starting gear, a little better at higher levels
  const g=RZ_GEAR[C.name==="Fighter"?"Fighter"+style:C.name]||{w:["Dagger"],a:["Leather"],p:"Explorer's Pack"};
  const up=lvl>=13?RZ_UPGRADE[13]:lvl>=9?RZ_UPGRADE[9]:lvl>=5?RZ_UPGRADE[5]:{};
  g.w.forEach(n=>{ const it=rzItem("w",n); if(it) c.items.push(it); });
  g.a.forEach(n=>{ const it=rzItem("a",up[n]||n); if(it) c.items.push(it); });
  const pk=rzItem("g",g.p); if(pk) c.items.push(pk);
  c.money.gp=10*lvl*lvl+rnd(20)*lvl;
  _D=null; c.hp=D().maxHP;
 } finally { S=kS; _D=kD; _Dkey=kK; }
 c.notes="Rolled up at random: "+charLine(c)+".";
 return c;
}

// ----- The sheet -----
let RZ={name:"",max:5,exact:false,cls:"",race:"",scores:"roll"};
function openRandom(fromDM){
 if(!dataReady) return toast("Rules are still loading. Try again in a moment.",false);
 const I=IX();
 let h='<h2>Random character</h2><p class="sm mut">Rolls race, class, subclass, background, scores, skills, feats, spells and gear. Change anything on Build afterwards.</p>';
 h+='<label class="fld"><span>Name (blank for a random one)</span><input class="in" id="rzName" maxlength="60" value="'+esc(RZ.name)+'"></label>';
 h+='<div class="f2"><label class="fld"><span>Highest level</span><input class="in" id="rzMax" type="number" inputmode="numeric" min="1" max="20" value="'+RZ.max+'"></label><label class="fld"><span>Level</span><select class="in" id="rzExact"><option value="0"'+(RZ.exact?'':' selected')+'>Random, up to it</option><option value="1"'+(RZ.exact?' selected':'')+'>Exactly that</option></select></label></div>';
 h+='<div class="f2"><label class="fld"><span>Class</span><select class="in" id="rzCls"><option value="">Any class</option>'+[...I.classes.keys()].sort().map(k=>'<option'+(RZ.cls===k?' selected':'')+'>'+esc(k)+'</option>').join("")+'</select></label><label class="fld"><span>Race</span><select class="in" id="rzRace"><option value="">Any race</option>'+[...I.races.keys()].sort().map(k=>'<option'+(RZ.race===k?' selected':'')+'>'+esc(k)+'</option>').join("")+'</select></label></div>';
 h+='<div class="fld"><span class="sm"><b>Ability scores</b></span><div class="seg" id="rzSc" style="margin-top:4px"><button data-v="roll" class="'+(RZ.scores==="roll"?'on':'')+'">Roll 4d6</button><button data-v="std" class="'+(RZ.scores==="std"?'on':'')+'">Standard array</button></div></div>';
 h+='<div class="grid g2" style="margin-top:12px"><button class="btn" id="rzNo">Cancel</button><button class="btn pri" id="rzGo">Roll it</button></div>';
 openSheet(h);
 const grab=()=>{ RZ.name=$("rzName").value; RZ.max=Math.max(1,Math.min(20,parseInt($("rzMax").value,10)||1)); RZ.exact=$("rzExact").value==="1"; RZ.cls=$("rzCls").value; RZ.race=$("rzRace").value; };
 document.querySelectorAll("#rzSc button").forEach(b=>b.onclick=()=>{ grab(); RZ.scores=b.dataset.v; openRandom(fromDM); });
 $("rzNo").onclick=closeSheet;
 $("rzGo").onclick=()=>{ grab(); rollRandom(fromDM,null); };
}
function rollRandom(fromDM,replaceId){
 const c=randomChar(RZ);
 const i=replaceId?DB.chars.findIndex(x=>x.id===replaceId):-1;
 if(i>=0){ const old=DB.chars[i]; c.id=old.id; DB.chars[i]=c; if(S&&S.id===old.id) S=c; }
 else DB.chars.push(c);
 c.savedAt=Date.now();
 if(fromDM){ if(!DB.dm.list.some(e=>e.cid===c.id)) DB.dm.list.push(Object.assign(dmFromChar(c),{npc:1})); }
 else useChar(c.id);
 _D=null; persist(); renderAll(); randomResult(c,fromDM);
}
function randomResult(c,fromDM){
 const st=statsFor(c);
 let h='<div class="row"><span class="av" style="width:52px;height:52px">'+avatarHTML(c)+'</span><span class="sp"><h2>'+esc(c.name)+'</h2><p class="sm mut" style="margin:2px 0 0">'+esc(charLine(c))+'</p></span></div>';
 h+='<div class="f3" style="margin:12px 0">'+AB.map(a=>'<div class="abil"><small>'+a+'</small><div class="m">'+st.score[a]+'</div><span class="sm mut">'+sg(mod(st.score[a]))+'</span></div>').join("")+'</div>';
 h+='<p class="sm"><b>'+st.max+'</b> HP \u00b7 AC <b>'+st.ac+'</b> \u00b7 initiative <b>'+sg(st.init)+'</b>'+(c.spells.length?' \u00b7 <b>'+c.spells.length+'</b> spells':'')+(c.feats.length?' \u00b7 feats: '+esc(c.feats.join(", ")):'')+'</p>';
 h+='<p class="sm mut">'+esc(c.align)+' \u00b7 '+esc(c.items.map(i=>i.n).join(", "))+'</p>';
 h+='<div class="grid g2" style="margin-top:12px"><button class="btn" id="rzAgain">Reroll</button><button class="btn pri" id="rzKeep">'+(fromDM?'Keep':'Play '+esc(c.name.split(" ")[0]))+'</button></div>';
 h+=fromDM?'<p class="sm mut">Added to the encounter. It\'s also in your characters list, so you can open the full sheet any time.</p>':'';
 openSheet(h);
 $("rzAgain").onclick=()=>rollRandom(fromDM,c.id);
 $("rzKeep").onclick=()=>{ RZ.name=""; closeSheet(); if(!fromDM&&joinCode){ go("dm"); openJoin(joinCode); } else if(!fromDM){ go("play"); toast("Now playing "+c.name,false); } };
}
