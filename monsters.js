"use strict";
// ================= Monsters: SRD 5.1 stat blocks, your own monsters, and rolling their actions =================
let MONS=null, monLoading=false;
async function loadMons(){ if(MONS||monLoading) return; monLoading=true; try{ const r=await fetch("data/monsters.json"); MONS=r.ok?await r.json():[]; }catch(e){ MONS=[]; } monLoading=false; if(tab==="dm") renderDM(); }
const myMons=()=>(DB.lib.monsters=DB.lib.monsters||[]);
function MON(n){ return myMons().find(m=>m.n===n)||(MONS||[]).find(m=>m.n===n)||null; }
const crNum=c=>{ const s=String(c||"0"); return s.includes("/")?(+s.split("/")[0])/(+s.split("/")[1]):+s||0; };
const monActs=m=>[...(m.act||[]).map((a,i)=>[a,"act",i]),...(m.bon||[]).map((a,i)=>[a,"bon",i]),...(m.leg||[]).map((a,i)=>[a,"leg",i])].filter(([a])=>a.hit!=null||a.dc||(a.dmg&&a.dmg.length));
const monLine=m=>"CR "+m.cr+" \u00b7 "+cap(m.size||"")+" "+(m.type||"")+" \u00b7 AC "+m.ac+" \u00b7 "+m.hp+" HP";

function monCard(){
 const mine=myMons();
 let h='<div class="card"><div class="row"><h2 class="sp">Monsters</h2><button class="btn sm" id="mnNew">Create</button><button class="btn sm pri" id="mnBrowse">Browse</button></div>';
 h+='<p class="sm mut" style="margin:6px 0 0">'+(MONS?MONS.length+' stat blocks from the free 5e rules, plus any you make. Add them to the encounter and roll their attacks against anyone in it.':'Loading stat blocks\u2026')+'</p>';
 if(mine.length) h+='<h3 style="margin:10px 0 6px">Your monsters</h3>'+mine.map(m=>'<button class="pick" data-mym="'+esc(m.n)+'"><span class="sp"><b>'+esc(m.n)+'</b><small>'+esc(monLine(m))+'</small></span></button>').join("");
 return h+'</div>';
}
function bindMonCard(){
 $("mnNew").onclick=()=>openMonEdit(null);
 $("mnBrowse").onclick=browseMons;
 document.querySelectorAll("[data-mym]").forEach(b=>b.onclick=()=>openMonster(b.dataset.mym));
}
let monCR="";
function browseMons(){
 if(!MONS){ loadMons(); return toast("Still loading the monsters. Try again in a moment.",false); }
 const all=[...myMons().map(m=>Object.assign({},m,{mine:1,custom:1})),...MONS.filter(m=>!myMons().some(x=>x.n===m.n))].sort((a,b)=>crNum(a.cr)-crNum(b.cr)||a.n.localeCompare(b.n));
 const bands=[["","Any CR"],["0-1","CR 0\u20131"],["2-4","2\u20134"],["5-10","5\u201310"],["11-30","11+"]];
 const inBand=m=>{ if(!monCR) return true; const [lo,hi]=monCR.split("-").map(Number); const c=crNum(m.cr); return c>=lo&&c<=hi+0.99; };
 const seg='<div class="seg" id="mnCR" style="margin:6px 0 2px;display:flex;flex-wrap:wrap">'+bands.map(([k,l])=>'<button data-v="'+k+'" class="'+(monCR===k?'on':'')+'">'+l+'</button>').join("")+'</div>';
 pickList("Monsters",all.filter(inBand).map(m=>({k:m.n,t:m.n,s:monLine(m)+(m.mine?" \u00b7 yours":""),o:m})),"",k=>openMonster(k),{custom:"Create one",customFn:()=>openMonEdit(null),head:seg,after:()=>document.querySelectorAll("#mnCR button").forEach(b=>b.onclick=()=>{ monCR=b.dataset.v; browseMons(); })});
}
// ----- stat block -----
function statBlock(m){
 const row=(l,v)=>v?'<p class="sb-l"><b>'+l+'</b> '+esc(v)+'</p>':'';
 const sect=(t,a)=>a&&a.length?'<h3 class="sb-h">'+t+'</h3>'+a.map(x=>'<p class="sb-a"><b><i>'+esc(x.n)+(x.rech?' (Recharge '+esc(x.rech)+')':x.per?' ('+esc(x.per)+')':'')+'.</i></b> '+esc(x.x||autoDesc(x))+'</p>').join(""):'';
 let h='<div class="sb"><p class="sb-t">'+esc(cap(m.size||""))+' '+esc(m.type||"")+(m.al?', '+esc(m.al):'')+'</p><hr>';
 h+=row("Armor Class",m.ac+(m.acn?" ("+m.acn+")":""))+row("Hit Points",m.hp+(m.hd?" ("+m.hd+")":""))+row("Speed",m.sp);
 h+='<hr><div class="sb-ab">'+AB.map((a,i)=>'<div><b>'+a+'</b><br>'+m.ab[i]+' ('+sg(mod(m.ab[i]))+')</div>').join("")+'</div><hr>';
 h+=row("Saving Throws",m.sv)+row("Skills",m.sk)+row("Damage Vulnerabilities",m.vul)+row("Damage Resistances",m.res)+row("Damage Immunities",m.imm)+row("Condition Immunities",m.ci)+row("Senses",m.sen)+row("Languages",m.lang||"\u2014")+row("Challenge",m.cr+" ("+(m.xp||0).toLocaleString()+" XP)");
 h+='<hr>'+((m.tr||[]).map(x=>'<p class="sb-a"><b><i>'+esc(x.n)+'.</i></b> '+esc(x.x)+'</p>').join(""));
 h+=sect("Actions",m.act)+sect("Bonus Actions",m.bon)+sect("Reactions",m.rea)+sect("Legendary Actions",m.leg);
 return h+'</div>';
}
function autoDesc(a){
 const d=(a.dmg||[]).map(([x,t])=>x+" "+t).join(" plus ");
 if(a.hit!=null) return "Weapon Attack: "+sg(a.hit)+" to hit, one target. Hit: "+(d||"no")+" damage.";
 if(a.dc) return "DC "+a.dc[1]+" "+AB_NAME[a.dc[0]]+" saving throw"+(d?", taking "+d+" damage on a failed save"+(a.half?", or half as much on a success":""):"")+".";
 return d?d+" damage.":"";
}
function openMonster(n,opt={}){
 const m=MON(n); if(!m) return toast("That monster isn't in the list",false);
 const mine=myMons().some(x=>x.n===n);
 let h='<div class="row"><h2 class="sp">'+esc(m.n)+'</h2><span class="tag">'+(mine?'Yours':'SRD 5.1')+'</span></div>'+statBlock(m);
 h+='<div class="gain"><h3>Add to the encounter</h3><div class="f2"><label class="fld"><span>How many</span><input class="in" id="moCt" type="number" inputmode="numeric" min="1" max="20" value="1"></label><label class="fld"><span>Hit points</span><select class="in" id="moHp"><option value="avg">Average ('+m.hp+')</option>'+(m.hd?'<option value="roll">Roll '+esc(m.hd)+'</option>':'')+'</select></label></div><button class="btn pri" id="moAdd" style="width:100%">Add '+esc(m.n)+'</button></div>';
 h+='<div class="acts">'+(opt.back?'<button class="btn" id="moBack">Back</button>':'')+'<button class="btn" id="moEdit">'+(mine?'Edit':'Copy and edit')+'</button>'+(mine?'<button class="btn red" id="moDel">Delete</button>':'')+'</div>';
 openSheet(h);
 $("moAdd").onclick=()=>{ const ct=Math.max(1,Math.min(20,parseInt($("moCt").value,10)||1)); const roll=$("moHp").value==="roll";
  dmAct("Added "+(ct>1?ct+" ":"")+m.n,()=>addNpcs({n:m.n,hpS:roll?m.hd:String(m.hp),ac:m.ac,im:mod(m.ab[1]),side:"foe",note:"CR "+m.cr,mref:m.n},ct)); closeSheet(); if(tab!=="dm") go("dm"); };
 $("moEdit").onclick=()=>openMonEdit(n,!mine);
 if($("moBack")) $("moBack").onclick=opt.back;
 if($("moDel")) $("moDel").onclick=()=>confirmSheet("Delete "+m.n+"?","Removes it from your monsters. Ones already in the encounter keep their HP and AC but lose the stat block.","Delete",()=>{ DB.lib.monsters=myMons().filter(x=>x.n!==n); persist(); renderAll(); toast("Deleted "+n,false); },true);
}

// ----- create and edit -----
const SIZES=["Tiny","Small","Medium","Large","Huge","Gargantuan"];
const CRS=["0","1/8","1/4","1/2",...Array.from({length:30},(_,i)=>String(i+1))];
const CR_XP={"0":10,"1/8":25,"1/4":50,"1/2":100,"1":200,"2":450,"3":700,"4":1100,"5":1800,"6":2300,"7":2900,"8":3900,"9":5000,"10":5900,"11":7200,"12":8400,"13":10000,"14":11500,"15":13000,"16":15000,"17":18000,"18":20000,"19":22000,"20":25000,"21":33000,"22":41000,"23":50000,"24":62000,"25":75000,"26":90000,"27":105000,"28":120000,"29":135000,"30":155000};
const crPB=c=>{ const n=crNum(c); return n<5?2:n<9?3:n<13?4:n<17?5:n<21?6:n<25?7:n<29?8:9; };
let MD=null;
function openMonEdit(n,asCopy){
 const src=n?MON(n):null;
 MD=src?clone(src):{n:"",size:"Medium",type:"humanoid",al:"neutral",ac:12,acn:"",hp:11,hd:"2d8+2",sp:"30 ft.",ab:[10,10,10,10,10,10],sv:"",sk:"",vul:"",res:"",imm:"",ci:"",sen:"passive Perception 10",lang:"Common",cr:"1/2",tr:[],act:[{n:"Club",hit:2,dmg:[["1d4","bludgeoning"]],x:""}],bon:[],rea:[],leg:[]};
 if(asCopy) MD.n=MD.n+" (variant)";
 MD._orig=n&&!asCopy?n:null; delete MD.src; delete MD.srd;
 drawMonEdit();
}
function grabMon(){
 const g=id=>$(id)?$(id).value:"";
 MD.n=g("meN").trim(); MD.size=g("meSize"); MD.type=g("meType").trim(); MD.al=g("meAl").trim(); MD.ac=parseInt(g("meAC"),10)||10; MD.acn=g("meACn").trim();
 MD.hd=g("meHD").replace(/\s/g,""); MD.hp=parseInt(g("meHP"),10)||(MD.hd?Math.max(1,avgDice(MD.hd)):1); MD.sp=g("meSp").trim();
 MD.ab=AB.map(a=>Math.max(1,Math.min(30,parseInt(g("meAb"+a),10)||10)));
 ["sv","sk","vul","res","imm","ci","sen","lang"].forEach(k=>MD[k]=g("me_"+k).trim());
 MD.cr=g("meCR"); MD.xp=CR_XP[MD.cr]||0; MD.pb=crPB(MD.cr);
 ["tr","act","bon","rea","leg"].forEach(k=>{ MD[k]=(MD[k]||[]).map((a,i)=>{ const p="me"+k+i; const o={n:g(p+"n").trim(),x:g(p+"x").trim()};
  if(k!=="tr"&&k!=="rea"){ const hit=g(p+"hit").trim(); if(hit!=="") o.hit=parseInt(hit,10)||0;
   const dm=g(p+"dmg").trim(); if(dm) o.dmg=dm.split(/[;,]| plus /).map(s=>s.trim().match(/^([\dd+\-\s]+)\s*([a-z]*)/i)).filter(Boolean).map(mm=>[mm[1].replace(/\s/g,""),(mm[2]||"").toLowerCase()]).filter(x=>/d|\d/.test(x[0]));
   const dc=parseInt(g(p+"dc"),10); if(dc) o.dc=[g(p+"dca")||"DEX",dc];
   if($(p+"half")&&$(p+"half").checked) o.half=1;
   const rech=g(p+"rech").trim(); if(rech) o.rech=rech; }
  return o; }); });
}
function avgDice(s){ const p=parseDice(s); return Math.floor(p.groups.reduce((t,g)=>t+(g.neg?-1:1)*g.n*(g.s+1)/2,0)+p.mod); }
function drawMonEdit(){
 const y=$("sheet").classList.contains("on")?$("sheet").scrollTop:0;
 const inp=(id,l,v,ph,type)=>'<label class="fld"><span>'+l+'</span><input class="in" id="'+id+'"'+(type?' type="'+type+'" inputmode="numeric"':'')+' value="'+esc(v??"")+'" placeholder="'+esc(ph||"")+'"></label>';
 let h='<div class="row"><h2 class="sp">'+(MD._orig?'Edit monster':'New monster')+'</h2></div>';
 h+=inp("meN","Name",MD.n,"Bog Hag");
 h+='<div class="f2"><label class="fld"><span>Size</span><select class="in" id="meSize">'+SIZES.map(s=>'<option'+(MD.size===s?' selected':'')+'>'+s+'</option>').join("")+'</select></label>'+inp("meType","Type",MD.type,"fey, undead (shapechanger)")+'</div>';
 h+='<div class="f2">'+inp("meAl","Alignment",MD.al,"chaotic evil")+'<label class="fld"><span>Challenge</span><select class="in" id="meCR">'+CRS.map(c=>'<option'+(String(MD.cr)===c?' selected':'')+'>'+c+'</option>').join("")+'</select></label></div>';
 h+='<div class="f2">'+inp("meAC","Armor class",MD.ac,"",'number')+inp("meACn","AC note",MD.acn,"natural armor")+'</div>';
 h+='<div class="f2">'+inp("meHD","Hit dice",MD.hd,"8d8+16")+inp("meHP","Average HP",MD.hp,"blank works it out",'number')+'</div>';
 h+=inp("meSp","Speed",MD.sp,"30 ft., fly 60 ft.");
 h+='<div class="f3">'+AB.map((a,i)=>'<label class="fld"><span>'+a+'</span><input class="in" id="meAb'+a+'" type="number" inputmode="numeric" value="'+MD.ab[i]+'"></label>').join("")+'</div>';
 [["sv","Saving throws","DEX +5, WIS +3"],["sk","Skills","Perception +5, Stealth +6"],["vul","Vulnerabilities","radiant"],["res","Resistances","cold; bludgeoning from nonmagical attacks"],["imm","Immunities","poison"],["ci","Condition immunities","charmed, poisoned"],["sen","Senses","darkvision 60 ft., passive Perception 13"],["lang","Languages","Common, Sylvan"]].forEach(([k,l,ph])=>h+=inp("me_"+k,l,MD[k],ph));
 const list=(k,t,full)=>{ let s='<div class="gain"><div class="row"><h3 class="sp">'+t+'</h3><button class="btn sm" data-meadd="'+k+'">Add</button></div>';
  s+=(MD[k]||[]).map((a,i)=>{ const p="me"+k+i; let r='<div class="meit"><div class="row"><input class="in sp" id="'+p+'n" value="'+esc(a.n)+'" placeholder="Name"><button class="btn sm red" data-medel="'+k+':'+i+'">Remove</button></div>';
   if(full) r+='<div class="f2"><label class="fld"><span>To hit (attacks)</span><input class="in" id="'+p+'hit" type="number" inputmode="numeric" value="'+(a.hit??"")+'" placeholder="+5"></label><label class="fld"><span>Damage</span><input class="in" id="'+p+'dmg" value="'+esc((a.dmg||[]).map(([d,t])=>d+" "+t).join("; "))+'" placeholder="2d6+3 slashing; 1d6 fire"></label></div><div class="f3"><label class="fld"><span>Save DC</span><input class="in" id="'+p+'dc" type="number" inputmode="numeric" value="'+(a.dc?a.dc[1]:"")+'"></label><label class="fld"><span>Save</span><select class="in" id="'+p+'dca">'+AB.map(x=>'<option'+(a.dc&&a.dc[0]===x?' selected':'')+'>'+x+'</option>').join("")+'</select></label><label class="fld"><span>Recharge</span><input class="in" id="'+p+'rech" value="'+esc(a.rech||"")+'" placeholder="5-6"></label></div><label class="row sm" style="gap:6px;margin:2px 0 6px"><input type="checkbox" id="'+p+'half"'+(a.half?' checked':'')+'> Half damage on a successful save</label>';
   r+='<textarea class="in" id="'+p+'x" placeholder="'+(full?'What it does (left blank, one is written from the numbers)':'What it does')+'" style="min-height:60px">'+esc(a.x||"")+'</textarea></div>'; return r; }).join("")||'<p class="sm mut">None.</p>';
  return s+'</div>'; };
 h+=list("tr","Traits",false)+list("act","Actions",true)+list("bon","Bonus actions",true)+list("rea","Reactions",false)+list("leg","Legendary actions",true);
 h+='<div class="grid g2" style="margin-top:10px"><button class="btn" id="meNo">Cancel</button><button class="btn pri" id="meSave">Save monster</button></div>';
 openSheet(h); $("sheet").scrollTop=y;
 document.querySelectorAll("[data-meadd]").forEach(b=>b.onclick=()=>{ grabMon(); const k=b.dataset.meadd; MD[k]=MD[k]||[]; MD[k].push({n:"",x:""}); drawMonEdit(); });
 document.querySelectorAll("[data-medel]").forEach(b=>b.onclick=()=>{ grabMon(); const [k,i]=b.dataset.medel.split(":"); MD[k].splice(+i,1); drawMonEdit(); });
 $("meNo").onclick=()=>{ const o=MD._orig; MD=null; o?openMonster(o):closeSheet(); };
 $("meSave").onclick=()=>{ grabMon(); if(!MD.n) return toast("Give the monster a name",false);
  const orig=MD._orig; if(MONS&&MONS.some(m=>m.n===MD.n)&&!myMons().some(m=>m.n===MD.n)) return toast("A rules monster already has that name. Pick another.",false);
  if(myMons().some(m=>m.n===MD.n)&&MD.n!==orig) return toast("You already have a monster with that name",false);
  const m=clone(MD); delete m._orig; ["tr","act","bon","rea","leg"].forEach(k=>{ m[k]=(m[k]||[]).filter(a=>a.n); if(!m[k].length) delete m[k]; });
  const L=myMons(); const i=orig?L.findIndex(x=>x.n===orig):-1; if(i>=0) L[i]=m; else L.push(m);
  if(orig&&orig!==m.n) DB.dm.list.forEach(e=>{ if(e.mref===orig) e.mref=m.n; });
  MD=null; persist(); renderAll(); openMonster(m.n); toast("Saved "+m.n,false); };
}

// ----- rolling an action against targets -----
let MA=null;
function openMonAction(eid,k,i){
 const e=DB.dm.list.find(x=>x.id===eid); const v=e&&dmView(e); if(!v||!v.m) return;
 const a=(v.m[k]||[])[i]; if(!a) return;
 if(!MA||MA.eid!==eid||MA.k!==k||MA.i!==i) MA={eid,k,i,adv:0,targets:[],res:null};
 const multi=!!a.dc&&a.hit==null;
 const others=dmOrder().filter(x=>x.e.id!==eid);
 let h='<div class="row"><h2 class="sp">'+esc(v.n)+': '+esc(a.n)+'</h2></div><p class="sm">'+esc(a.x||autoDesc(a))+'</p>';
 if(a.rech) h+='<div class="row sm"><span class="sp">Recharge '+esc(a.rech)+'</span><button class="btn sm" id="maRech">Roll d6 to recharge</button></div>';
 h+='<h3 style="margin-top:8px">'+(multi?'Targets (pick any number)':'Target')+'</h3><div class="cond" style="margin-top:6px">'+others.map(x=>'<button class="chip'+(MA.targets.includes(x.e.id)?' on':'')+'" data-mat="'+x.e.id+'">'+esc(x.v.n)+' \u00b7 '+(a.hit!=null?'AC '+x.v.ac:x.v.hp+' HP')+'</button>').join("")+'</div>';
 if(a.hit!=null) h+='<div class="seg" id="maAdv" style="margin-top:10px">'+[[0,"Normal"],[1,"Advantage"],[-1,"Disadvantage"]].map(([k2,l])=>'<button data-v="'+k2+'" class="'+(MA.adv===k2?'on':'')+'">'+l+'</button>').join("")+'</div>';
 h+='<div class="acts"><button class="btn pri" id="maGo" style="flex:1">'+(a.hit!=null?'Roll attack':a.dc?'Roll damage and saves':'Roll damage')+'</button></div>';
 if(MA.res) h+=MA.res.html;
 h+='<div class="acts"><button class="btn" id="maBack">Back</button></div>';
 openSheet(h);
 document.querySelectorAll("[data-mat]").forEach(b=>b.onclick=()=>{ const t=b.dataset.mat; if(multi){ const j=MA.targets.indexOf(t); if(j>=0) MA.targets.splice(j,1); else MA.targets.push(t); } else MA.targets=MA.targets[0]===t?[]:[t]; MA.res=null; reopen(()=>openMonAction(eid,k,i)); });
 document.querySelectorAll("#maAdv button").forEach(b=>b.onclick=()=>{ MA.adv=+b.dataset.v; reopen(()=>openMonAction(eid,k,i)); });
 if($("maRech")) $("maRech").onclick=()=>{ const r=rnd(6), lo=parseInt(a.rech,10)||6; toast(a.n+": rolled "+r+(r>=lo?", recharged":", not yet"),false); };
 $("maBack").onclick=()=>{ MA=null; openDMEntry(eid); };
 $("maGo").onclick=()=>{ MA.res=resolveAction(v,a); reopen(()=>openMonAction(eid,k,i)); bindApply(eid,k,i); };
 bindApply(eid,k,i);
}
function dmgRollAll(a,crit){ const parts=(a.dmg||[]).map(([d,t])=>{ const r=rollX(d,crit); return {t:r.t,type:t,txt:r.txt}; }); return {total:parts.reduce((s,p)=>s+p.t,0),parts}; }
const dmgTxt=d=>d.parts.map(p=>p.t+" "+p.type+' <span class="mut">'+esc(p.txt)+'</span>').join(" + ");
function resolveAction(v,a){
 const tgt=MA.targets.map(id=>DB.dm.list.find(e=>e.id===id)).filter(Boolean);
 const apply=[]; let html='<div class="gain">';
 if(a.hit!=null){
  const r1=rnd(20), r2=rnd(20), d20=MA.adv>0?Math.max(r1,r2):MA.adv<0?Math.min(r1,r2):r1, tot=d20+a.hit;
  const t=tgt[0], tv=t&&dmView(t); const crit=d20===20, fumble=d20===1;
  const hit=crit||(!fumble&&(tv?tot>=(+tv.ac||0):true));
  html+='<p><b style="font-size:22px">'+tot+'</b> to hit <span class="mut sm">d20 '+(MA.adv?'('+r1+', '+r2+') ':'')+d20+' '+sg(a.hit)+'</span>'+(tv?' vs AC '+tv.ac+' \u2192 <b class="'+(hit?'':'bad')+'">'+(crit?'Critical hit!':hit?'Hit':'Miss')+'</b>':crit?' \u00b7 <b>Natural 20</b>':fumble?' \u00b7 <b class="bad">Natural 1</b>':'')+'</p>';
  if(hit&&(a.dmg||[]).length){ const d=dmgRollAll(a,crit); html+='<p>Damage <b style="font-size:20px">'+d.total+'</b>: '+dmgTxt(d)+'</p>'; if(t) apply.push({id:t.id,amt:d.total,msg:v.n+(crit?" crits ":" hits ")+tv.n+" with "+a.n+" for "+d.total+" ("+d.parts.map(p=>p.type).filter(Boolean).join(", ")+")"}); }
 } else {
  const d=(a.dmg||[]).length?dmgRollAll(a,false):null;
  if(d) html+='<p>Damage <b style="font-size:20px">'+d.total+'</b>: '+dmgTxt(d)+'</p>';
  if(a.dc){ html+='<p class="sm">DC '+a.dc[1]+' '+AB_NAME[a.dc[0]]+' save'+(a.half?', half damage on a success':'')+'.</p>';
   tgt.forEach(t=>{ const tv=dmView(t); const b=tv.sv[a.dc[0]]??0; const r=rnd(20), tot=r+b, ok=tot>=a.dc[1]; const amt=d?(ok?(a.half?Math.floor(d.total/2):0):d.total):0;
    html+='<p class="row" style="gap:6px"><span class="sp"><b>'+esc(tv.n)+'</b> rolls '+tot+' <span class="mut sm">('+r+' '+sg(b)+')</span> \u2192 <b class="'+(ok?'':'bad')+'">'+(ok?'saved':'failed')+'</b></span>'+(d?'<span>'+amt+' dmg</span>':'')+'</p>';
    apply.push({id:t.id,amt,msg:v.n+" uses "+a.n+": "+tv.n+(ok?" saves":" fails the save")+(d?" and takes "+amt:"")}); });
  } else tgt.forEach(t=>{ if(d) apply.push({id:t.id,amt:d.total,msg:v.n+" uses "+a.n+" on "+dmView(t).n+" for "+d.total}); });
 }
 const dmgApply=apply.filter(x=>x.amt>0);
 if(dmgApply.length) html+='<button class="btn red" id="maApply" style="width:100%;margin-top:6px">Apply damage to '+esc(dmgApply.map(x=>dmView(DB.dm.list.find(e=>e.id===x.id)).n+" ("+x.amt+")").join(", "))+'</button>';
 else if(tgt.length&&a.hit!=null) html+='<p class="sm mut">No damage to apply.</p>';
 else if(!tgt.length) html+='<p class="sm mut">Pick a target to apply the result.</p>';
 return {html:html+'</div>',apply:dmgApply};
}
function bindApply(eid,k,i){
 const b=$("maApply"); if(!b||!MA||!MA.res) return;
 b.onclick=()=>{ const ap=MA.res.apply; dmAct(ap.map(x=>x.msg).join(" \u00b7 "),()=>ap.forEach(x=>{ const t=DB.dm.list.find(e=>e.id===x.id); if(t) dmDamage(t,x.amt,x.msg); })); MA.res=null; MA.targets=[]; openMonAction(eid,k,i); };
}
