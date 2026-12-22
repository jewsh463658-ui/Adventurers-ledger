"use strict";
// ================= Class powers: one list for the Powers tab and the combat menus =================
// powers() lists what the current character can spend or invoke: metamagic's sorcery points, pact
// invocations, ki, maneuvers, Channel Divinity, smites and so on. Each entry says what it costs, which
// part of the turn it uses, whether it needs a target, and what happens next (save, dice, condition).
//   e    "a" action, "b" bonus action, "r" reaction, "" free or part of something else
//   hit  used when a weapon attack hits: "any" | "melee" | "bow" | "unarmed"      miss: used on a miss
//   t    "one" | "many" | "self" | ""      side "foe" | "ally"
//   cost {key,n} from a resource, {slot:1} a spell slot, {pact:1} a pact slot      use {k,max,rest} own uses
//   amt  {min,max,l,per} a number the player picks (extra ki, healing points)
const pwTB=()=>typeof tableOn==="function"&&tableOn();
const pwDC=ab=>{ const d=D(); return 8+d.prof+d.m[ab]; };
function pwPicks(id){ const s=choiceSlots().find(o=>o.ch.id===id); if(!s) return []; return (S.picks[id]||[]).map(n=>(s.ch.options||[]).find(o=>o.n===n)||{n,x:""}); }
// feature text by name from the character's classes and subclasses
function pwFeat(name){ for(const x of D().cls) for(const o of [x.sub,x.data]) if(o) for(const l in (o.levels||{})) if(+l<=x.lvl){ const f=o.levels[l].find(q=>q.f.toLowerCase().startsWith(name.toLowerCase())); if(f) return f; } return null; }
// read the turn cost, save and dice out of a feature's text
function pwRead(x){
 const t=String(x||""), o={e:""};
 if(/^(\d+ ki,? ?:?\s*)?action\b/i.test(t)) o.e="a"; else if(/bonus[- ]action/i.test(t)) o.e="b"; else if(/reaction/i.test(t)) o.e="r"; else if(/\baction\b/i.test(t)) o.e="a";
 const sv=t.match(/\b(STR|DEX|CON|INT|WIS|CHA)\b(?: or [A-Z]{3})? save/); if(sv) o.save=sv[1];
 if(/half on (a )?success/i.test(t)) o.half=true;
 if(sv||/creature|undead|foe|target/i.test(t)) o.t=/\beach\b|creatures|hostile/i.test(t)?"many":"one";
 return o;
}
// invocations that cast a spell: how often, and what it costs
const INV_SPELLS={"Armor of Shadows":["Mage Armor","will"],"Ascendant Step":["Levitate","will"],"Beast Speech":["Speak with Animals","will"],"Eldritch Sight":["Detect Magic","will"],"Fiendish Vigor":["False Life","will"],"Mask of Many Faces":["Disguise Self","will"],"Master of Myriad Forms":["Alter Self","will"],"Misty Visions":["Silent Image","will"],"Otherworldly Leap":["Jump","will"],"Visions of Distant Realms":["Arcane Eye","will"],"Whispers of the Grave":["Speak with Dead","will"],"Shroud of Shadow":["Invisibility","will"],"Chains of Carceri":["Hold Monster","will"],
 "Bewitching Whispers":["Compulsion","pact"],"Dreadful Word":["Confusion","pact"],"Minions of Chaos":["Conjure Elemental","pact"],"Mire the Mind":["Slow","pact"],"Sculptor of Flesh":["Polymorph","pact"],"Sign of Ill Omen":["Bestow Curse","pact"],"Thief of Five Fates":["Bane","pact"],
 "Trickster's Escape":["Freedom of Movement","long"],"Undying Servitude":["Animate Dead","long"],"Gift of the Depths":["Water Breathing","long"]};
const INV_BLAST={"Repelling Blast":"each beam that hits can push the target up to 10 ft away","Grasp of Hadar":"once a turn, a hit can pull the target 10 ft closer","Lance of Lethargy":"once a turn, a hit cuts the target's speed by 10 ft until your next turn","Eldritch Spear":"range is 300 ft"};
function pwInvSpells(){ return pwPicks("eldritch-invocations").filter(o=>INV_SPELLS[o.n]&&SPELL(INV_SPELLS[o.n][0])).map(o=>{ const [n,per]=INV_SPELLS[o.n]; return {n,c:"Invocation",prep:true,always:true,innate:{per,ab:"CHA"},src:o.n}; }); }
const pwHasInv=n=>pwPicks("eldritch-invocations").some(o=>o.n===n);
function pwBlastNotes(n){ return n==="Eldritch Blast"?pwPicks("eldritch-invocations").filter(o=>INV_BLAST[o.n]).map(o=>o.n+": "+INV_BLAST[o.n]):[]; }

const MANEUVERS={"Commander's Strike":{e:"b",t:"one",side:"ally",roll:1,note:"Your ally adds the die to the damage of the attack they make with their reaction."},"Disarming Attack":{hit:"any",dmg:1,save:"STR"},"Distracting Strike":{hit:"any",dmg:1},"Evasive Footwork":{e:"",roll:1,note:"Add it to your AC until you stop moving."},"Feinting Attack":{e:"b",t:"one",adv:1,then:"extra"},"Goading Attack":{hit:"any",dmg:1,save:"WIS"},"Lunging Attack":{hit:"melee",dmg:1},"Maneuvering Attack":{hit:"any",dmg:1},"Menacing Attack":{hit:"any",dmg:1,save:"WIS",cond:"Frightened"},"Parry":{e:"r",roll:1,plus:"DEX",note:"Reduce the damage you take by this much."},"Precision Attack":{miss:1,boost:1},"Pushing Attack":{hit:"any",dmg:1,save:"STR"},"Rally":{e:"b",t:"one",side:"ally",temp:1,plus:"CHA"},"Riposte":{e:"r",t:"one",then:"extra"},"Sweeping Attack":{hit:"melee",dmg:1,retarget:1},"Trip Attack":{hit:"any",dmg:1,save:"STR",cond:"Prone"},"Ambush":{e:"",roll:1},"Bait and Switch":{e:"",roll:1,note:"Add it to your AC, or your ally's, until your next turn."},"Brace":{e:"r",t:"one",then:"extra"},"Commanding Presence":{e:"",roll:1},"Grappling Strike":{e:"b",roll:1,note:"Add it to the Athletics check for the grapple."},"Quick Toss":{e:"b",t:"one",then:"extra"},"Tactical Assessment":{e:"",roll:1}};
const SHOTS={"Banishing Arrow":{save:"CHA",late:"force"},"Beguiling Arrow":{d:2,type:"psychic",save:"WIS",cond:"Charmed"},"Bursting Arrow":{d:2,type:"force",t:"many"},"Enfeebling Arrow":{d:2,type:"necrotic",save:"CON"},"Grasping Arrow":{d:2,type:"poison"},"Piercing Arrow":{d:1,type:"piercing",save:"DEX",half:1,t:"many",shot:1},"Seeking Arrow":{d:1,type:"force",save:"DEX",half:1,shot:1},"Shadow Arrow":{d:2,type:"psychic",save:"WIS"}};
const RUNES={"Cloud Rune":{e:"r",t:"one"},"Fire Rune":{hit:"any",dmg:"2d6",type:"fire",save:"STR",cond:"Restrained",full:1},"Frost Rune":{e:"b",t:"self"},"Stone Rune":{e:"r",t:"one",save:"WIS",cond:"Incapacitated"},"Hill Rune":{e:"b",t:"self"},"Storm Rune":{e:"b",t:"self"}};
const DISC={"Fangs of the Fire Snake":{ki:1,e:""},"Fist of Four Thunders":{ki:2,sp:"Thunderwave"},"Fist of Unbroken Air":{ki:2,e:"a",t:"one",save:"STR",half:1,dice:3,cond:"Prone"},"Rush of the Gale Spirits":{ki:2,sp:"Gust of Wind"},"Shape the Flowing River":{ki:1,e:"a"},"Sweeping Cinder Strike":{ki:2,sp:"Burning Hands"},"Water Whip":{ki:2,e:"a",t:"one",save:"DEX",half:1,dice:3,cond:"Prone"},"Clench of the North Wind":{ki:3,sp:"Hold Person"},"Gong of the Summit":{ki:3,sp:"Shatter"},"Flames of the Phoenix":{ki:4,sp:"Fireball"},"Mist Stance":{ki:4,sp:"Gaseous Form"},"Ride the Wind":{ki:4,sp:"Fly"},"Breath of Winter":{ki:6,sp:"Cone of Cold"},"Eternal Mountain Defense":{ki:5,sp:"Stoneskin"},"River of Hungry Flame":{ki:5,sp:"Wall of Fire"},"Wave of Rolling Earth":{ki:6,sp:"Wall of Stone"}};
const CHANNEL={"Preserve Life":l=>({t:"many",side:"ally",save:null,amt:{min:1,max:5*l,l:"HP for each target"},healN:1}),"Radiance of the Dawn":l=>({dmg:"2d10+"+l,type:"radiant",half:true,t:"many"}),"Touch of Death":l=>({hit:"melee",flat:5+2*l,type:"necrotic"}),"Balm of Peace":(l,d)=>({t:"many",side:"ally",heal:"2d6+"+d.m.WIS}),"Twilight Sanctuary":l=>({t:"many",side:"ally",temp:"1d6+"+l}),"Inspiring Smite":l=>({t:"many",side:"ally",temp:"2d8+"+l,e:"b"}),"Turn the Tide":(l,d)=>({t:"many",side:"ally",heal:"1d6+"+Math.max(1,d.m.CHA)}),"Abjure Enemy":()=>({cond:"Frightened"}),"Conquering Presence":()=>({cond:"Frightened"}),"Dreadful Aspect":()=>({cond:"Frightened"}),"Order's Demand":()=>({cond:"Charmed"}),"Charm Animals and Plants":()=>({cond:"Charmed"}),"Nature's Wrath":()=>({cond:"Restrained"}),"Cloak of Shadows":()=>({t:"self",selfCond:"Invisible"}),"Invoke Duplicity":()=>({t:"",conc:1}),"Guided Strike":()=>({miss:1,boostN:10,e:"",t:""}),"War God's Blessing":()=>({t:"one",side:"ally",e:"r"}),"Destructive Wrath":()=>({e:"",t:""}),"Sacred Weapon":()=>({t:"self"}),"Vow of Enmity":()=>({t:"one"}),"Knowledge of the Ages":()=>({t:""}),"Artisan's Blessing":()=>({e:"x",t:""}),"Peerless Athlete":()=>({t:"self"}),"Emissary of Peace":()=>({t:"self"}),"Watcher's Will":()=>({t:"many",side:"ally"}),"Path to the Grave":()=>({t:"one"})};

let _PW=null,_PWk="";
function powers(){
 if(!S||!dataReady) return [];
 const k=JSON.stringify([S.id,S.classes,S.picks,S.feats,S.base,S.abAdd,S.featAsi,S.raceAsi,S.race,S.subrace,S.magGuide,S.ov.prof]);
 if(_PW&&k===_PWk) return _PW; _PWk=k; return _PW=pwBuild();
}
function pwBuild(){
 const d=D(), out=[], L=d.L, seenRes=new Set(["infused-items","sorcery-points","ki","superiority-dice","arcane-shot","channel-divinity","arcane-recovery","natural-recovery","arcanum-6","arcanum-7","arcanum-8","arcanum-9","bardic-inspiration","lay-on-hands","rage","wild-shape","harness-divine-power","eldritch-master","breath-of-the-dragon","aspect-of-the-wyrm","hand-ultimate-mercy","warping-implosion"]);
 const add=(sec,n,o)=>{ if(out.some(q=>q.id===sec+":"+n)) n+=" ("+(o.cls||"2")+")"; out.push(Object.assign({id:sec+":"+n,sec,n,e:"",t:"",side:"foe",x:""},o)); };
 const has=n=>!!pwFeat(n), txt=(n,f)=>(pwFeat(n)||{}).x||f||"";
 const sub=c=>(d.cls.find(x=>x.c===c)||{}).subName||"";
 const res=id=>d.res.find(r=>r.key.endsWith(":"+id));
 const sp=res("sorcery-points"), spC=n=>({key:sp.key,n});
 // ----- sorcerer -----
 if(sp&&L.Sorcerer){
  const el=(allPicks().find(p=>p.ch.id==="dragon-ancestor")||{o:{}}).o.type;
  if(has("Elemental Affinity")) add("sorc","Elemental Affinity: resistance",{cost:spC(1),t:"self",x:"Resist "+(el||"your dragon's")+" damage for 1 hour. (Adding CHA to one damage roll of that type is free.)"});
  if(has("Draconic Presence")) add("sorc","Draconic Presence",{cost:spC(5),e:"a",t:"many",save:"WIS",dc:"CHA",cond:"Frightened",conc:1,x:txt("Draconic Presence")});
  if(res("warping-implosion")) add("sorc","Warping Implosion",{cost:{key:res("warping-implosion").key,n:1},e:"a",t:"many",save:"STR",dc:"CHA",half:true,dmg:"3d10",type:"force",x:txt("Warping Implosion")||"Teleport up to 120 ft; creatures within 30 ft of the space you left are pulled toward it."});
  if(has("Bend Luck")) add("sorc","Bend Luck",{cost:spC(2),e:"r",t:"one",roll:"1d4",x:txt("Bend Luck"),note:"Add or subtract this from the creature's roll."});
  if(S.magGuide) add("sorc","Magical Guidance",{cost:spC(1),x:"Optional rule (TCE): reroll the d20 of a failed ability check and use the new roll."});
 }
 // ----- warlock -----
 if(L.Warlock){
  pwPicks("eldritch-invocations").forEach(o=>{
   if(INV_SPELLS[o.n]) return;
   const cm=Math.max(1,d.m.CHA), w=L.Warlock;
   const v={"Cloak of Flies":{e:"b",t:"many",use:{max:1,rest:"s"},flat:cm,type:"poison",note:"Creatures that end their turn in the aura take this."},"Ghostly Gaze":{e:"a",use:{max:1,rest:"s"},conc:1},"Tomb of Levistus":{e:"r",t:"self",use:{max:1,rest:"s"},selfTemp:10*w,selfCond:"Incapacitated"},"Maddening Hex":{e:"b",t:"many",flat:cm,type:"psychic"},"Relentless Hex":{e:"b",t:"one"},"One with Shadows":{e:"a",t:"self",selfCond:"Invisible"},"Gaze of Two Minds":{e:"a",t:"one",side:"ally"},"Eldritch Smite":{hit:"melee",cost:{pact:1},slotDice:l=>(1+l)+"d8",type:"force",cond:"Prone",condAll:1},"Bond of the Talisman":{e:"a",t:"one",side:"ally",use:{max:d.prof,rest:"l"}},"Protection of the Talisman":{roll:"1d4",use:{max:d.prof,rest:"l"},note:"Add this to the failed save."},"Rebuke of the Talisman":{e:"r",t:"one",flat:d.prof,type:"psychic"}}[o.n];
   add("pact",o.n,Object.assign({x:o.x,passive:!v},v||{}));
  });
  pwPicks("pact-boon").forEach(o=>{ const tal=/Talisman/.test(o.n); add("pact",o.n,Object.assign({x:o.x,passive:!tal,boon:1},tal?{roll:"1d4",use:{max:d.prof,rest:"l"},note:"Add this to the failed ability check."}:{})); });
 }
 // ----- monk -----
 const ki=res("ki");
 if(ki){
  const m=L.Monk, K=(n,o)=>Object.assign({cost:{key:ki.key,n},dc:"WIS"},o), ma=String(d.sv("martial-arts")||"d4").replace(/^1?d/,""), W=d.m.WIS;
  add("ki","Flurry of Blows",K(1,{e:"b",t:"one",then:"flurry",x:"Right after you take the Attack action, make two unarmed strikes."}));
  add("ki","Patient Defense",K(1,{e:"b",t:"self",x:"Take the Dodge action: attacks against you have disadvantage and you have advantage on DEX saves until your next turn."}));
  add("ki","Step of the Wind: Dash",K(1,{e:"b",t:"self",dash:1,x:"Dash, and your jump distance is doubled this turn."}));
  add("ki","Step of the Wind: Disengage",K(1,{e:"b",t:"self",x:"Disengage, and your jump distance is doubled this turn."}));
  if(m>=5) add("ki","Stunning Strike",K(1,{hit:"melee",save:"CON",cond:"Stunned",x:txt("Stunning Strike")}));
  if(has("Focused Aim")) add("ki","Focused Aim",{cost:{key:ki.key,n:1},amt:{min:1,max:3,l:"Ki to spend",per:1},miss:1,boostPer:2,x:txt("Focused Aim")});
  if(has("Quickened Healing")) add("ki","Quickened Healing",K(2,{e:"a",t:"self",heal:"1d"+ma+"+"+d.prof,x:txt("Quickened Healing")}));
  if(m>=14) add("ki","Diamond Soul: reroll a save",K(1,{x:"Reroll a saving throw you failed and use the new roll."}));
  if(m>=18) add("ki","Empty Body",K(4,{e:"a",t:"self",selfCond:"Invisible",x:txt("Empty Body")}));
  if(has("Shadow Arts")) ["Darkness","Darkvision","Pass without Trace","Silence"].forEach(n=>{ if(SPELL(n)) add("ki","Shadow Arts: "+n,K(2,{e:"a",spell:n,x:"Cast "+n+" without material components."})); });
  if(has("Hand of Healing")) add("ki","Hand of Healing",K(1,{e:"a",t:"one",side:"ally",heal:"1d"+ma+"+"+W,x:txt("Hand of Healing")}));
  if(has("Hand of Harm")) add("ki","Hand of Harm",K(1,{hit:"unarmed",dmg:"1d"+ma+"+"+W,type:"necrotic",x:txt("Hand of Harm")}));
  if(res("hand-ultimate-mercy")) add("ki","Hand of Ultimate Mercy",K(5,{e:"a",t:"one",side:"ally",heal:"4d10+"+W,use:{max:1,rest:"l"},x:txt("Hand of Ultimate Mercy")}));
  const br=res("breath-of-the-dragon"); if(br){ const dd=(m>=11?3:2)+"d"+ma, o={e:"a",t:"many",save:"DEX",dc:"WIS",half:true,dmg:dd,type:"",x:txt("Breath of the Dragon")}; add("ki","Breath of the Dragon",Object.assign({cost:{key:br.key,n:1}},o)); add("ki","Breath of the Dragon (2 ki)",Object.assign({cost:{key:ki.key,n:2}},o)); }
  const aw=res("aspect-of-the-wyrm"); if(aw){ add("ki","Aspect of the Wyrm",{cost:{key:aw.key,n:1},e:"b",t:"many",save:"WIS",dc:"WIS",cond:"Frightened",x:txt("Aspect of the Wyrm")}); }
  if(has("Arms of the Astral Self")) add("ki","Arms of the Astral Self",K(1,{e:"b",t:"many",save:"DEX",dmg:"2d"+ma,type:"force",x:txt("Arms of the Astral Self")}));
  if(has("Visage of the Astral Self")) add("ki","Visage of the Astral Self",K(1,{e:"b",t:"self",x:txt("Visage of the Astral Self")}));
  if(has("Awakened Astral Self")) add("ki","Awakened Astral Self",K(5,{e:"b",t:"self",x:txt("Awakened Astral Self")}));
  if(has("Tipsy Sway")) add("ki","Tipsy Sway: redirect a miss",K(1,{e:"r",t:"one",x:txt("Tipsy Sway")}));
  if(has("Drunkard's Luck")) add("ki","Drunkard's Luck",K(2,{x:txt("Drunkard's Luck")}));
  if(has("One with the Blade")) add("ki","Deft Strike",K(1,{hit:"any",dmg:"1d"+ma,type:"weapon",x:"Once per turn when you hit with a kensei weapon, deal extra damage equal to your Martial Arts die."}));
  if(has("Sharpen the Blade")) add("ki","Sharpen the Blade",{cost:{key:ki.key,n:1},amt:{min:1,max:3,l:"Ki to spend (the bonus you get)",per:1},e:"b",t:"self",x:txt("Sharpen the Blade")});
  if(has("Mastery of Death")) add("ki","Mastery of Death",K(1,{t:"self",x:txt("Mastery of Death")}));
  if(has("Touch of the Long Death")) add("ki","Touch of the Long Death",{cost:{key:ki.key,n:1},amt:{min:1,max:10,l:"Ki to spend",per:1},e:"a",t:"one",save:"CON",dc:"WIS",half:true,dmgN:n=>2*n+"d10",type:"necrotic",x:txt("Touch of the Long Death")});
  if(has("Searing Arc Strike")) add("ki","Searing Arc Strike",{cost:{key:ki.key,n:2},amt:{min:0,max:Math.max(0,Math.floor(m/2)-2),l:"Extra ki (+1 spell level each)",per:1},e:"b",spell:"Burning Hands",x:txt("Searing Arc Strike")});
  if(has("Searing Sunburst")) add("ki","Searing Sunburst",{cost:{key:ki.key,n:0},amt:{min:0,max:3,l:"Ki to spend (+2d6 each)",per:1},e:"a",t:"many",save:"CON",dc:"WIS",dmgN:n=>2+2*n+"d6",type:"radiant",x:txt("Searing Sunburst")});
  if(has("Quivering Palm")) add("ki","Quivering Palm",K(3,{hit:"unarmed",x:txt("Quivering Palm")}));
  const cap=m>=17?6:m>=13?5:m>=9?4:m>=5?3:2;
  pwPicks("disciplines").forEach(o=>{ const q=DISC[o.n]; if(!q) return add("ki",o.n,{x:o.x,passive:true}); const x=o.x;
   if(q.sp){ const s=SPELL(q.sp); const more=s&&s.hi?Math.max(0,cap-q.ki):0; add("ki",o.n,{cost:{key:ki.key,n:q.ki},amt:more?{min:0,max:more,l:"Extra ki (+1 spell level each)",per:1}:null,e:"a",spell:q.sp,x}); }
   else add("ki",o.n,{cost:{key:ki.key,n:q.ki},amt:q.dice?{min:0,max:Math.max(0,cap-q.ki),l:"Extra ki (+1d10 each)",per:1}:null,e:q.e,t:q.t||"",save:q.save,half:!!q.half,dc:"WIS",cond:q.cond,dmgN:q.dice?n=>(q.dice+n)+"d10":null,type:q.dice?"bludgeoning":"",x}); });
 }
 // ----- fighter: maneuvers, arcane shots, runes -----
 const sd=res("superiority-dice")||res("Martial Adept"), sdd=sd?String(sd.die||"d6").replace(/^1?d/,""):"6";
 if(sd) pwPicks("maneuvers").forEach(o=>{ const q=MANEUVERS[o.n]||{roll:1}; const f="1d"+sdd+(q.plus?"+"+d.m[q.plus]:""); add("man",o.n,Object.assign({},q,{cost:{key:sd.key,n:1},x:o.x,dc:d.m.STR>=d.m.DEX?"STR":"DEX",dmg:q.dmg?f:null,type:"weapon",roll:q.roll?f:null,temp:q.temp?f:null,boost:q.boost?f:null,extra:q.then==="extra"?f:null})); });
 seenRes.add("Martial Adept");
 const as=res("arcane-shot");
 if(as) pwPicks("arcane-shots").forEach(o=>{ const q=SHOTS[o.n]||{}, n=(L.Fighter>=18?2:1), dd=q.d?q.d*n+"d6":q.late&&n>1?"2d6":null; add("shot",o.n,{cost:{key:as.key,n:1},x:o.x,hit:q.shot?null:"bow",e:"",t:q.t||"one",save:q.save,half:!!q.half,cond:q.cond,dc:"INT",dmg:dd,full:1,type:q.type||q.late,note:q.shot?"Also add your weapon's damage.":""}); });
 pwPicks("runes").forEach(o=>{ const q=RUNES[o.n]||{}; add("rune",o.n,Object.assign({x:o.x,dc:"CON",use:{max:L.Fighter>=15?2:1,rest:"s"}},q)); });
 // ----- bard -----
 const bi=res("bardic-inspiration");
 if(bi){ const die="1"+String(bi.die||"d6").replace(/^1/,""), B=o=>Object.assign({cost:{key:bi.key,n:1},dc:"CHA"},o), lv=L.Bard;
  add("bard","Bardic Inspiration",B({e:"b",t:"one",side:"ally",give:die,x:"A creature within 60 ft who can hear you gets a "+die+" to add to one ability check, attack roll or save in the next 10 minutes."}));
  if(has("Cutting Words")) add("bard","Cutting Words",B({e:"r",t:"one",roll:die,note:"Subtract this from the creature's roll.",x:txt("Cutting Words")}));
  if(has("Peerless Skill")) add("bard","Peerless Skill",B({roll:die,note:"Add this to your ability check.",x:txt("Peerless Skill")}));
  if(has("Blade Flourish")) ["Defensive","Slashing","Mobile"].forEach(n=>add("bard",n+" Flourish",B({hit:"any",dmg:die,type:"weapon",x:n==="Defensive"?"Add the die to the damage and to your AC until your next turn.":n==="Slashing"?"Add the die to the damage; another creature within 5 ft of you takes the same number.":"Add the die to the damage and push the target 5 ft plus the die."})));
  if(has("Psychic Blades")) add("bard","Psychic Blades",B({hit:"any",dmg:(lv>=15?8:lv>=10?5:lv>=5?3:2)+"d6",type:"psychic",x:txt("Psychic Blades")}));
  if(has("Unsettling Words")) add("bard","Unsettling Words",B({e:"b",t:"one",roll:die,note:"The target subtracts this from its next save before your next turn.",x:txt("Unsettling Words")}));
  if(has("Mantle of Inspiration")) add("bard","Mantle of Inspiration",B({e:"b",t:"many",side:"ally",tempFlat:lv>=15?14:lv>=10?11:lv>=5?8:5,x:txt("Mantle of Inspiration")}));
 }
 // ----- cleric and paladin -----
 ["Cleric","Paladin"].forEach(c=>{
  const cd=d.res.find(r=>r.key==="c:"+c+":channel-divinity"); if(!cd) return; const cx=d.cls.find(q=>q.c===c), C=o=>Object.assign({cost:{key:cd.key,n:1},dc:c==="Cleric"?"WIS":"CHA"},o);
  if(c==="Cleric") add("holy","Turn Undead",C({e:"a",t:"many",save:"WIS",x:"Each undead within 30 ft that can see or hear you makes a WIS save. On a failure it's turned for 1 minute or until it takes damage"+(L.Cleric>=5?"; low-CR undead are destroyed instead.":".")}));
  if(cx.sub) for(const l in (cx.sub.levels||{})) if(+l<=cx.lvl) cx.sub.levels[l].filter(f=>/^Channel Divinity:/.test(f.f)).forEach(f=>{ const n=f.f.replace(/^Channel Divinity:\s*/,""); add("holy",n,C(Object.assign({x:f.x,cls:c},pwRead(f.x),CHANNEL[n]?CHANNEL[n](cx.lvl,d):{}))); });
  const hp=d.res.find(r=>r.key==="c:"+c+":harness-divine-power"); if(hp) add("holy","Harness Divine Power"+(L.Cleric&&L.Paladin?" ("+c+")":""),{cost:{key:cd.key,n:1},cost2:hp.key,e:"b",harness:Math.ceil(d.prof/2),x:"Optional rule (TCE): regain one spent slot of "+ord(Math.ceil(d.prof/2))+" level or lower."});
 });
 if(L.Paladin>=2) add("holy","Divine Smite",{hit:"melee",cost:{slot:1},slotDice:(l,t)=>(Math.min(5,1+l)+(t?1:0))+"d8",tog:"The target is undead or a fiend (+1d8)",type:"radiant",x:txt("Divine Smite")});
 const lh=res("lay-on-hands"); if(lh) add("holy","Lay on Hands",{cost:{key:lh.key,n:0},amt:{min:1,max:lh.max,l:"HP to restore",per:1},e:"a",t:"one",side:"ally",healN:1,x:"Touch a creature and restore hit points from your pool. Spending 5 can instead cure one disease or poison."});
 // ----- druid, barbarian, rogue, artificer, ranger -----
 const ws=res("wild-shape");
 if(ws){ const moon=/Moon/.test(sub("Druid")); add("wild","Wild Shape",{cost:{key:ws.key,n:1},e:moon?"b":"a",t:"self",x:(moon?"Bonus action: b":"B")+"ecome a beast you've seen, up to CR "+(d.sv("circle-forms")||d.sv("wild-shape-cr")||"1/4")+", for up to "+Math.floor(L.Druid/2)+" hour"+(Math.floor(L.Druid/2)===1?"":"s")+"."});
  if(moon) add("wild","Combat Wild Shape: heal",{cost:{slot:1},e:"b",t:"self",slotDice:l=>l+"d8",slotHeal:1,x:"While in beast form, spend a spell slot to regain 1d8 HP per slot level."});
  if(has("Wild Companion")) add("wild","Wild Companion",{cost:{key:ws.key,n:1},e:"a",x:txt("Wild Companion")});
 }
 const rg=res("rage");
 if(rg){ add("rage","Rage",{cost:{key:rg.key,n:1},e:"b",t:"self",rage:1,x:"Advantage on STR checks and saves, "+(d.sv("rage-damage")?d.sv("rage-damage")+" ":"extra ")+"damage on STR melee hits, and resistance to bludgeoning, piercing and slashing. Lasts 1 minute."});
  if(L.Barbarian>=2) add("rage","Reckless Attack",{adv:1,x:txt("Reckless Attack")}); }
 if(has("Steady Aim")) add("trick","Steady Aim",{e:"b",t:"self",adv:1,still:1,quiet:1,x:txt("Steady Aim")});
 // ----- everything else with uses -----
 d.res.forEach(r=>{ if(r.item) return; const id=r.key.split(":").pop(); if(seenRes.has(id)) return;
  const f=pwFeat(r.n.replace(/ \(.*/,"")), x=(f&&f.x)||r.note||"", g=Object.assign({},pwRead(/^(bonus action|reaction|action)\b/i.test(r.note||"")?r.note+" "+x:x));
  const heal=r.rollType==="healing"; const ex=r.roll||(r.die?"1"+String(r.die).replace(/^1(?=d)/,""):"");
  const o={cost:{key:r.key,n:1},x:x||r.n,e:g.e,save:g.save,half:g.half,t:g.t||"",res:1,quiet:/^c:/.test(r.key)||/^f:|^r:/.test(r.key)};
  if(ex) o[heal?"heal":"roll"]=ex; if(heal){ o.t="self"; o.save=null; }
  if(id==="action-surge"){ o.e=""; o.surge=1; o.t=""; } if(id==="indomitable") o.e="";
  const cls=d.cls.find(q=>r.key.split(":")[1]===q.c); if(o.save) o.dc=(cls&&((cls.sub&&cls.sub.ability)||cls.data.ability))||"CON";
  if(/self|yourself|your next|you can teleport|become/i.test(x)&&!g.save&&!ex) o.t="";
  add("more",r.n,o); });
 return out;
}
const PW_SECS={sorc:"Sorcery",pact:"Pact",ki:"Ki",man:"Maneuvers",shot:"Arcane shots",rune:"Runes",bard:"Inspiration",holy:"Divine",wild:"Wild Shape",rage:"Rage",inf:"Infusions",more:"Other class features"};
const PW_NAV={sorc:"Sorcery",pact:"Pact",ki:"Ki",man:"Tactics",shot:"Shots",rune:"Runes",bard:"Inspire",holy:"Divine",wild:"Wild",rage:"Rage",inf:"Infuse"};
function pwSections(){
 if(!S||!dataReady) return []; const d=D(), P=powers(), out=[]; const h=k=>P.some(p=>p.sec===k);
 if(d.res.some(r=>/:sorcery-points$/.test(r.key))) out.push("sorc");
 if(d.L.Warlock) out.push("pact");
 ["ki","man","shot","rune","bard","holy","wild","rage"].forEach(k=>{ if(h(k)) out.push(k); });
 if(pwPicks("infusions").length||d.res.some(r=>/:infused-items$/.test(r.key))) out.push("inf");
 if(P.some(p=>p.sec==="more"&&!p.quiet)) out.push("more");
 return out;
}
const pwHasTab=()=>pwSections().length>0;
function pwNavLabel(){ const s=pwSections().filter(k=>k!=="more"); return s.length===1?PW_NAV[s[0]]:"Powers"; }

// ----- costs -----
const pwRes=k=>D().res.find(r=>r.key===k);
const pwN=(p,n)=>p.cost&&p.cost.key?p.cost.n+(p.amt&&p.amt.per?n*(p.amt.per||0)-(p.cost.n&&p.amt.min?p.amt.min:0):0):0;
function pwUseKey(p){ return "pw:"+p.use.rest+":"+p.id; }
function pwSlots(){ const d=D(), o=[]; for(let l=1;l<=9;l++) if((d.slots[l-1]||S.slotExtra[l-1])) o.push({k:"s"+l,l,n:slotAvail(l)}); if(d.pact) o.push({k:"p",l:d.pact[1],n:pactAvail()}); return o; }
function pwUnit(p){ const r=p.cost&&p.cost.key&&pwRes(p.cost.key); if(!r) return ""; return /sorcery-points/.test(r.key)?"SP":/:ki$/.test(r.key)?"ki":/superiority|Martial Adept/.test(r.key)?"die":/lay-on-hands/.test(r.key)?"HP":"use"; }
function pwCostText(p,n){
 if(p.passive) return "Always on"; if(!p.cost&&!p.use) return "Free";
 if(p.use) return (p.cost?pwN(p,n)+" "+pwUnit(p)+" \u00b7 ":"")+Math.max(0,p.use.max-(S.used[pwUseKey(p)]||0))+" of "+p.use.max+" left";
 if(p.cost.slot) return "1 spell slot"; if(p.cost.pact) return "1 pact slot";
 const c=pwN(p,n), u=pwUnit(p), r=pwRes(p.cost.key); if(p.res) return r?(r.inf?"\u221e":resLeft(r)+" of "+r.max+" left"):"";
 if(p.amt&&p.amt.max>p.amt.min&&n==null) return p.healN&&p.cost.n<1?"From the pool":(p.cost.n||"0")+"+ "+u; return c+" "+(u==="use"&&c!==1?"uses":u);
}
// can it be used right now? [ok, reason]
function pwCan(p,n,slot){
 if(p.passive) return [false,"Always on"];
 if(p.use&&(S.used[pwUseKey(p)]||0)>=p.use.max) return [false,"Used until your next "+(p.use.rest==="s"?"short or long":"long")+" rest"];
 if(p.cost){
  if(p.cost.slot){ if(!pwSlots().some(o=>o.n>0&&(!slot||o.k===slot))) return [false,"No spell slots left"]; }
  else if(p.cost.pact){ if(pactAvail()<1) return [false,"No pact slots left"]; }
  else { const r=pwRes(p.cost.key), need=Math.max(p.cost.n&&n==null?p.cost.n:pwN(p,n==null?(p.amt?p.amt.min:0):n),0); if(!r||(!r.inf&&resLeft(r)<need)) return [false,"Not enough left ("+(r?resLeft(r):0)+")"]; }
  if(p.cost2){ const r=pwRes(p.cost2); if(!r||resLeft(r)<1) return [false,"Used until your next long rest"]; }
 }
 const e=pwEcon(p.e); return e?[false,e]:[true,""];
}
function pwEcon(e){
 if(!cbtOn()) return ""; const c=S.cbt;
 if(e==="r") return c.used.r?"Your reaction is used":"";
 if((e==="a"||e==="b")&&c.turn!=="act") return "It's not your turn";
 if(e==="a"&&c.used.a>=c.acts) return "Your action is used";
 if(e==="b"&&c.used.b) return "Your bonus action is used";
 return "";
}
function pwSpendEcon(e){ if(!cbtOn()) return; const c=S.cbt; if(e==="a"){ c.used.a=Math.min(c.acts,c.used.a+1); c.atkLeft=0; } else if(e==="b"||e==="r"||e==="o") c.used[e]=1; }

// ================= Choosing a target =================
// o: {title,sub,many,max,side,self,back}. Outside a shared encounter there's nobody to pick, so fn gets [].
function pickTarget(o,fn){
 if(!o.enc&&!pwTB()) return fn([]);
 const enc=o.enc||tblEnc(), mine=o.mine||tblMine(), ally=o.side==="ally"; let sel=(o.sel||(S.tgt&&!ally?[S.tgt]:[])).filter(id=>enc.list.some(x=>x.id===id&&(ally||!x.dead)));
 if(!o.many) sel=sel.slice(0,1);
 const team=s=>s==="party"||s==="ally", us=team(mine.side||"party"), good=x=>(team(x.side)===us)===ally;
 const row=x=>{ const me=x.id===mine.id, on=sel.includes(x.id), down=x.pc?x.hp<=0:!x.pct; return '<button class="dmrow s-'+esc(x.side||"foe")+(on?' tgt':'')+(down?' down':'')+(x.dead?' dead':'')+'" data-pt="'+esc(x.id)+'" aria-pressed="'+on+'"><span class="ini">'+(x.init??'\u2013')+'</span><span class="sp"><b>'+esc(x.n)+(me?' <span class="tag">You</span>':'')+'</b><small>'+esc((x.conds||[]).join(", "))+'</small><i class="hpb"><i style="width:'+(x.pc?Math.max(0,Math.min(100,x.max?x.hp/x.max*100:0)):x.pct)+'%"></i></i></span><span class="hp"><small>'+(o.info||PIL?esc((o.info||dmInfo)(x.id)):x.dead?'Dead':x.pc?x.hp+' of '+x.max:esc(x.band||""))+'</small></span></button>'; };
 const draw=()=>{
  const list=enc.list.filter(x=>x.id!==mine.id||ally||o.self), gone=ally?[]:list.filter(x=>x.dead), a=list.filter(x=>good(x)&&!gone.includes(x)), b=list.filter(x=>!good(x)&&!gone.includes(x));
  let h='<h2>'+esc(o.title||"Choose a target")+'</h2><p class="sm mut" style="margin:4px 0 10px">'+esc(o.sub||(o.many?"Tap everyone it affects"+(o.max?" (up to "+o.max+")":"")+", then continue.":"Tap a creature to continue."))+'</p>';
  h+=(a.map(row).join("")||'<p class="sm mut">'+(ally?'No allies':'No enemies')+' in this encounter.</p>')+(b.length?'<details'+(a.length?'':' open')+'><summary>'+(ally?'Enemies':'Allies and others')+' ('+b.length+')</summary>'+b.map(row).join("")+'</details>':'')+(gone.length?'<details><summary>Defeated ('+gone.length+')</summary>'+gone.map(row).join("")+'</details>':'');
  h+='<div class="acts">'+(o.back?'<button class="btn" id="ptBack">Back</button>':'')+'<button class="btn" id="ptNone">No target</button>'+(o.many?'<button class="btn pri" id="ptGo" style="margin-left:auto"'+(sel.length?'':' disabled')+'>Continue'+(sel.length?' with '+sel.length:'')+'</button>':'')+'</div>';
  openSheet(h);
  const done=ids=>{ if(ids.length&&!ally&&!o.enc){ S.tgt=ids[0]; persist(); } fn(ids); };
  document.querySelectorAll("[data-pt]").forEach(q=>q.onclick=()=>{ const id=q.dataset.pt; if(!o.many) return done([id]); const i=sel.indexOf(id); if(i>=0) sel.splice(i,1); else { if(o.max&&sel.length>=o.max) return toast("Up to "+o.max+" target"+(o.max>1?"s":""),false); sel.push(id); } reopen(draw); });
  if($("ptBack")) $("ptBack").onclick=o.back; $("ptNone").onclick=()=>fn([]); if($("ptGo")) $("ptGo").onclick=()=>done(sel);
 };
 draw();
}
// what kind of target a spell wants, with the ones its text doesn't make clear
const SPELL_SIDE={foe:["Counterspell","Dispel Magic","Power Word Kill","Power Word Stun","Maze","Silvery Barbs","Sleep","Color Spray","Telekinesis","True Strike","Green-Flame Blade"],ally:["Remove Curse","Revivify","Raise Dead","Resurrection","True Resurrection","Foresight","Fortune's Favor","Elemental Weapon","Life Transference","Flame Arrows","Dimension Door","Greater Restoration"],
 none:["Light","Dancing Lights","Shape Water","Conjure Animals","Conjure Fey","Find Steed","Find Greater Steed","Silence","Rope Trick","Alarm","Major Image","Passwall","Move Earth","Gate","Spirit Shroud","Ashardalon's Stride","Tiny Servant","Animate Objects","Animate Dead","Immovable Object","Arcane Lock","Goodberry","Wall of Sand","Programmed Illusion","Simulacrum","Clone","Forbiddance","Create Homunculus","Crusader's Mantle","Magic Circle","Hallow","Planar Ally","Transport via Plants"]};
function spellNeed(s,lv,mm){
 if(SPELL_SIDE.none.includes(s.n)) return {t:""}; const set=SPELL_SIDE.foe.includes(s.n)?"foe":SPELL_SIDE.ally.includes(s.n)?"ally":null;
 if(set) return {t:mm&&mm.has("Twinned")?"many":/sleep|color spray|flame arrows/i.test(s.n)?"many":"one",max:mm&&mm.has("Twinned")?2:0,side:set};
 const ro=s.roll||[], x=s.x||"", self=/^self/i.test(s.r||""), hurt=ro.some(q=>q.atk||q.save||(q.dmg&&!q.heal)), help=ro.some(q=>q.heal||q.temp)||(!hurt&&!/\bsaves?\b|unwilling|hostile|enem(y|ies)|curse|foes?\b|disadvantage on/i.test(x.replace(/bonus|advantage on [^.]*saves?|to (its |their )?saves?/gi,"")));
 const area=/\b(cone|cube|sphere|line|cylinder|radius|each creature|creatures|targets)\b/i.test(x+" "+(s.r||""));
 if(!ro.length&&(self||!/creature|ally|target|humanoid|beast|undead|person/i.test(x))) return {t:""};
 if(self&&!area) return {t:""};
 const at=ro.find(q=>q.atk); if(at){ const n=Math.max(beams(s,at,lv||s.l),mm&&mm.has("Twinned")?2:1); return {t:n>1?"many":"one",max:n>1?n:0,side:"foe"}; }
 if(mm&&mm.has("Twinned")) return {t:"many",max:2,side:help?"ally":"foe"};
 if(!hurt&&!help&&!/creature|ally|target|humanoid/i.test(x)) return {t:""};
 return {t:area||(lv>s.l&&/creature|target/i.test(s.hi||""))?"many":"one",side:help&&!hurt?"ally":"foe"};
}
// open a spell from a combat menu: target first, then the cast sheet
function castFrom(n,c,o={}){
 const s=SPELL(n); if(!s) return openSpell(n,c); const e=mySpells().find(x=>x.n===n&&x.c===c)||{n,c};
 CAST={n,c,lv:pickLevel(s,(e.innate&&e.innate.lvl)||s.l,e),mm:new Set(o.mm||[]),twinOK:!!(o.mm&&o.mm.includes("Twinned")),ritual:false,back:o.back};
 const nd=spellNeed(s,castLevelNum(s),CAST.mm); if(!nd.t||!pwTB()) return openSpell(n,c);
 const me=CAST; pickTarget({title:s.n+": choose "+(nd.t==="many"?"targets":"a target"),many:nd.t==="many",max:nd.max,side:nd.side,back:o.back},ids=>{ CAST=me; CAST.tg=ids; CAST.asked=true; openSpell(n,c); });
}
// attack with a target chosen first
function attackPick(id,mode,o={}){
 const w=wFind(id); if(!w) return;
 pickTarget({title:w.n+": choose a target",back:o.back},ids=>{ attack(id,mode,pwTB()?(ids[0]||null):undefined); if(o.extra) AT.extra=o.extra; });
}
// tell the DM's app about something with no dice of its own
function tableUse(label,targets,info){ if(pwTB()) tableSend({t:"use",label,targets:targets||[],info:info||""}); }

// ================= Using one power =================
let PW=null;
const pwGet=id=>powers().find(p=>p.id===id);
function openPower(id,o={}){
 const p=pwGet(id); if(!p) return;
 PW={id,tg:o.tg||[],crit:!!o.crit,back:o.back||null,menu:o.menu||null,atk:!!o.atk,n:p.amt?p.amt.min:0,slot:null,tog:false,used:false,saves:null,val:null,sent:null,condSent:false};
 if(p.cost&&p.cost.slot){ const s=pwSlots().find(q=>q.n>0); PW.slot=s?s.k:null; } else if(p.cost&&p.cost.pact) PW.slot="p";
 const me=PW, need=p.t==="one"||p.t==="many"||(p.hit&&p.t!=="self");
 if(need&&pwTB()&&(!PW.tg.length||p.retarget)&&pwCan(p)[0]) return pickTarget({title:p.n+": choose "+(p.t==="many"?"targets":"a target"),many:p.t==="many",side:p.side,back:PW.back||PW.menu},ids=>{ PW=me; PW.tg=ids; drawPower(); });
 drawPower();
}
const pwSlotLv=k=>k==="p"?(D().pact||[0,0])[1]:k?+k.slice(1):0;
function pwDice(p){ const n=PW.n, l=pwSlotLv(PW.slot); if(p.slotDice) return p.slotDice(l,PW.tog); if(p.dmgN) return p.dmgN(n); return p.dmg||p.heal||p.temp||p.roll||null; }
function pwKind(p){ return p.slotHeal||p.heal||p.healN?"heal":p.temp||p.tempFlat?"temp":p.roll?"roll":"dmg"; }
function pwFixed(p){ return p.flat!=null?p.flat:p.tempFlat!=null?p.tempFlat:p.healN?PW.n:null; }
function drawPower(){
 const p=pwGet(PW.id); if(!p) return closeSheet(); const TB=pwTB(), [ok,why]=PW.used?[true,""]:pwCan(p,p.amt?PW.n:null,PW.slot), en={a:"Action",b:"Bonus action",r:"Reaction"}[p.e];
 const dice=pwDice(p), fix=pwFixed(p), kind=pwKind(p), dc=p.dc?pwDC(p.dc):null, r=p.cost&&p.cost.key&&pwRes(p.cost.key);
 let h='<div class="row"><h2 class="sp">'+esc(p.n)+'</h2>'+(en?'<span class="tag">'+en+'</span>':p.hit?'<span class="tag">On a hit</span>':'')+'</div>';
 h+='<p class="sm mut" style="margin:4px 0 0">'+esc(pwCostText(p,PW.n))+(r&&!p.res?' \u00b7 '+(r.inf?'unlimited':resLeft(r)+' of '+r.max)+' left':'')+(dc&&p.save?' \u00b7 save DC '+dc:'')+'</p><p class="desc">'+esc(p.x)+'</p>';
 if(TB&&PW.tg.length) h+='<p class="sm"><b>Target'+(PW.tg.length>1?'s':'')+':</b> '+esc(PW.tg.map(tblName).join(", "))+(PW.used||PW.atk?'':' <button class="btn sm" id="pwTg" style="margin-left:6px">Change</button>')+'</p>';
 if(!PW.used){
  if(p.cost&&p.cost.slot) h+='<h3>Slot to spend</h3><div class="lvpick">'+pwSlots().map(q=>'<button data-psl="'+q.k+'" class="'+(PW.slot===q.k?'on':'')+'"'+(q.n<1?' disabled':'')+'>'+(q.k==="p"?'Pact ':'')+ord(q.l)+' ('+q.n+')</button>').join("")+'</div>';
  if(p.amt) h+='<div class="row" style="margin:10px 0"><span class="sp">'+esc(p.amt.l)+'</span><div class="counter"><button class="cbtn" id="pwM">\u2212</button>'+(p.healN?'<input class="in n" id="pwV" type="number" inputmode="numeric" aria-label="'+esc(p.amt.l)+'" value="'+PW.n+'">':'<b>'+PW.n+'</b>')+'<button class="cbtn" id="pwP">+</button></div></div>';
  if(p.tog) h+='<div class="cond"><button class="chip'+(PW.tog?' on':'')+'" id="pwTog">'+esc(p.tog)+'</button></div>';
  if(p.harness) h+='<div class="cond">'+[1,2,3].filter(l=>l<=p.harness&&S.slotUsed[l-1]>0).map(l=>'<button class="chip'+(PW.hl===l?' on':'')+'" data-phl="'+l+'">Regain a '+ord(l)+'-level slot</button>').join("")+'</div>'+([1,2,3].some(l=>l<=p.harness&&S.slotUsed[l-1]>0)?'':'<p class="sm mut">You have no spent slots it can bring back.</p>');
  if(why) h+='<p class="sm warn">'+esc(why)+'.</p>';
  h+='<div class="acts">'+(PW.back||PW.menu?'<button class="btn" id="pwBack">Back</button>':'')+'<button class="btn pri" id="pwGo" style="flex:1"'+(ok&&!(p.harness&&!PW.hl)?'':' disabled')+'>Use '+esc(p.n)+'</button></div>';
 } else {
  if(p.save) h+='<div class="rvt"><b>'+p.save+' save against DC '+dc+'</b>'+(PW.saves?'<p class="sm" style="margin:4px 0 0">'+PW.saves.map(x=>esc(x.n)+': <b class="'+(x.ok?'':'bad')+'">'+(x.ok?'saved':'failed')+'</b> ('+x.roll+')').join(" \u00b7 ")+'</p>':TB&&PW.tg.length?'<div class="row rvl"><button class="btn sm pri" id="pwSave">Your DM rolls the save</button></div>':'')+(p.half?'<p class="sm mut" style="margin:2px 0 0">Half on a success.</p>':'')+'</div>';
  if(dice||fix!=null){ const v=PW.val!=null?PW.val:fix, lab=kind==="heal"?"Healing":kind==="temp"?"Temporary HP":kind==="roll"?"Die":(p.type&&p.type!=="weapon"?cap(p.type)+" damage":"Extra damage");
   h+='<div class="rvt"><div class="row rvl" style="margin:0"><span class="sp"><b>'+lab+'</b> '+(fix!=null?'':esc(dice))+(v!=null?(fix!=null?'':' \u2192 ')+'<b>'+v+'</b>':'')+'</span>'+(fix==null&&!PW.sent?'<button class="btn sm'+(PW.val==null?' pri':'')+'" id="pwRoll">'+(PW.val==null?'Roll':'Reroll')+'</button>':'')+'</div>';
   if(v!=null&&kind!=="roll"&&TB&&PW.tg.length) h+='<div class="row rvl">'+(PW.sent?'<b class="sm good">'+esc(PW.sent)+'</b>':'<button class="btn sm pri" id="pwSend">'+(kind==="heal"?'Heal ':kind==="temp"?'Give temp HP to ':'Send damage to ')+esc(PW.tg.map(tblName).join(", "))+'</button>')+'</div>';
   if(v!=null&&!(TB&&PW.tg.length)&&(kind==="heal"||kind==="temp")) h+='<div class="row rvl">'+(PW.sent?'<b class="sm good">'+esc(PW.sent)+'</b>':'<button class="btn sm pri" id="pwMe">'+(kind==="heal"?'Heal me by '+v:'Give me '+v+' temp HP')+'</button>')+'</div>';
   h+=(p.note?'<p class="sm mut" style="margin:4px 0 0">'+esc(p.note)+'</p>':'')+'</div>'; }
  else if(p.note) h+='<p class="sm mut">'+esc(p.note)+'</p>';
  if(p.cond&&TB&&PW.tg.length){ const f=pwCondIds(p); h+='<div class="rvt"><div class="row"><span class="sp"><b>'+p.cond+'</b>'+(p.save&&!PW.saves?' <span class="sm mut">after the save</span>':'')+'</span>'+(PW.condSent?'<b class="sm good">Applied</b>':f.length?'<button class="btn sm pri" id="pwCond">Apply to '+esc(f.map(tblName).join(", "))+'</button>':p.save&&PW.saves?'<span class="sm mut">Everyone saved</span>':'')+'</div></div>'; }
  if(p.then==="extra") h+='<h3 style="margin:12px 0 6px">Attack with</h3>'+weaponList().filter(w=>(w.eq&&(!w.ranged||p.n==="Quick Toss"))||w.unarmed).map(w=>'<button class="sp-item" data-pwa="'+esc(w.id)+'"><span class="sp"><span class="nm">'+esc(w.n)+'</span><span class="meta">'+esc(dmgText(wStats(w)))+' '+esc(w.type)+' plus '+esc(p.extra)+'</span></span><span class="q">'+sg(wStats(w).hit)+'</span></button>').join("");
  h+='<div class="acts"><button class="btn pri" id="pwDone" style="margin-left:auto">'+(PW.back?'Back to the attack':'Done')+'</button></div>';
 }
 openSheet(h);
 const re=()=>reopen(drawPower), me=PW;
 const lim=v=>{ let mx=p.amt.max; if(r&&!r.inf){ const left=resLeft(r); while(mx>p.amt.min&&pwN(p,mx)>left) mx--; } return Math.max(p.amt.min,Math.min(mx,v)); };
 if($("pwM")) $("pwM").onclick=()=>{ PW.n=lim(PW.n-1); re(); }; if($("pwP")) $("pwP").onclick=()=>{ PW.n=lim(PW.n+1); re(); };
 if($("pwV")) $("pwV").onchange=e=>{ PW.n=lim(parseInt(e.target.value,10)||p.amt.min); re(); };
 if($("pwTog")) $("pwTog").onclick=()=>{ PW.tog=!PW.tog; re(); };
 document.querySelectorAll("[data-psl]").forEach(b=>b.onclick=()=>{ PW.slot=b.dataset.psl; re(); });
 document.querySelectorAll("[data-phl]").forEach(b=>b.onclick=()=>{ PW.hl=+b.dataset.phl; re(); });
 document.querySelectorAll("[data-pwa]").forEach(b=>b.onclick=()=>{ const x={dice:p.extra,l:p.n}; const tg=PW.tg[0]||null; PW=null; attack(b.dataset.pwa,"pw",pwTB()?tg:undefined); AT.extra=x; });
 if($("pwTg")) $("pwTg").onclick=()=>pickTarget({title:p.n+": choose "+(p.t==="many"?"targets":"a target"),many:p.t==="many",side:p.side,sel:PW.tg,back:()=>{ PW=me; drawPower(); }},ids=>{ PW=me; PW.tg=ids; drawPower(); });
 if($("pwBack")) $("pwBack").onclick=()=>(PW.back||PW.menu)();
 if($("pwGo")) $("pwGo").onclick=usePower;
 if($("pwSave")) $("pwSave").onclick=()=>pwAskSave(p);
 if($("pwRoll")) $("pwRoll").onclick=()=>pwRoll(p);
 if($("pwSend")) $("pwSend").onclick=()=>pwSend(p);
 if($("pwMe")) $("pwMe").onclick=()=>{ const v=PW.val!=null?PW.val:fix; pwSelf(kind,v,p.n); PW.sent=kind==="heal"?"Healed "+v:"Gained "+v+" temp HP"; re(); };
 if($("pwCond")) $("pwCond").onclick=()=>{ const ids=pwCondIds(p); if(tableSend({t:"cond",targets:ids,c:p.cond,on:true,label:p.n})){ PW.condSent=true; re(); } };
 if($("pwDone")) $("pwDone").onclick=()=>{ const b=PW.back; PW=null; if(b) b(); else closeSheet(); };
}
const pwCondIds=p=>p.save?(PW.saves||[]).filter(x=>!x.ok).map(x=>x.id):PW.tg;
function pwSelf(kind,v,n){ act(n+(kind==="heal"?": healed "+v:": "+v+" temporary HP"),()=>{ if(kind==="heal"){ S.hp=Math.min(D().maxHP,S.hp+v); if(S.hp>0){ S.death={s:0,f:0}; S.conds=S.conds.filter(c=>c!=="Unconscious"); } } else S.temp=Math.max(S.temp||0,v); },true); }
function usePower(){
 const p=pwGet(PW.id), [ok,why]=pwCan(p,p.amt?PW.n:null,PW.slot); if(!ok) return toast(why,false);
 act(p.n+(p.cost||p.use?" used":""),()=>{
  if(p.use) S.used[pwUseKey(p)]=(S.used[pwUseKey(p)]||0)+1;
  if(p.cost){ if(p.cost.slot||p.cost.pact){ if(PW.slot==="p") S.pactUsed++; else useSlot(pwSlotLv(PW.slot)); } else { const r=pwRes(p.cost.key), n=pwN(p,PW.n); if(r&&!r.inf&&n>0) useRes(r,n); } }
  if(p.cost2){ const r=pwRes(p.cost2); if(r) useRes(r); }
  pwSpendEcon(p.e);
  if(p.harness&&PW.hl) S.slotUsed[PW.hl-1]=Math.max(0,S.slotUsed[PW.hl-1]-1);
  if(p.adv) S.adv=1; if(p.conc) S.conc=p.n;
  if(p.selfTemp) S.temp=Math.max(S.temp||0,p.selfTemp);
  if(p.selfCond&&!S.conds.includes(p.selfCond)) S.conds.push(p.selfCond);
  if(cbtOn()){ const c=S.cbt; if(p.dash) c.dash++; if(p.still) c.move=D().speed*(1+c.dash); if(p.rage) c.rage=true; if(p.surge&&!c.surged){ c.surged=1; c.acts++; } if(p.then==="flurry") c.flurry=2; }
 },true);
 PW.used=true;
 const TB=pwTB(), me=PW;
 if(p.boost||p.boostPer||p.boostN) return pwBoost(p);
 if(p.spell){ const s=SPELL(p.spell), lv=s.l+(p.amt?PW.n:0), ab=p.sec==="ki"?"WIS":"CHA"; const mk=ids=>{ if(s.conc) act("Concentrating on "+s.n,()=>{ S.conc=s.n; },true); PW=null; startResolve(s,{n:s.n,c:"Item",innate:{ab}},lv,[],ids); }; const nd=spellNeed(s,lv); return nd.t&&TB?pickTarget({title:s.n+": choose "+(nd.t==="many"?"targets":"a target"),many:nd.t==="many",max:nd.max,side:nd.side},mk):mk([]); }
 if(p.then==="flurry"){ const tg=PW.tg[0]||null; PW=null; return attack("unarmed","fl",TB?tg:undefined); }
 if(TB) tableUse(p.n,PW.tg,p.give?"a "+p.give+" to add to one check, attack or save":"");
 const more=p.save||pwDice(p)||pwFixed(p)!=null||p.cond||p.then||p.note;
 if(!more){ const b=PW.back; PW=null; if(b) b(); else closeSheet(); return; }
 drawPower();
 if(p.save&&TB&&PW.tg.length) pwAskSave(p);
}
function pwAskSave(p){ const me=PW; tableAsk("save",{targets:PW.tg,ab:p.save,dc:pwDC(p.dc),label:p.n},x=>{ me.saves=x.results||[]; if(PW===me) tblShowWhenRolled(()=>{ if(PW===me) reopen(drawPower); }); }); }
function pwRoll(p){
 const kind=pwKind(p), q=parseDice(pwDice(p)), me=PW, crit=PW.crit&&kind==="dmg"; q.groups.forEach(g=>g.type=kind==="heal"?"healing":kind==="temp"?"temporary HP":kind==="dmg"?(p.type==="weapon"?p.n:p.type||""):p.n);
 roll({label:(crit?"Critical ":"")+p.n,groups:q.groups,mods:q.mod?[{l:"Bonus",v:q.mod}]:[],crit,heal:kind!=="dmg",onDone:r=>{ me.val=r.total; if(PW===me&&kind==="dmg"&&pwTB()&&me.tg.length&&(!p.save||(me.saves&&!p.full)||p.hit)) pwSend(p,true); },after:[{l:"Continue",pri:1,fn:()=>{ PW=me; drawPower(); }}]});
}
function pwSend(p,quiet){
 const kind=pwKind(p), v=PW.val!=null?PW.val:pwFixed(p), me=PW; if(v==null||PW.sent) return;
 let hits=PW.tg.map(id=>({target:id,amt:v,heal:kind==="heal",temp:kind==="temp"}));
 // riders on a hit deal their dice whether or not the save is made; area effects use the save
 if(kind==="dmg"&&p.save&&!p.hit){ if(!PW.saves) return toast("Have your DM roll the save first",false); hits=PW.saves.map(x=>({target:x.id,amt:x.ok?(p.half?Math.floor(v/2):0):v})).filter(h=>h.amt>0); if(!hits.length){ PW.sent="Everyone saved: no damage"; if(!quiet) reopen(drawPower); return; } }
 if(tableAsk("dmg",{hits,label:p.n,type:kind==="dmg"&&p.type!=="weapon"?p.type||"":""},()=>{ me.sent=(kind==="heal"?"Healed ":kind==="temp"?"Temp HP: ":"Sent: ")+hits.map(h=>tblName(h.target)+" "+h.amt).join(", "); if(PW===me&&$("pwDone")) reopen(drawPower); })) me.sent="Sending\u2026";
 if(!quiet) reopen(drawPower);
}
// add to an attack roll after seeing it, then check it again
function pwBoost(p){
 const fix=p.boostN||(p.boostPer?p.boostPer*PW.n:null), at=AT; PW=null;
 const apply=v=>{ if(!at||at.atk==null) return; at.atk+=v; at.res=null; if(pwTB()&&at.tgt){ at.wait=true; tableAsk("atk",{target:at.tgt,total:at.atk,nat:at.nat,label:p.n},x=>{ at.wait=false; at.res=x.res; if(AT===at) tblShowWhenRolled(openAtk); toast(x.res==="miss"?"Still a miss":"That makes it a hit",false); }); } else if(S.tAC!=null) at.res=at.atk>=S.tAC?"hit":"miss"; };
 if(fix!=null){ apply(fix); if(at){ AT=at; openAtk(); } else { closeSheet(); toast("Add "+fix+" to the attack roll",false); } return; }
 const q=parseDice(p.boost); roll({label:p.n,groups:q.groups,mods:[],heal:1,onDone:r=>apply(r.total),after:[{l:at?"Back to the attack":"Done",pri:1,fn:()=>{ if(at){ AT=at; openAtk(); } else closeSheet(); }}]});
}
// powers that fit the attack on screen
function pwForAttack(w,res){ return powers().filter(p=>res==="miss"?p.miss:p.hit&&(p.hit==="any"||(p.hit==="unarmed"&&w.unarmed)||(p.hit==="melee"&&!w.ranged)||(p.hit==="bow"&&/bow/i.test(w.base||w.n)&&!/crossbow/i.test(w.base||w.n)))); }

// ================= Combat menus: Action, Bonus, Reaction, Free =================
const ACT_NAME={a:"Action",b:"Bonus action",r:"Reaction",o:"Free"};
let ACF={a:"all",b:"all",r:"all",o:"all"};
function actItems(k){
 const out=[], d=D(), c=S.cbt, back=()=>openActs(k), ec=k==="o"?"":pwEcon(k), notTurn=c.turn!=="act"&&k!=="r"?"It's not your turn":"";
 const add=(g,n,sub,q,why,run,ic)=>out.push({g,n,sub,q,why,run,ic});
 const ws=weaponList().filter(w=>w.eq||w.unarmed), wsub=w=>{ const st=wStats(w); return dmgText(st)+" "+w.type+(w.range?" \u00b7 "+w.range+" ft":""); };
 if(k==="a"){
  const aw=notTurn||(c.used.a>=c.acts&&c.atkLeft<1?"Your action is used":"");
  ws.forEach(w=>add("Attacks",w.n,(c.atkLeft>0?c.atkLeft+" attack"+(c.atkLeft>1?"s":"")+" left \u00b7 ":d.attacks>1?d.attacks+" attacks \u00b7 ":"")+wsub(w),sg(wStats(w).hit),aw,()=>attackPick(w.id,"a",{back}),w.item?icon(w.item,34):'\u270a'));
 }
 if(k==="b"){
  if(c.flurry>0) add("Attacks","Flurry of Blows strike",c.flurry+" left",sg(wStats(wFind("unarmed")).hit),notTurn,()=>attackPick("unarmed","fl",{back}),'\u270a');
  weaponList().filter(w=>w.eq&&w.light&&!w.ranged).forEach(w=>add("Attacks","Off-hand "+w.n,dmgText(wStats(w,{off:true}))+" "+w.type,sg(wStats(w).hit),ec||(c.offhand?"":"First attack with a light melee weapon"),()=>attackPick(w.id,"off",{back}),w.item?icon(w.item,34):''));
  if(d.monk&&!c.flurry) add("Attacks","Martial Arts: unarmed strike","After you take the Attack action",sg(wStats(wFind("unarmed")).hit),ec||(c.used.a?"":"Take the Attack action first"),()=>attackPick("unarmed","ma",{back}),'\u270a');
  if(d.rogue>=2) ["Dash","Disengage","Hide"].forEach(x=>add("Class","Cunning Action: "+x,STD_ACTIONS.find(y=>y[0]===x)[1],"",ec,()=>{ closeSheet(); act("Cunning Action: "+x,()=>{ c.used.b=1; if(x==="Dash") c.dash++; },true); if(x==="Hide") rollSkill("Stealth"); }));
 }
 if(k==="r"){
  ws.filter(w=>!w.ranged).forEach(w=>add("Attacks","Opportunity attack: "+w.n,wsub(w),sg(wStats(w).hit),ec,()=>attackPick(w.id,"oa",{back}),w.item?icon(w.item,34):'\u270a'));
  if(d.rogue>=5) add("Class","Uncanny Dodge","Halve the damage of a hit from an attacker you can see","",ec,openHP);
 }
 // class powers
 powers().forEach(p=>{ if(p.passive||p.e==="x") return; const free=p.e===""; if(k==="o"?!free:p.e!==k) return; const [ok,why]=pwCan(p);
  add(p.hit?"When you hit":p.miss?"After an attack roll":"Class",p.n,p.x,pwCostText(p),k==="o"&&notTurn&&p.surge?notTurn:p.surge&&c.surged?"Once per turn":ok?"":why,()=>openPower(p.id,{menu:back,tg:p.hit&&S.tgt&&pwTB()?[S.tgt]:[]})); });
 if(k==="b"&&d.L.Sorcerer>=2) add("Class","Flexible Casting","Turn sorcery points into a slot, or a slot into points","",ec,()=>openFlex(back));
 // spells by casting time, including Quickened Spell
 if(k!=="o"){
  const keep=CAST, mm=myMetamagic();
  const list=mySpells().map(e=>({e,s:SPELL(e.n)})).filter(x=>x.s&&(x.s.l===0||x.e.always||x.e.prep||!prepares(x.e.c))).sort((a,b)=>a.s.l-b.s.l||a.s.n.localeCompare(b.s.n));
  const one=(e,s,q)=>{ const lv=pickLevel(s,(e.innate&&e.innate.lvl)||s.l,e); CAST={n:s.n,c:e.c,lv,mm:new Set(q?["Quickened"]:[]),twinOK:true}; let why=(k==="r"?ec:notTurn)||castWarn(s,e); if(!why&&q){ const r=mmRule(s,"Quickened",s.l); if(!r[0]) why=r[1]; }
   if(!why&&S.conds.some(x=>INCAP.includes(x))) why="You're incapacitated"; if(!why&&c.rage) why="You can't cast while raging";
   add(q?"Quickened spells":"Spells",s.n,[s.l?ord(s.l):"Cantrip",s.r,s.conc?"Concentration":"",e.src||(e.c!==d.first?.c?e.c:"")].filter(Boolean).join(" \u00b7 "),q?"2 SP":quickTxt(s,e),why,()=>castFrom(s.n,e.c,{back,mm:q?["Quickened"]:[]}),'<span class="sm">'+(s.l||'C')+'</span>'); };
  list.forEach(({e,s})=>{ if(econOf(s.t)===k) one(e,s,false); });
  if(k==="b"&&mm.includes("Quickened")) list.forEach(({e,s})=>{ if(econOf(s.t)==="a") one(e,s,true); });
  CAST=keep;
 }
 if(k==="a"){
  STD_ACTIONS.forEach(x=>{ if(x[0]==="Grapple or shove"||x[0]==="Use an object") return; add("Standard",x[0],x[1],"",ec,()=>stdAction(x[0],back)); });
  add("Standard","Grapple","Your Athletics against the target's Athletics or Acrobatics","",ec,()=>grapple("Grappled",back)); add("Standard","Shove","Knock the target prone or push it 5 ft: Athletics against Athletics or Acrobatics","",ec,()=>grapple("Prone",back));
  S.items.filter(i=>i.heal&&(i.qty||1)>0).forEach(i=>add("Items",i.n,"Drink it or give it to someone \u00b7 heals "+i.heal,"\u00d7"+(i.qty||1),ec,()=>usePotion(i.id,back),icon(i,34)));
  d.res.filter(r=>r.item&&r.item.eq!==false).forEach(r=>add("Items",r.n,r.item.x||r.item.note||"Uses charges",resLeft(r)+"/"+r.max,notTurn||(resLeft(r)<1?"No charges left":""),()=>useResSheet(r,ec?"":"a"),icon(r.item,34)));
  add("Standard","Use an object",STD_ACTIONS.find(x=>x[0]==="Use an object")[1],"",ec,()=>stdAction("Use an object",back));
 }
 if(k==="o") ["Draw or stow a weapon","Open a door or grab an item"].forEach(x=>add("Object",x,"One free object interaction each turn","",notTurn||(c.used.o?"Already used this turn":""),()=>{ closeSheet(); act(x,()=>c.used.o=1,true); }));
 return out;
}
function openActs(k){
 if(!cbtOn()) return; const c=S.cbt, all=actItems(k), groups=[...new Set(all.map(x=>x.g))]; if(ACF[k]!=="all"&&!groups.includes(ACF[k])) ACF[k]="all";
 const f=ACF[k], show=all.filter(x=>f==="all"||x.g===f), used=k==="a"?c.used.a>=c.acts&&c.atkLeft<1:!!c.used[k==="o"?"o":k];
 const tg=pwTB()&&S.tgt&&(tblEnc().list.find(x=>x.id===S.tgt)||null);
 let h='<div class="row"><h2 class="sp">'+(k==="o"?"Free and on-hit options":ACT_NAME[k])+'</h2><span class="tag">'+(k!=="r"&&c.turn!=="act"?'Not your turn':used?(k==="o"?'Object used':'Used'):'Ready')+'</span></div>';
 h+='<p class="sm mut" style="margin:4px 0 0">'+(tg?'Current target: <b>'+esc(tg.n)+'</b>. ':'')+(pwTB()?'Pick what to do, then who it affects.':'Pick what to do.')+'</p>';
 h+='<div class="lvbar">'+["all",...groups].map(g=>'<button class="chip'+(f===g?' on':'')+'" data-ag="'+esc(g)+'">'+(g==="all"?'All':esc(g))+'</button>').join("")+'</div>';
 const row=(x,i)=>'<button class="sp-item'+(x.why?' off':'')+'" data-ai="'+i+'"'+(x.why?' aria-disabled="true"':'')+'>'+(x.ic?'<span class="ic">'+x.ic+'</span>':'')+'<span class="sp"><span class="nm">'+esc(x.n)+'</span><span class="meta">'+(x.why?'<span class="warn">'+esc(x.why)+'</span>':esc(x.sub||""))+'</span></span>'+(x.q?'<span class="q">'+esc(x.q)+'</span>':'')+'</button>';
 groups.filter(g=>f==="all"||g===f).forEach(g=>{ const l=show.filter(x=>x.g===g), on=l.filter(x=>!x.why), off=l.filter(x=>x.why); h+='<h3 class="acth">'+esc(g)+'</h3>'+on.map(x=>row(x,all.indexOf(x))).join("")+(off.length?(on.length||off.length>3?'<details><summary class="sm mut">'+off.length+' not available now</summary>'+off.map(x=>row(x,all.indexOf(x))).join("")+'</details>':off.map(x=>row(x,all.indexOf(x))).join("")):''); });
 if(!all.length) h+='<p class="mut">Nothing listed for this part of your turn.</p>';
 h+='<div class="acts"><button class="btn sm" id="acMark">'+(used?'Make it ready again':'Mark as used')+'</button><button class="btn sm" id="acX" style="margin-left:auto">Close</button></div>';
 openSheet(h);
 document.querySelectorAll("[data-ag]").forEach(b=>b.onclick=()=>{ ACF[k]=b.dataset.ag; openActs(k); });
 document.querySelectorAll("[data-ai]").forEach(b=>b.onclick=()=>{ const x=all[+b.dataset.ai]; if(x.why) return toast(x.why,false); x.run(); });
 $("acX").onclick=closeSheet;
 $("acMark").onclick=()=>{ act("",()=>{ if(k==="a"){ if(used){ c.used.a=0; c.atkLeft=0; } else { c.used.a=c.acts; c.atkLeft=0; } } else c.used[k]=used?0:1; },true); openActs(k); };
}
function stdAction(n,back){
 const c=S.cbt, x=STD_ACTIONS.find(y=>y[0]===n), go2=ids=>{ closeSheet(); act(n+": "+x[1],()=>{ pwSpendEcon("a"); if(n==="Dash") c.dash++; },true); if(pwTB()&&(ids.length||n!=="Search")) tableUse(n,ids,""); if(n==="Hide") rollSkill("Stealth"); if(n==="Search") rollSkill("Perception"); };
 if(n==="Help") return pickTarget({title:"Help: choose an ally",side:"ally",back},go2); go2([]);
}
// grapple and shove: the DM's app rolls the other side
function grapple(cond,back){
 const what=cond==="Prone"?"Shove":"Grapple";
 pickTarget({title:what+": choose a target",back},ids=>{
  const id=ids[0]; act(what,()=>{ const c=S.cbt; if(c.atkLeft>0) c.atkLeft--; else { c.used.a=Math.min(c.acts,c.used.a+1); c.atkLeft=D().attacks-1; } },true);
  rollSkill("Athletics",{onDone:r=>{ if(!id) return; tableAsk("contest",{target:id,total:r.total,label:what},x=>tblShowWhenRolled(()=>{
   openSheet('<h2>'+what+' '+esc(x.n)+'</h2><p class="desc">You rolled <b>'+r.total+'</b>, '+esc(x.n)+' rolled <b>'+x.roll+'</b>. <b class="'+(x.win?'good':'bad')+'">'+(x.win?'You win the contest.':'It resists.')+'</b></p><div class="acts">'+(x.win?'<button class="btn pri" id="gpOk">'+(cond==="Prone"?'Knock it prone':'Grapple it')+'</button>'+(cond==="Prone"?'<button class="btn" id="gpPush">Push it 5 ft</button>':''):'')+'<button class="btn" id="gpX" style="margin-left:auto">Done</button></div>');
   $("gpX").onclick=closeSheet; if($("gpOk")) $("gpOk").onclick=()=>{ tableSend({t:"cond",targets:[id],c:cond,on:true,label:what}); closeSheet(); }; if($("gpPush")) $("gpPush").onclick=()=>{ tableUse("Shove",[id],"pushed 5 ft"); closeSheet(); }; })); }});
 });
}
function usePotion(iid,back){
 const i=S.items.find(x=>x.id===iid); if(!i) return; const mine=tblMine&&tblMine();
 pickTarget({title:i.n+": who drinks it?",side:"ally",sel:mine?[mine.id]:[],back},ids=>{ const p=parseDice(i.heal), id=ids[0]; p.groups.forEach(g=>g.type="healing");
  roll({label:i.n,groups:p.groups,mods:p.mod?[{l:"Bonus",v:p.mod}]:[],heal:1,onDone:r=>{ const other=pwTB()&&id&&!(mine&&id===mine.id);
   act(i.n+(other?": "+tblName(id)+" heals "+r.total:": healed "+r.total),()=>{ if(!other){ S.hp=Math.min(D().maxHP,S.hp+r.total); if(S.hp>0){ S.death={s:0,f:0}; S.conds=S.conds.filter(c=>c!=="Unconscious"); } } i.qty=Math.max(0,(i.qty||1)-1); if(!i.qty) S.items=S.items.filter(x=>x!==i); if(cbtOn()) pwSpendEcon("a"); },true);
   if(other) tableAsk("dmg",{hits:[{target:id,amt:r.total,heal:true}],label:i.n},()=>{}); }}); });
}

// ================= The Powers tab =================
const FLEX_COST={1:2,2:3,3:5,4:6,5:7};
function flexBody(){
 const d=D(), sp=findRes("sorcery-points"), left=resLeft(sp), ec=cbtOn()?pwEcon("b"):"", mxL=Math.max(...d.slots.map((v,i)=>v?i+1:0),0);
 let h=ec?'<p class="sm warn" style="margin:4px 0">'+ec+'.</p>':''; h+='<h3 style="margin:10px 0 4px">Points into a slot</h3>';
 for(let l=1;l<=5&&l<=mxL;l++) h+='<div class="slot"><span class="lv">'+ord(l)+'</span><span class="sp sm">'+FLEX_COST[l]+' points \u00b7 '+slotAvail(l)+' ready'+(S.slotExtra[l-1]?' ('+S.slotExtra[l-1]+' made)':'')+'</span><button class="btn sm'+(left>=FLEX_COST[l]&&!ec?' pri':'')+'" data-fmk="'+l+'"'+(left<FLEX_COST[l]||ec?' disabled':'')+'>Make</button></div>';
 h+='<h3 style="margin:14px 0 4px">A slot into points</h3>';
 for(let l=1;l<=9;l++){ if(!d.slots[l-1]&&!S.slotExtra[l-1]) continue; const have=slotAvail(l), fit=Math.min(l,sp.max-left); h+='<div class="slot"><span class="lv">'+ord(l)+'</span><span class="sp sm">'+have+' ready \u00b7 +'+l+' point'+(l>1?'s':'')+(fit<l&&fit>0?' (only '+fit+' fit)':'')+'</span><button class="btn sm" data-fcv="'+l+'"'+(have<1||fit<1||ec?' disabled':'')+'>Convert</button></div>'; }
 return h;
}
function bindFlex(root,re){
 root.querySelectorAll("[data-fmk]").forEach(b=>b.onclick=()=>{ const l=+b.dataset.fmk; act("Made a "+ord(l)+"-level slot for "+FLEX_COST[l]+" points",()=>{ useRes(findRes("sorcery-points"),FLEX_COST[l]); S.slotExtra[l-1]++; pwSpendEcon("b"); }); re(); });
 root.querySelectorAll("[data-fcv]").forEach(b=>b.onclick=()=>{ const l=+b.dataset.fcv, sp=findRes("sorcery-points"), g=Math.min(l,sp.max-resLeft(sp)); act("Turned a "+ord(l)+"-level slot into "+g+" point"+(g>1?"s":""),()=>{ useSlot(l); giveRes(sp,g); pwSpendEcon("b"); }); re(); });
}
function openFlex(back){ const re=()=>reopen(()=>openFlex(back)); openSheet('<h2>Flexible Casting</h2><p class="sm mut">A bonus action. Slots you make fade on a long rest.</p>'+flexBody()+'<div class="acts">'+(back?'<button class="btn" id="fxB">Back</button>':'')+'<button class="btn pri" id="fxD" style="margin-left:auto">Done</button></div>'); bindFlex($("sheetBody"),re); $("fxD").onclick=closeSheet; if(back) $("fxB").onclick=back; }
// pick a spell that this metamagic works on, with the option already ticked
function openMeta(m){
 const keep=CAST, ok=[], no=[];
 mySpells().forEach(e=>{ const s=SPELL(e.n); if(!s||(prepares(e.c)&&!e.prep&&!e.always)||e.c==="Feat") return; CAST={n:s.n,c:e.c,lv:pickLevel(s,(e.innate&&e.innate.lvl)||s.l,e),mm:new Set(),twinOK:true}; const [y,why]=mmRule(s,m,castLevelNum(s)); (y?ok:no).push({e,s,why}); });
 CAST=keep; const by=(a,b)=>a.s.l-b.s.l||a.s.n.localeCompare(b.s.n); ok.sort(by);
 openSheet('<h2>'+m+' Spell</h2><p class="sm mut">'+(ok.length?'Pick a spell to cast with it. The option is already ticked on the next screen.':'None of your spells can use it right now.')+'</p>'+ok.map((x,i)=>'<button class="sp-item" data-ms="'+i+'"><span class="ic">'+(x.s.l||'C')+'</span><span class="sp"><span class="nm">'+esc(x.s.n)+'</span><span class="meta">'+esc(x.why||x.s.t)+'</span></span><span class="q">'+mmCost(m,x.s.l)+' SP</span></button>').join("")+(no.length?'<p class="sm mut">'+no.length+' other spell'+(no.length>1?'s don\'t':' doesn\'t')+' qualify.</p>':'')+'<div class="acts"><button class="btn" id="msX" style="margin-left:auto">Close</button></div>');
 $("msX").onclick=closeSheet; document.querySelectorAll("[data-ms]").forEach(b=>b.onclick=()=>{ const x=ok[+b.dataset.ms]; castFrom(x.s.n,x.e.c,{mm:[m],back:()=>openMeta(m)}); });
}
const pwPoints=(r,tag,note)=>{ const n=resLeft(r); return '<div class="card"><div class="row"><h2 class="sp">'+esc(r.n)+(r.die?' \u00b7 '+esc(r.die):'')+'</h2><span class="tag">'+esc(tag)+'</span></div><div class="spbig" style="margin-top:6px"><span class="spnum">'+(r.inf?'\u221e':n)+'</span><div class="sp"><div class="spbar"><i style="width:'+(r.max?Math.min(100,n/r.max*100):0)+'%"></i></div><div class="mut sm" style="margin-top:4px">of '+(r.inf?'unlimited':r.max)+' \u00b7 back on a '+(r.rest==="short"?'short':'long')+' rest</div></div><div class="counter"><button class="cbtn" data-ppm="'+esc(r.key)+'" aria-label="Spend one">\u2212</button><button class="cbtn" data-ppp="'+esc(r.key)+'" aria-label="Give one back">+</button></div></div>'+(note?'<p class="sm mut" style="margin:10px 0 0">'+note+'</p>':'')+'</div>'; };
function pwRow(p){ const [ok,why]=pwCan(p), en={a:"Action",b:"Bonus action",r:"Reaction"}[p.e]||(p.hit?"On a hit":p.miss?"After an attack roll":""); return '<div class="feat"><div class="row"><b class="sp">'+esc(p.n)+'<br><span class="tag">'+esc(pwCostText(p))+'</span>'+(en&&!p.passive?' <span class="tag">'+en+'</span>':'')+'</b>'+(p.passive?'':'<button class="btn sm'+(ok?' pri':'')+'" data-pw="'+esc(p.id)+'"'+(ok?'':' disabled')+'>Use</button>')+'</div>'+(why&&!p.passive?'<p class="warn">'+esc(why)+'</p>':'')+'<p>'+esc(p.x)+'</p></div>'; }
const pwChange=(id,t)=>'<button class="btn sm" data-pch="'+id+'">'+(t||'Change')+'</button>';
function pwUnknown(id,label){ const s=choiceSlots().find(o=>o.ch.id===id); if(!s) return ''; const got=S.picks[id]||[], rest=(s.ch.options||[]).filter(o=>!got.includes(o.n)); return rest.length?'<details><summary>'+label+' you don\'t know ('+rest.length+')</summary>'+rest.map(o=>'<div class="feat"><b>'+esc(o.n)+'</b><p>'+esc(o.x)+'</p></div>').join("")+'</details>':''; }
function renderPowers(){
 const v=$("v-powers"); if(!S){ v.innerHTML=welcomeCard(); bindWelcome(); return; }
 const secs=pwSections(), P=powers(), d=D(); if(!secs.length){ v.innerHTML='<div class="card empty"><p class="mut">'+(dataReady?'This character has no class powers to spend yet.':'Loading\u2026')+'</p></div>'; return; }
 const of=k=>P.filter(p=>p.sec===k), rows=l=>l.map(pwRow).join(""), slotN=id=>{ const s=choiceSlots().find(o=>o.ch.id===id); return s?s.n:0; };
 const head=(t,id)=>{ const n=id?slotN(id):0, g=id?(S.picks[id]||[]).length:0; return '<div class="row"><h2 class="sp">'+t+'</h2>'+(id&&n?'<span class="tag">'+g+' of '+n+'</span>'+pwChange(id,g<n?'Choose':'Change'):'')+'</div>'; };
 let h='';
 if(secs.length>1) h+='<div class="lvbar">'+secs.map(k=>'<button class="chip" data-pjump="'+k+'">'+PW_SECS[k]+'</button>').join("")+'</div>';
 secs.forEach(k=>{ h+='<section id="pws-'+k+'">';
  if(k==="sorc"){ const sp=findRes("sorcery-points"), mm=myMetamagic(), adept=S.feats.includes("Metamagic Adept"), so=d.L.Sorcerer||0;
   h+=pwPoints(sp,so?"Font of Magic":"Metamagic Adept",so>=2?'Sorcerer level ('+so+')'+(adept?' plus 2 from Metamagic Adept':'')+'.':'These points work only for metamagic.');
   h+='<div class="card">'+head("Metamagic","metamagic")+'<p class="sm mut" style="margin:0">One option per spell, except Empowered and Seeking, which can join another.</p>'+(mm.length?mm.map(m=>{ const o=pwPicks("metamagic").find(q=>q.n.replace(/ Spell$/,"")===m)||{x:""}, c=MM[m], aft=MM_AFTER.includes(m), poor=resLeft(sp)<(c==="lvl"?1:c); return '<div class="feat"><div class="row"><b class="sp">'+m+' Spell<br><span class="tag">'+(c==="lvl"?"SP = spell level":c+" SP")+'</span></b>'+(aft?'<span class="chip">Offered after you roll</span>':'<button class="btn sm pri" data-meta="'+m+'"'+(poor?' disabled':'')+'>Pick a spell</button>')+'<button class="btn sm" data-mspend="'+m+'"'+(poor?' disabled':'')+'>Just spend</button></div><p>'+esc(o.x)+'</p></div>'; }).join(""):'<p class="mut">Nothing chosen yet.</p>')+(S.items.some(i=>i.att&&/astral shard/i.test(i.n))?'<p class="sm good">Astral Shard: after casting with metamagic, you can teleport up to 30 ft.</p>':'')+pwUnknown("metamagic","Metamagic")+'</div>';
   if(so>=2) h+='<div class="card"><h2>Flexible Casting</h2><p class="sm mut" style="margin:0">Each one takes a bonus action. Slots you make fade on a long rest.</p>'+flexBody()+'</div>';
   const l=of("sorc"); h+=so?'<div class="card"><h2>Other ways to use points</h2>'+rows(l)+'<div class="feat"><div class="row"><b class="sp">Magical Guidance</b><button class="chip'+(S.magGuide?' on':'')+'" id="pwMG">'+(S.magGuide?'My table uses it':'Off')+'</button></div><p>Optional rule from Tasha\'s Cauldron: spend 1 point to reroll a failed ability check. Turn it on if your DM allows it.</p></div>'+(so>=20?'<div class="feat"><div class="row"><b class="sp">Sorcerous Restoration</b><button class="btn sm" id="pwSR">Regain 4</button></div><p>Regain 4 sorcery points when you finish a short rest.</p></div>':'')+'</div>':'';
  } else if(k==="pact"){ const w=d.L.Warlock, l=of("pact"), boon=l.filter(p=>p.boon), inv=pwInvSpells();
   h+='<div class="card"><div class="row"><h2 class="sp">Pact magic</h2><span class="tag">Warlock '+w+'</span></div>'+(d.pact?'<div class="spbig" style="margin-top:6px"><span class="spnum">'+pactAvail()+'</span><div class="sp"><div class="spbar"><i style="width:'+pactAvail()/d.pact[0]*100+'%"></i></div><div class="mut sm" style="margin-top:4px">of '+d.pact[0]+' pact slots, '+ord(d.pact[1])+' level \u00b7 back on a short rest</div></div><div class="counter"><button class="cbtn" id="pcM" aria-label="Spend a pact slot">\u2212</button><button class="cbtn" id="pcP" aria-label="Give one back">+</button></div></div>':'')+d.res.filter(r=>/arcanum-|eldritch-master/.test(r.key)).map(r=>'<div class="slot"><span class="sp sm"><b>'+esc(r.n)+'</b> \u00b7 '+resLeft(r)+' of '+r.max+' left</span><button class="btn sm" data-ppr="'+esc(r.key)+'"'+(resLeft(r)<1?' disabled':'')+'>Use</button></div>').join("")+'</div>';
   if(slotN("eldritch-invocations")) h+='<div class="card">'+head("Invocations","eldritch-invocations")+inv.map(e=>{ const s=SPELL(e.n), o=castOptions(s,s.l,e)[0]; return '<div class="feat"><div class="row"><b class="sp">'+esc(e.src)+'<br><span class="tag">'+(e.innate.per==="will"?'At will':e.innate.per==="pact"?'Pact slot, once per long rest':'Once per long rest')+'</span></b><button class="btn sm'+(o.ok?' pri':'')+'" data-pinv="'+esc(e.n)+'"'+(o.ok?'':' disabled')+'>Cast '+esc(e.n)+'</button></div><p>'+esc((pwPicks("eldritch-invocations").find(q=>q.n===e.src)||{}).x||"")+'</p></div>'; }).join("")+rows(l.filter(p=>!p.boon&&!p.passive))+rows(l.filter(p=>!p.boon&&p.passive))+(l.length||inv.length?'':'<p class="mut">Nothing chosen yet.</p>')+pwUnknown("eldritch-invocations","Invocations")+'</div>';
   if(slotN("pact-boon")) h+='<div class="card">'+head("Pact boon","pact-boon")+(rows(boon)||'<p class="mut">Nothing chosen yet.</p>')+'</div>';
  } else if(k==="ki"){ h+=pwPoints(findRes("ki"),"Monk "+d.L.Monk,'Ki save DC <b>'+pwDC("WIS")+'</b>.'); const l=of("ki"); h+='<div class="card">'+head("Ki powers",slotN("disciplines")?"disciplines":"")+rows(l)+pwUnknown("disciplines","Disciplines")+'</div>'; }
  else if(k==="man"){ const r=findRes("superiority-dice")||findRes("Martial Adept"); h+=pwPoints(r,"Maneuvers",'Maneuver save DC <b>'+pwDC(d.m.STR>=d.m.DEX?"STR":"DEX")+'</b>. On-hit maneuvers are also offered on the attack screen when you hit.')+'<div class="card">'+head("Maneuvers","maneuvers")+(rows(of("man"))||'<p class="mut">Nothing chosen yet.</p>')+pwUnknown("maneuvers","Maneuvers")+'</div>'; }
  else if(k==="shot"){ h+=pwPoints(findRes("arcane-shot"),"Arcane Archer",'Save DC <b>'+pwDC("INT")+'</b>. Once per turn, on a bow hit.')+'<div class="card">'+head("Arcane shots","arcane-shots")+rows(of("shot"))+pwUnknown("arcane-shots","Shots")+'</div>'; }
  else if(k==="rune") h+='<div class="card">'+head("Runes","runes")+'<p class="sm mut" style="margin:0">Rune save DC '+pwDC("CON")+'.</p>'+rows(of("rune"))+pwUnknown("runes","Runes")+'</div>';
  else if(k==="bard") h+=pwPoints(findRes("bardic-inspiration"),"Bard "+d.L.Bard)+'<div class="card"><h2>Ways to use it</h2>'+rows(of("bard"))+'</div>';
  else if(k==="holy"){ d.res.filter(r=>/:(channel-divinity|lay-on-hands)$/.test(r.key)).forEach(r=>{ h+=pwPoints(r,r.src); }); h+='<div class="card"><h2>Divine powers</h2>'+rows(of("holy"))+'</div>'; }
  else if(k==="wild") h+=pwPoints(findRes("wild-shape"),"Druid "+d.L.Druid)+'<div class="card"><h2>Ways to use it</h2>'+rows(of("wild"))+'</div>';
  else if(k==="rage") h+=pwPoints(findRes("rage"),"Barbarian "+d.L.Barbarian,S.cbt&&S.cbt.rage?'<b class="warn">You\'re raging.</b>':'')+'<div class="card"><h2>Fury</h2>'+rows(of("rage"))+'</div>';
  else if(k==="inf"){ const r=findRes("infused-items"), on=S.infOn||[]; h+='<div class="card">'+head("Infusions","infusions")+'<p class="sm mut" style="margin:0">'+on.length+' of '+(r?r.max:0)+' active. Set them at the end of a long rest.</p>'+pwPicks("infusions").map(o=>'<div class="feat"><div class="row"><b class="sp">'+esc(o.n)+'</b><button class="chip'+(on.includes(o.n)?' on':'')+'" data-pinf="'+esc(o.n)+'">'+(on.includes(o.n)?'Active':'Not infused')+'</button></div><p>'+esc(o.x)+'</p></div>').join("")+pwUnknown("infusions","Infusions")+'</div>'; }
  else if(k==="more") h+='<div class="card"><h2>'+(secs.length>1?'Other class features':'Class features')+'</h2>'+rows(of("more").filter(p=>!p.quiet))+'</div>';
  h+='</section>';
 });
 v.innerHTML=h;
 const all=(q,f)=>v.querySelectorAll("["+q+"]").forEach(b=>b.onclick=()=>f(b.getAttribute(q)));
 all("data-pjump",k=>$("pws-"+k).scrollIntoView({behavior:reduced?"auto":"smooth",block:"start"}));
 all("data-pw",id=>openPower(id)); all("data-ppm",k=>{ const r=pwRes(k); if(r&&(r.inf||resLeft(r)>0)) act("",()=>useRes(r)); }); all("data-ppp",k=>{ const r=pwRes(k); if(r) act("",()=>giveRes(r)); });
 all("data-ppr",k=>{ const r=pwRes(k); if(/eldritch-master/.test(k)) act("Pact slots regained",()=>{ useRes(r); S.pactUsed=0; }); else act(r.n+" used",()=>useRes(r)); });
 all("data-meta",openMeta); all("data-mspend",m=>{ const c=MM[m]; if(c!=="lvl") return act(m+" Spell: "+c+" SP spent",()=>useRes(findRes("sorcery-points"),c)); const left=resLeft(findRes("sorcery-points")); openSheet('<h2>Twinned Spell</h2><p class="sm mut">What level is the spell?</p><div class="lvpick">'+[0,1,2,3,4,5,6,7,8,9].map(l=>'<button data-tw="'+Math.max(1,l)+'"'+(left<Math.max(1,l)?' disabled':'')+'>'+(l?ord(l):'Cantrip')+'</button>').join("")+'</div>'); document.querySelectorAll("[data-tw]").forEach(b=>b.onclick=()=>{ closeSheet(); act("Twinned Spell: "+b.dataset.tw+" SP spent",()=>useRes(findRes("sorcery-points"),+b.dataset.tw)); }); });
 all("data-pinv",n=>castFrom(n,"Invocation")); all("data-pch",()=>{ if(typeof tableLocked==="function"&&tableLocked()) return toast("Your DM has locked your app to combat",false); bStep="feat"; go("build"); });
 all("data-pinf",n=>{ const on=S.infOn||[], r=findRes("infused-items"); if(!on.includes(n)&&r&&on.length>=r.max) return toast("You can keep "+r.max+" active at once",false); act("",()=>{ S.infOn=on.includes(n)?on.filter(x=>x!==n):[...on,n]; }); });
 const q=(id,f)=>{ if($(id)) $(id).onclick=f; };
 q("pwMG",()=>act("",()=>{ S.magGuide=!S.magGuide; })); q("pwSR",()=>act("Regained 4 sorcery points",()=>giveRes(findRes("sorcery-points"),4)));
 q("pcM",()=>{ if(pactAvail()>0) act("",()=>{ S.pactUsed++; }); }); q("pcP",()=>act("",()=>{ S.pactUsed=Math.max(0,S.pactUsed-1); }));
 bindFlex(v,()=>{});
}
