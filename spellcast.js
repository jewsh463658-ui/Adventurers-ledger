"use strict";
// ================= Spells: the character's list =================
const MM={Careful:1,Distant:1,Empowered:1,Extended:1,Heightened:3,Quickened:2,Subtle:1,Twinned:"lvl",Seeking:2,Transmuted:1};
const MM_AFTER=["Empowered","Seeking"]; // can join another metamagic on the same spell
const econOf=t=>/bonus/i.test(t||"")?"b":/reaction/i.test(t||"")?"r":/^1 action/i.test(t||"")?"a":"x";
const econName=e=>({a:"action",b:"bonus action",r:"reaction",x:"longer casting time"})[e];
function cantripTier(){ const l=CLV||D().lv; return l>=17?4:l>=11?3:l>=5?2:1; }
function mySpells(){
 const d=D(); const out=[]; const seen=new Set();
 const push=(e)=>{ const k=e.n+"|"+e.c; if(seen.has(k)) return; seen.add(k); out.push(e); };
 S.spells.forEach(e=>push(Object.assign({},e)));
 d.cls.forEach(x=>{ const sp=x.sub&&x.sub.spells; if(sp) for(const k in sp) if(x.lvl>=+k) (sp[k]||[]).forEach(n=>push({n,c:x.c,prep:true,always:true,src:x.sub.n}));
  allPicks().filter(p=>p.c===x.c&&p.o.spells).forEach(p=>{ const os=p.o.spells; if(Array.isArray(os)) os.forEach(n=>push({n,c:x.c,prep:true,always:true,src:p.o.n})); else for(const k in os) if(x.lvl>=+k) (os[k]||[]).forEach(n=>push({n,c:x.c,prep:true,always:true,src:p.o.n})); }); });
 [d.r,d.sr].forEach(o=>{ if(!o) return; (o.spells||[]).forEach(s=>{ if((s.at||1)<=d.lv&&!s.choose) push({n:s.n,c:"Race",prep:true,always:true,innate:{per:s.per,ab:s.ability||"CHA",lvl:s.lvl},src:o.n}); }); });
 S.feats.forEach(f=>{ const F=FEAT(f); if(F&&Array.isArray(F.spells)) F.spells.forEach(s=>{ const n=typeof s==="string"?s:s.n; if(n) push({n,c:"Feat",prep:true,always:true,innate:{per:(s&&s.per)||"long",ab:(s&&s.ability)||null},src:f}); }); });
 if(typeof pwInvSpells==="function") pwInvSpells().forEach(push);
 return out;
}
function spellCaster(e){
 const d=D();
 if(e.c==="Race"||e.c==="Feat"||e.c==="Item"||e.c==="Invocation"){ const ab=(e.innate&&e.innate.ab)||(d.sc&&d.sc.ab)||"CHA"; return {ab,dc:8+d.prof+d.m[ab]+d.bonus("dc"),atk:d.prof+d.m[ab]+d.bonus("spellAtk")}; }
 return d.casters.find(c=>c.c===e.c)||d.sc||{ab:"INT",dc:8+d.prof,atk:d.prof};
}
let spQ="", spLv="all", spCls="all";
function renderSpells(){
 const v=$("v-spells");
 if(!S){ v.innerHTML=welcomeCard(); bindWelcome(); return; }
 const d=D();
 if(!dataReady){ v.innerHTML='<div class="card empty"><p class="mut">Loading the spell list\u2026</p></div>'; return; }
 const list=mySpells();
 let h='';
 if(!d.casters.length&&!list.length){ v.innerHTML='<div class="card empty"><h2>No spells yet</h2><p class="mut sm">This character has no spellcasting class. Racial or feat spells show here too, and you can add any spell by hand.</p><button class="btn pri" id="spAdd">Add a spell anyway</button></div>'; $("spAdd").onclick=()=>openLearn(""); return; }
 h+=slotsCard();
 d.casters.forEach(c=>{
  const mine=list.filter(e=>e.c===c.c), can=mine.filter(e=>(SPELL(e.n)||{}).l===0), lev=mine.filter(e=>(SPELL(e.n)||{l:1}).l>0);
  const prep=lev.filter(e=>e.prep&&!e.always).length;
  h+='<div class="card"><div class="row"><h2 class="sp">'+esc(c.c)+' spells</h2><button class="btn sm pri" data-learn="'+esc(c.c)+'">'+(c.prepares==="prepared"?'Spell list':'Learn')+'</button></div>'+
   '<p class="sm mut" style="margin:4px 0 0">'+AB_NAME[c.ab]+' \u00b7 save DC <b>'+c.dc+'</b> \u00b7 attack <b>'+sg(c.atk)+'</b> \u00b7 up to '+(c.maxL?ord(c.maxL)+' level':'cantrips')+'</p>'+
   '<p class="sm" style="margin:4px 0 0">'+(c.cantrips?'Cantrips '+can.length+'/'+c.cantrips+' \u00b7 ':'')+(c.known?'Known '+lev.filter(e=>!e.always).length+'/'+c.known:c.prepMax?'Prepared '+prep+'/'+c.prepMax:'')+(c.prepares==="spellbook"?' \u00b7 spellbook '+lev.filter(e=>!e.always).length:'')+'</p></div>';
 });
 const levs=[...new Set(list.map(e=>(SPELL(e.n)||{l:0}).l))].sort((a,b)=>a-b);
 h+='<input class="search" id="spQ" placeholder="Search your spells" value="'+esc(spQ)+'">';
 h+='<div class="lvbar">'+['all',...levs].map(l=>'<button class="chip'+(String(spLv)===String(l)?' on':'')+'" data-lv="'+l+'">'+(l==='all'?'All':l===0?'Cantrips':ord(l))+'</button>').join("")+'</div>';
 const q=spQ.toLowerCase();
 const show=list.filter(e=>{ const s=SPELL(e.n); if(!s) return !q||e.n.toLowerCase().includes(q); if(spLv!=="all"&&s.l!==+spLv) return false; return !q||s.n.toLowerCase().includes(q)||(s.x||"").toLowerCase().includes(q); });
 const by={}; show.forEach(e=>{ const s=SPELL(e.n); const l=s?s.l:0; (by[l]=by[l]||[]).push(e); });
 Object.keys(by).sort((a,b)=>a-b).forEach(l=>{
  h+='<div class="lvhead"><h3>'+(+l===0?'Cantrips':ord(+l)+' level')+'</h3>'+(+l>0&&d.slots[l-1]?'<span class="pp">'+Array.from({length:d.slots[l-1]},(_,k)=>'<i class="'+(k<slotAvail(+l)?'f':'')+'"></i>').join("")+'</span>':'')+'</div>';
  by[l].sort((a,b)=>a.n.localeCompare(b.n)).forEach(e=>{ const s=SPELL(e.n)||{n:e.n,l:0,t:"",r:"",s:""};
   const dim=s.l>0&&e.c!=="Race"&&e.c!=="Feat"&&!e.prep&&!e.always&&prepares(e.c);
   h+='<button class="sp-item" data-sp="'+esc(e.n)+'" data-c="'+esc(e.c)+'" style="'+(dim?'opacity:.55':'')+'"><span class="ic">'+esc((s.s||"?").slice(0,3))+'</span><span class="sp"><span class="nm">'+esc(s.n)+(s.conc?' <span class="tag">C</span>':'')+(s.rit?' <span class="tag">R</span>':'')+'</span><span class="meta">'+esc([e.c,s.t,s.r].filter(Boolean).join(" \u00b7 "))+(e.always?' \u00b7 always ready':'')+(dim?' \u00b7 not prepared':'')+(e.innate&&e.innate.per==="long"?' \u00b7 '+(S.used["sp:"+e.n]?'used':'1/long rest'):'')+'</span></span><span class="q">'+quickTxt(s,e)+'</span></button>'; });
 });
 if(!show.length) h+='<p class="mut empty">No spells match.</p>';
 h+='<div class="acts"><button class="btn sm" id="spAddAny">Add any spell</button><button class="btn sm" id="spCustom">Make a custom spell</button></div>';
 v.innerHTML=h;
 bindSlots();
 $("spQ").oninput=e=>{ spQ=e.target.value; const p=e.target.selectionStart; renderSpells(); const el=$("spQ"); el.focus(); el.setSelectionRange(p,p); };
 document.querySelectorAll("[data-lv]").forEach(b=>b.onclick=()=>{ spLv=b.dataset.lv; renderSpells(); });
 document.querySelectorAll("[data-sp]").forEach(b=>b.onclick=()=>openSpell(b.dataset.sp,b.dataset.c));
 document.querySelectorAll("[data-learn]").forEach(b=>b.onclick=()=>openLearn(b.dataset.learn));
 $("spAddAny").onclick=()=>openLearn("");
 $("spCustom").onclick=()=>editSpell(null);
}
function prepares(c){ const x=D().casters.find(q=>q.c===c); return x&&(x.prepares==="prepared"||x.prepares==="spellbook"); }
function quickTxt(s,e){ const r=(s.roll||[]); const a=r.find(x=>x.atk); const sv=r.find(x=>x.save); const c=spellCaster(e); return a?sg(c.atk):sv?sv.save+" "+c.dc:(r.find(x=>x.heal)?'heal':''); }

// ----- Learn / prepare spells from a class list -----
let lnQ="", lnAll=false, lnLv="all";
function openLearn(c){
 const d=D(); const cc=d.casters.find(x=>x.c===c);
 const maxL=cc?cc.maxL:9;
 const list=[...IX().spells.values()].filter(s=>{ if(!lnAll&&cc){ if(!(s.cls||[]).includes(cc.list)&&!(s.cls||[]).includes(c)) return false; if(s.l>maxL) return false; } if(lnLv!=="all"&&s.l!==+lnLv) return false; const q=lnQ.toLowerCase(); return !q||s.n.toLowerCase().includes(q); }).sort((a,b)=>a.l-b.l||a.n.localeCompare(b.n));
 const has=n=>S.spells.find(e=>e.n===n&&e.c===(c||"Custom"));
 let h='<div class="row"><h2 class="sp">'+(c?esc(c)+(cc&&cc.prepares==="prepared"?' spell list':' spells'):'Add any spell')+'</h2><button class="btn sm pri" id="lnDone">Done</button></div>';
 if(cc) h+='<p class="sm mut">'+(cc.prepares==="prepared"?'Tick to prepare. You can prepare '+cc.prepMax+' (plus any always-prepared spells).':cc.prepares==="spellbook"?'Tick to copy into your spellbook, then prepare from your spell list.':'Tick to learn. You know '+(cc.known||0)+' spells and '+(cc.cantrips||0)+' cantrips at this level.')+' Shows '+esc(cc.list)+' spells up to '+(maxL?ord(maxL)+' level':'cantrips')+', the highest your '+esc(c)+' levels alone can cast.</p>';
 h+='<input class="search" id="lnQ" placeholder="Search" value="'+esc(lnQ)+'"><div class="lvbar">'+['all',0,1,2,3,4,5,6,7,8,9].map(l=>'<button class="chip'+(String(lnLv)===String(l)?' on':'')+'" data-ll="'+l+'">'+(l==='all'?'All':l===0?'Cantrips':ord(l))+'</button>').join("")+'</div>';
 if(cc) h+='<div class="cond" style="margin-bottom:6px"><button class="chip'+(lnAll?' on':'')+'" id="lnAll">Show every spell (table allowance)</button></div>';
 h+=list.slice(0,250).map(s=>{ const on=!!has(s.n); return '<button class="pick'+(on?' on':'')+'" data-ln="'+esc(s.n)+'"><span class="sp"><b>'+esc(s.n)+' '+srcTag(s)+'</b><small>'+(s.l?ord(s.l):'Cantrip')+' \u00b7 '+esc(s.s)+' \u00b7 '+esc(s.t)+' \u00b7 '+esc(s.r)+'</small></span><span class="q">'+(on?'\u2713':'+')+'</span></button>'; }).join("")+(list.length>250?'<p class="mut sm">Showing 250 of '+list.length+'. Search to narrow.</p>':'')+(list.length?'':'<p class="mut">Nothing matches.</p>');
 openSheet(h);
 $("lnDone").onclick=()=>{ closeSheet(); renderAll(); };
 $("lnQ").oninput=e=>{ lnQ=e.target.value; const p=e.target.selectionStart; reopen(()=>openLearn(c)); const el=$("lnQ"); el.focus(); el.setSelectionRange(p,p); };
 document.querySelectorAll("[data-ll]").forEach(b=>b.onclick=()=>{ lnLv=b.dataset.ll; reopen(()=>openLearn(c)); });
 if($("lnAll")) $("lnAll").onclick=()=>{ lnAll=!lnAll; reopen(()=>openLearn(c)); };
 document.querySelectorAll("[data-ln]").forEach(b=>b.onclick=()=>{ const n=b.dataset.ln; const cl=c||"Custom";
  snap(); const i=S.spells.findIndex(e=>e.n===n&&e.c===cl); if(i>=0) S.spells.splice(i,1); else S.spells.push({n,c:cl,prep:true}); persist(); reopen(()=>openLearn(c)); });
}

// ----- One spell: details and cast -----
let CAST=null;
function openSpell(n,c){
 const s=SPELL(n); const e=mySpells().find(x=>x.n===n&&x.c===c)||{n,c,prep:true};
 if(!s){ openSheet('<h2>'+esc(n)+'</h2><p class="mut">This spell isn\'t in the app\'s list. Make it as a custom spell on the Build tab to give it details.</p><div class="acts"><button class="btn red" id="spDel">Remove from my list</button></div>'); $("spDel").onclick=()=>{ act("Removed "+n,()=>S.spells=S.spells.filter(x=>!(x.n===n&&x.c===c))); closeSheet(); }; return; }
 const minL=(e.innate&&e.innate.lvl)||s.l;
 if(!CAST||CAST.n!==n||CAST.c!==c) CAST={n,c,lv:pickLevel(s,minL,e),mm:new Set(),twinOK:false,ritual:false};
 const d=D(), cs=spellCaster(e);
 let h='<div class="row"><h2 class="sp">'+esc(s.n)+'</h2>'+srcTag(s)+'</div><p class="mut sm" style="margin:2px 0 0">'+(s.l?ord(s.l)+'-level ':'')+esc(s.s||"")+(s.l?'':' cantrip')+(s.rit?' (ritual)':'')+' \u00b7 '+esc(e.c)+(e.src?' ('+esc(e.src)+')':'')+'</p>';
 h+='<div class="kv"><div><small>Casting time</small><b>'+esc(s.t)+'</b></div><div><small>Range</small><b>'+esc(s.r)+'</b></div><div><small>Components</small><b>'+esc(s.c)+'</b></div><div><small>Duration</small><b>'+(s.conc?'Concentration, ':'')+esc(s.d)+'</b></div></div>';
 h+='<p class="desc">'+esc(s.x)+'</p>'+(s.hi?'<p class="hi">'+esc(s.hi)+'</p>':'');
 if(!s.srd&&!s.custom) h+='<p class="mut sm">Summary only: this spell isn\'t in the SRD, so see '+esc(s.src)+' for the full wording.</p>';
 h+='<p class="sm">Save DC <b>'+cs.dc+'</b> \u00b7 spell attack <b>'+sg(cs.atk)+'</b> ('+AB_NAME[cs.ab]+')</p>';
 // level choice
 const lvls=castOptions(s,minL,e);
 if(s.l>0){ h+='<h3 style="margin-top:12px">Cast at</h3><div class="lvpick" id="cLv">'+lvls.map(o=>'<button class="'+(CAST.lv===o.k?'on':'')+'" data-k="'+o.k+'"'+(o.ok?'':' disabled')+'>'+esc(o.l)+'</button>').join("")+'</div>'; }
 // metamagic
 const mm=myMetamagic();
 if(mm.length&&e.c!=="Feat"){
  const sp=findRes("sorcery-points");
  h+='<h3 style="margin-top:12px">Metamagic <span class="mut sm">'+(sp?resLeft(sp)+' sorcery points':'')+'</span></h3><div>'+mm.filter(m=>!MM_AFTER.includes(m)).map(m=>{ const [ok,why]=mmRule(s,m,castLevelNum(s)); const on=CAST.mm.has(m); return '<button class="mmb" role="checkbox" aria-checked="'+on+'" data-mm="'+m+'"'+(ok||on?'':' disabled')+'><i></i><span><b>'+m+' Spell \u00b7 '+mmCost(m,castLevelNum(s))+' SP</b><small>'+esc(why)+'</small></span></button>'; }).join("")+'</div>';
  if(mm.some(m=>MM_AFTER.includes(m))) h+='<p class="sm mut">'+mm.filter(m=>MM_AFTER.includes(m)).join(" and ")+' are offered after the roll.</p>';
  if(CAST.mm.has("Twinned")&&!pwTB()) h+='<div class="cond"><button class="chip'+(CAST.twinOK?' on':'')+'" id="twOK">The second target is a different creature and in range</button></div>';
 }
 const w=castWarn(s,e);
 if(w) h+='<p class="sm warn">'+esc(w)+'</p>';
 if(s.conc&&S.conc&&S.conc!==s.n) h+='<p class="sm mut">Casting this ends your concentration on '+esc(S.conc)+'.</p>';
 if(pwTB()&&CAST.asked) h+='<p class="sm"><b>Target'+(CAST.tg.length>1?'s':'')+':</b> '+(CAST.tg.length?esc(CAST.tg.map(tblName).join(", ")):'none')+' <button class="btn sm" id="cTg" style="margin-left:6px">Change</button></p>';
 h+='<div class="acts">'+(CAST.back?'<button class="btn" id="cBack">Back</button>':'')+'<button class="btn pri" id="cGo" style="flex:1"'+(w?' disabled':'')+'>'+castLabel(s,e)+'</button>'+(s.rit&&s.l?'<button class="btn" id="cRit">Cast as a ritual (no slot, +10 min)</button>':'')+'</div>';
 h+='<details style="margin-top:8px"><summary>Spell options</summary><div class="acts">'+(prepares(e.c)&&s.l>0&&!e.always?'<button class="btn sm" id="cPrep">'+(e.prep?'Unprepare':'Prepare')+'</button>':'')+(!e.always?'<button class="btn sm red" id="cDel">Remove from my list</button>':'')+'<button class="btn sm" id="cFree">Cast without spending anything</button>'+(s.custom?'<button class="btn sm" id="cEdit">Edit custom spell</button>':'')+'</div></details>';
 openSheet(h);
 const re=()=>reopen(()=>openSpell(n,c));
 document.querySelectorAll("#cLv button").forEach(b=>b.onclick=()=>{ CAST.lv=b.dataset.k; CAST.mm.forEach(m=>{ if(!mmRule(s,m,castLevelNum(s))[0]) CAST.mm.delete(m); }); re(); });
 document.querySelectorAll("[data-mm]").forEach(b=>b.onclick=()=>{ const m=b.dataset.mm; if(CAST.mm.has(m)) CAST.mm.delete(m); else { [...CAST.mm].forEach(x=>{ if(!MM_AFTER.includes(x)) CAST.mm.delete(x); }); CAST.mm.add(m); } re(); });
 if($("twOK")) $("twOK").onclick=()=>{ CAST.twinOK=!CAST.twinOK; re(); };
 if($("cBack")) $("cBack").onclick=CAST.back;
 if($("cTg")) $("cTg").onclick=()=>{ const me=CAST; askTargets(s,ids=>{ CAST=me; CAST.tg=ids; openSpell(n,c); },()=>{ CAST=me; openSpell(n,c); }); };
 $("cGo").onclick=()=>doCast(s,e,false);
 if($("cRit")) $("cRit").onclick=()=>doCast(s,e,"ritual");
 $("cFree").onclick=()=>doCast(s,e,"free");
 if($("cPrep")) $("cPrep").onclick=()=>{ act("",()=>{ const x=S.spells.find(q=>q.n===n&&q.c===c); if(x) x.prep=!x.prep; }); re(); };
 if($("cDel")) $("cDel").onclick=()=>{ act("Removed "+n,()=>S.spells=S.spells.filter(x=>!(x.n===n&&x.c===c))); closeSheet(); };
 if($("cEdit")) $("cEdit").onclick=()=>editSpell(n);
}
function castOptions(s,minL,e){
 const d=D(); const out=[];
 if(e.innate&&e.innate.per==="long") return [{k:"innate",l:"Innate ("+(S.used["sp:"+s.n]?"used":"1/long rest")+")",ok:!S.used["sp:"+s.n]}];
 if(e.innate&&e.innate.per==="will") return [{k:"innate",l:"At will",ok:true}];
 if(e.innate&&e.innate.per==="pact"){ const u=!!S.used["sp:"+s.n]; return [{k:"p",l:u?"Used until a long rest":"Pact "+ord(d.pact?d.pact[1]:s.l)+" ("+pactAvail()+")",ok:!u&&pactAvail()>0}]; }
 for(let l=Math.max(1,minL);l<=9;l++){ if(d.slots[l-1]||S.slotExtra[l-1]) out.push({k:"s"+l,l:ord(l)+" ("+slotAvail(l)+")",ok:slotAvail(l)>0}); }
 if(d.pact&&d.pact[1]>=minL) out.push({k:"p",l:"Pact "+ord(d.pact[1])+" ("+pactAvail()+")",ok:pactAvail()>0});
 const ar=d.res.find(r=>/arcanum-(\d)/.test(r.key)&&+r.key.match(/arcanum-(\d)/)[1]===s.l);
 if(ar) out.push({k:"arc",l:"Mystic Arcanum ("+resLeft(ar)+")",ok:resLeft(ar)>0});
 return out;
}
function pickLevel(s,minL,e){ const o=castOptions(s,minL,e); const f=o.find(x=>x.ok)||o[0]; return f?f.k:"s"+minL; }
function castLevelNum(s){ if(!CAST) return s.l; const k=CAST.lv; if(k==="p") return D().pact?D().pact[1]:s.l; if(k&&k[0]==="s") return +k.slice(1); return s.l; }
function myMetamagic(){ return (S.picks["metamagic"]||[]).map(n=>n.replace(/ Spell$/,"")).filter(n=>MM[n]); }
function mmCost(m,lv){ return MM[m]==="lvl"?Math.max(1,lv||0):MM[m]; }
function twinnable(s,lv){
 const r=s.r||"", x=(s.x||"")+" "+(s.hi||"");
 if(/^self/i.test(r)) return [false,"Range is Self."];
 const ro=s.roll||[]; if(ro.some(q=>q.count>1||q.countUp||q.countCantrip&&cantripTier()>1)) return [false,"It already makes several attacks or hits."];
 if(lv>s.l&&/(more|additional|extra|another)\s+([a-z-]+\s+){0,2}(creature|target|humanoid|beast|undead|ally|person|object)s?|(creature|target)s? for each (slot )?level/i.test(x)) return [false,"At this level it can already target more than one creature."];
 if(/\b(cone|cube|sphere|line|cylinder|radius|each creature|creatures (in|within)|up to (two|three|four|five|six|ten|\d+) (creatures|targets))/i.test(x)) return [false,"It can affect more than one creature."];
 return [true,"Target a second creature in range with the same spell."];
}
function mmRule(s,m,lv){
 const sp=findRes("sorcery-points"); const left=sp?resLeft(sp):0; const cost=mmCost(m,lv);
 if(left<cost) return [false,"Needs "+cost+" sorcery points; you have "+left+"."];
 const e=econOf(s.t);
 if(m==="Quickened") return e==="a"?[true,"Cast it as a bonus action."]:[false,"Only for spells with a casting time of 1 action."];
 if(m==="Twinned") return twinnable(s,lv);
 if(m==="Careful") return (s.roll||[]).some(q=>q.save)?[true,"Up to your CHA modifier of creatures automatically succeed on the save."]:[false,"Only for spells that call for a saving throw."];
 if(m==="Heightened") return (s.roll||[]).some(q=>q.save)?[true,"One target has disadvantage on its first save."]:[false,"Only for spells that call for a saving throw."];
 if(m==="Extended") return /minute|hour|day/i.test(s.d||"")?[true,"Double the duration (up to 24 hours)."]:[false,"Only for spells lasting 1 minute or longer."];
 if(m==="Distant") return /^self/i.test(s.r||"")?[false,"Not for Self-range spells."]:[true,/touch/i.test(s.r)?"Touch becomes 30 ft.":"Double the range."];
 if(m==="Subtle") return [true,"No verbal or somatic components."];
 if(m==="Transmuted") return (s.roll||[]).some(q=>q.dmg&&["acid","cold","fire","lightning","poison","thunder"].includes(q.type))?[true,"Swap acid, cold, fire, lightning, poison or thunder for another of those."]:[false,"Only for spells dealing acid, cold, fire, lightning, poison or thunder damage."];
 return [true,""];
}
// the 2014 bonus-action spell rule, order independent, plus action economy
function castWarn(s,e){
 if(!CAST) return "";
 const opt=castOptions(s,(e.innate&&e.innate.lvl)||s.l,e).find(o=>o.k===CAST.lv);
 if(s.l>0&&opt&&!opt.ok&&!(e.innate&&e.innate.per==="will")) return "No slot left at that level.";
 if(CAST.mm.has("Twinned")&&!CAST.twinOK&&!pwTB()) return "Twinned Spell needs a second, different creature in range. Confirm it below the options.";
 if(!myTurn()) return "";
 const c=S.cbt; const ec=CAST.mm.has("Quickened")?"b":econOf(s.t);
 if(ec==="a"&&c.used.a>=c.acts&&c.atkLeft<1) return "Your action is already used this turn.";
 if(ec==="b"&&c.used.b) return "Your bonus action is already used this turn.";
 if(ec==="r"&&c.used.r) return "Your reaction is already used.";
 const prev=c.spells||[];
 const okWithBA=x=>x.lv===0&&x.e==="a";
 if(prev.some(x=>x.e==="b")&&!(s.l===0&&ec==="a")) return "You cast a spell with a bonus action this turn, so the only other spell you can cast is a cantrip with a casting time of 1 action.";
 if(ec==="b"&&prev.some(x=>!okWithBA(x))) return "You already cast "+prev.filter(x=>!okWithBA(x)).map(x=>x.n).join(", ")+" this turn, so you can't also cast a spell with a bonus action.";
 return "";
}
function castLabel(s,e){ const mm=[...(CAST?CAST.mm:[])]; const cost=mm.reduce((a,m)=>a+mmCost(m,castLevelNum(s)),0); return "Cast "+(s.l?"at "+ord(castLevelNum(s)):"")+(mm.length?" with "+mm.join(" + ")+" ("+cost+" SP)":""); }
function askTargets(s,fn,back){ const nd=spellNeed(s,castLevelNum(s),CAST.mm); pickTarget({title:s.n+": choose "+(nd.t==="many"?"targets":"a target"),many:nd.t==="many",max:nd.max,side:nd.side,sel:CAST.tg&&CAST.tg.length?CAST.tg:undefined,back},fn); }
function doCast(s,e,how){
 // at the table, a spell that affects someone asks who before it's cast
 if(pwTB()&&(!CAST.asked||(CAST.mm.has("Twinned")&&!how&&CAST.tg.length===1))&&spellNeed(s,castLevelNum(s),CAST.mm).t){ const me=CAST; return askTargets(s,ids=>{ CAST=me; CAST.tg=ids; CAST.asked=true; if(CAST.mm.has("Twinned")&&ids.length===1) CAST.mm.delete("Twinned"); doCast(s,e,how); },()=>{ CAST=me; openSpell(s.n,e.c); }); }
 const lv=how==="ritual"||how==="free"?s.l:castLevelNum(s);
 const mm=how?[]:[...CAST.mm]; const cost=mm.reduce((a,m)=>a+mmCost(m,lv),0);
 const ec=mm.includes("Quickened")?"b":econOf(s.t);
 const k=CAST.lv;
 let msg="Cast "+s.n+(s.l&&!how?" at "+ord(lv):how==="ritual"?" as a ritual":"");
 act(msg,()=>{
  if(!how&&s.l>0){ if(k==="p"){ S.pactUsed++; if(e.innate&&e.innate.per==="pact") S.used["sp:"+s.n]=1; } else if(k==="arc"){ const ar=D().res.find(r=>/arcanum/.test(r.key)&&r.key.endsWith(String(s.l))); if(ar) useRes(ar); } else if(k==="innate"){ if(e.innate.per==="long") S.used["sp:"+s.n]=1; } else useSlot(lv); }
  else if(!how&&k==="innate"&&e.innate&&e.innate.per==="long") S.used["sp:"+s.n]=1;
  if(cost){ const sp=findRes("sorcery-points"); if(sp) useRes(sp,cost); }
  if(s.conc) S.conc=s.n;
  if(myTurn()&&how!=="ritual"&&ec!=="x"){ const c=S.cbt; if(ec==="a"){ c.used.a=Math.min(c.acts,c.used.a+1); c.atkLeft=0; } else c.used[ec]=1; c.spells.push({n:s.n,lv:s.l?lv:0,e:ec}); }
  else if(cbtOn()&&ec==="r") S.cbt.used.r=1;
 },true);
 const e2=Object.assign({},e), tg=CAST.tg||(pwTB()&&S.tgt&&(s.roll||[]).length?[S.tgt]:[]); CAST=null;
 startResolve(s,e2,lv,mm,tg);
}
function startResolve(s,e,lv,mm,tg){
 RV={n:s.n,e,lv,mm:new Set(mm),targets:mm.includes("Twinned")?2:1,atk:{},dmg:{},used:{},tg:pwTB()?[...tg]:[],saves:null,sent:{}};
 // spells the target's current HP decides: the DM's app knows it, and applies the result
 if(fateNow(s.n)&&pwTB()&&RV.tg.length){ const n=s.n; tableAsk("fate",{spell:n,targets:RV.tg},x=>{ if(!PIL) toast(n+": "+((x.res||[]).map(r=>r.txt).join("; ")||"no effect"),false); }); RV=null; return closeSheet(); }
 if(!(s.roll||[]).length){ if(pwTB()) tableUse(s.n,RV.tg,""); RV=null; return closeSheet(); }
 openResolve();
 const sv=s.roll.find(q=>q.save); if(sv&&pwTB()&&RV.tg.length&&!s.roll.some(q=>q.atk)) rvAskSave(sv.save);
}
// the DM's app rolls the saves; Heightened gives one target disadvantage, Careful protects allies
function rvAskSave(ab){
 const me=RV, enc=tblEnc(), ally=id=>{ const x=enc.list.find(y=>y.id===id); const t=s=>s==="party"||s==="ally"; return x&&t(x.side)===t((tblMine()||{}).side||"party"); };
 tableAsk("save",{targets:RV.tg,ab,dc:spellCaster(RV.e).dc,label:RV.n,dis:RV.mm.has("Heightened")?RV.tg.filter(id=>!ally(id)).slice(0,1):[],auto:RV.mm.has("Careful")?RV.tg.filter(ally).slice(0,Math.max(1,D().m.CHA)):[]},x=>{ me.saves=x.results||[]; if(RV===me) reopen(openResolve); });
}
// a condition the spell's text says it causes
function spellCond(s){ if(!(s.roll||[]).some(q=>q.save)) return ""; const t=(s.x||"").toLowerCase(); let best="",at=1e9; CONDITIONS.forEach(([n])=>{ const i=t.search(new RegExp("\\b"+n.toLowerCase()+"\\b")); if(i>=0&&i<at){ at=i; best=n; } }); return best; }

// ================= Resolve a cast =================
let RV=null;
function beams(s,q,lv){ let n=q.count||1; if(q.countUp&&s.l) n+=q.countUp*Math.max(0,lv-s.l); if(q.countCantrip) n=cantripTier(); return n; }
function scaleDice(s,q,lv,key){
 let base=q[key]; if(!base) return "";
 const p=parseDice(base); let g=p.groups.map(x=>Object.assign({},x)); let flat=p.mod;
 if(q.cantrip&&g[0]) g[0].n*=cantripTier();
 if(q.up&&s.l&&lv>s.l){ const steps=Math.floor((lv-s.l)/(q.upEvery||1)); const u=parseDice(q.up); u.groups.forEach(ug=>{ const same=g.find(x=>x.s===ug.s); if(same) same.n+=ug.n*steps; else g.push({n:ug.n*steps,s:ug.s}); }); flat+=u.mod*steps; }
 return {groups:g,flat};
}
// damage written per beam or ray: roll one set for each that hit (all of them if none are called yet)
function rayCount(s,q,lv){ const at=(s.roll||[]).find(x=>x.atk); if(!at||!q.dmg||q.count) return 0; const nb=beams(s,at,lv); if(nb<2) return 0; return Object.values(RV.atk).filter(a=>a.res==="hit"||a.res==="crit").length||nb; }
function openResolve(){
 const s=SPELL(RV.n); if(!s){ RV=null; return closeSheet(); }
 const cs=spellCaster(RV.e), lv=RV.lv;
 let h='<div class="row"><h2 class="sp">'+esc(s.n)+'</h2><span class="tag">'+(s.l?ord(lv):'cantrip')+'</span></div>';
 if(RV.mm.size) h+='<p class="sm mut">Metamagic: '+[...RV.mm].join(", ")+'</p>';
 const TB=typeof tableOn==="function"&&tableOn(); RV.tg=RV.tg||[]; RV.sent=RV.sent||{};
 if(TB) h+='<p class="sm" style="margin:6px 0 0"><b>Targets</b> <span class="mut">(tap to choose; your DM\'s app checks AC, rolls saves and applies the result)</span></p>'+tblChips(RV.tg,"data-rvtg");
 const T=RV.targets;
 (s.roll||[]).forEach((q,i)=>{
  if(q.atk){ const nb=beams(s,q,lv); for(let t=0;t<T;t++) for(let b=0;b<nb;b++){ const id=i+"-"+t+"-"+b; const a=RV.atk[id];
    h+='<div class="rvt"><div class="row rvl"><span class="sp"><b>'+(T>1?'Target '+(t+1)+' \u00b7 ':'')+(nb>1?'Ray '+(b+1)+' \u00b7 ':'')+cap(q.atk)+' spell attack '+sg(cs.atk)+'</b>'+(a?' \u2192 <b>'+a.total+'</b> (d20 '+a.nat+') <b class="'+(a.res==="miss"?'bad':'good')+'">'+a.res+'</b>':'')+'</span><button class="btn sm'+(a?'':' pri')+'" data-ra="'+id+'">'+(a?'Reroll':'Roll')+'</button></div>'+
     (a&&a.res==="miss"&&myMetamagic().includes("Seeking")&&!RV.used.seek?'<div class="row rvl"><span class="sp sm">Seeking Spell: reroll the d20 for 2 sorcery points (works with another metamagic)</span><button class="btn sm" data-seek="'+id+'">Use Seeking</button></div>':'')+
     (a&&a.res===null?'<div class="row rvl"><button class="btn sm pri" data-hit="'+id+'">Hit</button><button class="btn sm" data-miss="'+id+'">Miss</button></div>':'')+'</div>'; } }
  else if(q.save) h+='<div class="rvt"><b>'+(T>1?'Each target makes':'The target makes')+' a '+q.save+' save against DC '+cs.dc+'</b>'+(TB&&RV.tg.length?(RV.saves?'<p class="sm" style="margin:4px 0 0">'+RV.saves.map(x=>esc(x.n)+': <b class="'+(x.ok?'':'bad')+'">'+(x.ok?'saved':'failed')+'</b> ('+x.roll+')').join(" \u00b7 ")+'</p>':'<div class="row rvl"><button class="btn sm pri" data-rvsave="'+esc(q.save)+'">Your DM rolls their saves</button></div>'):'')+(q.half?'<p class="sm mut" style="margin:2px 0 0">Half damage on a success.</p>':'')+(RV.mm.has("Careful")?'<p class="sm good" style="margin:2px 0 0">Careful: up to '+Math.max(1,D().m.CHA)+' creatures you choose succeed automatically.</p>':'')+(RV.mm.has("Heightened")?'<p class="sm good" style="margin:2px 0 0">Heightened: one target has disadvantage on its first save.</p>':'')+'</div>';
  else if(q.dmg||q.heal||q.temp){ const key=q.dmg?"dmg":q.heal?"heal":"temp"; const sc=scaleDice(s,q,lv,key); const n=rayCount(s,q,lv)||(q.count?beams(s,q,lv):1); const r=RV.dmg[i];
   const agz=key==="dmg"&&s.n==="Eldritch Blast"&&pwHasInv("Agonizing Blast")?D().m.CHA:0; const txt=sc.groups.map(g=>g.n+"d"+g.s).join("+")+((sc.flat+agz+(q.mod?D().m[cs.ab]:0))?sg(sc.flat+agz+(q.mod?D().m[cs.ab]:0)):"");
   const anyCrit=Object.values(RV.atk).some(a=>a.res==="crit");
   h+='<div class="rvt"><div class="row rvl"><span class="sp"><b>'+esc(q.label||(key==="dmg"?cap(q.type||"")+" damage":key==="heal"?"Healing":"Temporary HP"))+'</b> '+esc(txt)+(n>1?' \u00d7'+n:'')+(r!=null?' \u2192 <b>'+r.total+'</b>':'')+'</span>'+(key==="dmg"&&anyCrit?'<button class="btn sm" data-rd="'+i+'" data-crit="1">Crit</button>':'')+'<button class="btn sm'+(r!=null?'':' pri')+'" data-rd="'+i+'">'+(r!=null?'Reroll':'Roll')+'</button></div>'+
    (r!=null&&key==="dmg"&&myMetamagic().includes("Empowered")&&!RV.used.emp?'<div class="row rvl"><span class="sp sm">Empowered Spell: reroll up to '+Math.max(1,D().m.CHA)+' damage dice (the lowest) for 1 sorcery point</span><button class="btn sm" data-emp="'+i+'">Use Empowered</button></div>':'')+
    (r!=null&&TB&&RV.tg.length?'<div class="row rvl">'+(RV.sent[i]?'<span class="sm good"><b>'+esc(RV.sent[i])+'</b></span>':'<button class="btn sm pri" data-rvsend="'+i+'">'+(key==="temp"?'Give '+r.total+' temp HP to '+esc(RV.tg.map(tblName).join(", ")):key==="heal"?'Heal '+esc(RV.tg.map(tblName).join(", "))+' by '+r.total:'Send damage to '+esc(RV.tg.map(tblName).join(", ")))+'</button>')+'</div>':'')+
    (r!=null&&key==="heal"?'<div class="row rvl"><button class="btn sm" data-me="'+r.total+'">Heal myself by '+r.total+'</button></div>':'')+(r!=null&&key==="temp"?'<div class="row rvl"><button class="btn sm" data-tmp="'+r.total+'">Give myself '+r.total+' temp HP</button></div>':'')+'</div>'; }
 });
 const fw=TB&&RV.saves&&s.n==="Divine Word"?RV.saves.filter(x=>!x.ok):[];
 if(fw.length) h+='<div class="rvt">'+(RV.fate?'<p class="sm good" style="margin:0"><b>'+esc(RV.fate)+'</b></p>':'<div class="row"><span class="sp sm">Your DM\'s app checks the current HP of everyone who failed.</span><button class="btn sm pri" id="rvFate">Apply Divine Word</button></div>')+'</div>';
 const cd=TB&&RV.saves&&s.n!=="Divine Word"?spellCond(s):"", cf=cd?RV.saves.filter(x=>!x.ok):[];
 if(cf.length) h+='<div class="rvt"><div class="row"><span class="sp"><b>'+cd+'</b> <span class="sm mut">if the spell causes it</span></span>'+(RV.condSent?'<b class="sm good">Applied</b>':'<button class="btn sm" id="rvCond">Apply to '+esc(cf.map(x=>x.n).join(", "))+'</button>')+'</div></div>';
 pwBlastNotes(s.n).forEach(x=>h+='<p class="sm mut" style="margin:4px 0">'+esc(x)+'.</p>');
 h+='<div class="acts"><button class="btn pri" id="rvDone" style="margin-left:auto">Done</button></div>';
 openSheet(h);
 document.querySelectorAll("[data-ra]").forEach(b=>b.onclick=()=>rvAttack(b.dataset.ra));
 document.querySelectorAll("[data-hit]").forEach(b=>b.onclick=()=>{ RV.atk[b.dataset.hit].res="hit"; reopen(openResolve); });
 document.querySelectorAll("[data-miss]").forEach(b=>b.onclick=()=>{ RV.atk[b.dataset.miss].res="miss"; reopen(openResolve); });
 document.querySelectorAll("[data-seek]").forEach(b=>b.onclick=()=>{ const sp=findRes("sorcery-points"); if(!sp||resLeft(sp)<2) return toast("Not enough sorcery points",false); act("Seeking Spell: 2 sorcery points",()=>useRes(sp,2),true); RV.used.seek=1; rvAttack(b.dataset.seek); });
 document.querySelectorAll("[data-rd]").forEach(b=>b.onclick=()=>rvDamage(+b.dataset.rd,!!b.dataset.crit));
 document.querySelectorAll("[data-emp]").forEach(b=>b.onclick=()=>rvEmpower(+b.dataset.emp));
 document.querySelectorAll("[data-me]").forEach(b=>b.onclick=()=>{ heal(+b.dataset.me,s.n+": healed "+b.dataset.me); });
 document.querySelectorAll("[data-tmp]").forEach(b=>b.onclick=()=>{ const v=+b.dataset.tmp; act("Temporary HP "+Math.max(v,S.temp),()=>S.temp=Math.max(S.temp,v)); });
 $("rvDone").onclick=()=>{ RV=null; closeSheet(); };
 document.querySelectorAll("[data-rvtg]").forEach(b=>b.onclick=()=>{ const id=b.dataset.rvtg, j=RV.tg.indexOf(id); if(j>=0) RV.tg.splice(j,1); else RV.tg.push(id); S.tgt=RV.tg[0]||null; RV.saves=null; reopen(openResolve); });
 document.querySelectorAll("[data-rvsave]").forEach(b=>b.onclick=()=>rvAskSave(b.dataset.rvsave));
 if($("rvFate")) $("rvFate").onclick=()=>{ const me=RV; me.fate="Checking\u2026"; tableAsk("fate",{spell:s.n,targets:fw.map(x=>x.id)},x=>{ me.fate=(x.res||[]).map(r=>r.txt).join("; "); if(RV===me) reopen(openResolve); }); reopen(openResolve); };
 if($("rvCond")) $("rvCond").onclick=()=>{ const ids=(RV.saves||[]).filter(x=>!x.ok).map(x=>x.id); if(tableSend({t:"cond",targets:ids,c:spellCond(s),on:true,label:s.n})){ RV.condSent=true; reopen(openResolve); } };
 document.querySelectorAll("[data-rvsend]").forEach(b=>b.onclick=()=>rvSend(+b.dataset.rvsend));
}
function rvAttack(id,force){
 const s=SPELL(RV.n), cs=spellCaster(RV.e);
 const TB=typeof tableOn==="function"&&tableOn(); const tgt=TB?(RV.tg[RV.targets>1?+id.split("-")[1]:+id.split("-")[2]%Math.max(1,RV.tg.length)]||RV.tg[0]):null;
 roll({label:s.n+" spell attack",d20:true,kind:"atk",mods:[{l:"Spell attack",v:cs.atk}],ac:S.tAC,force,
  onDone:r=>{ if(tgt){ const me=RV; RV.atk[id]={total:r.total,nat:r.nat,res:r.fumble?"miss":null,tgt}; if(!r.fumble) tableAsk("atk",{target:tgt,total:r.total,nat:r.nat,crit:!!r.crit,label:s.n},x=>{ if(me.atk[id]) me.atk[id].res=x.res; if(RV===me) tblShowWhenRolled(openResolve); toast((x.res==="miss"?"Miss: ":x.res==="crit"?"Critical hit on ":"Hit on ")+(x.tn||"the target"),false); }); return; }
   RV.atk[id]={total:r.total,nat:r.nat,res:r.crit?"crit":r.fumble?"miss":S.tAC!=null?(r.total>=S.tAC?"hit":"miss"):null}; },
  after:[{l:"Back to the spell",pri:1,fn:openResolve}]});
}
function rvDamage(i,crit,force){
 const s=SPELL(RV.n), q=s.roll[i], cs=spellCaster(RV.e), lv=RV.lv;
 const key=q.dmg?"dmg":q.heal?"heal":"temp"; const sc=scaleDice(s,q,lv,key);
 const rays=rayCount(s,q,lv), n=rays||(q.count?beams(s,q,lv):1);
 const groups=[]; let flat=0;
 for(let k=0;k<n;k++){ sc.groups.forEach(g=>groups.push({n:g.n,s:g.s,type:key==="dmg"?(q.type||""):key==="heal"?"healing":"temporary HP"})); flat+=sc.flat+(q.mod?D().m[cs.ab]:0)+(key==="dmg"&&s.n==="Eldritch Blast"&&pwHasInv("Agonizing Blast")?D().m.CHA:0); }
 roll({label:(crit?"Critical ":"")+s.n+" "+(key==="dmg"?"damage":key==="heal"?"healing":"temp HP"),groups,mods:flat?[{l:q.mod?"Spellcasting mod":"Bonus",v:flat}]:[],crit,heal:key!=="dmg",force,
  onDone:r=>{ RV.dmg[i]={total:r.total,dice:r.dice.map(x=>({s:x.s,v:x.v})),flat,rays}; },
  after:[{l:"Back to the spell",pri:1,fn:openResolve}]});
}
// table combat: send a rolled damage or healing result to the DM's app for the chosen targets
function rvSend(i){
 const s=SPELL(RV.n), q=s.roll[i], r=RV.dmg[i]; if(!r||!RV.tg.length) return;
 const heal=!!q.heal||!!q.temp, atks=Object.entries(RV.atk), save=(s.roll||[]).find(x=>x.save);
 let hits=[];
 if(heal) hits=RV.tg.map(id=>({target:id,amt:r.total,heal:!!q.heal,temp:!!q.temp}));
 else if(atks.length){ const n=r.rays||Math.max(1,atks.length/RV.targets), by={}; atks.forEach(([k,a])=>{ if(a.res==="hit"||a.res==="crit"){ const t=a.tgt||RV.tg[0]; by[t]=(by[t]||0)+1; } }); hits=Object.entries(by).map(([t,c])=>({target:t,amt:Math.round(r.total*c/n)})); if(!hits.length) return toast("Nothing hit, so there's no damage to send",false); if(atks.some(([k,a])=>a.res==null)) return toast("Wait for your DM to call every attack first",false); }
 else if(save){ if(!RV.saves) return toast("Have your DM roll their saves first",false); hits=RV.saves.map(x=>({target:x.id,amt:x.ok?(save.half?Math.floor(r.total/2):0):r.total})).filter(h=>h.amt>0); if(!hits.length){ RV.sent[i]="Everyone saved: no damage"; return reopen(openResolve); } }
 else hits=RV.tg.map(id=>({target:id,amt:r.total}));
 const me=RV; RV.sent[i]="Sending\u2026";
 tableAsk("dmg",{hits,label:s.n,type:heal?"":q.type||""},x=>{ me.sent[i]=x.dead&&x.dead.length?"Healing can't bring back the dead":(q.temp?"Temp HP: ":heal?"Healed ":"Sent: ")+hits.map(h=>tblName(h.target)+" "+h.amt).join(", "); if(RV===me) reopen(openResolve); });
 reopen(openResolve);
}
function rvEmpower(i,force){
 const sp=findRes("sorcery-points"); if(!sp||resLeft(sp)<1) return toast("Not enough sorcery points",false);
 const r=RV.dmg[i]; const n=Math.max(1,D().m.CHA);
 const order=r.dice.map((x,k)=>({k,v:x.v,s:x.s})).sort((a,b)=>a.v-b.v).slice(0,n);
 const dice=r.dice.map(x=>Object.assign({},x)); let fi=0;
 order.forEach(o=>{ dice[o.k].v=force&&force[fi]!=null?force[fi]:rnd(o.s); fi++; });
 const tot=dice.reduce((a,x)=>a+x.v,0)+r.flat;
 act("Empowered Spell: 1 sorcery point, "+order.length+" dice rerolled \u2192 "+tot,()=>useRes(sp,1),true);
 RV.used.emp=1; RV.dmg[i]={total:tot,dice,flat:r.flat,rays:r.rays};
 openResolve();
}
