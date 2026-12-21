"use strict";
// ================= Characters: switch, add, copy, delete =================
function openSwitcher(){
 if(typeof tableLocked==="function"&&tableLocked()) return toast("You can't switch characters while your DM has you locked in combat",false);
 const n=DB.chars.length;
 let h='<div class="row"><h2 class="sp">Characters'+(n?' \u00b7 '+n:'')+'</h2><button class="btn sm pri" id="swNew">Add</button></div><p class="sm mut" style="margin:4px 0 8px">Tap a character to play it. Edit, copy or delete it with the buttons beside it.</p>';
 h+=DB.chars.map((c,i)=>'<div class="pick'+(S&&c.id===S.id?' on':'')+'" style="flex-wrap:wrap"><button class="row sp" data-ch="'+c.id+'" style="text-align:left;flex-wrap:nowrap" aria-label="Play '+esc(c.name)+'"><span class="av" style="width:42px;height:42px">'+avatarHTML(c)+'</span><span class="sp"><b>'+esc(c.name)+(S&&c.id===S.id?' <span class="tag">Playing</span>':'')+'</b><small>'+esc(charLine(c))+'</small></span></button><span class="row" style="gap:6px;margin-left:auto"><button class="btn sm" data-ce="'+i+'">Edit</button><button class="btn sm" data-cc="'+i+'">Copy</button><button class="btn sm red" data-cd="'+i+'">Delete</button></span></div>').join("")||'<p class="mut empty">No characters yet. Add one to start.</p>';
 h+='<div class="acts"><button class="btn sm" id="swImp">Import a sheet export (XML)</button><button class="btn sm" id="swJson">Restore from a backup</button></div>';
 openSheet(h);
 $("swNew").onclick=newCharFlow;
 $("swImp").onclick=openImport;
 $("swJson").onclick=openRestore;
 document.querySelectorAll("[data-ch]").forEach(b=>b.onclick=()=>{ useChar(b.dataset.ch); persist(); closeSheet(); renderAll(); toast("Now playing "+S.name,false); });
 document.querySelectorAll("[data-ce]").forEach(b=>b.onclick=()=>editCharInfo(+b.dataset.ce));
 document.querySelectorAll("[data-cc]").forEach(b=>b.onclick=()=>copyChar(+b.dataset.cc));
 document.querySelectorAll("[data-cd]").forEach(b=>b.onclick=()=>deleteChar(+b.dataset.cd));
}
function charLine(c){ return [c.classes.map(x=>x.c+" "+x.lvl).join(" / ")||"No class yet",c.subrace?(c.subrace.includes(c.race)||!c.race?c.subrace:c.subrace+" "+c.race):c.race,c.bg].filter(Boolean).join(" \u00b7 "); }
// Edit a character's details from the list; deeper changes open Build for that character
function editCharInfo(i){
 const c=DB.chars[i]; if(!c) return;
 let h='<div class="row"><span class="av" style="width:48px;height:48px">'+avatarHTML(c)+'</span><h2 class="sp">Edit '+esc(c.name)+'</h2></div><p class="sm mut">'+esc(charLine(c))+'</p>';
 h+='<label class="fld"><span>Name</span><input class="in" id="ceN" maxlength="60" value="'+esc(c.name)+'"></label><div class="f2"><label class="fld"><span>Player</span><input class="in" id="ceP" value="'+esc(c.player)+'"></label><label class="fld"><span>Alignment</span><input class="in" id="ceA" value="'+esc(c.align)+'"></label></div><label class="fld"><span>Notes</span><textarea class="in" id="ceNo">'+esc(c.notes)+'</textarea></label>';
 h+='<p class="sm mut">Race, classes, scores, spells and gear are changed on Build.</p>';
 h+='<div class="acts"><button class="btn" id="ceBack">Back</button><button class="btn" id="ceBuild">Open in Build</button><button class="btn pri" id="ceSave" style="margin-left:auto">Save</button></div>';
 openSheet(h);
 setTimeout(()=>$("ceN")?.focus(),250);
 const save=()=>{ const name=$("ceN").value.trim(); if(!name){ toast("Give the character a name",false); return false; }
  const before=clone(c); Object.assign(c,{name,player:$("ceP").value.trim(),align:$("ceA").value.trim(),notes:$("ceNo").value}); c.savedAt=Date.now(); persist(); renderAll();
  toast("Saved "+name,()=>{ const k=DB.chars.findIndex(x=>x.id===before.id); if(k<0) return; DB.chars[k]=before; if(S&&S.id===before.id) S=before; before.savedAt=Date.now(); persist(); renderAll(); toast("Undone",false); }); return true; };
 $("ceBack").onclick=openSwitcher;
 $("ceSave").onclick=()=>{ if(save()) openSwitcher(); };
 $("ceBuild").onclick=()=>{ if(!save()) return; useChar(c.id); persist(); closeSheet(); bStep="core"; go("build"); };
}
function copyChar(i){
 const c=DB.chars[i]; if(!c) return;
 const k=clone(c); k.id=uid(); k.name=c.name+" (copy)"; k.log=[]; k.restUndo=null; k.savedAt=Date.now(); k.created=Date.now();
 DB.chars.splice(i+1,0,k); persist(); renderAll(); openSwitcher();
 toast("Copied "+c.name,()=>{ DB.chars=DB.chars.filter(x=>x.id!==k.id); if(S&&S.id===k.id) useChar(DB.chars[0]&&DB.chars[0].id); persist(); renderAll(); toast("Copy removed",false); });
}
function deleteChar(i){
 const c=DB.chars[i]; if(!c) return;
 openSheet('<h2>Delete '+esc(c.name)+'?</h2><p>'+esc(charLine(c))+'. This removes the character from every device. You can undo it right after, while the message shows.</p><div class="grid g2"><button class="btn" id="cdNo">Keep</button><button class="btn red" id="cdYes">Delete</button></div>');
 $("cdNo").onclick=openSwitcher;
 $("cdYes").onclick=()=>{
  const wasCur=S&&S.id===c.id; const keep=clone(c);
  DB.chars.splice(i,1); if(wasCur) useChar((DB.chars[Math.min(i,DB.chars.length-1)]||{}).id);
  persist(); renderAll(); if(DB.chars.length) openSwitcher(); else { closeSheet(); go("play"); }
  toast("Deleted "+c.name,()=>{ keep.savedAt=Date.now(); DB.chars.splice(Math.min(i,DB.chars.length),0,keep); if(wasCur) useChar(keep.id); persist(); renderAll(); toast("Brought back "+keep.name,false); });
 };
}
function newCharFlow(){
 openSheet('<h2>New character</h2><label class="fld"><span>Name</span><input class="in" id="ncName" placeholder="Name" maxlength="60"></label><p class="mut sm">It starts blank. Build walks you through race, class, background, scores, skills, feats, spells and gear, and you can change anything later.</p><div class="grid g2"><button class="btn" id="ncNo">Cancel</button><button class="btn pri" id="ncYes">Create</button></div><button class="btn" id="ncRand" style="width:100%;margin-top:8px">Random character</button>');
 setTimeout(()=>$("ncName")?.focus(),250);
 $("ncNo").onclick=closeSheet; $("ncRand").onclick=()=>openRandom(false);
 $("ncYes").onclick=()=>{ const c=newChar(($("ncName").value||"").trim()||"New character"); DB.chars.push(c); useChar(c.id); persist(); closeSheet(); go("build"); toast("Created "+c.name,false); };
}
function openRestore(){
 openSheet('<h2>Restore from a backup</h2><p class="sm mut">Paste a character or a whole-app backup that this app made.</p><textarea id="rsTxt" class="in"></textarea><div class="grid g2" style="margin-top:8px"><button class="btn" id="rsNo">Cancel</button><button class="btn pri" id="rsYes">Restore</button></div>');
 $("rsNo").onclick=closeSheet;
 $("rsYes").onclick=()=>{ try{ const v=JSON.parse($("rsTxt").value);
   if(Array.isArray(v.chars)){ const nd=mergeDB(v); confirmSheet("Replace everything?","This swaps all characters and your custom library for the backup's "+nd.chars.length+" characters.","Replace",()=>{ DB=nd; idx=null; useChar(DB.cur); persist(); renderAll(); toast("Backup restored",false); },true); return; }
   if(v.id&&v.base){ const c=fixChar(v); c.id=uid(); DB.chars.push(c); useChar(c.id); persist(); closeSheet(); renderAll(); toast("Restored "+c.name,false); if(joinCode){ go("dm"); openJoin(joinCode); } return; }
   throw 0; }catch(e){ toast("That text isn't a backup from this app",false); } };
}

// ================= Build tab =================
let bStep="core";
const BSTEPS=[["core","Basics"],["class","Classes"],["abil","Scores"],["prof","Skills"],["feat","Feats & picks"],["edit","Edit numbers"],["lib","Library"],["data","Import & backup"]];
function renderBuild(){
 const v=$("v-build");
 if(!S){ v.innerHTML=welcomeCard(); bindWelcome(); return; }
 if(!dataReady){ v.innerHTML='<div class="card empty"><p class="mut">Loading rules data\u2026</p></div>'; return; }
 let h='<div class="step">'+BSTEPS.map(s=>'<button class="chip'+(bStep===s[0]?' on':'')+'" data-bs="'+s[0]+'">'+s[1]+'</button>').join("")+'</div>';
 h+=({core:bCore,class:bClass,abil:bAbil,prof:bProf,feat:bFeat,edit:bEdit,lib:bLib,data:bData})[bStep]();
 v.innerHTML=h;
 document.querySelectorAll("[data-bs]").forEach(b=>b.onclick=()=>{ bStep=b.dataset.bs; renderBuild(); });
 ({core:bindCore,class:bindClass,abil:bindAbil,prof:bindProf,feat:bindFeat,edit:bindEdit,lib:bindLib,data:bindData})[bStep]();
}
// ----- Basics: name, race, background -----
function bCore(){
 const d=D(), r=d.r, sr=d.sr, bg=BG(S.bg);
 let h='<div class="card"><h2>Who</h2><div class="f2"><label class="fld"><span>Name</span><input class="in" data-f="name" value="'+esc(S.name)+'"></label><label class="fld"><span>Player</span><input class="in" data-f="player" value="'+esc(S.player)+'"></label><label class="fld"><span>Alignment</span><input class="in" data-f="align" value="'+esc(S.align)+'"></label><label class="fld"><span>Age</span><input class="in" data-f="age" value="'+esc(S.age)+'"></label></div></div>';
 h+='<div class="card"><div class="row"><h2 class="sp">Race</h2><button class="btn sm pri" id="bRace">'+(r?'Change':'Choose')+'</button></div>';
 if(r){
  h+='<p><b>'+esc(r.n)+'</b> '+srcTag(r)+(sr?' \u00b7 <b>'+esc(sr.n)+'</b> '+srcTag(sr):'')+'</p>';
  if((r.subraces||[]).length) h+='<button class="btn sm" id="bSub">'+(sr?'Change':'Choose')+' '+(S.race==="Dragonborn"?'ancestry':'subrace or variant')+'</button>';
  h+='<p class="sm mut">'+esc([r.size,"speed "+((sr&&sr.speed)||r.speed)+" ft",(sr&&sr.dark||r.dark)?"darkvision "+((sr&&sr.dark)||r.dark)+" ft":"",r.langs].filter(Boolean).join(" \u00b7 "))+'</p>';
  h+=asiBlock(r,sr);
  h+=[...(r.traits||[]),...((sr&&sr.traits)||[])].map(t=>'<div class="feat"><b>'+esc(t.f)+'</b><p>'+esc(t.x)+'</p></div>').join("");
 } else h+='<p class="mut sm">Pick from '+IX().races.size+' races and lineages, or make your own on Library.</p>';
 h+='</div>';
 h+='<div class="card"><div class="row"><h2 class="sp">Background</h2><button class="btn sm pri" id="bBg">'+(bg?'Change':'Choose')+'</button></div>';
 if(bg) h+='<p><b>'+esc(bg.n)+'</b> '+srcTag(bg)+'</p><p class="sm">Skills: '+esc((bg.skills||[]).join(", ")||"your choice")+(bg.tools?' \u00b7 Tools: '+esc(bg.tools):'')+(bg.langs?' \u00b7 Languages: '+esc(bg.langs):'')+'</p>'+(bg.feature?'<div class="feat"><b>'+esc(bg.feature.f)+'</b><p>'+esc(bg.feature.x)+'</p></div>':'')+(bg.equip?'<p class="sm mut">Equipment: '+esc(bg.equip)+'</p>':'');
 else if(S.bg) h+='<p><b>'+esc(S.bg)+'</b> <span class="srd">Custom</span></p>';
 h+='</div>';
 h+='<div class="card"><h2>Description</h2><label class="fld"><span>Appearance</span><textarea class="in" data-f="looks">'+esc(S.looks)+'</textarea></label><label class="fld"><span>Backstory and personality</span><textarea class="in" data-f="story">'+esc(S.story)+'</textarea></label></div>';
 return h;
}
function asiBlock(r,sr){
 const fixed={}; [r,sr].forEach(o=>{ if(o&&o.asi) for(const k in o.asi) fixed[k]=(fixed[k]||0)+o.asi[k]; });
 const flex=r.flexible||(sr&&sr.flexible);
 const ch=(sr&&sr.asiChoice)||r.asiChoice;
 let h='<div class="rvt"><b>Ability score bonuses</b><p class="sm" style="margin:2px 0 6px">';
 if(flex) h+='Assign your bonuses freely (usually +2 to one score and +1 to another, or +1 to three).';
 else h+=(Object.keys(fixed).length?Object.entries(fixed).map(([k,v])=>k+" "+sg(v)).join(", "):'None fixed')+(ch?' \u00b7 plus choose '+ch.count+' others at '+sg(ch.amt||1):'');
 h+='</p><div class="f3">'+AB.map(a=>'<div class="row" style="gap:4px"><span class="sm" style="width:34px"><b>'+a+'</b></span><div class="counter"><button class="cbtn" data-ra="'+a+'" data-d="-1" style="width:34px;height:34px">\u2212</button><b style="min-width:30px;font-size:18px">'+sg(+S.raceAsi[a]||0)+'</b><button class="cbtn" data-ra="'+a+'" data-d="1" style="width:34px;height:34px">+</button></div></div>').join("")+'</div><p class="mut sm" style="margin:6px 0 0">These are the bonuses you chose, on top of any fixed ones. Tasha\'s rules let you move fixed bonuses too: set the fixed score\'s chosen bonus negative and add it elsewhere.</p></div>';
 return h;
}
function bindCore(){
 document.querySelectorAll("[data-f]").forEach(el=>el.onchange=()=>act("",()=>S[el.dataset.f]=el.value,true));
 $("bRace").onclick=()=>pickList("Choose a race",[...IX().races.values()].map(r=>({k:r.n,t:r.n,s:[r.size,r.speed+" ft",asiTxt(r.asi),r.flexible?"flexible bonuses":""].filter(Boolean).join(" \u00b7 "),o:r})),S.race,k=>{ act("Race: "+k,()=>{ S.race=k; S.subrace=""; S.raceAsi={}; const r=RACE(k); if(r&&(r.subraces||[]).length===1) S.subrace=r.subraces[0].n; applyRaceSkills(); }); if((RACE(k).subraces||[]).length>1) openSubrace(); else closeSheet(); });
 if($("bSub")) $("bSub").onclick=openSubrace;
 $("bBg").onclick=()=>pickList("Choose a background",[...IX().bgs.values()].map(b=>({k:b.n,t:b.n,s:(b.skills||[]).join(", "),o:b})),S.bg,k=>{ act("Background: "+k,()=>{ const old=BG(S.bg); if(old) S.skills=S.skills.filter(s=>!(old.skills||[]).includes(s)); S.bg=k; const b=BG(k); (b&&b.skills||[]).forEach(s=>{ if(!S.skills.includes(s)) S.skills.push(s); }); }); closeSheet(); });
 document.querySelectorAll("[data-ra]").forEach(b=>b.onclick=()=>act("",()=>{ const a=b.dataset.ra; S.raceAsi[a]=(+S.raceAsi[a]||0)+(+b.dataset.d); if(!S.raceAsi[a]) delete S.raceAsi[a]; },true));
}
const asiTxt=a=>a?Object.entries(a).map(([k,v])=>k+" "+sg(v)).join(", "):"";
function applyRaceSkills(){ const r=RACE(S.race); const sr=SUBRACE(); [r,sr].forEach(o=>((o&&o.prof&&o.prof.skills)||[]).forEach(s=>{ if(!S.skills.includes(s)) S.skills.push(s); })); }
function openSubrace(){ const r=RACE(S.race); pickList("Choose a subrace or variant",(r.subraces||[]).map(s=>({k:s.n,t:s.n,s:asiTxt(s.asi)+(s.traits?' \u00b7 '+s.traits.map(t=>t.f).join(", "):""),o:s})),S.subrace,k=>{ act(k,()=>{ S.subrace=k; applyRaceSkills(); }); closeSheet(); }); }
// generic searchable picker
let plQ="";
function pickList(title,items,cur,fn,opt={}){
 plQ="";
 const draw=()=>{ const q=plQ.toLowerCase(); const it=items.filter(x=>!q||(x.t+" "+(x.s||"")).toLowerCase().includes(q));
  let h='<div class="row"><h2 class="sp">'+esc(title)+'</h2>'+(opt.custom?'<button class="btn sm" id="plCustom">'+esc(opt.custom)+'</button>':'')+'</div>'+(opt.head||'')+'<input class="search" id="plQ" placeholder="Search" value="'+esc(plQ)+'" style="margin:8px 0">';
  h+=it.slice(0,300).map(x=>'<button class="pick'+(x.k===cur?' on':'')+'" data-pk="'+esc(x.k)+'"'+(x.dis?' disabled':'')+'>'+(x.ic||'')+'<span class="sp"><b>'+esc(x.t)+' '+srcTag(x.o)+'</b><small>'+esc(x.s||"")+'</small></span></button>').join("")+(it.length?'':'<p class="mut">Nothing matches.</p>');
  openSheet(h);
  $("plQ").oninput=e=>{ plQ=e.target.value; const p=e.target.selectionStart; draw(); const el=$("plQ"); el.focus(); el.setSelectionRange(p,p); };
  document.querySelectorAll("[data-pk]").forEach(b=>b.onclick=()=>fn(b.dataset.pk));
  if($("plCustom")) $("plCustom").onclick=opt.customFn; if(opt.after) opt.after(); };
 draw();
}
// ----- Classes, subclasses, level up -----
function reqMet(c){ if(!c.mc||!c.mc.req||!c.mc.req.length) return true; const sc=D().score; const t=c.mc.req.map(([a,v])=>sc[a]>=v); return c.mc.any?t.some(Boolean):t.every(Boolean); }
function mcOK(c){ const d=D(); if(!d.cls.length) return [true,""]; const all=[...d.cls.map(x=>x.data),...(S.classes.some(x=>x.c===c.name)?[]:[c])]; const bad=all.filter(x=>!reqMet(x)); return bad.length?[false,"Multiclassing needs "+bad.map(x=>x.name+": "+x.mc.req.map(r=>r.join(" ")).join(c.mc&&c.mc.any?" or ":" and ")).join("; ")]:[true,""]; }
function bClass(){
 const d=D();
 let h='<div class="card"><div class="row"><h2 class="sp">Classes \u00b7 level '+d.lv+'</h2><button class="btn sm pri" id="bLevel">Level up</button></div>';
 if(!S.classes.length) h+='<p class="mut sm">Pick a first class to start. Your first class sets your saving throws and starting proficiencies.</p>';
 S.classes.forEach((x,i)=>{ const c=CLS(x.c); const subs=c?c.subclasses:[];
  h+='<div class="cls"><span class="hdie">d'+(c?c.hd:"?")+'</span><span class="sp"><b>'+esc(x.c)+'</b> '+srcTag(c)+'<br><span class="sm mut">'+(x.sub?esc(x.sub):c&&c.subclassAt?(x.lvl>=c.subclassAt?'Choose a '+esc(c.subclassLabel||'subclass'):esc(c.subclassLabel||'Subclass')+' at '+ord(c.subclassAt)):'')+'</span></span><div class="counter"><button class="cbtn" data-cl="'+i+'" data-d="-1">\u2212</button><b>'+x.lvl+'</b><button class="cbtn" data-cl="'+i+'" data-d="1">+</button></div></div>';
  if(c&&x.lvl>=(c.subclassAt||99)||x.sub) h+='<div class="acts" style="margin:-2px 0 10px"><button class="btn sm" data-subpick="'+i+'">'+(x.sub?'Change':'Choose')+' '+esc(c?c.subclassLabel||'subclass':'subclass')+'</button>'+(i>0||S.classes.length===1?'':'')+'<button class="btn sm red" data-cldel="'+i+'">Remove class</button></div>';
  else h+='<div class="acts" style="margin:-2px 0 10px"><button class="btn sm red" data-cldel="'+i+'">Remove class</button></div>';
 });
 h+='<button class="btn" id="bAddCls" style="width:100%">'+(S.classes.length?'Add another class (multiclass)':'Choose a class')+'</button>';
 h+='<p class="mut sm" style="margin:8px 0 0">The + and \u2212 buttons change a level directly. Level up walks you through hit points and choices.</p></div>';
 h+='<div class="card"><h2>Hit points</h2><p class="sm">Average hit points per level give <b>'+d.maxHP+'</b> max HP'+(S.ov.hpAdj?' (including '+sg(+S.ov.hpAdj)+' from rolls or other bonuses)':'')+(S.ov.maxHP!=null&&S.ov.maxHP!==""?' (set by hand on Edit numbers)':'')+'.</p><p class="sm mut">Level up lets you take the average, roll in the app, take the maximum, or type in your own roll, and records the difference. The + button uses the average.</p></div>';
 // planner
 h+='<div class="card"><h2>Next levels</h2>'+planner()+'</div>';
 return h;
}
function featsAt(c,sub,l){ return [...((c.levels||{})[l]||[]).map(f=>f.f),...(sub?((sub.levels||{})[l]||[]).map(f=>f.f):[])]; }
function planner(){
 const d=D(); if(!d.cls.length) return '<p class="mut sm">Choose a class first.</p>';
 return d.cls.map(x=>{ const out=[]; for(let l=x.lvl+1;l<=Math.min(20,x.lvl+3);l++){ const f=featsAt(x.data,x.sub,l); out.push('<li><b>'+x.c+' '+l+':</b> '+esc(f.join(", ")||"Hit points and proficiency only")+'</li>'); } return out.length?'<ul class="list sm">'+out.join("")+'</ul>':'<p class="sm">'+esc(x.c)+' is at 20.</p>'; }).join("");
}
function bindClass(){
 $("bLevel").onclick=openLevelUp;
 $("bAddCls").onclick=()=>pickList("Choose a class",[...IX().classes.values()].filter(c=>!S.classes.some(x=>x.c===c.name)).map(c=>{ const [ok,why]=mcOK(c); return {k:c.name,t:c.name,s:"d"+c.hd+" \u00b7 "+(c.caster&&c.caster!=="none"?c.caster+" caster":"no spellcasting")+(ok?"":" \u00b7 "+why),o:c}; }),"",k=>{ const c=CLS(k); const [ok,why]=mcOK(c);
   const doIt=()=>{ act("Added "+k+" 1",()=>{ const first=!S.classes.length; S.classes.push({c:k,lvl:1,sub:""}); if(first){ S.hp=D().maxHP; } }); levelChecks(k,1); };
   if(!ok) confirmSheet("Multiclass anyway?",esc(why)+". Your table may allow it.","Add it",doIt); else { closeSheet(); doIt(); } });
 document.querySelectorAll("[data-cl]").forEach(b=>b.onclick=()=>{ const i=+b.dataset.cl, dl=+b.dataset.d; const x=S.classes[i]; const n=Math.max(1,Math.min(20,x.lvl+dl)); if(dl>0&&D().lv>=20) return toast("Level 20 is the most a character can reach",false); act(x.c+" "+n,()=>{ const before=D().maxHP; x.lvl=n; const after=D().maxHP; S.hp=Math.max(0,Math.min(after,S.hp+(after-before))); }); if(dl>0) levelChecks(x.c,n); });
 document.querySelectorAll("[data-subpick]").forEach(b=>b.onclick=()=>{ const x=S.classes[+b.dataset.subpick]; const c=CLS(x.c); pickList("Choose a "+(c.subclassLabel||"subclass"),c.subclasses.map(s=>({k:s.n,t:s.n,s:s.x||"",o:s})),x.sub,k=>{ act(x.c+": "+k,()=>x.sub=k); closeSheet(); },{custom:"Make a custom one",customFn:()=>editJSON("subclasses",null,x.c)}); });
 document.querySelectorAll("[data-cldel]").forEach(b=>b.onclick=()=>{ const x=S.classes[+b.dataset.cldel]; confirmSheet("Remove "+x.c+"?","This takes away all "+x.lvl+" "+x.c+" levels. Spells you learned stay on your list until you remove them.","Remove",()=>act("Removed "+x.c,()=>{ S.classes.splice(+b.dataset.cldel,1); S.hp=Math.min(S.hp,D().maxHP); }),true); });
}
// after gaining a class level, point out what needs a choice
function levelChecks(cn,l){
 const c=CLS(cn), x=S.classes.find(q=>q.c===cn); if(!c||!x) return;
 const sub=SUB(cn,x.sub); const notes=[];
 if(c.subclassAt&&l>=c.subclassAt&&!x.sub) notes.push("choose your "+(c.subclassLabel||"subclass"));
 if((c.asi||[]).includes(l)) notes.push("take an Ability Score Improvement or a feat");
 const ch=[...(c.choices||[]),...((sub&&sub.choices)||[])].filter(q=>(q.at||[]).includes(l)); ch.forEach(q=>notes.push("pick "+q.n));
 if(notes.length) setTimeout(()=>toast(cn+" "+l+": "+notes.join(", "),false),400);
}
// Level up: pick the class, see what it gives, take HP (average, roll, maximum or typed in), then the ASI or feat if due
let LU=null;
function openLevelUp(){
 const d=D(); if(d.lv>=20) return toast("Already level 20",false);
 const opts=[...IX().classes.values()].map(c=>{ const x=S.classes.find(q=>q.c===c.name); const nl=x?x.lvl+1:1; const [ok,why]=x?[true,""]:mcOK(c); return {c,nl,ok,why,x}; }).filter(o=>o.nl<=20);
 if(!LU) LU={c:(d.cls[0]&&d.cls[0].c)||null,hp:S.hpMode||"avg",man:null,asi:"asi",a:"",b:"",feat:"",roll:null};
 const sel=opts.find(o=>o.c.name===LU.c)||opts[0]; LU.c=sel.c.name;
 const sub=sel.x?SUB(sel.c.name,sel.x.sub):null;
 let h='<div class="row"><h2 class="sp">Level up to '+(d.lv+1)+'</h2></div><p class="sm mut">Choose the class to take a level in. Classes you don\'t have yet are multiclass options.</p>';
 h+=opts.sort((a,b)=>(!!b.x-!!a.x)||a.c.name.localeCompare(b.c.name)).map(o=>'<button class="cls'+(o.c.name===LU.c?' on':'')+'" data-luc="'+esc(o.c.name)+'"><span class="hdie">d'+o.c.hd+'</span><span class="sp"><b>'+esc(o.c.name)+' '+o.nl+'</b><br><span class="sm mut">'+esc(featsAt(o.c,o.x?SUB(o.c.name,o.x.sub):null,o.nl).join(", ")||"Hit points")+'</span>'+(o.ok?'':'<br><span class="sm ctr">'+esc(o.why)+'</span>')+'</span></button>').join("");
 const hd=sel.c.hd, avg=Math.floor(hd/2)+1, con=d.m.CON;
 const firstEver=!S.classes.length;
 if(LU.hp==="roll"&&!LU.roll) LU.roll=rnd(hd);
 const lv1=(d.r&&d.r.hpPerLevel||0)+(d.sr&&d.sr.hpPerLevel||0)+(sub&&sub.hpPerLevel||0)+S.feats.reduce((a,f)=>a+((FEAT(f)||{}).hp||0),0);
 const die=()=>LU.hp==="max"?hd:LU.hp==="roll"?LU.roll:LU.hp==="man"?LU.man:avg;
 const gainTxt=()=>die()==null?'Type the number you rolled on the d'+hd+'.':'You gain <b>'+(die()+con+lv1)+' HP</b>: '+die()+' from the d'+hd+', CON '+sg(con)+(lv1?', '+sg(lv1)+' from per-level bonuses':'')+'.';
 h+='<div class="gain"><h3>Hit points</h3>'+(firstEver?'<p class="sm">First level: '+hd+' + CON '+sg(con)+'.</p>':'<div class="seg" id="luHp"><button data-v="avg" class="'+(LU.hp==="avg"?'on':'')+'">Average '+avg+'</button><button data-v="roll" class="'+(LU.hp==="roll"?'on':'')+'">Roll d'+hd+(LU.roll?' ('+LU.roll+')':'')+'</button><button data-v="max" class="'+(LU.hp==="max"?'on':'')+'">Max '+hd+'</button><button data-v="man" class="'+(LU.hp==="man"?'on':'')+'">Enter</button></div>'+(LU.hp==="man"?'<label class="row" style="margin-top:8px"><span class="sp">Your roll on the d'+hd+'</span><input class="in n" id="luMan" type="number" inputmode="numeric" min="1" max="'+hd+'" value="'+(LU.man??"")+'" placeholder="1\u2013'+hd+'"></label>':'')+'<p class="sm" id="luGain" style="margin:6px 0 0">'+gainTxt()+'</p>')+'</div>';
 const asiDue=(sel.c.asi||[]).includes(sel.nl);
 if(asiDue){
  h+='<div class="gain"><h3>Ability Score Improvement</h3><div class="seg" id="luAsi"><button data-v="asi" class="'+(LU.asi==="asi"?'on':'')+'">Raise scores</button><button data-v="feat" class="'+(LU.asi==="feat"?'on':'')+'">Take a feat</button></div>';
  if(LU.asi==="asi") h+='<div class="f2" style="margin-top:8px"><label class="fld"><span>+1 to</span><select id="luA"><option value="">Choose</option>'+AB.map(a=>'<option'+(LU.a===a?' selected':'')+'>'+a+'</option>').join("")+'</select></label><label class="fld"><span>and +1 to (same for +2)</span><select id="luB"><option value="">Choose</option>'+AB.map(a=>'<option'+(LU.b===a?' selected':'')+'>'+a+'</option>').join("")+'</select></label></div>';
  else h+='<div class="row" style="margin-top:8px"><span class="sp">'+(LU.feat?'<b>'+esc(LU.feat)+'</b>':'<span class="mut">No feat chosen</span>')+'</span><button class="btn sm" id="luFeat">Choose feat</button></div>';
  h+='</div>';
 }
 if(sel.c.subclassAt===sel.nl) h+='<p class="sm"><b>'+esc(sel.c.subclassLabel||"Subclass")+':</b> choose it on the Classes page after leveling.</p>';
 h+='<div class="grid g2" style="margin-top:10px"><button class="btn" id="luNo">Cancel</button><button class="btn pri" id="luYes">Take '+esc(sel.c.name)+' '+sel.nl+'</button></div>';
 openSheet(h);
 const re=()=>reopen(openLevelUp);
 document.querySelectorAll("[data-luc]").forEach(b=>b.onclick=()=>{ LU.c=b.dataset.luc; LU.roll=null; LU.man=null; re(); });
 document.querySelectorAll("#luHp button").forEach(b=>b.onclick=()=>{ LU.hp=b.dataset.v; re(); });
 if($("luMan")) $("luMan").oninput=e=>{ const v=parseInt(e.target.value,10); LU.man=v>=1&&v<=hd?v:null; $("luGain").innerHTML=e.target.value&&LU.man==null?'<span class="warn">A d'+hd+' rolls 1 to '+hd+'.</span>':gainTxt(); };
 document.querySelectorAll("#luAsi button").forEach(b=>b.onclick=()=>{ LU.asi=b.dataset.v; re(); });
 if($("luA")) $("luA").onchange=e=>LU.a=e.target.value; if($("luB")) $("luB").onchange=e=>LU.b=e.target.value;
 if($("luFeat")) $("luFeat").onclick=()=>pickList("Choose a feat",[...IX().feats.values()].map(f=>({k:f.n,t:f.n,s:(f.pre?"Needs "+f.pre+" \u00b7 ":"")+f.x,o:f})),LU.feat,k=>{ LU.feat=k; openLevelUp(); });
 $("luNo").onclick=()=>{ LU=null; closeSheet(); };
 $("luYes").onclick=()=>{
  const o=sel; const cn=o.c.name; if(!firstEver&&die()==null){ toast("Type your d"+hd+" roll first",false); if($("luMan")) $("luMan").focus(); return; }
  act(cn+" "+o.nl+" gained",()=>{
   // a max HP set by hand (an imported sheet) grows by what this level is worth
   const byHand=S.ov.maxHP!=null&&S.ov.maxHP!==""?+S.ov.maxHP:null; if(byHand!=null) S.ov.maxHP=null;
   const before=D().maxHP;
   const x=S.classes.find(q=>q.c===cn); if(x) x.lvl++; else S.classes.push({c:cn,lvl:1,sub:""});
   if(!firstEver){ S.ov.hpAdj=(+S.ov.hpAdj||0)+(die()-avg); S.hpMode=LU.hp; }
   if(asiDue){ if(LU.asi==="asi"){ if(LU.a) S.abAdd[LU.a]=(+S.abAdd[LU.a]||0)+1; if(LU.b) S.abAdd[LU.b]=(+S.abAdd[LU.b]||0)+1; } else if(LU.feat&&!S.feats.includes(LU.feat)) S.feats.push(LU.feat); }
   const after=D().maxHP; if(byHand!=null) S.ov.maxHP=byHand+(after-before);
   S.hp=firstEver?after:Math.min(D().maxHP,S.hp+(after-before));
   S.lvHist.push({c:cn,l:o.nl,t:Date.now()});
  });
  const nl=o.nl; LU=null; closeSheet(); levelChecks(cn,nl);
 };
}
// ----- Ability scores -----
let abMethod="manual";
const STD_ARRAY=[15,14,13,12,10,8];
const PB_COST={8:0,9:1,10:2,11:3,12:4,13:5,14:7,15:9};
function bAbil(){
 const d=D();
 let h='<div class="card"><h2>Ability scores</h2><div class="seg" id="abM" style="margin:8px 0"><button data-v="manual" class="'+(abMethod==="manual"?'on':'')+'">Enter</button><button data-v="std" class="'+(abMethod==="std"?'on':'')+'">Standard array</button><button data-v="pb" class="'+(abMethod==="pb"?'on':'')+'">Point buy</button></div>';
 if(abMethod==="pb"){ const spent=AB.reduce((a,k)=>a+(PB_COST[S.base[k]]??99),0); h+='<p class="sm">Points spent: <b class="'+(spent>27?'bad':'')+'">'+(spent>=99?'scores outside 8\u201315':spent+' of 27')+'</b></p>'; }
 if(abMethod==="std") h+='<p class="sm">Assign 15, 14, 13, 12, 10 and 8, one each.</p><div class="acts"><button class="btn sm" id="abStd">Fill in order</button></div>';
 h+=AB.map(a=>{ const rb=d.raceAsi[a]||0, add=+S.abAdd[a]||0, fe=Object.entries(S.featAsi).filter(([f,v])=>v===a&&S.feats.includes(f)).length;
  return '<div class="rsrc"><span class="sp"><b>'+AB_NAME[a]+'</b><small>base '+S.base[a]+(rb?' \u00b7 race '+sg(rb):'')+(add?' \u00b7 improvements '+sg(add):'')+(fe?' \u00b7 feats '+sg(fe):'')+'</small></span>'+
  (abMethod==="std"?'<select data-std="'+a+'">'+STD_ARRAY.map(v=>'<option'+(S.base[a]===v?' selected':'')+'>'+v+'</option>').join("")+'<option'+(STD_ARRAY.includes(S.base[a])?'':' selected')+'>'+S.base[a]+'</option></select>':'<div class="counter"><button class="cbtn" data-ab="'+a+'" data-d="-1">\u2212</button><b>'+S.base[a]+'</b><button class="cbtn" data-ab="'+a+'" data-d="1">+</button></div>')+
  '<span style="min-width:64px;text-align:right"><b style="font-size:22px">'+d.score[a]+'</b><br><span class="sm mut">'+sg(d.m[a])+'</span></span></div>'; }).join("");
 h+='</div><div class="card"><h2>Ability Score Improvements</h2><p class="sm mut">Level up adds these for you. Change them here for anything else, like a magic tome or a table ruling.</p><div class="f3">'+AB.map(a=>'<div class="row" style="gap:4px"><span class="sm" style="width:34px"><b>'+a+'</b></span><div class="counter"><button class="cbtn" data-aa="'+a+'" data-d="-1" style="width:34px;height:34px">\u2212</button><b style="min-width:30px;font-size:18px">'+sg(+S.abAdd[a]||0)+'</b><button class="cbtn" data-aa="'+a+'" data-d="1" style="width:34px;height:34px">+</button></div></div>').join("")+'</div></div>';
 return h;
}
function bindAbil(){
 document.querySelectorAll("#abM button").forEach(b=>b.onclick=()=>{ abMethod=b.dataset.v; if(abMethod==="pb") act("Point buy: scores start at 8",()=>AB.forEach(a=>{ if(!(S.base[a] in PB_COST)) S.base[a]=8; }),true); else renderBuild(); });
 document.querySelectorAll("[data-ab]").forEach(b=>b.onclick=()=>{ const a=b.dataset.ab, dl=+b.dataset.d; act("",()=>{ let v=S.base[a]+dl; if(abMethod==="pb") v=Math.max(8,Math.min(15,v)); S.base[a]=Math.max(1,Math.min(30,v)); },true); });
 document.querySelectorAll("[data-std]").forEach(s=>s.onchange=()=>act("",()=>S.base[s.dataset.std]=+s.value,true));
 if($("abStd")) $("abStd").onclick=()=>act("Standard array placed",()=>AB.forEach((a,i)=>S.base[a]=STD_ARRAY[i]),true);
 document.querySelectorAll("[data-aa]").forEach(b=>b.onclick=()=>act("",()=>{ const a=b.dataset.aa; S.abAdd[a]=(+S.abAdd[a]||0)+(+b.dataset.d); },true));
}
// ----- Skills and saves -----
function bProf(){
 const d=D(); const fc=d.first&&d.first.data;
 const from=new Set([...(fc&&fc.skills?fc.skills.from:[])]);
 let h='<div class="card"><h2>Saving throws</h2><p class="sm mut">'+(fc?esc(fc.name)+' gives '+esc((fc.saves||[]).join(" and "))+'. ':'')+'Tap to add others (from a feat like Resilient or a table rule).</p><div class="cond">'+AB.map(a=>{ const base=fc&&(fc.saves||[]).includes(a); return '<button class="chip'+(d.saves.has(a)?' on':'')+'" data-svp="'+a+'"'+(base?' disabled':'')+'>'+a+' '+sg(saveBonus(a))+'</button>'; }).join("")+'</div></div>';
 h+='<div class="card"><h2>Skills</h2><p class="sm mut">Tap once for proficiency, twice for expertise, a third time to clear.'+(fc&&fc.skills?' Your '+esc(fc.name)+' picks '+fc.skills.count+' from the highlighted ones.':'')+'</p>';
 h+=SKILLS.map(([n,a])=>{ const p=S.skills.includes(n), e=S.expertise.includes(n); return '<button class="skill" data-skp="'+esc(n)+'"><span class="dot'+(e?' e':p?' p':'')+'"></span><span class="ab">'+a+'</span><span'+(from.has(n)?' style="font-weight:800"':'')+'>'+esc(n)+(from.has(n)?' \u2022':'')+'</span><b>'+sg(d.skill(n))+'</b></button>'; }).join("")+'</div>';
 h+='<div class="card"><h2>Other proficiencies and languages</h2><label class="fld"><span>Armor, weapons and tools</span><textarea class="in" data-f="profs" placeholder="'+esc(fc?[fc.prof&&fc.prof.armor,fc.prof&&fc.prof.weapons,fc.prof&&fc.prof.tools].filter(Boolean).join("; "):"")+'">'+esc(S.profs)+'</textarea></label><label class="fld"><span>Languages</span><textarea class="in" data-f="langs" placeholder="'+esc((d.r&&d.r.langs)||"")+'">'+esc(S.langs)+'</textarea></label></div>';
 return h;
}
function bindProf(){
 document.querySelectorAll("[data-svp]").forEach(b=>b.onclick=()=>act("",()=>{ const a=b.dataset.svp; if(S.saveAdds.includes(a)) S.saveAdds=S.saveAdds.filter(x=>x!==a); else S.saveAdds.push(a); },true));
 document.querySelectorAll("[data-skp]").forEach(b=>b.onclick=()=>act("",()=>{ const n=b.dataset.skp; const p=S.skills.includes(n), e=S.expertise.includes(n); if(!p){ S.skills.push(n); } else if(!e){ S.expertise.push(n); } else { S.skills=S.skills.filter(x=>x!==n); S.expertise=S.expertise.filter(x=>x!==n); } },true));
 document.querySelectorAll("[data-f]").forEach(el=>el.onchange=()=>act("",()=>S[el.dataset.f]=el.value,true));
}
// ----- Feats, class choices, custom features and resources -----
function choiceSlots(){
 const d=D(); const out=[];
 d.cls.forEach(x=>{ [...(x.data.choices||[]),...((x.sub&&x.sub.choices)||[])].forEach(ch=>{ const at=ch.at||[1]; let n=0; at.forEach((l,i)=>{ if(x.lvl>=l) n+=Array.isArray(ch.count)?(+ch.count[i]||1):(+ch.count||1); }); if(ch.id==="metamagic"&&S.feats.includes("Metamagic Adept")) n+=2; if(n>0) out.push({ch,n,c:x.c}); }); });
 if(!out.some(o=>o.ch.id==="metamagic")&&S.feats.includes("Metamagic Adept")){ const so=CLS("Sorcerer"); const mm=so&&(so.choices||[]).find(q=>q.id==="metamagic"); if(mm) out.push({ch:mm,n:2,c:"Feat"}); }
 const fromFeat=(f,c,id,n)=>{ if(!S.feats.includes(f)) return; const o=out.find(q=>q.ch.id===id); if(o){ o.n+=n; return; } const k=CLS(c); const ch=k&&[...(k.choices||[]),...k.subclasses.flatMap(s=>s.choices||[])].find(q=>q.id===id); if(ch) out.push({ch,n,c:"Feat"}); };
 fromFeat("Martial Adept","Fighter","maneuvers",2); fromFeat("Eldritch Adept","Warlock","eldritch-invocations",1);
 return out;
}
function bFeat(){
 let h='<div class="card"><div class="row"><h2 class="sp">Feats</h2><button class="btn sm pri" id="fAdd">Add a feat</button></div>';
 h+=S.feats.map(f=>{ const F=FEAT(f)||{n:f,x:"Custom feat",custom:1}; const asi=F.asi&&F.asi!==""?F.asi:""; const opts=asi==="any"?AB:asi?asi.split("|"):[];
  return '<div class="feat"><div class="row"><b class="sp">'+esc(f)+' '+srcTag(F)+'</b><button class="btn sm red" data-fdel="'+esc(f)+'">Remove</button></div><p>'+esc(F.x)+'</p>'+(opts.length?'<div class="row"><span class="sm">+1 to</span><select data-fasi="'+esc(f)+'"><option value="">Choose</option>'+opts.map(a=>'<option'+(S.featAsi[f]===a?' selected':'')+'>'+a+'</option>').join("")+'</select></div>':'')+'</div>'; }).join("")||'<p class="mut sm">No feats. Level up offers feats in place of an Ability Score Improvement, or add one here.</p>';
 h+='</div>';
 const cs=choiceSlots();
 if(cs.length) h+='<div class="card"><h2>Class choices</h2>'+cs.map(({ch,n,c})=>{ const got=S.picks[ch.id]||[]; return '<div class="feat"><div class="row"><b class="sp">'+esc(ch.n)+' <span class="mut sm">('+esc(c)+', '+got.length+' of '+n+')</span></b><button class="btn sm" data-chp="'+esc(ch.id)+'" data-cn="'+esc(c)+'">Choose</button></div><p>'+(got.length?esc(got.join(", ")):'Nothing chosen yet')+'</p></div>'; }).join("")+'</div>';
 h+='<div class="card"><div class="row"><h2 class="sp">Custom features</h2><button class="btn sm" id="cfAdd">Add</button></div><p class="sm mut">Anything the lists don\'t cover: a boon, a homebrew trait, a DM ruling.</p>'+S.custom.feats.map((f,i)=>'<div class="feat"><div class="row"><b class="sp">'+esc(f.f)+'</b><button class="btn sm" data-cfe="'+i+'">Edit</button></div><p>'+esc(f.x)+'</p></div>').join("")+'</div>';
 h+='<div class="card"><div class="row"><h2 class="sp">Custom resources</h2><button class="btn sm" id="crAdd">Add</button></div><p class="sm mut">Anything with uses and a recharge. The maximum can be a number or a formula like <b>prof</b>, <b>mod:WIS</b>, <b>lvl</b> or <b>1+mod:CHA</b>.</p>'+S.custom.res.map((r,i)=>'<div class="rsrc"><span class="sp"><b>'+esc(r.n)+'</b><small>max '+esc(String(r.max))+' \u00b7 '+esc(r.rest)+' rest'+(r.roll?' \u00b7 rolls '+esc(r.roll):'')+'</small></span><button class="btn sm" data-cre="'+i+'">Edit</button></div>').join("")+'</div>';
 return h;
}
function bindFeat(){
 $("fAdd").onclick=()=>pickList("Add a feat",[...IX().feats.values()].map(f=>({k:f.n,t:f.n,s:(f.pre?"Needs "+f.pre+" \u00b7 ":"")+f.x,o:f,dis:S.feats.includes(f.n)&&!f.repeat})),"",k=>{ act("Feat: "+k,()=>S.feats.push(k)); closeSheet(); },{custom:"Make a custom feat",customFn:()=>editLib("feats",null)});
 document.querySelectorAll("[data-fdel]").forEach(b=>b.onclick=()=>act("Removed "+b.dataset.fdel,()=>{ const i=S.feats.indexOf(b.dataset.fdel); if(i>=0) S.feats.splice(i,1); delete S.featAsi[b.dataset.fdel]; }));
 document.querySelectorAll("[data-fasi]").forEach(s=>s.onchange=()=>act("",()=>{ if(s.value) S.featAsi[s.dataset.fasi]=s.value; else delete S.featAsi[s.dataset.fasi]; }));
 document.querySelectorAll("[data-chp]").forEach(b=>b.onclick=()=>openChoice(b.dataset.chp));
 $("cfAdd").onclick=()=>editCustomFeat(-1); document.querySelectorAll("[data-cfe]").forEach(b=>b.onclick=()=>editCustomFeat(+b.dataset.cfe));
 $("crAdd").onclick=()=>editCustomRes(-1); document.querySelectorAll("[data-cre]").forEach(b=>b.onclick=()=>editCustomRes(+b.dataset.cre));
}
function openChoice(id){
 const slot=choiceSlots().find(o=>o.ch.id===id); if(!slot) return;
 const got=S.picks[id]||[];
 let h='<div class="row"><h2 class="sp">'+esc(slot.ch.n)+'</h2><button class="btn sm pri" id="chDone">Done</button></div><p class="sm mut">'+got.length+' of '+slot.n+' chosen.</p>';
 h+=(slot.ch.options||[]).map(o=>{ const on=got.includes(o.n); return '<button class="pick'+(on?' on':'')+'" data-opt="'+esc(o.n)+'"><span class="sp"><b>'+esc(o.n)+' '+srcTag(o)+'</b><small>'+esc(o.x||"")+(o.min?' (from level '+o.min+')':'')+'</small></span><span class="q">'+(on?'\u2713':'')+'</span></button>'; }).join("");
 openSheet(h);
 $("chDone").onclick=()=>{ closeSheet(); renderAll(); };
 document.querySelectorAll("[data-opt]").forEach(b=>b.onclick=()=>{ const n=b.dataset.opt; snap(); const a=S.picks[id]=S.picks[id]||[]; const i=a.indexOf(n); if(i>=0) a.splice(i,1); else { if(a.length>=slot.n) toast("That's more than your "+slot.n+"; kept it anyway",false); a.push(n); } persist(); reopen(()=>openChoice(id)); });
}
function editCustomFeat(i){
 const f=i>=0?S.custom.feats[i]:{f:"",x:""};
 openSheet('<h2>'+(i>=0?'Edit':'Add')+' a feature</h2><label class="fld"><span>Name</span><input class="in" id="cfN" value="'+esc(f.f)+'"></label><label class="fld"><span>What it does</span><textarea class="in" id="cfX">'+esc(f.x)+'</textarea></label><div class="acts">'+(i>=0?'<button class="btn red" id="cfDel">Delete</button>':'')+'<button class="btn pri" id="cfSave" style="margin-left:auto">Save</button></div>');
 $("cfSave").onclick=()=>{ const n=$("cfN").value.trim(); if(!n) return toast("Give it a name",false); act("Saved "+n,()=>{ const v={f:n,x:$("cfX").value}; if(i>=0) S.custom.feats[i]=v; else S.custom.feats.push(v); }); closeSheet(); };
 if($("cfDel")) $("cfDel").onclick=()=>{ act("Deleted",()=>S.custom.feats.splice(i,1)); closeSheet(); };
}
function editCustomRes(i){
 const r=i>=0?S.custom.res[i]:{id:uid(),n:"",max:1,rest:"long",note:"",roll:"",rollType:""};
 openSheet('<h2>'+(i>=0?'Edit':'Add')+' a resource</h2><label class="fld"><span>Name</span><input class="in" id="crN" value="'+esc(r.n)+'"></label><div class="f2"><label class="fld"><span>Maximum uses</span><input class="in" id="crM" value="'+esc(String(r.max))+'" placeholder="3, prof, mod:WIS, lvl"></label><label class="fld"><span>Comes back on</span><select id="crR">'+[["short","Short or long rest"],["long","Long rest"],["dawn","Dawn"]].map(([k,l])=>'<option value="'+k+'"'+(r.rest===k?' selected':'')+'>'+l+'</option>').join("")+'</select></label></div><div class="f2"><label class="fld"><span>Roll on use (optional)</span><input class="in" id="crRoll" value="'+esc(r.roll||"")+'" placeholder="1d8, 2d6+mod:CON"></label><label class="fld"><span>Roll is</span><select id="crT"><option value="">Damage or other</option><option value="healing"'+(r.rollType==="healing"?' selected':'')+'>Healing</option></select></label></div><label class="fld"><span>Note</span><input class="in" id="crNote" value="'+esc(r.note||"")+'"></label><div class="acts">'+(i>=0?'<button class="btn red" id="crDel">Delete</button>':'')+'<button class="btn pri" id="crSave" style="margin-left:auto">Save</button></div>');
 $("crSave").onclick=()=>{ const n=$("crN").value.trim(); if(!n) return toast("Give it a name",false); const mx=$("crM").value.trim(); act("Saved "+n,()=>{ const v={id:r.id,n,max:/^\d+$/.test(mx)?+mx:mx||1,rest:$("crR").value,note:$("crNote").value,roll:$("crRoll").value.trim(),rollType:$("crT").value}; if(i>=0) S.custom.res[i]=v; else S.custom.res.push(v); }); closeSheet(); };
 if($("crDel")) $("crDel").onclick=()=>{ act("Deleted",()=>S.custom.res.splice(i,1)); closeSheet(); };
}
// ----- Edit numbers: overrides -----
const OVS=[["maxHP","Maximum HP","Leave blank to work it out"],["hpAdj","HP adjustment","Added to the worked-out max (rolled HP, items)"],["ac","Armor class","Leave blank to work it out from gear"],["speed","Speed","Leave blank to use race and features"],["init","Initiative bonus","Added to DEX"],["prof","Proficiency bonus","Leave blank to use level"],["dc","Spell save DC bonus","Added to every spell DC"],["spellAtk","Spell attack bonus","Added to every spell attack"],["crit","Critical hit on","e.g. 19; blank for the class rule"],["passive","Passive bonus","Added to passive scores"]];
function bEdit(){
 const d=D();
 let h='<div class="card"><h2>Edit any number</h2><p class="sm mut">The app works these out from your choices. Fill one in to set it yourself; clear it to go back.</p>';
 h+=OVS.map(([k,l,ph])=>'<div class="rsrc"><span class="sp"><b>'+l+'</b><small>'+ph+'</small></span><input class="in n" type="number" inputmode="numeric" data-ov="'+k+'" value="'+(S.ov[k]==null||S.ov[k]===0&&["init","dc","spellAtk","hpAdj","passive"].includes(k)&&!S.ov[k]?(S.ov[k]||""):S.ov[k])+'" placeholder="'+({maxHP:d.maxHP,ac:d.ac,speed:d.speed,prof:d.prof,crit:d.critOn}[k]??"0")+'"></div>').join("");
 h+='</div><div class="card"><h2>Money</h2><div class="f3">'+["cp","sp","ep","gp","pp"].map(k=>'<label class="fld"><span>'+k.toUpperCase()+'</span><input class="in" type="number" inputmode="numeric" data-mo="'+k+'" value="'+(S.money[k]||0)+'"></label>').join("")+'</div></div>';
 return h;
}
function bindEdit(){
 document.querySelectorAll("[data-ov]").forEach(el=>el.onchange=()=>act("",()=>{ const k=el.dataset.ov, v=el.value.trim(); S.ov[k]=v===""?(["init","dc","spellAtk","hpAdj","passive"].includes(k)?0:null):+v; if(k==="maxHP"||k==="hpAdj") S.hp=Math.min(S.hp,D().maxHP)||S.hp; },true));
 document.querySelectorAll("[data-mo]").forEach(el=>el.onchange=()=>act("",()=>S.money[el.dataset.mo]=+el.value||0,true));
}
// ----- Library: custom races, classes, subclasses, spells, feats, backgrounds, items -----
const LIBS=[["races","Races"],["classes","Classes"],["subclasses","Subclasses"],["spells","Spells"],["feats","Feats"],["backgrounds","Backgrounds"],["items","Magic items"]];
function bLib(){
 let h='<div class="card"><h2>Your library</h2><p class="sm mut">Things you make here join the app\'s lists for every character. Each entry can also be edited as raw data, which uses the same format as the built-in rules, so any option can be added.</p></div>';
 LIBS.forEach(([k,l])=>{ const a=DB.lib[k]||[]; h+='<div class="card"><div class="row"><h2 class="sp">'+l+'</h2><button class="btn sm pri" data-lnew="'+k+'">New</button></div>'+(a.length?a.map((x,i)=>'<div class="rsrc"><span class="sp"><b>'+esc(x.n||x.name)+'</b><small>'+esc(k==="subclasses"?x.class:k==="spells"?(x.l?ord(x.l)+' level':'cantrip'):"")+'</small></span><button class="btn sm" data-ledit="'+k+'" data-i="'+i+'">Edit</button></div>').join(""):'<p class="mut sm">None yet.</p>')+'</div>'; });
 h+='<div class="card"><h2>Rules credit</h2><p class="sm mut">'+esc(ATTRIB)+'</p></div>';
 return h;
}
function bindLib(){
 document.querySelectorAll("[data-lnew]").forEach(b=>b.onclick=()=>editLib(b.dataset.lnew,null));
 document.querySelectorAll("[data-ledit]").forEach(b=>b.onclick=()=>editLib(b.dataset.ledit,+b.dataset.i));
}
const TEMPLATES={
 races:{n:"",src:"Homebrew",size:"Medium",speed:30,asi:{},flexible:false,dark:0,langs:"Common",resist:[],prof:{skills:[]},spells:[],hpPerLevel:0,acBase:0,traits:[{f:"Trait name",x:"What it does"}],subraces:[],resources:[]},
 classes:{name:"",src:"Homebrew",hd:8,saves:["DEX","WIS"],prof:{armor:"Light armor",weapons:"Simple weapons",tools:""},skills:{count:2,from:["Athletics","Perception"]},mc:{req:[["DEX",13]],any:true,prof:"Light armor"},caster:"none",ability:null,prepares:"none",cantrips:null,known:null,list:null,asi:[4,8,12,16,19],unarmored:null,resources:[{id:"focus",n:"Focus",at:1,max:"prof",rest:"short",note:"What it fuels"}],scales:[],levels:{"1":[{f:"Feature",x:"What it does"}]},choices:[],subclassAt:3,subclassLabel:"Path",subclasses:[]},
 subclasses:{class:"Fighter",n:"",src:"Homebrew",x:"One-line summary",levels:{"3":[{f:"Feature",x:"What it does"}]},resources:[],scales:[],choices:[],spells:{},crit:null},
 spells:{n:"",l:1,s:"Evocation",t:"1 action",r:"60 ft",c:"V, S",d:"Instantaneous",conc:false,rit:false,cls:["Wizard"],src:"Homebrew",x:"What it does",hi:"",roll:[{save:"DEX",half:true},{dmg:"3d6",type:"fire",up:"1d6"}]},
 feats:{n:"",src:"Homebrew",pre:"",x:"What it does",asi:"",hp:0,init:0,speed:0,passive:0,spells:[],uses:0,rest:"long"},
 backgrounds:{n:"",src:"Homebrew",skills:["Insight","Persuasion"],tools:"",langs:"",equip:"",feature:{f:"Feature",x:"What it does"}},
 items:{n:"",src:"Homebrew",rarity:"uncommon",attune:false,kind:"Wondrous",x:"What it does",charges:0,recharge:"dawn",rechargeRoll:"",bonus:{ac:0,save:0,atk:0,dmg:0,dc:0,spellAtk:0},heal:"",icon:""}
};
function editLib(kind,i){
 if(kind==="spells") return editSpell(i==null?null:DB.lib.spells[i].n);
 if(kind==="classes"||kind==="subclasses") return editJSON(kind,i);
 const cur=i==null?clone(TEMPLATES[kind]):DB.lib[kind][i];
 const simple=kind==="races"?[["n","Name"],["size","Size"],["speed","Speed (ft)","n"],["dark","Darkvision (ft)","n"],["langs","Languages"],["hpPerLevel","Extra HP per level","n"],["acBase","Natural armor base AC (0 = none)","n"]]:
  kind==="feats"?[["n","Name"],["pre","Prerequisite"],["asi","+1 ability (STR, DEX|CON, any, or blank)"],["hp","HP per level","n"],["init","Initiative bonus","n"],["speed","Speed bonus","n"],["passive","Passive bonus","n"],["uses","Uses (0 = none)","n"]]:
  kind==="backgrounds"?[["n","Name"],["tools","Tools"],["langs","Languages"],["equip","Equipment"]]:
  [["n","Name"],["kind","Kind (Wondrous, Ring, Wand, Staff, Rod, Potion, Weapon, Armor, Scroll)"],["rarity","Rarity"],["charges","Charges (0 = none)","n"],["rechargeRoll","Recharge roll at dawn, e.g. 1d6+1"],["heal","Healing roll (potions)"]];
 let h='<h2>'+(i==null?'New':'Edit')+' '+esc(LIBS.find(l=>l[0]===kind)[1].toLowerCase().replace(/s$/,""))+'</h2>';
 h+=simple.map(([k,l,t])=>'<label class="fld"><span>'+esc(l)+'</span><input class="in" data-lf="'+k+'" '+(t==="n"?'type="number" inputmode="numeric"':'')+' value="'+esc(cur[k]??"")+'"></label>').join("");
 if(kind==="races") h+='<label class="fld"><span>Ability bonuses, like CON 2, WIS 1</span><input class="in" id="lAsi" value="'+esc(Object.entries(cur.asi||{}).map(([k,v])=>k+" "+v).join(", "))+'"></label><div class="cond"><button class="chip'+(cur.flexible?' on':'')+'" id="lFlex">Bonuses can go anywhere</button></div><label class="fld"><span>Traits, one per line as Name: what it does</span><textarea class="in" id="lTr">'+esc((cur.traits||[]).map(t=>t.f+": "+t.x).join("\n"))+'</textarea></label>';
 if(kind==="backgrounds") h+='<label class="fld"><span>Skills, separated by commas</span><input class="in" id="lSk" value="'+esc((cur.skills||[]).join(", "))+'"></label><label class="fld"><span>Feature, as Name: what it does</span><input class="in" id="lFe" value="'+esc(cur.feature?cur.feature.f+": "+cur.feature.x:"")+'"></label>';
 if(kind==="items") h+='<div class="f3">'+["ac","save","atk","dmg","dc","spellAtk"].map(k=>'<label class="fld"><span>+'+k+'</span><input class="in" type="number" data-lb="'+k+'" value="'+((cur.bonus&&cur.bonus[k])||0)+'"></label>').join("")+'</div><div class="cond"><button class="chip'+(cur.attune?' on':'')+'" id="lAtt">Needs attunement</button></div>';
 if(kind!=="races"&&kind!=="backgrounds"||true) h+='<label class="fld"><span>Description</span><textarea class="in" id="lX">'+esc(cur.x||"")+'</textarea></label>';
 h+='<div class="acts">'+(i!=null?'<button class="btn red" id="lDel">Delete</button>':'')+'<button class="btn" id="lJson">Edit as data</button><button class="btn pri" id="lSave" style="margin-left:auto">Save</button></div>';
 openSheet(h);
 let flex=!!cur.flexible, att=!!cur.attune;
 if($("lFlex")) $("lFlex").onclick=()=>{ flex=!flex; $("lFlex").classList.toggle("on",flex); };
 if($("lAtt")) $("lAtt").onclick=()=>{ att=!att; $("lAtt").classList.toggle("on",att); };
 const collect=()=>{ const o=clone(cur); document.querySelectorAll("[data-lf]").forEach(el=>{ o[el.dataset.lf]=el.type==="number"?(+el.value||0):el.value.trim(); });
  if($("lX")) o.x=$("lX").value;
  if(kind==="races"){ o.asi={}; ($("lAsi").value||"").split(/[,;]/).forEach(p=>{ const m=p.trim().match(/^([A-Za-z]{3})\s*([+-]?\d+)/); if(m) o.asi[m[1].toUpperCase()]=+m[2]; }); o.flexible=flex; o.traits=$("lTr").value.split("\n").map(l=>l.trim()).filter(Boolean).map(l=>{ const k=l.indexOf(":"); return k>0?{f:l.slice(0,k).trim(),x:l.slice(k+1).trim()}:{f:l,x:""}; }); }
  if(kind==="backgrounds"){ o.skills=$("lSk").value.split(",").map(s=>s.trim()).filter(Boolean); const f=$("lFe").value; const k=f.indexOf(":"); o.feature=k>0?{f:f.slice(0,k).trim(),x:f.slice(k+1).trim()}:{f,x:""}; }
  if(kind==="items"){ o.bonus={}; document.querySelectorAll("[data-lb]").forEach(el=>{ if(+el.value) o.bonus[el.dataset.lb]=+el.value; }); o.attune=att; }
  o.src=o.src||"Homebrew"; return o; };
 $("lSave").onclick=()=>{ const o=collect(); if(!o.n) return toast("Give it a name",false); saveLib(kind,i,o); };
 $("lJson").onclick=()=>editJSON(kind,i,null,collect());
 if($("lDel")) $("lDel").onclick=()=>confirmSheet("Delete "+cur.n+"?","Characters using it keep its name, but its details go away.","Delete",()=>{ DB.lib[kind].splice(i,1); idx=null; _D=null; persist(); renderAll(); },true);
}
function saveLib(kind,i,o){
 const key=kind==="classes"?"name":"n";
 if(!o[key]) return toast("Give it a name",false);
 if(i==null&&(DB.lib[kind]||[]).some(x=>x[key]===o[key])) return toast("You already have one with that name",false);
 DB.lib[kind]=DB.lib[kind]||[]; if(i==null) DB.lib[kind].push(o); else DB.lib[kind][i]=o;
 idx=null; _D=null; persist(); closeSheet(); renderAll(); toast("Saved "+o[key]+" to your library",false);
}
function editJSON(kind,i,cls,draft){
 let cur=draft||(i==null?clone(TEMPLATES[kind]):DB.lib[kind][i]);
 if(cls&&kind==="subclasses") cur=Object.assign(clone(cur),{class:cls});
 let h='<h2>'+(i==null?'New':'Edit')+' '+esc(kind.replace(/es$|s$/,""))+' as data</h2><p class="sm mut">Same format as the built-in rules. Levels are keyed by class level; "max" can be a number, a list of 20 numbers, or a formula like prof, lvl or mod:CHA. Rests: short, long or dawn.</p>';
 if(kind==="classes") h+='<p class="sm mut">Tip: to start from an existing class, pick it here.</p><select id="jBase"><option value="">Start from\u2026</option>'+[...IX().classes.keys()].map(n=>'<option>'+esc(n)+'</option>').join("")+'</select>';
 h+='<textarea class="in" id="jTxt" style="min-height:320px;font-family:ui-monospace,monospace;font-size:12.5px">'+esc(JSON.stringify(cur,null,1))+'</textarea><p class="sm bad" id="jErr"></p><div class="acts">'+(i!=null?'<button class="btn red" id="jDel">Delete</button>':'')+'<button class="btn pri" id="jSave" style="margin-left:auto">Save</button></div>';
 openSheet(h);
 if($("jBase")) $("jBase").onchange=e=>{ const c=CLS(e.target.value); if(c){ const o=clone(c); o.name=o.name+" (custom)"; o.src="Homebrew"; o.subclasses=[]; delete o.custom; $("jTxt").value=JSON.stringify(o,null,1); } };
 $("jSave").onclick=()=>{ try{ const o=JSON.parse($("jTxt").value); if(kind==="subclasses"&&!CLS(o.class)) throw new Error("\"class\" must name a class the app knows"); if(kind==="spells"&&(typeof o.l!=="number"||o.l<0||o.l>9)) throw new Error("\"l\" must be the spell level, 0 to 9"); saveLib(kind,i,o); }catch(e){ $("jErr").textContent="That isn't valid: "+e.message; } };
 if($("jDel")) $("jDel").onclick=()=>confirmSheet("Delete it?","Characters using it keep its name, but its details go away.","Delete",()=>{ DB.lib[kind].splice(i,1); idx=null; _D=null; persist(); renderAll(); },true);
}
// custom spell editor with roll fields
function editSpell(name){
 const i=name?DB.lib.spells.findIndex(s=>s.n===name):-1; const cur=i>=0?DB.lib.spells[i]:clone(TEMPLATES.spells);
 const r=cur.roll||[]; const atk=r.find(q=>q.atk), sv=r.find(q=>q.save), dm=r.find(q=>q.dmg), hl=r.find(q=>q.heal);
 let h='<h2>'+(i>=0?'Edit':'New')+' custom spell</h2><div class="f2"><label class="fld"><span>Name</span><input class="in" id="esN" value="'+esc(cur.n)+'"></label><label class="fld"><span>Level (0 = cantrip)</span><input class="in" id="esL" type="number" min="0" max="9" value="'+cur.l+'"></label><label class="fld"><span>School</span><input class="in" id="esS" value="'+esc(cur.s)+'"></label><label class="fld"><span>Casting time</span><input class="in" id="esT" value="'+esc(cur.t)+'"></label><label class="fld"><span>Range</span><input class="in" id="esR" value="'+esc(cur.r)+'"></label><label class="fld"><span>Components</span><input class="in" id="esC" value="'+esc(cur.c)+'"></label><label class="fld"><span>Duration</span><input class="in" id="esD" value="'+esc(cur.d)+'"></label><label class="fld"><span>Classes (commas)</span><input class="in" id="esCl" value="'+esc((cur.cls||[]).join(", "))+'"></label></div>';
 h+='<div class="cond"><button class="chip'+(cur.conc?' on':'')+'" id="esConc">Concentration</button><button class="chip'+(cur.rit?' on':'')+'" id="esRit">Ritual</button></div>';
 h+='<label class="fld"><span>What it does</span><textarea class="in" id="esX">'+esc(cur.x)+'</textarea></label><label class="fld"><span>At higher levels</span><input class="in" id="esHi" value="'+esc(cur.hi||"")+'"></label>';
 h+='<h3>Rolls</h3><div class="f2"><label class="fld"><span>Attack</span><select id="esAtk"><option value="">None</option><option value="ranged"'+(atk&&atk.atk==="ranged"?' selected':'')+'>Ranged spell attack</option><option value="melee"'+(atk&&atk.atk==="melee"?' selected':'')+'>Melee spell attack</option></select></label><label class="fld"><span>Save</span><select id="esSv"><option value="">None</option>'+AB.map(a=>'<option'+(sv&&sv.save===a?' selected':'')+'>'+a+'</option>').join("")+'</select></label><label class="fld"><span>Damage dice</span><input class="in" id="esDm" value="'+esc(dm?dm.dmg:"")+'" placeholder="3d6"></label><label class="fld"><span>Damage type</span><select id="esTy"><option value="">\u2013</option>'+DTYPES.map(t=>'<option'+(dm&&dm.type===t?' selected':'')+'>'+t+'</option>').join("")+'</select></label><label class="fld"><span>Added per slot level above</span><input class="in" id="esUp" value="'+esc((dm&&dm.up)||(hl&&hl.up)||"")+'" placeholder="1d6"></label><label class="fld"><span>Healing dice</span><input class="in" id="esHl" value="'+esc(hl?hl.heal:"")+'" placeholder="1d8"></label></div>';
 h+='<div class="cond"><button class="chip'+(sv&&sv.half?' on':'')+'" id="esHalf">Half damage on a successful save</button><button class="chip'+(dm&&dm.cantrip?' on':'')+'" id="esCan">Cantrip dice grow at 5/11/17</button><button class="chip'+((dm&&dm.mod)||(hl&&hl.mod)?' on':'')+'" id="esMod">Add spellcasting modifier</button></div>';
 h+='<div class="acts">'+(i>=0?'<button class="btn red" id="esDel">Delete</button>':'')+'<button class="btn pri" id="esSave" style="margin-left:auto">Save</button></div>';
 openSheet(h);
 const tg={esConc:!!cur.conc,esRit:!!cur.rit,esHalf:!!(sv&&sv.half),esCan:!!(dm&&dm.cantrip),esMod:!!((dm&&dm.mod)||(hl&&hl.mod))};
 Object.keys(tg).forEach(k=>$(k).onclick=()=>{ tg[k]=!tg[k]; $(k).classList.toggle("on",tg[k]); });
 $("esSave").onclick=()=>{ const n=$("esN").value.trim(); if(!n) return toast("Give it a name",false);
  if(i<0&&IX().spells.has(n)&&!IX().spells.get(n).custom) return toast("A built-in spell has that name; pick another",false);
  const roll=[]; if($("esAtk").value) roll.push({atk:$("esAtk").value}); if($("esSv").value) roll.push({save:$("esSv").value,half:tg.esHalf});
  const up=$("esUp").value.trim();
  if($("esDm").value.trim()) roll.push(Object.assign({dmg:$("esDm").value.trim(),type:$("esTy").value},up&&!$("esHl").value.trim()?{up}:{},tg.esCan?{cantrip:true}:{},tg.esMod?{mod:true}:{}));
  if($("esHl").value.trim()) roll.push(Object.assign({heal:$("esHl").value.trim()},up?{up}:{},tg.esMod?{mod:true}:{}));
  const o={n,l:Math.max(0,Math.min(9,+$("esL").value||0)),s:$("esS").value,t:$("esT").value,r:$("esR").value,c:$("esC").value,d:$("esD").value,conc:tg.esConc,rit:tg.esRit,cls:$("esCl").value.split(",").map(s=>s.trim()).filter(Boolean),src:"Homebrew",x:$("esX").value,hi:$("esHi").value,roll};
  DB.lib.spells=DB.lib.spells||[]; if(i>=0) DB.lib.spells[i]=o; else DB.lib.spells.push(o);
  if(!S.spells.some(e=>e.n===n)) S.spells.push({n,c:(D().sc&&D().sc.c)||"Custom",prep:true});
  idx=null; _D=null; persist(); closeSheet(); renderAll(); toast("Saved "+n,false); };
 if($("esDel")) $("esDel").onclick=()=>confirmSheet("Delete "+cur.n+"?","It leaves every character's spell list too.","Delete",()=>{ DB.lib.spells.splice(i,1); DB.chars.forEach(c=>c.spells=c.spells.filter(e=>e.n!==cur.n)); idx=null; _D=null; persist(); renderAll(); },true);
}
// ----- Import & backup -----
function bData(){
 let h='<div class="card"><h2>Import a character sheet</h2><p class="sm">Bring in a character exported as XML from a sheet app (the kind whose fields are split with \u22a0 \u22a1 \u229f marks). It becomes a new character here.</p><button class="btn pri" id="dImp">Import XML</button></div>';
 h+='<div class="card"><h2>Back up this character</h2><p class="sm mut">Copy this text somewhere safe. Restore it from the character switcher.</p><textarea class="in" id="dBk" readonly>'+esc(JSON.stringify(S))+'</textarea><div class="acts"><button class="btn sm" id="dCopy">Copy</button><button class="btn sm" id="dDup">Make a copy of this character</button></div></div>';
 h+='<div class="card"><h2>Back up everything</h2><p class="sm mut">All characters and your library.</p><div class="acts"><button class="btn sm" id="dAll">Copy full backup</button></div><p class="sm" id="saveNote"></p></div>';
 h+='<div class="card"><h2>Delete this character</h2><p class="sm mut">You can undo it right after, while the message shows. Manage every character from the name at the top.</p><button class="btn red" id="dDel">Delete '+esc(S.name)+'</button></div>';
 return h;
}
function bindData(){
 drawSaveNote();
 $("dImp").onclick=openImport;
 const cp=t=>navigator.clipboard?.writeText(t).then(()=>toast("Copied",false)).catch(()=>toast("Select the text and copy it",false));
 $("dCopy").onclick=()=>cp($("dBk").value);
 $("dAll").onclick=()=>cp(JSON.stringify(DB));
 $("dDup").onclick=()=>{ const c=clone(S); c.id=uid(); c.name=S.name+" (copy)"; c.log=[]; DB.chars.push(c); useChar(c.id); persist(); renderAll(); toast("Copied: now playing "+c.name,false); };
 $("dDel").onclick=()=>deleteChar(DB.chars.findIndex(c=>c.id===S.id));
}
