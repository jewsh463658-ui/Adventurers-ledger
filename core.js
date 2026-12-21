// Adventurer's Ledger: a blank, editable D&D 5e (2014) character app.
// Built from the Skazel Coldfin and Garren Oakenshield apps. Rules text in this app is
// written in plain words for the app; see core.js ATTRIB for the SRD 5.1 credit.
"use strict";
const ATTRIB='This work includes material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC, available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode. Entries marked "summary" come from other books: the app gives their name, numbers and a short description in its own words only. Dungeons & Dragons is a trademark of Wizards of the Coast; this app is unofficial.';
const AB=["STR","DEX","CON","INT","WIS","CHA"];
const AB_NAME={STR:"Strength",DEX:"Dexterity",CON:"Constitution",INT:"Intelligence",WIS:"Wisdom",CHA:"Charisma"};
const SKILLS=[["Acrobatics","DEX"],["Animal Handling","WIS"],["Arcana","INT"],["Athletics","STR"],["Deception","CHA"],["History","INT"],["Insight","WIS"],["Intimidation","CHA"],["Investigation","INT"],["Medicine","WIS"],["Nature","INT"],["Perception","WIS"],["Performance","CHA"],["Persuasion","CHA"],["Religion","INT"],["Sleight of Hand","DEX"],["Stealth","DEX"],["Survival","WIS"]];
const CONDITIONS=[["Blinded","You can't see. Attacks against you have advantage, and yours have disadvantage."],["Charmed","You can't attack the charmer, and it has advantage on social checks with you."],["Deafened","You can't hear."],["Frightened","Disadvantage on checks and attacks while the source is in sight; you can't move closer to it."],["Grappled","Your speed is 0."],["Incapacitated","You can't take actions or reactions."],["Invisible","You can't be seen. Your attacks have advantage, and attacks against you have disadvantage."],["Paralyzed","Incapacitated, can't move or speak. You fail STR and DEX saves; hits from within 5 ft are crits."],["Petrified","Turned to stone and incapacitated. Resistance to all damage."],["Poisoned","Disadvantage on attacks and ability checks."],["Prone","Crawl only. Disadvantage on attacks; melee attacks against you have advantage, ranged ones disadvantage."],["Restrained","Speed 0. Disadvantage on attacks and DEX saves; attacks against you have advantage."],["Stunned","Incapacitated, can't move, speak only falteringly. You fail STR and DEX saves."],["Unconscious","Incapacitated, prone, drop what you hold. You fail STR and DEX saves; hits from within 5 ft are crits."]];
const INCAP=["Incapacitated","Paralyzed","Petrified","Stunned","Unconscious"];
const EXH=["None","Disadvantage on ability checks","Speed halved","Disadvantage on attack rolls and saving throws","Hit point maximum halved","Speed reduced to 0","Death"];
// Spell slots by caster level (the multiclass table)
const SLOTS=[[],[2],[3],[4,2],[4,3],[4,3,2],[4,3,3],[4,3,3,1],[4,3,3,2],[4,3,3,3,1],[4,3,3,3,2],[4,3,3,3,2,1],[4,3,3,3,2,1],[4,3,3,3,2,1,1],[4,3,3,3,2,1,1],[4,3,3,3,2,1,1,1],[4,3,3,3,2,1,1,1],[4,3,3,3,2,1,1,1,1],[4,3,3,3,3,1,1,1,1],[4,3,3,3,3,2,1,1,1],[4,3,3,3,3,2,2,1,1]];
const DTYPES=["acid","bludgeoning","cold","fire","force","lightning","necrotic","piercing","poison","psychic","radiant","slashing","thunder"];

// ================= Data =================
let DATA={spells:[],classes:[],races:[],backgrounds:[],feats:[],items:{weapons:[],armor:[],gear:[],magic:[]}}, dataReady=false;
async function loadData(){
 const get=async f=>{ try{ const r=await fetch(f); if(!r.ok) throw 0; return await r.json(); }catch(e){ return null; } };
 const [sp,cl,ra,bg,fe,it]=await Promise.all(["spells","classes","races","backgrounds","feats","items"].map(n=>get("data/"+n+".json")));
 DATA={spells:sp||[],classes:cl||[],races:ra||[],backgrounds:bg||[],feats:fe||[],items:it||{weapons:[],armor:[],gear:[],magic:[]}};
 dataReady=true; idx=null; renderAll();
}
let idx=null;
function IX(){
 if(idx) return idx;
 const L=DB.lib, by=(a)=>{ const m=new Map(); a.forEach(x=>m.set(x.n||x.name,x)); return m; };
 const classes=[...DATA.classes.map(c=>Object.assign({},c,{subclasses:[...c.subclasses]}))];
 (L.classes||[]).forEach(c=>{ const i=classes.findIndex(x=>x.name===c.name); const cc=Object.assign({subclasses:[],levels:{},resources:[],scales:[],choices:[],saves:[],skills:{count:2,from:[]},prof:{},asi:[4,8,12,16,19],custom:1},c); if(i>=0) classes[i]=cc; else classes.push(cc); });
 (L.subclasses||[]).forEach(s=>{ const c=classes.find(x=>x.name===s.class); if(!c) return; const ss=Object.assign({levels:{},resources:[],scales:[],choices:[],custom:1},s); const i=c.subclasses.findIndex(x=>x.n===s.n); if(i>=0) c.subclasses[i]=ss; else c.subclasses.push(ss); });
 const it=DATA.items;
 idx={
  spells:by([...DATA.spells,...(L.spells||[]).map(s=>Object.assign({custom:1},s))]),
  classes:by(classes), races:by([...DATA.races,...(L.races||[]).map(s=>Object.assign({custom:1},s))]),
  bgs:by([...DATA.backgrounds,...(L.backgrounds||[]).map(s=>Object.assign({custom:1},s))]),
  feats:by([...DATA.feats,...(L.feats||[]).map(s=>Object.assign({custom:1},s))]),
  weapons:by(it.weapons||[]), armor:by(it.armor||[]), gear:by(it.gear||[]),
  magic:by([...(it.magic||[]),...(L.items||[]).map(s=>Object.assign({custom:1},s))])
 };
 return idx;
}
const CLS=n=>IX().classes.get(n), SPELL=n=>IX().spells.get(n), RACE=n=>IX().races.get(n), BG=n=>IX().bgs.get(n), FEAT=n=>IX().feats.get(n);
function SUB(c,n){ const k=CLS(c); return k&&n?k.subclasses.find(s=>s.n===n):null; }
function SUBRACE(){ const r=RACE(S.race); return r&&S.subrace?(r.subraces||[]).find(s=>s.n===S.subrace):null; }
const srcTag=o=>!o?'':o.custom?'<span class="srd">Custom</span>':o.srd?'<span class="srd">SRD</span>':'<span class="sum" title="Not in the SRD: name, numbers and a short summary only">'+esc(o.src||"")+' summary</span>';

// ================= State =================
const uid=()=>Math.random().toString(36).slice(2,10);
const newChar=(name)=>({id:uid(),name:name||"New character",player:"",align:"",age:"",looks:"",story:"",notes:"",portrait:null,
 race:"",subrace:"",bg:"",base:{STR:10,DEX:10,CON:10,INT:10,WIS:10,CHA:10},raceAsi:{},abAdd:{STR:0,DEX:0,CON:0,INT:0,WIS:0,CHA:0},featAsi:{},
 classes:[],skills:[],expertise:[],saveAdds:[],langs:"",profs:"",feats:[],picks:{},spells:[],items:[],
 custom:{feats:[],res:[]},ov:{ac:null,speed:null,init:0,maxHP:null,prof:null,dc:0,spellAtk:0,hpAdj:0,crit:null,passive:0},
 hp:0,temp:0,death:{s:0,f:0},conds:[],exh:0,conc:null,used:{},slotUsed:[0,0,0,0,0,0,0,0,0],slotExtra:[0,0,0,0,0,0,0,0,0],pactUsed:0,hdUsed:{},cbt:null,
 adv:0,log:[],insp:false,money:{cp:0,sp:0,ep:0,gp:0,pp:0},tAC:null,lvHist:[],restUndo:null,created:Date.now()});
const DEFDB=()=>({v:1,savedAt:0,chars:[],cur:null,dm:{list:[],round:0,cur:null,notes:""},lib:{races:[],classes:[],subclasses:[],spells:[],feats:[],backgrounds:[],items:[]}});
let DB=DEFDB(), S=null;
const LS="adventurers-ledger-v1";
const clone=o=>JSON.parse(JSON.stringify(o));
function fixChar(c){ const b=newChar(); for(const k in b) if(!(k in c)) c[k]=b[k]; ["ov","custom","money","base","abAdd"].forEach(k=>{ c[k]=Object.assign(clone(b[k]),c[k]||{}); }); return c; }
function mergeDB(d){ const b=DEFDB(); if(!d||!Array.isArray(d.chars)) return b; b.savedAt=d.savedAt||0; b.chars=d.chars.map(fixChar); b.cur=d.cur; b.lib=Object.assign(b.lib,d.lib||{}); if(d.dm&&Array.isArray(d.dm.list)) b.dm=Object.assign(b.dm,d.dm); return b; }
function useChar(id){ if(typeof PIL!=="undefined"&&PIL) dmSelect(null); S=DB.chars.find(c=>c.id===id)||DB.chars[0]||null; DB.cur=S?S.id:null; undoStack.length=0; }

// ================= Save: device + Claude account =================
// One private document per character plus one for the app (current character, library),
// so a large party never fills a single document. Pictures go to assets, never into documents.
let rdb=null, ruid=null, remoteState="local", writing=false, again=false, wTimer=0, readDone=false, assetsNS=null;
const pushed={}; // id -> savedAt already written
function persist(){
 if(typeof pilotSync==="function") pilotSync();
 DB.savedAt=Date.now(); if(S) S.savedAt=DB.savedAt;
 try{localStorage.setItem(LS,JSON.stringify(DB));}catch(e){}
 if(rdb&&readDone){ clearTimeout(wTimer); wTimer=setTimeout(pushRemote,900); }
 if(typeof campPush==="function") campPush();
}
const stripPics=c=>{ const o=Object.assign({},c); ["portrait","avatar"].forEach(k=>{ if(o[k]&&/^data:/.test(o[k])) o[k]=null; }); return o; };
const metaDoc=()=>rdb.doc("data/users/"+ruid+"/ledger-meta");
const charDoc=id=>rdb.doc("data/users/"+ruid+"/c_"+id);
async function pushRemote(){
 if(writing){again=true;return;}
 writing=true;
 try{
  const ids=DB.chars.map(c=>c.id);
  for(const c of DB.chars){ const t=c.savedAt||0; if(pushed[c.id]===t&&t) continue; await charDoc(c.id).set({json:JSON.stringify(stripPics(c)),savedAt:t||DB.savedAt}); pushed[c.id]=t; }
  for(const id of Object.keys(pushed)) if(!ids.includes(id)){ try{ await charDoc(id).delete(); }catch(e){} delete pushed[id]; }
  await metaDoc().set({json:JSON.stringify({v:1,cur:DB.cur,lib:DB.lib,dm:Object.assign({},DB.dm,{copies:{}}),ids}),savedAt:DB.savedAt});
  remoteState="cloud";
 }catch(e){ remoteState="local"; }
 writing=false; drawSaveNote();
 if(again){again=false;pushRemote();}
}
async function connect(){
 try{
  if(!window.claude?.use) return;
  const [db,user]=await Promise.all([claude.use("db"),claude.use("user")]);
  claude.use("assets").then(a=>{ assetsNS=a; }).catch(()=>{});
  if(!db||!user) return;
  const id=await user.id(); if(!id) return;
  rdb=db; ruid=id;
  const to=p=>Promise.race([p,new Promise((_,r)=>setTimeout(()=>r(new Error("timeout")),10000))]);
  const ms=await to(metaDoc().get());
  if(ms.exists){
   const m=ms.data(); const meta=JSON.parse(m.json||"{}");
   if((m.savedAt||0)>(DB.savedAt||0)){
    const docs=await to(Promise.all((meta.ids||[]).map(cid=>charDoc(cid).get())));
    const local=new Map(DB.chars.map(c=>[c.id,c]));
    const chars=docs.filter(d=>d.exists).map(d=>{ const c=fixChar(JSON.parse(d.data().json)); const l=local.get(c.id); if(l){ ["portrait","avatar"].forEach(k=>{ if(!c[k]&&l[k]) c[k]=l[k]; }); } pushed[c.id]=c.savedAt||0; return c; });
    DB=mergeDB({chars,cur:meta.cur,lib:meta.lib,dm:meta.dm,savedAt:m.savedAt}); idx=null; _D=null; useChar(DB.cur);
    try{localStorage.setItem(LS,JSON.stringify(DB));}catch(e){}
    renderAll();
   }
   readDone=true; remoteState="cloud";
   if(DB.savedAt>(m.savedAt||0)) pushRemote();
  } else if(!ms.metadata||ms.metadata.fromCache===false){ readDone=true; remoteState="cloud"; if(DB.chars.length) pushRemote(); }
  drawSaveNote();
 }catch(e){ drawSaveNote(); }
}
function drawSaveNote(){ const el=document.getElementById("saveNote"); if(el) el.textContent="Saved in this browser on this device. To move characters to another device, or keep a copy, use Build > Import & backup."; }

// ================= Undo + toast =================
const undoStack=[]; let toastT=0, toastFn=null;
function act(msg,fn,keep){ if(S){ undoStack.push(clone(S)); if(undoStack.length>30) undoStack.shift(); if(!keep) S.restUndo=null; } fn(); persist(); renderAll(); if(msg) toast(msg,true); }
function touch(){ if(S) S.restUndo=null; }
function snap(){ undoStack.push(clone(S)); if(undoStack.length>30) undoStack.shift(); }
function toast(msg,undo){
 toastFn=typeof undo==="function"?undo:null;
 const t=$("toast"); $("toastMsg").textContent=msg; $("toastUndo").hidden=!undo; t.classList.add("on"); clearTimeout(toastT); toastT=setTimeout(()=>t.classList.remove("on"),3400);
}
function undoLast(){ const p=undoStack.pop(); if(!p) return; const log=S.log; const i=DB.chars.findIndex(c=>c.id===p.id), pil=typeof PIL!=="undefined"&&PIL&&PIL.id===p.id; if(i<0&&!pil) return; if(i>=0) DB.chars[i]=p; S=p; if(pil) _D=null; S.log=log; persist(); renderAll(); toast("Undone",false); }

// ================= Helpers =================
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const rnd=s=>1+Math.floor(Math.random()*s);
const mod=s=>Math.floor((s-10)/2);
const sg=n=>(n>=0?"+":"\u2212")+Math.abs(n);
const ord=n=>n+(["th","st","nd","rd"][(n%100>10&&n%100<14)?0:n%10]||"th");
const cap=s=>s?s[0].toUpperCase()+s.slice(1):"";
function parseDice(str){
 const groups=[]; let m=0;
 String(str||"").replace(/\s/g,"").split(/(?=[+-])/).forEach(p=>{
  const g=p.match(/^([+-]?)(\d*)d(\d+)$/i);
  if(g) groups.push({n:(+g[2]||1),s:+g[3],neg:g[1]==="-"}); else if(p) m+= +p||0;
 });
 return {groups,mod:m};
}
const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
// formula: number | 20-array | "mod:CHA" | "prof" | "lvl*5" | "1+mod:CHA" | "2*mod:INT" ...
function evalF(f,lvl,d){
 if(f==null) return 0;
 if(typeof f==="number") return f;
 if(Array.isArray(f)){ const v=f[Math.max(0,Math.min(19,lvl-1))]; return typeof v==="number"?v:(parseFloat(v)||0); }
 let s=String(f).replace(/mod:([A-Z]{3})/g,(_,a)=>"("+(d.m[a]||0)+")").replace(/\bprof\b/g,"("+d.prof+")").replace(/\blvl\b/g,"("+lvl+")").replace(/\btotal\b/g,"("+d.lv+")");
 if(!/^[\d\s+\-*/().]+$/.test(s)) return parseFloat(s)||0;
 try{ return Math.floor(Function('"use strict";return ('+s+')')()); }catch(e){ return 0; }
}
// "1d10+lvl" -> "1d10+5"
function rollExpr(f,lvl,d){ return String(f||"").replace(/mod:([A-Z]{3})/g,(_,a)=>String(d.m[a]||0)).replace(/\bprof\b/g,String(d.prof)).replace(/\blvl\*(\d+)/g,(_,k)=>String(lvl*k)).replace(/(\d+)\*lvl/g,(_,k)=>String(lvl*k)).replace(/\blvl\b/g,String(lvl)).replace(/\+-/g,"-"); }

// ================= Derived values =================
function casterLevel(cls,lvl,sub){
 const t=(sub&&sub.caster)||cls.caster;
 return t==="full"?lvl:t==="half"?Math.floor(lvl/2):t==="artificer"?Math.ceil(lvl/2):t==="third"?Math.floor(lvl/3):0;
}
function singleSlots(cls,lvl,sub){
 const t=(sub&&sub.caster)||cls.caster;
 let cl=0;
 if(t==="full") cl=lvl; else if(t==="artificer") cl=Math.ceil(lvl/2); else if(t==="half") cl=lvl<2?0:Math.ceil(lvl/2); else if(t==="third") cl=lvl<3?0:Math.ceil(lvl/3);
 return SLOTS[Math.min(20,cl)]||[];
}
let _D=null, _Dkey="";
function D(){
 const key=JSON.stringify([S.base,S.raceAsi,S.abAdd,S.featAsi,S.classes,S.race,S.subrace,S.feats,S.items,S.ov,S.exh,S.conds,S.skills,S.expertise,S.saveAdds,S.picks,S.custom,S.spells.length,dataReady,DB.lib]);
 if(_D&&key===_Dkey) return _D;
 _Dkey=key; _D=derive(); return _D;
}
function derive(){
 const r=RACE(S.race)||null, sr=SUBRACE();
 const score={}; AB.forEach(a=>score[a]=(+S.base[a]||0));
 const raceAsi=Object.assign({},r&&r.asi||{}); if(sr&&sr.asi) for(const k in sr.asi) raceAsi[k]=(raceAsi[k]||0)+sr.asi[k];
 if(r&&(r.flexible||(sr&&sr.flexible))){ for(const k in raceAsi) delete raceAsi[k]; }
 for(const k in S.raceAsi) raceAsi[k]=(raceAsi[k]||0)+(+S.raceAsi[k]||0);
 for(const k in raceAsi) if(score[k]!=null) score[k]+=raceAsi[k];
 for(const k in S.featAsi){ const a=S.featAsi[k]; if(S.feats.includes(k)&&score[a]!=null) score[a]+=1; }
 AB.forEach(a=>score[a]+=(+S.abAdd[a]||0));
 // items that set a score (Belt of Giant Strength etc.) are entered by hand on Build
 const m={}; AB.forEach(a=>m[a]=mod(score[a]));
 const cls=S.classes.map(x=>({c:x.c,lvl:x.lvl,data:CLS(x.c),sub:SUB(x.c,x.sub),subName:x.sub||""})).filter(x=>x.data&&x.lvl>0);
 const lv=cls.reduce((a,b)=>a+b.lvl,0)||0;
 const prof=S.ov.prof!=null&&S.ov.prof!==""?+S.ov.prof:2+Math.floor((Math.max(1,lv)-1)/4);
 const L={}; cls.forEach(x=>L[x.c]=x.lvl);
 const first=cls[0];
 const saves=new Set([...(first?first.data.saves||[]:[]),...S.saveAdds]);
 S.feats.forEach(f=>{ const F=FEAT(f); if(F&&F.saveProf) saves.add(F.saveProf); if(f==="Resilient"&&S.featAsi[f]) saves.add(S.featAsi[f]); });
 const sk=new Set(S.skills), ex=new Set(S.expertise);
 const jack=(L.Bard||0)>=2;
 const skill=n=>{ const a=(SKILLS.find(s=>s[0]===n)||[0,"INT"])[1]; return m[a]+(ex.has(n)?prof*2:sk.has(n)?prof:jack?Math.floor(prof/2):0); };
 // items
 const eq=S.items.filter(i=>i.eq);
 const live=i=>i.eq&&(!i.attune||i.att);
 const bonus=k=>S.items.filter(live).reduce((a,i)=>a+(+(i.bonus&&i.bonus[k])||0),0);
 const armor=eq.find(i=>i.kind==="armor"); const shield=eq.find(i=>i.kind==="shield");
 const AR=armor?IX().armor.get(armor.base):null;
 // HP
 let maxHP=0;
 cls.forEach((x,i)=>{ const hd=x.data.hd||8; for(let l=1;l<=x.lvl;l++){ maxHP+=(i===0&&l===1)?hd:Math.floor(hd/2)+1; } if(x.sub&&x.sub.hpPerLevel) maxHP+=x.sub.hpPerLevel*x.lvl; });
 maxHP+=m.CON*lv;
 maxHP+=((r&&r.hpPerLevel)||0)*lv+((sr&&sr.hpPerLevel)||0)*lv;
 S.feats.forEach(f=>{ const F=FEAT(f); if(F&&F.hp) maxHP+=F.hp*lv; });
 maxHP+=+S.ov.hpAdj||0;
 if(S.ov.maxHP!=null&&S.ov.maxHP!=="") maxHP=+S.ov.maxHP;
 maxHP=Math.max(1,maxHP);
 if(S.exh>=4) maxHP=Math.floor(maxHP/2);
 // AC
 const styles=allPicks().map(p=>p.o);
 const defense=styles.reduce((a,o)=>a+(o.ac||0),0);
 let ac=10+m.DEX, acNote="10 + DEX";
 if(AR){ const dx=AR.dexMax==null?m.DEX:Math.min(m.DEX,AR.dexMax); ac=AR.ac+dx+defense; acNote=armor.n+(defense?" + Defense":""); }
 else {
  const opts=[[10+m.DEX,"10 + DEX"]];
  cls.forEach(x=>{ if(x.data.unarmored&&!(x.data.unarmored==="WIS"&&shield)) opts.push([10+m.DEX+m[x.data.unarmored],"Unarmored Defense"]); if(x.sub&&x.sub.acBase) opts.push([x.sub.acBase+m.DEX,x.sub.n]); });
  const rb=(sr&&sr.acBase)||(r&&r.acBase); if(rb) opts.push([rb+(r&&r.acNoDex?0:m.DEX),"Natural armor"]);
  opts.sort((a,b)=>b[0]-a[0]); ac=opts[0][0]; acNote=opts[0][1];
 }
 if(shield) ac+=2;
 ac+=bonus("ac");
 if(S.ov.ac!=null&&S.ov.ac!=="") { ac=+S.ov.ac; acNote="set by hand"; }
 // speed
 let speed=(sr&&sr.speed)||(r&&r.speed)||30;
 S.feats.forEach(f=>{ const F=FEAT(f); if(F&&F.speed) speed+=F.speed; });
 cls.forEach(x=>(x.data.scales||[]).forEach(s=>{ if(s.id==="unarmored-movement"&&!armor&&!shield){ speed+=parseInt(s.vals[x.lvl-1])||0; } }));
 if(AR&&AR.str&&score.STR<AR.str&&!/Dwarf/.test(S.race)) speed-=10;
 if(S.ov.speed!=null&&S.ov.speed!=="") speed=+S.ov.speed;
 if(S.exh>=5||S.conds.some(c=>["Grappled","Restrained","Paralyzed","Petrified","Stunned","Unconscious"].includes(c))) speed=0; else if(S.exh>=2) speed=Math.floor(speed/2);
 // initiative
 let init=m.DEX+(+S.ov.init||0); S.feats.forEach(f=>{ const F=FEAT(f); if(F&&F.init) init+=F.init; });
 if(jack) init+=Math.floor(prof/2);
 // casting
 const casters=[]; let mcl=0, nCasters=0, single=null;
 cls.forEach(x=>{
  const t=(x.sub&&x.sub.caster)||x.data.caster; const ab=(x.sub&&x.sub.ability)||x.data.ability;
  if(t&&t!=="none"&&ab){
   const own=t==="pact"?[]:singleSlots(x.data,x.lvl,x.sub);
   let maxL=own.length;
   if(t==="pact"&&x.data.pact){ const p=x.data.pact[x.lvl-1]; maxL=p?p[1]:0; }
   const dc=8+prof+m[ab]+bonus("dc")+(+S.ov.dc||0), atk=prof+m[ab]+bonus("spellAtk")+(+S.ov.spellAtk||0);
   const list=(x.sub&&x.sub.list)||x.data.list||x.c;
   casters.push({c:x.c,lvl:x.lvl,type:t,ab,dc,atk,maxL,list,prepares:t==="third"?"known":x.data.prepares,data:x.data,sub:x.sub,
    cantrips:arrAt((x.sub&&x.sub.cantrips)||x.data.cantrips,x.lvl),known:arrAt((x.sub&&x.sub.known)||x.data.known,x.lvl),
    prepMax:x.data.prepares==="prepared"||x.data.prepares==="spellbook"?Math.max(1,m[ab]+(t==="full"?x.lvl:Math.floor(x.lvl/2))):null});
   if(t!=="pact"){ mcl+=casterLevel(x.data,x.lvl,x.sub); nCasters++; single=x; }
  }
 });
 let slots=[];
 if(nCasters===1&&single) slots=singleSlots(single.data,single.lvl,single.sub); else if(nCasters>1) slots=SLOTS[Math.min(20,mcl)]||[];
 slots=[0,1,2,3,4,5,6,7,8].map(i=>slots[i]||0);
 const wl=cls.find(x=>((x.sub&&x.sub.caster)||x.data.caster)==="pact"&&x.data.pact);
 const pact=wl?wl.data.pact[wl.lvl-1]:null;
 const sc=casters.slice().sort((a,b)=>b.lvl-a.lvl)[0]||null;
 // crit
 let critOn=20; cls.forEach(x=>{ if(x.sub&&x.sub.crit) for(const k in x.sub.crit) if(x.lvl>=+k) critOn=Math.min(critOn,x.sub.crit[k]); });
 if(S.ov.crit) critOn=+S.ov.crit;
 // scales
 const scales=[]; const sv=(id)=>{ const s=scales.find(q=>q.id===id); return s?s.v:""; };
 cls.forEach(x=>[[x.data,x.data.scales],[x.sub,x.sub&&x.sub.scales]].forEach(([o,arr])=>(arr||[]).forEach(s=>{ const v=Array.isArray(s.vals)?s.vals[x.lvl-1]:s.vals; if(v!==""&&v!=null&&v!=="0") scales.push({id:s.id,n:s.n,v:String(v),roll:s.roll,c:x.c}); })));
 const attacks=Math.max((L.Warlock||0)>=5&&(S.picks["eldritch-invocations"]||[]).includes("Thirsting Blade")?2:1,...cls.map(x=>{ const s=(x.data.scales||[]).find(q=>q.id==="attacks"); return s?parseInt(s.vals[x.lvl-1])||1:1; }));
 const sneak=parseInt(sv("sneak"))||0;
 const passBonus=+S.ov.passive||0; let obs=0; S.feats.forEach(f=>{ const F=FEAT(f); if(F&&F.passive) obs+=F.passive; });
 const fstyle=styles;
 const atkBonus={ranged:fstyle.reduce((a,o)=>a+((o.atk&&o.atk.ranged)||0),0)};
 const dueling=fstyle.some(o=>o.dmg&&o.dmg.oneHanded);
 const res=resources({m,prof,lv,cls,r,sr,L});
 return {score,m,lv,prof,L,cls,first,saves,sk,ex,skill,maxHP,ac,acNote,speed,init,casters,slots,pact,sc,critOn,scales,sv,attacks,sneak,
  passPer:10+skill("Perception")+obs+passBonus,passInv:10+skill("Investigation")+obs+passBonus,passIns:10+skill("Insight")+passBonus,
  r,sr,raceAsi,armor,AR,shield,res,atkBonus,dueling,bonus,jack,
  rogue:L.Rogue||0,fighter:L.Fighter||0,monk:L.Monk||0,
  dc:sc?sc.dc:8+prof, spellAtk:sc?sc.atk:prof};
}
function arrAt(a,l){ return Array.isArray(a)?(+a[l-1]||0):null; }
function allPicks(){
 const out=[]; S.classes.forEach(x=>{ const c=CLS(x.c); if(!c) return; const s=SUB(x.c,x.sub);
  [...(c.choices||[]),...((s&&s.choices)||[])].forEach(ch=>{ (S.picks[ch.id]||[]).forEach(n=>{ const o=(ch.options||[]).find(q=>q.n===n); if(o) out.push({ch,o,c:x.c}); }); }); });
 return out;
}
// every limited-use resource the character has, each {key,n,max,rest,note,roll,rollType,die,src,lvl}
function resources(d){
 const out=[];
 const add=(key,r,lvl,src)=>{ const mx=Math.max(r.min||0,evalF(r.max,lvl,d)); if(r.at&&lvl<r.at) return; if(!(mx>0)) return;
  let die=""; if(Array.isArray(r.die)) die=r.die[lvl-1]||""; else if(r.die) die=r.die;
  let rest=r.rest; if(r.shortRestAt&&lvl>=r.shortRestAt) rest="short";
  out.push({key,n:r.n,max:Math.min(mx,99),rest,note:r.note||"",roll:r.roll?rollExpr(r.roll,lvl,d):"",rollType:r.rollType||"",die,src,lvl,inf:mx>=99}); };
 d.cls.forEach(x=>{ (x.data.resources||[]).forEach(r=>add("c:"+x.c+":"+r.id,r,x.lvl,x.c)); if(x.sub) (x.sub.resources||[]).forEach(r=>add("s:"+x.c+":"+r.id,r,x.lvl,x.sub.n)); });
 [d.r,d.sr].forEach(o=>{ if(!o) return; (o.resources||[]).forEach(r=>add("r:"+r.id,r,d.lv,o.n)); if(o.breath) add("r:breath",{n:"Breath Weapon ("+o.breath.type+")",max:o.breath.uses||1,rest:o.breath.rest||"short",note:o.breath.area+", "+o.breath.save+" save"},d.lv,o.n); });
 S.feats.forEach(f=>{ const F=FEAT(f); if(F&&F.uses) add("f:"+f,{n:f,max:F.uses,rest:F.rest||"long",note:"",die:F.die},d.lv,"Feat"); });
 const fsp=S.feats.reduce((a,f)=>{ const F=FEAT(f); return a+((F&&F.sp)||0); },0);
 if(fsp){ const sp=out.find(r=>/:sorcery-points$/.test(r.key)); if(sp){ sp.max+=fsp; sp.note=(sp.note?sp.note+" ":"")+"Includes "+fsp+" from feats."; } else out.push({key:"f:sorcery-points",n:"Sorcery points (feat)",max:fsp,rest:"long",note:"Usable only on Metamagic.",roll:"",rollType:"",die:"",src:"Feat",lvl:d.lv}); }
 S.items.forEach(i=>{ if(i.chMax>0) out.push({key:"i:"+i.id,n:i.n,max:i.chMax,rest:i.rech||"dawn",note:"Charges",item:i,src:"Item",lvl:d.lv,charges:1}); });
 (S.custom.res||[]).forEach(r=>add("u:"+r.id,r,d.lv,"Custom"));
 return out;
}
const resLeft=r=>r.item?(+r.item.ch||0):Math.max(0,r.max-(S.used[r.key]||0));
function useRes(r,n=1){ if(r.item){ r.item.ch=Math.max(0,(+r.item.ch||0)-n); return; } S.used[r.key]=Math.min(r.max,(S.used[r.key]||0)+n); }
function giveRes(r,n=1){ if(r.item){ r.item.ch=Math.min(r.max,(+r.item.ch||0)+n); return; } S.used[r.key]=Math.max(0,(S.used[r.key]||0)-n); }
function findRes(id){ return D().res.find(r=>r.key.endsWith(":"+id)); }
function hdMax(){ const out={}; D().cls.forEach(x=>{ const s=x.data.hd||8; out[s]=(out[s]||0)+x.lvl; }); return out; }
function hdLeft(s){ return (hdMax()[s]||0)-(S.hdUsed[s]||0); }
function subline(){ const d=D(); const c=d.cls.map(x=>x.c+" "+x.lvl).join(" / "); const subs=d.cls.map(x=>x.subName).filter(Boolean).join(", "); const race=S.subrace?(S.subrace.includes(S.race)||!S.race?S.subrace:S.subrace+" "+S.race):S.race; return [c||"No class yet",subs,race,S.bg].filter(Boolean).join(" \u00b7 "); }

// ================= Dice: shapes =================
const SHAPES={
 4:'<polygon class="f" points="50,6 95,88 5,88"/><polyline class="e" points="50,6 50,62 5,88 M50,62 95,88"/>',
 6:'<rect class="f" x="10" y="10" width="80" height="80" rx="14"/><rect class="e" x="20" y="20" width="60" height="60" rx="8"/>',
 8:'<polygon class="f" points="50,4 94,50 50,96 6,50"/><polyline class="e" points="6,50 94,50"/><polyline class="e" points="50,4 30,50 50,96 70,50 50,4"/>',
 10:'<polygon class="f" points="50,4 93,40 78,92 22,92 7,40"/><polyline class="e" points="7,40 50,58 93,40 M50,58 50,4 M22,92 50,58 78,92"/>',
 12:'<polygon class="f" points="50,4 94,36 77,90 23,90 6,36"/><polygon class="e" points="50,22 74,40 65,70 35,70 26,40"/>',
 20:'<polygon class="f" points="50,3 92,27 92,73 50,97 8,73 8,27"/><polygon class="e" points="50,22 78,68 22,68"/><polyline class="e" points="50,3 50,22 M8,27 50,22 92,27 M8,73 22,68 M92,73 78,68 M50,97 22,68 M50,97 78,68 M8,27 22,68 M92,27 78,68"/>',
 100:'<polygon class="f" points="50,4 93,40 78,92 22,92 7,40"/><polyline class="e" points="7,40 50,58 93,40 M50,58 50,4"/>'
};
const dieSVG=s=>'<svg viewBox="0 0 100 100" aria-hidden="true">'+(SHAPES[s]||SHAPES[6])+'</svg>';

// ================= Dice: roll engine =================
// o: {label,d20,mods:[{l,v}],adv,dc,kind,critOn,groups:[{n,s,type}],crit,after:[{l,fn,when,pri,red}],heal,force,onDone,note}
let lastRoll=null;
function roll(o){
 const r={label:o.label,mods:[...(o.mods||[])],dice:[],total:0,o};
 if(o.d20){
  let adv=o.adv!==undefined?o.adv:S.adv;
  if(o.adv===undefined&&S.adv) S.adv=0;
  if(o.kind!=="death"&&o.kind!=="raw"){ if(S.exh>=3&&(o.kind==="atk"||o.kind==="save")) adv=adv===1?0:-1; else if(S.exh>=1&&(o.kind==="check"||!o.kind)) adv=adv===1?0:-1; }
  const a=o.force?o.force[0]:rnd(20), b=adv?(o.force&&o.force[1]!=null?o.force[1]:rnd(20)):null;
  let keep=a;
  if(adv===1) keep=Math.max(a,b); else if(adv===-1) keep=Math.min(a,b);
  r.dice.push({s:20,v:a});
  if(adv){ r.dice.push({s:20,v:b}); const ki=adv===1?(a>=b?0:1):(a<=b?0:1); r.dice[1-ki].drop=true; }
  r.nat=keep; r.adv=adv;
  if(o.reliable&&keep<10){ r.relFrom=keep; keep=10; }
  r.total=keep+r.mods.reduce((x,y)=>x+y.v,0);
  r.crit=r.nat>=(o.critOn||20); r.fumble=r.nat===1;
 } else {
  let fi=0; (o.groups||[]).forEach(g=>{ const n=g.n*(o.crit?2:1); for(let i=0;i<n;i++){ const v=o.force&&o.force[fi]!==undefined?o.force[fi]:rnd(g.s); fi++; r.dice.push({s:g.s,v,neg:g.neg,type:g.type}); } });
  r.total=r.dice.reduce((x,d)=>x+(d.neg?-d.v:d.v),0)+r.mods.reduce((x,y)=>x+y.v,0);
  if(o.min!==undefined) r.total=Math.max(o.min,r.total);
 }
 lastRoll=r;
 S.log.unshift({t:Date.now(),l:o.label,v:r.total,x:brkText(r),c:r.crit?1:r.fumble?-1:0}); S.log=S.log.slice(0,50);
 persist();
 if(o.onDone) o.onDone(r);
 if(!o.silent) showRoll(r);
 return r;
}
function brkText(r){
 let t=r.dice.length?"["+r.dice.map(d=>d.drop?"("+d.v+")":d.v).join(", ")+"]":"";
 r.mods.forEach(m=>{ if(m.v) t+=" "+(m.v<0?"\u2212 ":"+ ")+Math.abs(m.v); });
 return t||String(r.total);
}
function showRoll(r){
 const o=r.o; const n=r.dice.length;
 const sz=n>12?"xs":n>6?"sm":"";
 let h='<div class="row" style="margin-bottom:10px"><h2 class="sp">'+esc(o.label)+'</h2>'+(o.d20?advSeg():'')+'</div>';
 h+='<div class="stage" id="stage">'+r.dice.map((d,i)=>'<div class="die '+sz+(d.drop?' drop':'')+(o.d20&&!d.drop&&r.crit&&i===r.dice.findIndex(q=>!q.drop)?' crit':'')+(o.d20&&!d.drop&&d.v===1?' fumble':'')+'" style="--tx:'+(Math.random()*120-60).toFixed(0)+'px;--rot:'+(Math.random()*540-270).toFixed(0)+'deg">'+dieSVG(d.s)+'<b>'+(reduced?d.v:"")+'</b><span class="k">d'+d.s+'</span></div>').join("")+(n?'':'<span class="mut">No dice, just the modifier.</span>')+'</div>';
 h+='<div class="res"><div class="tot'+(r.crit?' crit':r.fumble?' fumble':'')+'" id="tot">'+(reduced?r.total:0)+'</div><div class="brk" id="brk"></div><div id="verd"></div></div>';
 h+='<div class="acts" id="after"></div>';
 h+='<div class="acts"><button class="btn sm" id="again">Roll again</button><button class="btn sm" id="toTray">Dice tray</button><button class="btn sm pri" id="done" style="margin-left:auto">Done</button></div>';
 openSheet(h);
 bindAdvSeg();
 $("again").onclick=()=>roll(o);
 $("toTray").onclick=openTray;
 $("done").onclick=closeSheet;
 const dies=[...document.querySelectorAll("#stage .die")];
 const finish=()=>{
  if(!$("brk")) return;
  dies.forEach((el,i)=>{ el.classList.remove("tumble"); el.querySelector("b").textContent=r.dice[i].v; });
  countUp($("tot"),r.total);
  let b=o.d20?(r.adv?(r.adv>0?"Advantage: ":"Disadvantage: "):"")+"d20 <b>"+r.nat+"</b>"+(r.relFrom?' (rolled '+r.relFrom+', Reliable Talent makes it 10)':''):(r.dice.length?"<b>"+r.dice.map(d=>(d.neg?"\u2212":"")+d.v).join(" + ")+"</b>":"");
  r.mods.forEach(m=>{ if(m.v) b+=" "+(m.v<0?"\u2212":"+")+" "+Math.abs(m.v)+' <span class="mut">'+esc(m.l)+'</span>'; });
  if(o.crit) b+=' <span class="mut">(critical: dice doubled, bonuses not)</span>';
  if(o.groups&&o.groups.length&&!o.d20){ const types=[...new Set(o.groups.map(g=>g.type).filter(Boolean))]; if(types.length) b+='<br>'+(o.heal?esc(types.join(" + ")):esc(types.join(" + "))+(types.some(t=>DTYPES.includes(t))?" damage":"")); }
  $("brk").innerHTML=b+' = <b>'+r.total+'</b>';
  let v="";
  if(o.d20&&r.crit) v='<span class="verdict cr">'+(r.nat===20?'Natural 20':'Natural '+r.nat+': critical')+'</span>';
  else if(o.d20&&r.fumble) v='<span class="verdict no">Natural 1</span>';
  if(o.dc){ const ok=o.kind==="death"?r.nat>=10:r.total>=o.dc; v+=' <span class="verdict '+(ok?'ok':'no')+'">'+(ok?'Success':'Failure')+' vs DC '+o.dc+'</span>'; }
  if(o.kind==="atk"&&o.ac!=null&&!r.crit){ const hit=!r.fumble&&r.total>=o.ac; v+=' <span class="verdict '+(hit?'ok':'no')+'">'+(hit?'Hits':'Misses')+' AC '+o.ac+'</span>'; }
  if(o.note){ const t=o.note(r); if(t) v+='<p class="desc" style="text-align:left">'+esc(t)+'</p>'; }
  $("verd").innerHTML=v;
  const af=(o.after||[]).filter(a=>!a.when||a.when(r));
  $("after").innerHTML=af.map((a,i)=>'<button class="btn sm'+(a.pri?' pri':'')+(a.red?' red':'')+'" data-a="'+i+'">'+esc(a.l)+'</button>').join("");
  $("after").querySelectorAll("button").forEach(btn=>btn.onclick=()=>af[+btn.dataset.a].fn(r));
 };
 if(reduced||!n){ finish(); return; }
 dies.forEach(el=>el.classList.add("tumble"));
 const fl=setInterval(()=>dies.forEach((el,i)=>el.querySelector("b").textContent=rnd(r.dice[i].s)),55);
 setTimeout(()=>{clearInterval(fl);finish();},760);
}
function countUp(el,to){
 if(!el) return; if(reduced){el.textContent=to;return;}
 const t0=performance.now(),dur=520;
 const step=t=>{ const k=Math.min(1,(t-t0)/dur); el.textContent=Math.round(to*(1-Math.pow(1-k,3))); if(k<1) requestAnimationFrame(step); };
 requestAnimationFrame(step);
}
function advSeg(){ return '<div class="seg" id="advSeg"><button data-v="-1" class="'+(S.adv===-1?'on':'')+'">Dis</button><button data-v="0" class="'+(S.adv===0?'on':'')+'">Normal</button><button data-v="1" class="'+(S.adv===1?'on':'')+'">Adv</button></div>'; }
function bindAdvSeg(){ document.querySelectorAll("#advSeg button").forEach(b=>b.onclick=()=>{ S.adv=+b.dataset.v; persist(); document.querySelectorAll("#advSeg button").forEach(x=>x.classList.toggle("on",x===b)); }); }
function rollCheck(label,bonus,extra={}){ return roll(Object.assign({label,d20:true,kind:"check",mods:[{l:"Bonus",v:bonus}]},extra)); }
function rollSkill(n,extra={}){ const d=D(); return rollCheck(n+" check",d.skill(n),Object.assign({reliable:d.rogue>=11&&(d.sk.has(n)||d.ex.has(n))},extra)); }
function rollAbility(a){ const d=D(); rollCheck(AB_NAME[a]+" check",d.m[a]+(d.jack?Math.floor(d.prof/2):0)); }
function saveBonus(a){ const d=D(); return d.m[a]+(d.saves.has(a)?d.prof:0)+d.bonus("save"); }
function rollSave(a,extra={}){ return rollCheck(AB_NAME[a]+" save",saveBonus(a),Object.assign({kind:"save"},extra)); }
function dmgRoll(label,dice,type,extraMods=[],crit=false,opts={}){
 const p=parseDice(dice); p.groups.forEach(g=>g.type=type);
 const mods=[...extraMods]; if(p.mod) mods.unshift({l:"Bonus",v:p.mod});
 return roll(Object.assign({label:(crit?"Critical ":"")+label,groups:p.groups,mods,crit},opts));
}

// ================= Bottom sheet =================
let sheetBack=null;
function openSheet(h){ $("sheetBody").innerHTML=h; $("sheet").classList.add("on"); $("scrim").classList.add("on"); $("sheet").scrollTop=0; }
function closeSheet(){ sheetBack=null; $("sheet").classList.remove("on"); $("scrim").classList.remove("on"); }
function reopen(fn){ const y=$("sheet").scrollTop; fn(); $("sheet").scrollTop=y; }
function confirmSheet(title,body,yes,fn,red){
 openSheet('<h2>'+esc(title)+'</h2><p>'+body+'</p><div class="grid g2"><button class="btn" id="cfNo">Cancel</button><button class="btn '+(red?'red':'pri')+'" id="cfYes">'+esc(yes)+'</button></div>');
 $("cfNo").onclick=closeSheet; $("cfYes").onclick=()=>{ closeSheet(); fn(); };
}
// swipe down to close
function bindSheetSwipe(){
 const sh=$("sheet"); let y0=0,x0=0,t0=0,dy=0,on=false,decided=false;
 const inner=el=>el.closest('.log,textarea,input,select,.step,.lvbar');
 sh.addEventListener("touchstart",e=>{ on=false; decided=false; dy=0; if(e.touches.length!==1||!sh.classList.contains("on")) return; const onGrab=!!e.target.closest(".grab"); if(!onGrab&&(sh.scrollTop>0||inner(e.target))) return; y0=e.touches[0].clientY; x0=e.touches[0].clientX; t0=Date.now(); on=true; },{passive:true});
 sh.addEventListener("touchmove",e=>{ if(!on) return; const t=e.touches[0],my=t.clientY-y0,mx=t.clientX-x0; if(!decided){ if(Math.abs(my)<8&&Math.abs(mx)<8) return; decided=true; if(my<=0||Math.abs(mx)>Math.abs(my)){ on=false; return; } } dy=Math.max(0,my); sh.style.transition="none"; sh.style.transform="translateY("+dy+"px)"; $("scrim").style.opacity=String(Math.max(0,1-dy/400)); },{passive:true});
 const end=()=>{ if(!on) return; on=false; const fast=dy>40&&dy/(Date.now()-t0)>0.5; sh.style.transition=""; sh.style.transform=""; $("scrim").style.opacity=""; if(dy>110||fast) closeSheet(); };
 sh.addEventListener("touchend",end,{passive:true}); sh.addEventListener("touchcancel",end,{passive:true});
}

// ================= Dice tray =================
let tray={4:0,6:0,8:0,10:0,12:0,20:0,100:0},trayMod=0;
function trayText(){ const p=Object.entries(tray).filter(([s,n])=>n).map(([s,n])=>n+"d"+s); return p.join(" + ")+(trayMod&&p.length?" "+sg(trayMod):""); }
function openTray(){
 if(!S) return;
 const tot=Object.values(tray).reduce((a,b)=>a+b,0);
 let h='<div class="row"><h2 class="sp">Dice tray</h2>'+advSeg()+'</div>';
 h+='<p class="mut sm" style="margin:6px 0 0">Tap dice to add them, then roll. Advantage applies to a single d20. Swipe down to close.</p>';
 h+='<div class="tray">'+[4,6,8,10,12,20,100].map(s=>'<button data-s="'+s+'">d'+s+(tray[s]?'<em>'+tray[s]+'</em>':'')+'<span>'+(s===100?'percent':'add one')+'</span></button>').join("")+'<button id="trClear">Clear<span>reset</span></button></div>';
 h+='<div class="row" style="margin-top:12px"><span class="sp"><b>Modifier</b></span><div class="counter"><button class="cbtn" id="tmM">\u2212</button><b id="tmV">'+sg(trayMod)+'</b><button class="cbtn" id="tmP">+</button></div></div>';
 h+='<div class="acts"><button class="btn pri" id="trRoll" style="flex:1"'+(tot?'':' disabled')+'>Roll '+esc(trayText())+'</button></div>';
 h+='<h3 style="margin-top:8px">Roll log</h3><div class="log">'+(S.log.length?S.log.map(l=>'<div><span>'+esc(l.l)+'<br><span class="mut sm">'+esc(l.x)+'</span></span><b style="color:'+(l.c>0?'var(--gold)':l.c<0?'var(--ember)':'inherit')+'">'+l.v+'</b></div>').join(""):'<p class="mut">Nothing rolled yet.</p>')+'</div>';
 openSheet(h); bindAdvSeg();
 document.querySelectorAll(".tray button[data-s]").forEach(b=>b.onclick=()=>{ tray[b.dataset.s]++; openTray(); });
 $("trClear").onclick=()=>{ for(const k in tray) tray[k]=0; trayMod=0; openTray(); };
 $("tmM").onclick=()=>{ trayMod--; openTray(); }; $("tmP").onclick=()=>{ trayMod++; openTray(); };
 $("trRoll").onclick=()=>{
  const groups=Object.entries(tray).filter(([s,n])=>n).map(([s,n])=>({n,s:+s}));
  if(groups.length===1&&groups[0].s===20&&groups[0].n===1) roll({label:"d20"+(trayMod?" "+sg(trayMod):""),d20:true,kind:"raw",mods:trayMod?[{l:"Modifier",v:trayMod}]:[]});
  else roll({label:trayText(),groups,mods:trayMod?[{l:"Modifier",v:trayMod}]:[]});
 };
}

// ================= Navigation =================
const TABS=[["play","Play",'<path d="M12 3l2.5 5 5.5.8-4 3.9.9 5.5L12 15.6 7.1 18.2 8 12.7 4 8.8l5.5-.8z"/>'],
 ["spells","Spells",'<path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3z"/><path d="M5 17a3 3 0 013-3h11"/>'],
 ["powers","Powers",'<path d="M13 2L5 13h6l-1 9 9-12h-6z"/>'],
 ["feat","Features",'<path d="M12 3c2 4 6 5 6 10a6 6 0 01-12 0c0-3 2-4 3-6 1 2 2 3 3 3 0-2-1-4 0-7z"/>'],
 ["skills","Skills",'<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>'],
 ["gear","Gear",'<path d="M6 8h12l-1 12H7z"/><path d="M9 8V6a3 3 0 016 0v2"/>'],
 ["build","Build",'<path d="M14.7 6.3a4 4 0 00-5.4 5.4L4 17v3h3l5.3-5.3a4 4 0 005.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>'],
 ["hero","Hero",'<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>'],
 ["dm","DM",'<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>']];
let tab="play";
function go(t,dir){ if(typeof tableAllowTab==="function"&&!tableAllowTab(t)){ toast("Your DM has locked your app to combat",false); return; } if(t!=="dm"&&typeof DMSEL!=="undefined"&&(DMSEL||PIL)){ dmSelect(null); renderHeader(); } tab=t; document.querySelectorAll(".view").forEach(v=>{ const on=v.id==="v-"+t; v.classList.toggle("on",on); v.classList.remove("fromL","fromR"); if(on&&dir){ void v.offsetWidth; v.classList.add(dir>0?"fromR":"fromL"); } }); $("nav").querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.t===t)); scrollTo(0,0); renderTab(); }
function bindTabSwipe(){
 let sx=0,sy=0,st=0,track=false;
 const blocked=el=>el.closest('input,select,textarea,.lvbar,.gal,.seg,.lvpick,.tray,.counter,nav,.step,.scroll');
 document.addEventListener("touchstart",e=>{ track=false; if(e.touches.length!==1) return; if($("sheet").classList.contains("on")) return; const t=e.touches[0]; if(t.clientX<24||t.clientX>innerWidth-24) return; if(!e.target.closest("main")||blocked(e.target)) return; sx=t.clientX; sy=t.clientY; st=Date.now(); track=true; },{passive:true});
 document.addEventListener("touchend",e=>{ if(!track) return; track=false; const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy; if(Date.now()-st>700||Math.abs(dx)<70||Math.abs(dx)<Math.abs(dy)*2) return; if(getSelection&&String(getSelection()).length) return; const vis=TABS.filter(x=>{ const b=$("nav").querySelector('[data-t="'+x[0]+'"]'); return b&&b.style.display!=="none"; }); const i=vis.findIndex(x=>x[0]===tab),n=i+(dx<0?1:-1); if(i<0||n<0||n>=vis.length) return; go(vis[n][0],dx<0?1:-1); },{passive:true});
}

// ================= Header =================
const safeImg=u=>typeof u==="string"&&(/^data:image\/(png|jpe?g|webp|gif);base64,/.test(u)||/^\/_blob\/[\w-]+$/.test(u)||/^https:\/\//.test(u))?u:"";
function avatarHTML(c){ c=c||S; if(c&&safeImg(c.avatar)) return '<img src="'+esc(safeImg(c.avatar))+'" alt="">'; if(c&&safeImg(c.portrait)) return '<img src="'+esc(safeImg(c.portrait))+'" alt="" style="object-fit:cover">'; return '<span class="init">'+esc(((c&&c.name)||"?").trim().split(/\s+/).map(w=>w[0]).join("").slice(0,2).toUpperCase())+'</span>'; }
function renderHeader(){
 if(!S){ $("hdName").textContent="Adventurer's Ledger"; $("subline").textContent="Make your first character"; $("hpNow").textContent="\u2013"; $("hpMax").textContent="no character"; $("hdAv").innerHTML=PLACEHOLDER_IMG; return; }
 const d=D();
 if(dataReady&&S.hp>d.maxHP) S.hp=d.maxHP;
 $("hdAv").innerHTML=avatarHTML();
 $("hdName").innerHTML=esc(S.name)+'<span class="sw">\u25BE</span>';
 $("subline").textContent=subline();
 $("hpNow").textContent=S.hp+(S.temp?"+"+S.temp:"");
 $("hpMax").textContent="of "+d.maxHP+" HP";
 $("hpBar").style.width=Math.max(0,Math.min(100,S.hp/d.maxHP*100))+"%";
}
const PLACEHOLDER_IMG='<svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true"><defs><linearGradient id="phg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a8b0ff" stop-opacity=".55"/><stop offset="1" stop-color="#4b4fc4" stop-opacity=".35"/></linearGradient></defs><rect width="100" height="100" fill="url(#phg)"/><circle cx="50" cy="40" r="17" fill="#fff" fill-opacity=".55"/><path d="M18 92c4-20 17-30 32-30s28 10 32 30z" fill="#fff" fill-opacity=".55"/><path d="M50 10l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#f4c95d" fill-opacity=".8"/></svg>';
