"use strict";
// ================= Monsters: SRD 5.1 stat blocks, your own monsters, and rolling their actions =================
let MONS=null, monLoading=false;
async function loadMons(){ if(MONS||monLoading) return; monLoading=true; try{ const r=await fetch("data/monsters.json"); MONS=r.ok?await r.json():[]; }catch(e){ MONS=[]; } monLoading=false; if(tab==="dm") renderDM(); }
const myMons=()=>(DB.lib.monsters=DB.lib.monsters||[]);
function MON(n){ return myMons().find(m=>m.n===n)||(MONS||[]).find(m=>m.n===n)||null; }
const crNum=c=>{ const s=String(c||"0"); return s.includes("/")?(+s.split("/")[0])/(+s.split("/")[1]):+s||0; };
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
 const m=opt.m||MON(n); if(!m) return toast("That monster isn't in the list",false);
 const mine=myMons().some(x=>x.n===n), rolled=!!(opt.m&&opt.m.base);
 let h='<div class="row"><h2 class="sp">'+esc(m.n)+'</h2><span class="tag">'+(mine?'Yours':rolled?'Rolled for this fight':'SRD 5.1')+'</span></div>'+statBlock(m);
 if(!rolled) h+='<div class="gain"><h3>Add to the encounter</h3><div class="f2"><label class="fld"><span>How many</span><input class="in" id="moCt" type="number" inputmode="numeric" min="1" max="20" value="1"></label><label class="fld"><span>Hit points</span><select class="in" id="moHp"><option value="avg">Average ('+m.hp+')</option>'+(m.hd?'<option value="roll">Roll '+esc(m.hd)+'</option>':'')+'</select></label></div><button class="btn pri" id="moAdd" style="width:100%">Add '+esc(m.n)+'</button></div>';
 h+='<div class="acts">'+(opt.back?'<button class="btn" id="moBack">Back</button>':'')+(rolled?'<button class="btn" id="moKeep">Save to my monsters</button>':'<button class="btn" id="moEdit">'+(mine?'Edit':'Copy and edit')+'</button>')+(mine?'<button class="btn red" id="moDel">Delete</button>':'')+'</div>';
 openSheet(h);
 if($("moKeep")) $("moKeep").onclick=()=>{ const c=clone(m); delete c.base; delete c.custom; if(myMons().some(x=>x.n===c.n)) return toast("Already in your monsters",false); myMons().push(c); persist(); toast("Saved "+c.n+" to your monsters",false); };
 if($("moAdd")) $("moAdd").onclick=()=>{ const ct=Math.max(1,Math.min(20,parseInt($("moCt").value,10)||1)); const roll=$("moHp").value==="roll";
  dmAct("Added "+(ct>1?ct+" ":"")+m.n,()=>addNpcs({n:m.n,hpS:roll?m.hd:String(m.hp),ac:m.ac,im:mod(m.ab[1]),side:"foe",note:"CR "+m.cr,mref:m.n},ct)); closeSheet(); if(tab!=="dm") go("dm"); };
 if($("moEdit")) $("moEdit").onclick=()=>openMonEdit(n,!mine);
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

// ----- damage for the DM's combat console (dmfight.js) -----
function dmgRollAll(a,crit){ const parts=(a.dmg||[]).map(([d,t])=>{ const r=rollX(d,crit); return {t:r.t,type:t,txt:r.txt}; }); return {total:parts.reduce((s,p)=>s+p.t,0),parts}; }
const dmgTxt=d=>d.parts.map(p=>p.t+" "+p.type+' <span class="mut">'+esc(p.txt)+'</span>').join(" + ");
