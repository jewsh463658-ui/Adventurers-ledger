"use strict";
// ================= Backup route for live play =================
// Phones and PCs often can't reach each other directly (mobile data, guest Wi-Fi, strict routers). When
// that happens the same messages travel through free public MQTT message servers over a normal secure web
// connection. Everything is encrypted first with a key made from the campaign code, and the address used
// on those servers is derived from the code too, so the servers only pass along sealed envelopes.
// the first two use the normal web port, which even strict networks leave open
const RELAYS=window.LEDGER_RELAYS||["wss://mqtt.eclipseprojects.io/mqtt",{url:"wss://public.cloud.shiftr.io",user:"public",pass:"public"},"wss://broker.emqx.io:8084/mqtt","wss://broker.hivemq.com:8884/mqtt"];
const relayOK=()=>typeof WebSocket!=="undefined"&&!!(window.crypto&&crypto.subtle);
const rlKeys={};
function relayKey(code){ return rlKeys[code]=rlKeys[code]||(async()=>{ const te=new TextEncoder(), base=await crypto.subtle.importKey("raw",te.encode(code),"PBKDF2",false,["deriveBits"]); const bits=new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:te.encode("adventurers-ledger-relay-1"),iterations:150000},base,384)); return {key:await crypto.subtle.importKey("raw",bits.slice(0,32),"AES-GCM",false,["encrypt","decrypt"]),topic:"advledger/"+[...bits.slice(32)].map(b=>b.toString(16).padStart(2,"0")).join("")}; })(); }
async function relaySeal(k,o){ const iv=crypto.getRandomValues(new Uint8Array(12)), c=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},k.key,new TextEncoder().encode(JSON.stringify(o)))), out=new Uint8Array(12+c.length); out.set(iv); out.set(c,12); return out; }
async function relayOpen(k,u){ try{ return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:u.slice(0,12)},k.key,u.slice(12)))); }catch(e){ return null; } }

// ----- the little bit of MQTT 3.1.1 this needs: connect, subscribe, publish, ping -----
class Mq{
 constructor(srv,topic,onmsg,onstate){
  const url=srv.url||srv;
  this.up=false; this.buf=new Uint8Array(0); this.dead=false; const ws=this.ws=new WebSocket(url,"mqtt"); ws.binaryType="arraybuffer";
  const str=s=>{ const b=new TextEncoder().encode(s); return [b.length>>8,b.length&255,...b]; };
  ws.onopen=()=>this.pk(0x10,[...str("MQTT"),4,srv.user?0xC2:2,0,120,...str("al-"+uid()+uid()),...(srv.user?[...str(srv.user),...str(srv.pass)]:[])]);
  ws.onmessage=e=>{ const a=new Uint8Array(e.data), b=new Uint8Array(this.buf.length+a.length); b.set(this.buf); b.set(a,this.buf.length); this.buf=b; this.read(t=>{ if(t.type===2){ if(t.body[1]!==0) return this.close(); this.pk(0x82,[0,1,...str(topic),0]); } else if(t.type===9){ this.up=true; onstate(true); } else if(t.type===3){ const n=t.body[0]<<8|t.body[1]; onmsg(t.body.slice(2+n)); } }); };
  ws.onclose=ws.onerror=()=>{ if(this.dead) return; this.dead=true; this.up=false; clearInterval(this.iv); onstate(false); };
  this.iv=setInterval(()=>{ if(this.up) this.pk(0xC0,[]); },50000); this.str=str;
 }
 pk(h,body){ if(this.ws.readyState!==1) return false; const L=[]; let n=body.length; do{ let b=n%128; n=Math.floor(n/128); if(n) b|=128; L.push(b); }while(n); const u=new Uint8Array(1+L.length+body.length); u[0]=h; u.set(L,1); u.set(body,1+L.length); this.ws.send(u); return true; }
 read(fn){ for(;;){ const b=this.buf; let i=1,m=1,n=0,d; do{ if(i>=b.length) return; d=b[i++]; n+=(d&127)*m; m*=128; }while(d&128); if(b.length<i+n) return; this.buf=b.slice(i+n); fn({type:b[0]>>4,body:b.slice(i,i+n)}); } }
 pub(topic,u){ const t=this.str(topic), b=new Uint8Array(t.length+u.length); b.set(t); b.set(u,t.length); return this.pk(0x30,b); }
 close(){ this.dead=true; this.up=false; clearInterval(this.iv); try{ this.ws.close(); }catch(e){} }
}
// a stand-in for a direct connection, with the same open / send / close / on
class RelayConn{
 constructor(peer,raw){ this.peer=peer; this.raw=raw; this.open=true; this.relay=true; this.h={}; this.last={}; this.seen=Date.now(); this.q=Promise.resolve(); }
 on(k,f){ this.h[k]=f; } emit(k,x){ if(this.h[k]) this.h[k](x); }
 send(m){ if(!this.open) return; // unchanged copies go as a short "still here" so the public servers carry little
  if(m.t==="enc"||(m.t==="state"&&!m.join)){ const s=JSON.stringify(m), l=this.last[m.t]; if(l&&l.s===s&&Date.now()-l.at<30000){ if(m.t==="enc") return; m={t:"alive",cid:m.p.cid}; } else this.last[m.t]={s,at:Date.now()}; }
  this.q=this.q.then(()=>this.raw(m)).catch(()=>{}); }
 close(){ if(!this.open) return; this.open=false; this.q.then(()=>this.raw({t:"bye"})).catch(()=>{}); this.emit("close"); }
}

// ----- DM side: listen on every server that answers -----
let rlHost=null;
const relayUp=()=>!!(rlHost&&rlHost.mq.some(m=>m&&m.up));
async function relayHost(code,onConn){
 if(!relayOK()||(rlHost&&rlHost.code===code)) return; relayHostStop(); const H=rlHost={code,mq:[],conns:new Map(),wait:[]}; const k=await relayKey(code); if(rlHost!==H) return;
 const start=i=>{ if(rlHost!==H) return; let q=Promise.resolve(); const mq=H.mq[i]=new Mq(RELAYS[i],k.topic+"/h",u=>{ q=q.then(()=>relayOpen(k,u)).then(o=>{ if(o&&o.f&&rlHost===H) got(i,String(o.f).slice(0,40),o.m); }); },ok=>{ redrawDM(); if(ok) H.wait[i]=2000; else if(rlHost===H){ H.conns.forEach(c=>{ if(c.mi===i&&c.open){ c.open=false; c.emit("close"); } }); H.wait[i]=Math.min(60000,(H.wait[i]||2000)*2); setTimeout(()=>start(i),H.wait[i]); } }); };
 const got=(i,f,m)=>{ if(!m) return; const key=f+"@"+i; let c=H.conns.get(key);
  if(m.t==="hello"){ if(!c||!c.open){ c=new RelayConn("r:"+key,x=>relaySeal(k,x).then(u=>H.mq[i]&&H.mq[i].pub(k.topic+"/p/"+f,u))); c.mi=i; H.conns.set(key,c); c.raw({t:"hi"}); c.fresh=true; } else c.raw({t:"hi"}); return; }
  if(!c||!c.open) return; c.seen=Date.now(); if(m.t==="bye"){ c.open=false; H.conns.delete(key); c.emit("close"); return; }
  if(c.fresh){ c.fresh=false; onConn(c); c.emit("open"); } if(m.t!=="up") c.emit("data",m);
  if(Date.now()-(c.pinged||0)>4000){ c.pinged=Date.now(); c.send({t:"ping"}); } }; // answered as messages arrive, so a DM tab in the background still replies
 RELAYS.forEach((_,i)=>start(i));
 H.iv=setInterval(()=>H.conns.forEach((c,key)=>{ if(Date.now()-c.seen>40000){ H.conns.delete(key); if(c.open){ c.open=false; c.emit("close"); } } }),10000);
}
function relayHostStop(){ if(!rlHost) return; const H=rlHost; rlHost=null; clearInterval(H.iv); H.conns.forEach(c=>c.close()); setTimeout(()=>H.mq.forEach(m=>m&&m.close()),300); }

// ----- player side: ask on every server, keep the first the DM answers on -----
async function relayJoin(code,onOpen,stillWanted){
 if(!relayOK()) return; const k=await relayKey(code), pid=uid()+uid(); let conn=null; const all=[];
 const drop=i=>all.forEach((m,j)=>{ if(m&&j!==i) m.close(); });
 RELAYS.forEach((url,i)=>{ let q=Promise.resolve(), n=0, iv=0; const hi=()=>relaySeal(k,{f:pid,m:{t:"hello"}}).then(u=>mq.pub(k.topic+"/h",u));
  const mq=all[i]=new Mq(url,k.topic+"/p/"+pid,u=>{ q=q.then(()=>relayOpen(k,u)).then(m=>{ if(!m) return;
    if(m.t==="hi"){ if(conn) return; clearInterval(iv); if(!stillWanted()) return drop(-1); conn=new RelayConn("host",x=>relaySeal(k,{f:pid,m:x}).then(z=>mq.pub(k.topic+"/h",z))); conn.on("fin",()=>mq.close()); drop(i); conn.raw({t:"up"}).then(()=>onOpen(conn)); return; }
    if(!conn) return; if(m.t==="bye"){ conn.open=false; conn.emit("close"); return; } conn.emit("data",m); }); },ok=>{ if(ok){ hi(); iv=setInterval(()=>{ if(conn||++n>6||!stillWanted()){ clearInterval(iv); if(!conn) mq.close(); } else hi(); },2000); } else { clearInterval(iv); if(conn&&all[i]===mq&&conn.open&&conn.mi===i){ conn.open=false; conn.emit("close"); } } }); mq.idx=i; });
 const mark=setInterval(()=>{ if(conn){ conn.mi=all.findIndex(m=>m&&!m.dead); if(!conn.open){ clearInterval(mark); setTimeout(()=>drop(-1),400); } } else if(all.every(m=>m.dead)) clearInterval(mark); },1000);
}
