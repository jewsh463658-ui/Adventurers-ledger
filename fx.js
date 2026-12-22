"use strict";
// ================= Full-screen moments: combat starts and ends, death saves =================
// showFx(kind, {title, sub}) takes over the screen for a couple of seconds; a tap dismisses it.
// With reduced motion on, it's a plain fade.
(function(){
 const css=`
#fx{position:fixed;inset:0;z-index:200;display:grid;place-items:center;text-align:center;padding:24px;cursor:pointer;opacity:0;pointer-events:none;transition:opacity .25s}
#fx.on{opacity:1;pointer-events:auto}
#fx .fxbg{position:absolute;inset:0}
#fx .fxin{position:relative;max-width:420px}
#fx h1{font-family:Cinzel,Georgia,serif;font-size:clamp(34px,9vw,52px);line-height:1.05;margin:16px 0 8px;color:#fff;text-shadow:0 4px 24px rgba(0,0,0,.6)}
#fx p{color:rgba(255,255,255,.88);font-size:18px;margin:0}
#fx svg.art{width:min(48vw,200px);height:auto;overflow:visible}
#fx .pips{display:flex;gap:10px;justify-content:center;margin-top:14px}
#fx .pips i{width:20px;height:20px;border-radius:50%;border:2px solid rgba(255,255,255,.8)}
#fx .pips i.s{background:#6fe0a0;border-color:#6fe0a0}#fx .pips i.f{background:#ff6a5b;border-color:#ff6a5b}
/* combat starts */
#fx.k-combat .fxbg{background:radial-gradient(circle at 50% 45%,#7a1d17 0%,#2a0b10 55%,#0b0508 100%)}
#fx.k-combat.on .fxbg{animation:fxflash .5s ease-out}
#fx.k-combat.on .sw1{animation:fxsw1 .55s cubic-bezier(.2,1.4,.4,1) both}
#fx.k-combat.on .sw2{animation:fxsw2 .55s cubic-bezier(.2,1.4,.4,1) both}
#fx.k-combat.on .spark{animation:fxspark .6s .45s ease-out both}
#fx.k-combat.on h1{animation:fxslam .45s .5s cubic-bezier(.2,1.6,.4,1) both}
#fx.k-combat.on p{animation:fxup .4s .8s ease-out both}
#fx.k-combat.on .fxin{animation:fxshake .35s .5s}
/* combat ends */
#fx.k-end .fxbg{background:radial-gradient(circle at 50% 40%,#2c3470 0%,#141633 60%,#08091a 100%)}
#fx.k-end.on .art{animation:fxdown .9s ease-out both}
#fx.k-end.on h1{animation:fxup .6s .3s ease-out both}
#fx.k-end.on p{animation:fxup .6s .55s ease-out both}
/* death saves */
#fx.k-ok .fxbg{background:radial-gradient(circle at 50% 45%,#1d6b45 0%,#0d2a1d 60%,#050d09 100%)}
#fx.k-ok.on .art{animation:fxbeat 1s ease-in-out both}
#fx.k-fail .fxbg{background:radial-gradient(circle at 50% 45%,#5a1414 0%,#220808 60%,#080203 100%)}
#fx.k-fail.on .art{animation:fxshake .45s .15s, fxin .3s both}
#fx.k-nat20 .fxbg{background:radial-gradient(circle at 50% 45%,#f4c95d 0%,#a8740a 30%,#3a2603 70%,#120b01 100%)}
#fx.k-nat20.on .rays{animation:fxspin 6s linear infinite, fxin .4s both;transform-origin:100px 100px}
#fx.k-nat20.on h1{animation:fxslam .5s .2s cubic-bezier(.2,1.6,.4,1) both}
#fx.k-nat1 .fxbg{background:radial-gradient(circle at 50% 45%,#3d0a0a 0%,#140303 70%,#000 100%)}
#fx.k-nat1.on .fxin{animation:fxshake .5s .1s, fxshake .5s .6s}
#fx.k-stable .fxbg{background:radial-gradient(circle at 50% 45%,#2a5d73 0%,#10232d 60%,#04090c 100%)}
#fx.k-stable.on .art{animation:fxin .8s ease-out both}
#fx.k-dead .fxbg{background:radial-gradient(circle at 50% 40%,#2b2b31 0%,#111114 60%,#000 100%)}
#fx.k-dead.on .art{animation:fxin 1.6s ease-out both}
#fx.k-dead.on h1{animation:fxup 1s .8s ease-out both}
#fx.k-dead.on p{animation:fxup 1s 1.2s ease-out both}
#fx.on h1,#fx.on p{will-change:transform,opacity}
@keyframes fxflash{0%{filter:brightness(3)}100%{filter:none}}
@keyframes fxsw1{0%{transform:translate(-70px,-70px) rotate(-40deg);opacity:0}100%{transform:none;opacity:1}}
@keyframes fxsw2{0%{transform:translate(70px,-70px) rotate(40deg);opacity:0}100%{transform:none;opacity:1}}
@keyframes fxspark{0%{transform:scale(.2);opacity:0}40%{opacity:1}100%{transform:scale(1.6);opacity:0}}
@keyframes fxslam{0%{transform:scale(2.4);opacity:0}100%{transform:none;opacity:1}}
@keyframes fxup{0%{transform:translateY(16px);opacity:0}100%{transform:none;opacity:1}}
@keyframes fxin{0%{opacity:0;transform:scale(.9)}100%{opacity:1;transform:none}}
@keyframes fxdown{0%{transform:translateY(-30px);opacity:0}100%{transform:none;opacity:1}}
@keyframes fxbeat{0%{transform:scale(.6);opacity:0}30%{transform:scale(1.15);opacity:1}45%{transform:scale(.95)}60%{transform:scale(1.1)}100%{transform:none}}
@keyframes fxspin{to{transform:rotate(360deg)}}
@keyframes fxshake{0%,100%{transform:none}20%{transform:translateX(-10px)}40%{transform:translateX(9px)}60%{transform:translateX(-6px)}80%{transform:translateX(4px)}}
/* someone in the encounter dies: a small skull over the screen, and their row falls */
.fall{position:fixed;left:50%;top:22%;z-index:150;width:max-content;max-width:86vw;transform:translateX(-50%);pointer-events:none;text-align:center;padding:16px 26px 14px;border-radius:20px;background:rgba(18,8,12,.9);box-shadow:0 14px 40px rgba(0,0,0,.45),inset 0 0 0 1px rgba(255,106,91,.4);color:#fff;animation:fallin 2.3s ease both}
.fall .sk{position:relative;width:84px;height:84px;margin:0 auto 4px}
.fall svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.fall .l{clip-path:polygon(-20% -20%,56% -20%,46% 28%,55% 50%,45% 72%,52% 130%,-20% 130%);animation:fallL .75s 1.05s cubic-bezier(.5,0,.8,.4) both}
.fall .r{clip-path:polygon(56% -20%,120% -20%,120% 130%,52% 130%,45% 72%,55% 50%,46% 28%);animation:fallR .75s 1.05s cubic-bezier(.5,0,.8,.4) both}
.fall .sk{animation:fallsk .5s cubic-bezier(.2,1.5,.4,1) both}
.fall i{position:absolute;left:50%;top:55%;width:6px;height:6px;border-radius:50%;background:#d8cfcf;opacity:0;animation:falld .8s 1.1s ease-out both}
.fall b{display:block;font:700 21px/1.2 Cinzel,Georgia,serif;overflow-wrap:anywhere}.fall span{font-size:15px;color:rgba(255,255,255,.8)}
@keyframes fallin{0%{opacity:0}8%,84%{opacity:1}100%{opacity:0}}
@keyframes fallsk{0%{transform:translateY(-46px) scale(1.5);opacity:0}100%{transform:none;opacity:1}}
@keyframes fallL{100%{transform:translate(-20px,34px) rotate(-28deg);opacity:0}}
@keyframes fallR{100%{transform:translate(20px,34px) rotate(28deg);opacity:0}}
@keyframes falld{0%{opacity:.9;transform:none}100%{opacity:0;transform:translate(var(--x),var(--y)) scale(.4)}}
.dmrow.dead{opacity:.62;filter:grayscale(1)}
.dmrow.dead b:first-child{text-decoration:line-through;text-decoration-thickness:2px}.dmrow.dead .tag,.dmrow.dead .hp b{text-decoration:none;display:inline-block}
.dmrow .dtag{color:var(--ember);border-color:var(--ember)}
.dmrow.fell{animation:rowfall 1.1s ease-in-out both;transform-origin:0 100%}
@keyframes rowfall{0%{opacity:1;filter:none;background:var(--ember)}10%{transform:translateX(-7px)}20%{transform:translateX(6px)}30%{transform:translateX(-4px)}42%{transform:none;opacity:1;filter:none}70%{transform:rotate(2.6deg) translateY(5px);opacity:.75;filter:grayscale(1)}84%{transform:rotate(-.6deg)}100%{transform:none;opacity:.62;filter:grayscale(1)}}
.downbox{margin-top:10px;padding:11px 12px;border-radius:12px;border:1px solid var(--ember);background:var(--card2)}
.downbox>b{color:var(--ember);font-size:18px}
@media (prefers-reduced-motion:reduce){#fx *,.fall,.fall *,.dmrow.fell{animation:none!important}.fall i{display:none}}`;
 const st=document.createElement("style"); st.textContent=css; document.head.appendChild(st);
})();
const FX_ART={
 combat:'<svg class="art" viewBox="0 0 200 200"><g class="sw1"><path d="M38 30l100 100-10 10L28 40l-4-14z" fill="#e8e3f5"/><path d="M118 122l22-22 8 8-22 22z" fill="#f4c95d"/><path d="M128 140l12 12-8 8-12-12z" fill="#7a4a1d"/></g><g class="sw2"><path d="M162 30L62 130l10 10L172 40l4-14z" fill="#e8e3f5"/><path d="M82 122L60 100l-8 8 22 22z" fill="#f4c95d"/><path d="M72 140l-12 12 8 8 12-12z" fill="#7a4a1d"/></g><circle class="spark" cx="100" cy="92" r="26" fill="none" stroke="#ffcf6b" stroke-width="5"/></svg>',
 end:'<svg class="art" viewBox="0 0 200 200"><path d="M100 22l58 22v48c0 40-26 70-58 86-32-16-58-46-58-86V44z" fill="#a8b0ff" opacity=".9"/><path d="M100 40l42 16v36c0 30-19 53-42 66-23-13-42-36-42-66V56z" fill="#3a3da3"/><path d="M74 100l18 18 36-40" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 ok:'<svg class="art" viewBox="0 0 200 200"><path d="M100 170C40 125 22 98 22 70a38 38 0 0178-14 38 38 0 0178 14c0 28-18 55-78 100z" fill="#6fe0a0"/><path d="M50 92h28l10-20 14 40 12-26h36" fill="none" stroke="#0d2a1d" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 fail:'<svg class="art" viewBox="0 0 200 200"><path d="M100 26c-40 0-66 28-66 62 0 22 10 36 24 44v22h84v-22c14-8 24-22 24-44 0-34-26-62-66-62z" fill="#e9e2e2"/><circle cx="74" cy="92" r="16" fill="#2a0808"/><circle cx="126" cy="92" r="16" fill="#2a0808"/><path d="M100 112l-9 18h18z" fill="#2a0808"/><path d="M78 154v14M100 154v14M122 154v14" stroke="#2a0808" stroke-width="6"/><path d="M104 30l-8 22 12 12-10 18" fill="none" stroke="#2a0808" stroke-width="4"/></svg>',
 nat20:'<svg class="art" viewBox="0 0 200 200"><g class="rays">'+Array.from({length:12},(_,i)=>'<path d="M100 100L'+(100+95*Math.cos(i*Math.PI/6-0.12)).toFixed(1)+' '+(100+95*Math.sin(i*Math.PI/6-0.12)).toFixed(1)+'L'+(100+95*Math.cos(i*Math.PI/6+0.12)).toFixed(1)+' '+(100+95*Math.sin(i*Math.PI/6+0.12)).toFixed(1)+'z" fill="#fff6d6" opacity=".55"/>').join("")+'</g><polygon points="100,30 160,65 160,135 100,170 40,135 40,65" fill="#fff" stroke="#a8740a" stroke-width="5"/><text x="100" y="118" text-anchor="middle" font-family="Cinzel,Georgia,serif" font-weight="700" font-size="54" fill="#a8740a">20</text></svg>',
 nat1:'<svg class="art" viewBox="0 0 200 200"><polygon points="100,30 160,65 160,135 100,170 40,135 40,65" fill="#2a0606" stroke="#ff6a5b" stroke-width="5"/><text x="100" y="122" text-anchor="middle" font-family="Cinzel,Georgia,serif" font-weight="700" font-size="64" fill="#ff6a5b">1</text><path d="M60 52l26 34-14 18 30 40" fill="none" stroke="#ff6a5b" stroke-width="4"/></svg>',
 stable:'<svg class="art" viewBox="0 0 200 200"><path d="M100 170C40 125 22 98 22 70a38 38 0 0178-14 38 38 0 0178 14c0 28-18 55-78 100z" fill="#7cc7e0"/><path d="M48 100h104" stroke="#10232d" stroke-width="8" stroke-linecap="round"/></svg>',
 dead:'<svg class="art" viewBox="0 0 200 200"><path d="M70 178V70a30 30 0 0160 0v108z" fill="#4a4a52"/><path d="M58 178h84" stroke="#2b2b31" stroke-width="8"/><path d="M100 76v52M82 94h36" stroke="#9a9aa6" stroke-width="8" stroke-linecap="round"/></svg>'
};
let fxT=0;
function showFx(kind,o={}){
 let el=document.getElementById("fx");
 if(!el){ el=document.createElement("div"); el.id="fx"; el.setAttribute("role","status"); el.setAttribute("aria-live","assertive"); document.body.appendChild(el); el.onclick=()=>hideFx(); }
 const art=FX_ART[kind]||"";
 el.className="k-"+kind;
 el.innerHTML='<div class="fxbg"></div><div class="fxin">'+art+'<h1>'+esc(o.title||"")+'</h1>'+(o.sub?'<p>'+esc(o.sub)+'</p>':'')+(o.pips?'<div class="pips">'+o.pips+'</div>':'')+'</div>';
 void el.offsetWidth; el.classList.add("on");
 try{ if(navigator.vibrate) navigator.vibrate(o.buzz||(kind==="combat"?[80,40,160]:kind==="dead"||kind==="nat1"?[300]:[60])); }catch(e){}
 clearTimeout(fxT); fxT=setTimeout(hideFx,o.ms||2600);
}
function hideFx(){ const el=document.getElementById("fx"); if(el) el.classList.remove("on"); clearTimeout(fxT); }
// death saves: called after the roll with the natural d20 and the tallies after it
function fxDeathSave(nat,d){
 const pips='<i class="'+(d.s>0?'s':'')+'"></i><i class="'+(d.s>1?'s':'')+'"></i><i class="'+(d.s>2?'s':'')+'"></i><span style="width:16px"></span><i class="'+(d.f>0?'f':'')+'"></i><i class="'+(d.f>1?'f':'')+'"></i><i class="'+(d.f>2?'f':'')+'"></i>';
 const name=(S&&S.name||"").split(" ")[0]||"You";
 if(nat===20) return showFx("nat20",{title:"Natural 20!",sub:name+" is back up with 1 hit point.",ms:3200});
 if(d.f>=3) return showFx("dead",{title:name+" has fallen",sub:"Three failed death saves.",pips,ms:4200});
 if(nat===1) return showFx("nat1",{title:"Natural 1",sub:"That counts as two failures.",pips,ms:2800});
 if(d.s>=3) return showFx("stable",{title:"Stable",sub:name+" is unconscious but no longer dying.",pips,ms:3000});
 if(nat>=10) return showFx("ok",{title:"Success",sub:"Holding on: "+d.s+" of 3.",pips,ms:2200});
 return showFx("fail",{title:"Failure",sub:"Slipping away: "+d.f+" of 3.",pips,ms:2200});
}

// ----- a creature in the encounter dies -----
const FELL={}, FELL_MS=1100;
const fellOn=id=>FELL[id]&&Date.now()-FELL[id]<FELL_MS;
const fellCls=(id,dead)=>{ if(!dead) delete FELL[id]; return fellOn(id)?" fell":""; }, fellAt=id=>fellOn(id)?' style="animation-delay:-'+(Date.now()-FELL[id])+'ms"':""; // a redraw picks the animation up where it was
let fallQ=[];
function fxFall(list){
 list.forEach(x=>fellRow(x.id)); fallQ.push(...list.map(x=>x.n)); if(fallQ.length>list.length) return;
 setTimeout(()=>{ const n=fallQ; fallQ=[]; document.querySelectorAll(".fall").forEach(x=>x.remove());
  const el=document.createElement("div"), sk=FX_ART.fail.replace('class="art"','class="@"'); el.className="fall"; el.setAttribute("role","status");
  el.innerHTML='<div class="sk">'+sk.replace("@","l")+sk.replace("@","r")+Array.from({length:9},(_,i)=>'<i style="--x:'+Math.round(Math.cos(i*.7)*58)+'px;--y:'+Math.round(Math.sin(i*.7)*34+18)+'px"></i>').join("")+'</div><b>'+esc(n.length>3?n.length+" creatures":n.join(", "))+'</b><span>Defeated</span>';
  document.body.appendChild(el); try{ navigator.vibrate&&navigator.vibrate([40,60,120]); }catch(e){} setTimeout(()=>el.remove(),2300); },60);
}
// the row falls once nothing is covering it
function fellRow(id,n=0){
 if($("sheet").classList.contains("on")){ if(n<300) setTimeout(()=>fellRow(id,n+1),200); return; }
 if(!(dmEnt(id)?dmView(dmEnt(id)).dead:((tblEnc()||{list:[]}).list.find(x=>x.id===id)||{}).dead)) return; // already back up
 FELL[id]=Date.now(); document.querySelectorAll('[data-dme="'+id+'"],[data-etg="'+id+'"]').forEach(r=>r.classList.add("fell"));
}
