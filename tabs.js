"use strict";
// ================= Welcome (no characters yet) =================
function welcomeCard(){
 return '<div class="card empty"><div style="width:96px;height:96px;margin:0 auto 12px;border-radius:50%;overflow:hidden">'+PLACEHOLDER_IMG+'</div><h2>Adventurer\'s Ledger</h2><p class="sm">Build any D&amp;D 5e character, then play it at the table: dice, spells, resources, rests and combat.</p><div class="acts" style="justify-content:center"><button class="btn pri" id="wNew">Make a character</button><button class="btn" id="wImp">Import a sheet (XML)</button></div><p class="mut sm">'+esc(ATTRIB.split(". The SRD")[0])+'.</p></div>';
}
function bindWelcome(){ const a=$("wNew"), b=$("wImp"); if(a) a.onclick=newCharFlow; if(b) b.onclick=openImport; }

// ================= Features tab =================
function renderFeat(){
 const v=$("v-feat"); if(!S){ v.innerHTML=welcomeCard(); bindWelcome(); return; }
 if(!dataReady){ v.innerHTML='<div class="card empty"><p class="mut">Loading\u2026</p></div>'; return; }
 const d=D(); let h='';
 const blk=(t,tag,list)=>list.length?'<div class="card"><div class="row"><h2 class="sp">'+t+'</h2>'+(tag||'')+'</div>'+list.map(f=>'<div class="feat"><b>'+esc(f.f)+(f.l?' <span class="tag">'+esc(f.l)+'</span>':'')+'</b><p>'+esc(f.x)+'</p></div>').join("")+'</div>':'';
 if(d.r) h+=blk(esc(d.sr?d.sr.n+(d.sr.n.includes(d.r.n)?'':' '+d.r.n):d.r.n),srcTag(d.sr||d.r),[...(d.r.traits||[]),...((d.sr&&d.sr.traits)||[])].filter(t=>t.f!=="Pick a version"));
 d.cls.forEach(x=>{ const out=[]; for(let l=1;l<=x.lvl;l++){ ((x.data.levels||{})[l]||[]).forEach(f=>{ if(!/^Ability Score Improvement$/.test(f.f)) out.push({f:f.f,x:f.x,l:x.c+" "+l}); }); }
  h+=blk(esc(x.c)+' '+x.lvl,srcTag(x.data),out);
  if(x.sub){ const so=[]; for(let l=1;l<=x.lvl;l++) ((x.sub.levels||{})[l]||[]).forEach(f=>so.push({f:f.f,x:f.x,l:x.c+" "+l})); h+=blk(esc(x.sub.n),srcTag(x.sub),so); }
  else if(x.data.subclassAt&&x.lvl>=x.data.subclassAt) h+='<div class="card"><p class="sm"><b>'+esc(x.c)+':</b> choose your '+esc(x.data.subclassLabel||"subclass")+' on Build \u203a Classes.</p></div>';
 });
 const picks=allPicks(); if(picks.length) h+=blk("Choices","",picks.map(p=>({f:p.o.n,x:p.o.x||"",l:p.ch.n})));
 if(S.feats.length) h+=blk("Feats","",S.feats.map(f=>{ const F=FEAT(f)||{x:"Custom feat"}; return {f,x:F.x}; }));
 const bg=BG(S.bg); if(bg&&bg.feature) h+=blk("Background: "+esc(bg.n),srcTag(bg),[bg.feature]);
 if(S.custom.feats.length) h+=blk("Your own","",S.custom.feats);
 const scl=d.scales; if(scl.length) h+='<div class="card"><h2>Class numbers</h2><div class="cond">'+scl.map(s=>'<span class="chip">'+esc(s.n)+': <b>'+esc(s.v)+'</b></span>').join("")+'</div></div>';
 if(!h) h='<div class="card empty"><p class="mut">Features show here once you pick a race and class on Build.</p></div>';
 h+='<div class="card"><p class="sm mut">Entries marked <span class="sum">summary</span> aren\'t in the SRD: the app gives their name, numbers and a short description in its own words, so check the book for the full rules.</p></div>';
 v.innerHTML=h;
}

// ================= Skills tab =================
function renderSkills(){
 const v=$("v-skills"); if(!S){ v.innerHTML=welcomeCard(); bindWelcome(); return; }
 const d=D();
 let h='<div class="grid g3" style="margin-bottom:12px">'+AB.map(a=>'<div class="abil"><small>'+a+'</small><button data-abc="'+a+'"><div class="m">'+sg(d.m[a])+'</div><div class="sc">'+d.score[a]+'</div></button><button class="sv'+(d.saves.has(a)?' p':'')+'" data-abs="'+a+'">Save '+sg(saveBonus(a))+'</button></div>').join("")+'</div>';
 h+='<div class="card"><div class="row"><h2 class="sp">Skills</h2><button class="btn sm" id="skEd">Edit</button></div>'+SKILLS.map(([n,a])=>'<button class="skill" data-sk="'+esc(n)+'"><span class="dot'+(d.ex.has(n)?' e':d.sk.has(n)?' p':'')+'"></span><span class="ab">'+a+'</span><span>'+esc(n)+'</span><b>'+sg(d.skill(n))+'</b></button>').join("")+'<p class="mut sm" style="margin:8px 0 0">Filled dot: proficient. Gold: expertise.'+(d.jack?' Jack of All Trades adds half proficiency to the rest.':'')+(d.rogue>=11?' Reliable Talent: proficient checks count a d20 roll under 10 as 10.':'')+'</p></div>';
 h+='<div class="card"><h2>Passive scores</h2><div class="grid g3"><div class="stat"><b>'+d.passPer+'</b><small>Perception</small></div><div class="stat"><b>'+d.passInv+'</b><small>Investigation</small></div><div class="stat"><b>'+d.passIns+'</b><small>Insight</small></div></div></div>';
 const fc=d.first&&d.first.data;
 h+='<div class="card"><h2>Proficiencies and languages</h2><p class="sm"><b>Armor, weapons and tools:</b> '+esc(S.profs||[fc&&fc.prof&&fc.prof.armor,fc&&fc.prof&&fc.prof.weapons,fc&&fc.prof&&fc.prof.tools,d.r&&d.r.prof&&d.r.prof.weapons,d.sr&&d.sr.prof&&d.sr.prof.armor].filter(Boolean).join("; ")||"\u2013")+'</p><p class="sm"><b>Languages:</b> '+esc(S.langs||(d.r&&d.r.langs)||"\u2013")+'</p>'+(d.r&&d.r.resist&&d.r.resist.length||d.sr&&d.sr.resist&&d.sr.resist.length?'<p class="sm"><b>Resistances:</b> '+esc([...(d.r.resist||[]),...((d.sr&&d.sr.resist)||[])].join(", "))+'</p>':'')+'</div>';
 v.innerHTML=h;
 document.querySelectorAll("[data-abc]").forEach(b=>b.onclick=()=>rollAbility(b.dataset.abc));
 document.querySelectorAll("[data-abs]").forEach(b=>b.onclick=()=>rollSave(b.dataset.abs));
 document.querySelectorAll("[data-sk]").forEach(b=>b.onclick=()=>rollSkill(b.dataset.sk));
 $("skEd").onclick=()=>{ bStep="prof"; go("build"); };
}

// ================= Gear tab =================
const KINDS=[["weapon","Weapons"],["armor","Armor"],["shield","Shields"],["magic","Magic items"],["gear","Other gear"],["custom","Custom"]];
function itemObj(i){ return Object.assign({},i,{chMax:i.chMax,charges:i.ch,chargesMax:i.chMax,kind:i.mkind||i.kind,cat:(IX().weapons.get(i.base)||{}).cat,type:(IX().armor.get(i.base)||{}).type,icon:i.icon||""}); }
function icon(i,sz){ return typeof itemIcon==="function"?itemIcon(itemObj(i),sz||40):''; }
function renderGear(){
 const v=$("v-gear"); if(!S){ v.innerHTML=welcomeCard(); bindWelcome(); return; }
 const d=D();
 const att=S.items.filter(i=>i.att).length;
 let h='<div class="card"><div class="row"><h2 class="sp">Gear</h2><button class="btn sm pri" id="gAdd">Add an item</button></div><p class="sm mut" style="margin:4px 0 0">AC '+d.ac+' ('+esc(d.acNote)+') \u00b7 attuned '+att+'/3 \u00b7 '+["pp","gp","ep","sp","cp"].filter(k=>S.money[k]).map(k=>S.money[k]+" "+k).join(", ")+'</p></div>';
 KINDS.forEach(([k,l])=>{ const list=S.items.filter(i=>(i.kind===k)||(k==="custom"&&!KINDS.some(q=>q[0]===i.kind))); if(!list.length) return;
  h+='<div class="card"><h2>'+l+'</h2>'+list.map(i=>'<div class="rsrc"><button class="sp" data-it="'+i.id+'" style="display:flex;gap:10px;align-items:center;text-align:left">'+icon(i,40)+'<span><b>'+esc(i.n)+(i.qty>1?' \u00d7'+i.qty:'')+'</b><small>'+esc(itemLine(i))+'</small></span></button>'+
   (i.chMax>0?'<div class="counter"><button class="cbtn" data-chm="'+i.id+'">\u2212</button><b style="min-width:48px;font-size:18px">'+(+i.ch||0)+'/'+i.chMax+'</b><button class="cbtn" data-chp="'+i.id+'">+</button></div>':'')+
   (["weapon","armor","shield","magic"].includes(i.kind)?'<button class="chip'+(i.eq?' on':'')+'" data-eq="'+i.id+'">'+(i.kind==="weapon"?'Carried':'Worn')+'</button>':'')+(i.attune?'<button class="chip'+(i.att?' on':'')+'" data-att="'+i.id+'">Attuned</button>':'')+'</div>').join("")+'</div>'; });
 if(!S.items.length) h+='<div class="card empty"><p class="mut">No gear yet. Add weapons, armor, magic items and anything else you carry.</p>'+(d.first&&d.first.data.equip?'<p class="sm">'+esc(d.first.c)+' starting equipment: '+esc(d.first.data.equip)+'</p>':'')+'</div>';
 v.innerHTML=h;
 $("gAdd").onclick=openAddItem;
 document.querySelectorAll("[data-it]").forEach(b=>b.onclick=()=>editItem(b.dataset.it));
 const F=id=>S.items.find(i=>i.id===id);
 document.querySelectorAll("[data-eq]").forEach(b=>b.onclick=()=>act("",()=>{ const i=F(b.dataset.eq); i.eq=!i.eq; if(i.eq&&(i.kind==="armor"||i.kind==="shield")) S.items.forEach(o=>{ if(o!==i&&o.kind===i.kind) o.eq=false; }); },true));
 document.querySelectorAll("[data-att]").forEach(b=>b.onclick=()=>{ const i=F(b.dataset.att); if(!i.att&&S.items.filter(x=>x.att).length>=3) toast("That's a fourth attuned item; the usual limit is three",false); act("",()=>i.att=!i.att,true); });
 document.querySelectorAll("[data-chm]").forEach(b=>b.onclick=()=>act("",()=>{ const i=F(b.dataset.chm); i.ch=Math.max(0,(+i.ch||0)-1); },true));
 document.querySelectorAll("[data-chp]").forEach(b=>b.onclick=()=>act("",()=>{ const i=F(b.dataset.chp); i.ch=Math.min(i.chMax,(+i.ch||0)+1); },true));
}
function itemLine(i){
 if(i.kind==="weapon"){ const w=weaponList().find(x=>x.id===i.id); if(w){ const st=wStats(w); return sg(st.hit)+" to hit \u00b7 "+dmgText(st)+" "+w.type+(i.ammo!=null&&w.ranged?" \u00b7 ammo "+i.ammo:""); } }
 if(i.kind==="armor"){ const a=IX().armor.get(i.base); return a?a.type+" armor, AC "+a.ac+(a.dexMax==null?" + DEX":a.dexMax?" + DEX (max "+a.dexMax+")":"")+(a.stealth?" \u00b7 Stealth disadvantage":""):"Armor"; }
 if(i.kind==="shield") return "+2 AC"+(i.bonus&&i.bonus.ac?" (+"+i.bonus.ac+" magic)":"");
 return [i.rarity,i.attune?"attunement":"",i.note||i.x].filter(Boolean).join(" \u00b7 ").slice(0,90);
}
function openAddItem(){
 const I=IX();
 const all=[...[...I.weapons.values()].map(w=>({ic:itemIcon({n:w.n,kind:"weapon",base:w.n,cat:w.cat},36),k:"w|"+w.n,t:w.n,s:w.dmg+" "+w.type+(w.props?" \u00b7 "+w.props:""),o:w})),...[...I.armor.values()].map(a=>({ic:itemIcon({n:a.n,kind:a.type==="Shield"?"shield":"armor",base:a.n,type:a.type},36),k:"a|"+a.n,t:a.n,s:a.type+" \u00b7 AC "+a.ac,o:a})),...[...I.magic.values()].map(m=>({ic:itemIcon({n:m.n,kind:m.kind,rarity:m.rarity,icon:m.icon,chargesMax:m.charges,charges:m.charges},36),k:"m|"+m.n,t:m.n,s:[m.kind,m.rarity,m.attune?"attunement":""].filter(Boolean).join(" \u00b7 "),o:m})),...[...I.gear.values()].map(g=>({ic:itemIcon({n:g.n,kind:"gear"},36),k:"g|"+g.n,t:g.n,s:[g.cost,g.x].filter(Boolean).join(" \u00b7 "),o:g}))];
 pickList("Add an item",all,"",k=>{ addItem(k); closeSheet(); },{custom:"Make a custom item",customFn:()=>{ const it={id:uid(),n:"New item",kind:"custom",qty:1,eq:true,note:""}; act("",()=>S.items.push(it),true); editItem(it.id); }});
}
function addItem(k){
 const [t,n]=[k.slice(0,1),k.slice(2)]; const I=IX(); const it={id:uid(),n,qty:1,eq:false,note:""};
 if(t==="w"){ const w=I.weapons.get(n); Object.assign(it,{kind:"weapon",base:n,eq:true}); if(w&&w.ranged&&/ammunition/i.test(w.props||"")) it.ammo=20; }
 else if(t==="a"){ const a=I.armor.get(n); Object.assign(it,{kind:a&&a.type==="Shield"?"shield":"armor",base:n}); }
 else if(t==="g"){ const g=I.gear.get(n); Object.assign(it,{kind:"gear",note:(g&&g.x)||""}); }
 else { const m=I.magic.get(n)||{}; Object.assign(it,{kind:"magic",mkind:m.kind,rarity:m.rarity,attune:!!m.attune,x:m.x||"",bonus:clone(m.bonus||{}),chMax:m.charges||0,ch:m.charges||0,rech:m.recharge||"dawn",rechRoll:m.rechargeRoll||"",heal:m.heal||"",eq:true});
  // magic weapons and armor keep their base so they can attack or give AC
  const bw=[...I.weapons.keys()].find(w=>new RegExp("\\b"+w.replace(/[()]/g,"")+"\\b","i").test(n)); const ba=[...I.armor.keys()].find(a=>new RegExp("\\b"+a.replace(/[()]/g,"")+"\\b","i").test(n));
  if(m.kind==="Weapon"&&bw) Object.assign(it,{kind:"weapon",base:bw}); else if(m.kind==="Armor"&&ba){ const A=I.armor.get(ba); Object.assign(it,{kind:A.type==="Shield"?"shield":"armor",base:ba}); } }
 act("Added "+n,()=>S.items.push(it));
}
function editItem(id){
 const i=S.items.find(x=>x.id===id); if(!i) return;
 const I=IX(); const isW=i.kind==="weapon", isA=i.kind==="armor"||i.kind==="shield";
 let h='<div class="row">'+icon(i,56)+'<h2 class="sp">'+esc(i.n)+'</h2></div>';
 if(i.x) h+='<p class="desc">'+esc(i.x)+'</p>';
 const mag=I.magic.get(i.n); if(mag&&!mag.srd&&!mag.custom) h+='<p class="sm mut">Summary only: not in the SRD.</p>';
 h+='<div class="f2"><label class="fld"><span>Name</span><input class="in" id="eiN" value="'+esc(i.n)+'"></label><label class="fld"><span>Quantity</span><input class="in" id="eiQ" type="number" inputmode="numeric" value="'+(i.qty||1)+'"></label></div>';
 h+='<label class="fld"><span>Type</span><select id="eiK">'+KINDS.map(([k,l])=>'<option value="'+k+'"'+(i.kind===k?' selected':'')+'>'+l.replace(/s$/,"")+'</option>').join("")+'</select></label>';
 if(isW) h+='<div class="f2"><label class="fld"><span>Based on</span><select id="eiB">'+[...I.weapons.keys()].map(n=>'<option'+(i.base===n?' selected':'')+'>'+esc(n)+'</option>').join("")+'</select></label><label class="fld"><span>Damage dice (blank = base)</span><input class="in" id="eiD" value="'+esc(i.dmg||"")+'"></label><label class="fld"><span>Damage type (blank = base)</span><input class="in" id="eiT" value="'+esc(i.type||"")+'"></label><label class="fld"><span>Ammunition (blank = none)</span><input class="in" id="eiAm" type="number" value="'+(i.ammo??"")+'"></label></div>';
 if(isA) h+='<label class="fld"><span>Based on</span><select id="eiB">'+[...I.armor.keys()].map(n=>'<option'+(i.base===n?' selected':'')+'>'+esc(n)+'</option>').join("")+'</select></label>';
 h+='<h3 style="margin-top:8px">Magic bonuses</h3><div class="f3">'+[["atk","Attack"],["dmg","Damage"],["ac","AC"],["save","Saves"],["dc","Spell DC"],["spellAtk","Spell attack"]].map(([k,l])=>'<label class="fld"><span>'+l+'</span><input class="in" type="number" data-eb="'+k+'" value="'+((i.bonus&&i.bonus[k])||0)+'"></label>').join("")+'</div>';
 h+='<div class="f3"><label class="fld"><span>Charges</span><input class="in" id="eiC" type="number" value="'+(+i.ch||0)+'"></label><label class="fld"><span>Max charges</span><input class="in" id="eiCM" type="number" value="'+(+i.chMax||0)+'"></label><label class="fld"><span>Recharge</span><select id="eiR">'+[["dawn","Dawn"],["long","Long rest"],["short","Short rest"],["none","Never"]].map(([k,l])=>'<option value="'+k+'"'+((i.rech||"dawn")===k?' selected':'')+'>'+l+'</option>').join("")+'</select></label></div>';
 h+='<div class="f2"><label class="fld"><span>Recharge roll</span><input class="in" id="eiRR" value="'+esc(i.rechRoll||"")+'" placeholder="1d6+1"></label><label class="fld"><span>Healing roll (potions)</span><input class="in" id="eiH" value="'+esc(i.heal||"")+'" placeholder="2d4+2"></label></div>';
 h+='<label class="fld"><span>Picture</span><select id="eiI"><option value="">Automatic</option>'+(typeof ITEM_ICON_IDS!=="undefined"?ITEM_ICON_IDS:[]).map(x=>'<option'+(i.icon===x?' selected':'')+'>'+x+'</option>').join("")+'</select></label>';
 h+='<label class="fld"><span>Notes</span><textarea class="in" id="eiNo">'+esc(i.note||"")+'</textarea></label><div class="cond"><button class="chip'+(i.attune?' on':'')+'" id="eiAt">Needs attunement</button></div>';
 h+='<div class="acts"><button class="btn red" id="eiDel">Remove</button>'+(i.heal?'<button class="btn" id="eiDrink">Drink: heal '+esc(i.heal)+'</button>':'')+'<button class="btn pri" id="eiSave" style="margin-left:auto">Save</button></div>';
 openSheet(h);
 let at=!!i.attune; $("eiAt").onclick=()=>{ at=!at; $("eiAt").classList.toggle("on",at); };
 $("eiSave").onclick=()=>{ act("Saved "+$("eiN").value,()=>{ i.n=$("eiN").value.trim()||i.n; i.qty=Math.max(0,+$("eiQ").value||1); i.kind=$("eiK").value; if($("eiB")) i.base=$("eiB").value; if($("eiD")) i.dmg=$("eiD").value.trim(); if($("eiT")) i.type=$("eiT").value.trim(); if($("eiAm")) i.ammo=$("eiAm").value===""?null:+$("eiAm").value;
  if((i.kind==="weapon"||i.kind==="armor"||i.kind==="shield")&&!i.base) i.base=i.kind==="weapon"?"Club":i.kind==="shield"?"Shield":"Leather";
  i.bonus={}; document.querySelectorAll("[data-eb]").forEach(el=>{ if(+el.value) i.bonus[el.dataset.eb]=+el.value; });
  i.chMax=Math.max(0,+$("eiCM").value||0); i.ch=Math.min(i.chMax,Math.max(0,+$("eiC").value||0)); i.rech=$("eiR").value; i.rechRoll=$("eiRR").value.trim(); i.heal=$("eiH").value.trim(); i.icon=$("eiI").value; i.note=$("eiNo").value; i.attune=at; if(!at) i.att=false; }); closeSheet(); };
 $("eiDel").onclick=()=>confirmSheet("Remove "+i.n+"?","It comes off your gear list.","Remove",()=>act("Removed "+i.n,()=>S.items=S.items.filter(x=>x.id!==id)),true);
 if($("eiDrink")) $("eiDrink").onclick=()=>{ const p=parseDice(i.heal); p.groups.forEach(g=>g.type="healing"); roll({label:i.n,groups:p.groups,mods:p.mod?[{l:"Bonus",v:p.mod}]:[],heal:1,onDone:r=>{ snap(); S.hp=Math.min(D().maxHP,S.hp+r.total); if(S.hp>0){ S.death={s:0,f:0}; S.conds=S.conds.filter(c=>c!=="Unconscious"); } i.qty=Math.max(0,(i.qty||1)-1); if(!i.qty) S.items=S.items.filter(x=>x!==i); if(myTurn()) S.cbt.used.a=Math.min(S.cbt.acts,S.cbt.used.a+1); persist(); renderAll(); }}); };
}

// ================= Hero tab =================
function renderHero(){
 const v=$("v-hero"); if(!S){ v.innerHTML=welcomeCard(); bindWelcome(); return; }
 const d=D();
 let h='<div class="card"><div class="ph" id="hPh">'+(safeImg(S.portrait)?'<img src="'+esc(safeImg(S.portrait))+'" alt="Portrait of '+esc(S.name)+'">':PLACEHOLDER_IMG)+'</div><div class="acts"><label class="btn pri" style="flex:1">Upload a portrait<input type="file" accept="image/*" id="hUp" hidden></label>'+(S.portrait?'<button class="btn" id="hRm">Remove</button>':'')+'</div></div>';
 h+='<div class="card"><div class="row"><div class="av" style="width:72px;height:72px">'+avatarHTML()+'</div><span class="sp"><b>Avatar</b><br><span class="sm mut">Shown in the header. Uses a square crop of the portrait unless you upload one.</span></span></div><div class="acts"><label class="btn sm">Upload an avatar<input type="file" accept="image/*" id="hAv" hidden></label>'+(S.avatar?'<button class="btn sm" id="hAvRm">Remove</button>':'')+'</div></div>';
 h+='<div class="card"><h2>'+esc(S.name)+'</h2><p class="sm">'+esc(subline())+'</p><div class="grid g3" style="margin-top:8px"><div class="stat"><b>'+d.maxHP+'</b><small>Max HP</small></div><div class="stat"><b>'+d.lv+'</b><small>Level</small></div><div class="stat"><b>'+(Object.entries(hdMax()).map(([s,n])=>n+"d"+s).join(" ")||"\u2013")+'</b><small>Hit dice</small></div></div>'+(S.looks?'<p class="sm"><b>Appearance:</b> '+esc(S.looks)+'</p>':'')+(S.story?'<p class="sm"><b>Story:</b> '+esc(S.story)+'</p>':'')+'</div>';
 h+='<div class="card"><h2>Notes</h2><textarea class="in" id="hNotes" placeholder="Session notes, allies, quests\u2026">'+esc(S.notes)+'</textarea></div>';
 h+='<div class="card"><h2>Characters</h2><p class="sm">'+DB.chars.length+' in this app. Add, edit, copy, delete or switch characters here or from the name at the top.</p><div class="acts"><button class="btn sm pri" id="hSw">Manage characters</button><button class="btn sm" id="hNew">New character</button></div><p class="sm" id="saveNote"></p></div>';
 h+='<div class="card"><h2>About</h2><p class="sm mut">'+esc(ATTRIB)+'</p></div>';
 v.innerHTML=h; drawSaveNote();
 $("hUp").onchange=e=>loadImg(e.target.files[0],640,url=>act("Portrait updated",()=>S.portrait=url));
 $("hAv").onchange=e=>loadImg(e.target.files[0],192,url=>act("Avatar updated",()=>S.avatar=url),true);
 if($("hRm")) $("hRm").onclick=()=>act("Portrait removed",()=>S.portrait=null);
 if($("hAvRm")) $("hAvRm").onclick=()=>act("Avatar removed",()=>S.avatar=null);
 $("hNotes").onchange=e=>act("",()=>S.notes=e.target.value,true);
 $("hSw").onclick=openSwitcher; $("hNew").onclick=newCharFlow;
}
function loadImg(f,max,cb,square){
 if(!f) return; if(!/^image\//.test(f.type)) return toast("That isn't a picture",false);
 const rd=new FileReader(); rd.onload=()=>{ const im=new Image(); im.onload=()=>{ let w=im.width,h=im.height,sx=0,sy=0,sw=w,sh=h; if(square){ const m=Math.min(w,h); sx=(w-m)/2; sy=(h-m)/2; sw=sh=m; w=h=m; } const k=Math.min(1,max/Math.max(w,h)); const c=document.createElement("canvas"); c.width=Math.round(w*k); c.height=Math.round(h*k); c.getContext("2d").drawImage(im,sx,sy,sw,sh,0,0,c.width,c.height); const url=c.toDataURL("image/jpeg",.85); if(assetsNS){ c.toBlob(b=>{ assetsNS.upload(b).then(a=>cb(a.url||("/_blob/"+a.id))).catch(()=>{ cb(url); toast("Saved on this device only: the picture couldn't be stored in your account",false); }); },"image/jpeg",.85); } else cb(url); }; im.onerror=()=>toast("Couldn't read that picture",false); im.src=rd.result; }; rd.readAsDataURL(f);
}

// ================= Import a sheet export (XML with ⊠ ⊡ ⊟ fields) =================
function openImport(){
 openSheet('<h2>Import a character sheet</h2><p class="sm">Choose the XML file your sheet app exported, or paste its text.</p><div class="acts"><label class="btn pri">Choose file<input type="file" accept=".xml,text/xml,application/xml,text/plain" id="imF" hidden></label></div><textarea class="in" id="imT" placeholder="Or paste the XML here"></textarea><p class="sm bad" id="imErr"></p><div class="acts"><button class="btn pri" id="imGo" style="margin-left:auto">Import</button></div>');
 $("imF").onchange=e=>{ const f=e.target.files[0]; if(!f) return; const r=new FileReader(); r.onload=()=>{ $("imT").value=r.result; doImport(r.result); }; r.readAsText(f); };
 $("imGo").onclick=()=>doImport($("imT").value);
}
function doImport(txt){
 if(!dataReady) return toast("Rules data is still loading",false);
 try{ const res=importXML(txt); DB.chars.push(res.c); useChar(res.c.id); persist(); closeSheet(); go("play");
  openSheet('<h2>Imported '+esc(res.c.name)+'</h2><ul class="list sm">'+res.notes.map(n=>'<li>'+esc(n)+'</li>').join("")+'</ul><p class="sm mut">Anything the import missed can be set on Build.</p><button class="btn pri" id="imOk">Done</button>'); $("imOk").onclick=closeSheet; }
 catch(e){ const el=$("imErr"); if(el) el.textContent="Couldn't read that file: "+e.message; else toast("Couldn't read that file",false); }
}
const norm=s=>String(s||"").toLowerCase().replace(/[^a-z0-9]/g,"");
function findName(map,n){ if(!n) return null; const k=norm(n); for(const key of map.keys()) if(norm(key)===k) return key; return null; }
function importXML(txt){
 const doc=new DOMParser().parseFromString(String(txt||""),"application/xml");
 if(doc.querySelector("parsererror")||!doc.querySelector("character")) throw new Error("it isn't a character export");
 const g=t=>{ const e=doc.querySelector(t); return e?e.textContent:""; };
 const notes=[]; const c=newChar();
 const nl=g("noteList").split("\u22a0"), cd=g("classData").split("\u229f");
 const name=(nl[15]||"").trim(); c.name=name&&name!=="Name"?name:"Imported character"; if(!name||name==="Name") notes.push("The sheet had no name, so it's called "+c.name+". Change it on Build.");
 // classes
 (cd[0]||"").split("\u22a0").filter(Boolean).forEach(p=>{ const f=p.split("\u22a1"); const cn=findName(IX().classes,f[0]); if(!cn){ notes.push("Unknown class "+f[0]+" skipped."); return; } const sub=CLS(cn).subclasses.find(s=>norm(s.n)===norm(f[1])||norm(s.n).includes(norm(f[1]))||norm(f[1]).includes(norm(s.n))); c.classes.push({c:cn,lvl:Math.max(1,Math.min(20,+f[2]||1)),sub:sub?sub.n:""}); if(f[1]&&!sub) notes.push("Subclass "+f[1]+" isn't in the app's list; choose it on Build."); });
 // race: the text label is more specific (e.g. Abyssal Tiefling)
 const rl=(nl[8]||"").trim(), rBase=(cd[7]||"").trim(), rSub=(cd[8]||"").trim();
 let race=findName(IX().races,rBase); let sr="";
 const R=race&&RACE(race);
 if(R&&(R.subraces||[]).length){ const cands=R.subraces; const hit=cands.find(s=>norm(rl).includes(norm(s.n))&&norm(s.n)!==norm(R.n))||cands.find(s=>norm(s.n)===norm(rSub))||cands.find(s=>norm(rl)===norm(s.n)); if(hit) sr=hit.n; else if(/variant/i.test(rSub)||!rSub) sr=cands[0].n; }
 if(!race){ race=findName(IX().races,rl); }
 c.race=race||""; c.subrace=sr; if(!race&&(rl||rBase)) notes.push("Race "+(rl||rBase)+" isn't in the app's list; pick the closest on Build or make it in Library.");
 else notes.push("Race: "+(sr?sr+" ("+race+")":race)+(rl&&norm(rl)!==norm(sr+race)&&norm(rl)!==norm(race)?" from \u201c"+rl+"\u201d":"")+".");
 // background
 const bgn=(cd[9]||nl[9]||"").trim(); const bg=findName(IX().bgs,bgn); c.bg=bg||bgn; if(bgn&&!bg) notes.push("Background "+bgn+" kept as a custom name.");
 // abilities: the sheet stores final scores, so take race bonuses back out
 const ab=g("abilityScores").split("\u22a0");
 const fixed={}; const RR=RACE(c.race); const SR=RR&&sr?(RR.subraces||[]).find(s=>s.n===sr):null; [RR,SR].forEach(o=>{ if(o&&o.asi&&!o.flexible) for(const k in o.asi) fixed[k]=(fixed[k]||0)+o.asi[k]; });
 AB.forEach((a,i)=>{ const v=+ab[i]||10; c.base[a]=v-(fixed[a]||0); });
 const saves=AB.filter((a,i)=>ab[6+i]==="true");
 // skills: the sheet orders them by ability
 const ORDER=["Athletics","Acrobatics","Sleight of Hand","Stealth","Arcana","History","Investigation","Nature","Religion","Animal Handling","Insight","Medicine","Perception","Survival","Deception","Intimidation","Performance","Persuasion"];
 const sk=g("skillInfo").split("\u22a0");
 ORDER.forEach((n,i)=>{ if(sk[i]==="true") c.skills.push(n); if(sk[38+i]==="true"&&!c.expertise.includes(n)) c.expertise.push(n); });
 // feats and choices
 (cd[3]||"").split("\u22a0").map(s=>s.trim()).filter(Boolean).forEach(f=>{ const k=findName(IX().feats,f); c.feats.push(k||f); if(!k) notes.push("Feat "+f+" kept by name only."); });
 (cd[4]||"").split("\u22a0").filter(Boolean).forEach(p=>{ const f=p.split("\u22a1"); const kind=norm(f[0]); const vals=f.slice(1).map(s=>s.trim()).filter(Boolean);
  if(kind==="expertise") vals.forEach(v=>{ const n=SKILLS.find(s=>norm(s[0])===norm(v)); if(n){ if(!c.skills.includes(n[0])) c.skills.push(n[0]); if(!c.expertise.includes(n[0])) c.expertise.push(n[0]); } });
  else if(kind==="fightingstyle") c.picks["fighting-style"]=vals;
  else if(kind==="metamagic") c.picks["metamagic"]=vals.map(v=>/Spell$/.test(v)?v:v+" Spell");
  else if(kind==="eldritchinvocations"||kind==="invocations") c.picks["eldritch-invocations"]=vals;
  else if(vals.length) c.custom.feats.push({f:f[0]+": "+vals.join(", "),x:"From the imported sheet."}); });
 // match choice option names to the app's data
 c.classes.forEach(x=>{ const C=CLS(x.c), Sb=SUB(x.c,x.sub); [...(C.choices||[]),...((Sb&&Sb.choices)||[])].forEach(ch=>{ if(c.picks[ch.id]) c.picks[ch.id]=c.picks[ch.id].map(v=>{ const o=(ch.options||[]).find(q=>norm(q.n)===norm(v)||norm(q.n)===norm(v.replace(/ Spell$/,""))); return o?o.n:v; }); }); });
 // weapons
 const wl=g("weaponList").split("\u22a0"); const nW=+wl[0]||0;
 for(let k=0;k<nW;k++){ const f=wl.slice(1+k*13,14+k*13); const base=findName(IX().weapons,f[0]); const it={id:uid(),n:f[0],kind:"weapon",base:base||"Club",qty:1,eq:true,note:""}; const mb=+f[5]||0, md=+f[7]||0; if(mb||md) it.bonus={atk:mb,dmg:md}; if(mb&&mb===md) it.n=f[0]+" +"+mb; if(!base){ it.dmg=(f[10]||1)+"d"+(f[12]||6); notes.push("Weapon "+f[0]+" made as a custom weapon."); } c.items.push(it); }
 // equipment text
 (nl[5]||"").split("\n").map(s=>s.trim()).filter(Boolean).forEach(line=>{ const m=line.match(/^(.*?)\s*\((\d+)\)\s*$/); const n=(m?m[1]:line).trim(); const q=m?+m[2]:1;
  const wn=findName(IX().weapons,n)||findName(IX().weapons,n.replace(/s$/,""));
  if(wn){ const ex=c.items.find(i=>i.kind==="weapon"&&i.base===wn); if(ex){ ex.qty=Math.max(ex.qty,q); return; } c.items.push({id:uid(),n:wn,kind:"weapon",base:wn,qty:q,eq:true,note:""}); return; }
  const an=findName(IX().armor,n.replace(/ armor$/i,""))||findName(IX().armor,n); if(an){ const A=IX().armor.get(an); c.items.push({id:uid(),n:an+(A.type==="Shield"?"":" armor"),kind:A.type==="Shield"?"shield":"armor",base:an,qty:1,eq:true,note:""}); return; }
  if(/^(arrows|bolts|bullets|needles)$/i.test(n)){ const bow=c.items.find(i=>i.kind==="weapon"&&IX().weapons.get(i.base)&&IX().weapons.get(i.base).ranged); if(bow){ bow.ammo=(bow.ammo||0)+q; return; } }
  c.items.push({id:uid(),n:n.replace(/^./,ch=>ch.toUpperCase()),kind:"gear",qty:q,note:""}); });
 // notes: potions and charged items written as free text
 const nt=nl[6]||"";
 const pm=nt.match(/(\d+)\s+(superior|greater|supreme)?\s*heal(?:ing)? potions?/i);
 if(pm){ const tier=(pm[2]||"").toLowerCase(); const pn=findName(IX().magic,"Potion of "+(tier?cap(tier)+" ":"")+"Healing")||[...IX().magic.keys()].find(k=>/potion of/i.test(k)&&new RegExp(tier||"^potion of healing$","i").test(k)); const P=pn?IX().magic.get(pn):null; c.items.push({id:uid(),n:pn||"Healing potion",kind:"magic",mkind:"Potion",rarity:P&&P.rarity,heal:(P&&P.heal)||"2d4+2",qty:+pm[1],note:""}); notes.push(pm[1]+" healing potions added from the notes."); }
 if(/pull\s*of\s*(the\s*)?under\s*current/i.test(nt)){ const cur=(nt.match(/current:\s*(\d+)/i)||[])[1]; const mx=(nt.match(/(\d+)\s*p\//i)||[])[1]; c.items.push({id:uid(),n:"The Pull of the Undercurrent",kind:"magic",mkind:"Wondrous",rarity:"rare",icon:"undercurrent",chMax:+mx||18,ch:+cur||+mx||18,rech:"dawn",eq:true,note:"From the imported notes."}); notes.push("The Pull of the Undercurrent added with "+(+cur||+mx||18)+" charges. Check its rules on Gear."); }
 if(/naiv/i.test(nt)) c.items.push({id:uid(),n:"Naivety",kind:"magic",mkind:"Wondrous",icon:"naivety",eq:true,note:"From the imported notes."});
 c.notes=(nl[6]||"").trim();
 // spells
 const sl=g("spellList"); const re=/\u229f([^\u229f\u22a1\u22a0]+)\u229f\u229f\u229f\u229f\u229f\u229f(true|false)\u229f/g; let mm, miss=[];
 const sc=c.classes.find(x=>{ const C=CLS(x.c); return C&&C.caster!=="none"; })||c.classes[0];
 while((mm=re.exec(sl))){ const nm=mm[1].trim(); const k=findName(IX().spells,nm); if(k) c.spells.push({n:k,c:sc?sc.c:"Custom",prep:mm[2]==="true"}); else miss.push(nm); }
 if(miss.length) notes.push("Spells not in the app's list: "+miss.join(", ")+".");
 const sp=sl.split("\u22a0"); const used=(sp[3]||"").split("\u22a1").map(Number); if(used.length>=10) c.slotUsed=used.slice(1,10).map(v=>v||0);
 // hit points and armor class
 c.ov.maxHP=+g("maxHealth")||null; c.hp=+g("currentHealth")||0; c.temp=+g("currentTempHP")||0;
 const abN=+g("armorBonus")||0, mx=+g("maxDex"), misc=+g("miscArmorBonus")||0, sh=+g("shieldBonus")||0;
 const dexMod=mod((+ab[1]||10));
 const hasArmor=c.items.some(i=>i.kind==="armor");
 const sheetAC=mx>=10?abN+dexMod+misc+sh:abN+misc+sh;
 c.ov.ac=sheetAC||null;
 notes.push("Max HP "+c.ov.maxHP+" and AC "+c.ov.ac+" come straight from the sheet. Clear them on Build \u203a Edit numbers to let the app work them out"+(hasArmor?" from your gear":"")+".");
 // hit dice used
 const hd=g("hitDiceList").split("\u22a0"); const nh=+hd[0]||0; for(let k=0;k<nh;k++){ const left=+hd[1+k*3], size=+hd[2+k*3], tot=+hd[3+k*3]; if(size&&tot>left) c.hdUsed[size]=tot-left; }
 c.saveAdds=saves.filter(a=>{ const C=c.classes[0]&&CLS(c.classes[0].c); return !(C&&(C.saves||[]).includes(a)); });
 if(c.saveAdds.length) notes.push("Extra save proficiencies from the sheet: "+c.saveAdds.join(", ")+".");
 const lang=(nl[4]||"").trim(); if(lang) c.langs=lang.split("\n").join(", ");
 c.profs=[nl[1],nl[2],nl[3]].map(s=>(s||"").trim().split("\n").join(", ")).filter(Boolean).join("; ");
 notes.unshift(c.classes.map(x=>x.c+" "+x.lvl+(x.sub?" ("+x.sub+")":"")).join(" / ")+", "+c.spells.length+" spells, "+c.items.length+" items, "+c.feats.length+" feats.");
 return {c,notes};
}

// ================= Render and start =================
function renderTab(){ ({play:renderPlay,spells:renderSpells,powers:renderPowers,feat:renderFeat,skills:renderSkills,gear:renderGear,build:renderBuild,hero:renderHero,dm:renderDM})[tab](); }
function renderAll(){ renderHeader(); renderTab(); if(typeof tableNav==="function") tableNav(); }
function start(data){
 try{ const ls=localStorage.getItem(LS); if(ls) DB=mergeDB(JSON.parse(ls)); }catch(e){}
 if(data&&Array.isArray(data.chars)&&(data.savedAt||0)>=(DB.savedAt||0)) DB=mergeDB(data);
 useChar(DB.cur);
 $("nav").innerHTML=TABS.map(t=>'<button data-t="'+t[0]+'"><svg viewBox="0 0 24 24">'+t[2]+'</svg>'+t[1]+'</button>').join("");
 $("nav").querySelectorAll("button").forEach(b=>b.onclick=()=>go(b.dataset.t));
 $("scrim").onclick=closeSheet; addEventListener("keydown",e=>{ if(e.key==="Escape") closeSheet(); });
 $("toastUndo").onclick=()=>{ if(toastFn){ const f=toastFn; toastFn=null; $("toast").classList.remove("on"); f(); return; } $("toast").classList.remove("on"); undoLast(); };
 $("fab").onclick=openTray; $("hpPill").onclick=openHP; $("who").onclick=openSwitcher;
 bindSheetSwipe(); bindTabSwipe();
 const jn=location.hash.match(/^#join-([A-Za-z0-9]{4,8})$/); if(jn){ tab="dm"; const code=jn[1].toUpperCase(); history.replaceState(null,"",location.pathname); const w=setInterval(()=>{ if(!dataReady) return; clearInterval(w); openJoin(code); },200); }
 const h=location.hash.slice(1); if(TABS.some(t=>t[0]===h)) tab=h;
 go(tab); renderHeader(); tableNav();
 loadData(); connect();
}
window.claude?.hot?.snapshot?.(()=>DB);
if(window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data??{});
