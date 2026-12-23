// ===== Partida directa entre dos navegadores (WebRTC), sin servidor de partida =====
// Los dos dispositivos intercambian una sola vez un código de conexión (copiar y pegar o compartir) y después
// juegan en tiempo real por un canal de datos directo. El motor es determinista: solo viajan las respuestas.
// (Solo se usa un servidor STUN público, que únicamente sirve para que cada navegador descubra su dirección;
//  ninguna jugada pasa por él.)
const RTC = { pc:null, dc:null, role:null, side:null, resume:null, seed:null };
const RTC_CFG = { iceServers:[{urls:'stun:stun.l.google.com:19302'}] };
const rtcB64 = u8=>{ let s=''; for (let i=0;i<u8.length;i+=8192) s+=String.fromCharCode.apply(null,u8.subarray(i,i+8192)); return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); };
const rtcUnB64 = t=>{ t=t.replace(/-/g,'+').replace(/_/g,'/'); while (t.length%4) t+='='; const s=atob(t); const u=new Uint8Array(s.length); for (let i=0;i<s.length;i++) u[i]=s.charCodeAt(i); return u; };
async function rtcStream(kind, data){ const S=kind==='z'?CompressionStream:DecompressionStream; const t=new S('deflate-raw'); const w=t.writable.getWriter(); w.write(data); w.close(); return new Uint8Array(await new Response(t.readable).arrayBuffer()); }
async function rtcPack(desc){
  const j=new TextEncoder().encode(JSON.stringify({t:desc.type,s:desc.sdp}));
  try { if (typeof CompressionStream!=='undefined') return 'Z1.'+rtcB64(await rtcStream('z',j)); } catch(e){}
  return 'S1.'+rtcB64(j);
}
async function rtcUnpack(code){
  code=String(code||'').trim().replace(/\s+/g,''); const i=code.indexOf('.'); if (i<0) throw new Error('code'); const tag=code.slice(0,i); const bin=rtcUnB64(code.slice(i+1)); let u8;
  if (tag==='Z1') u8=await rtcStream('d',bin); else if (tag==='S1') u8=bin; else throw new Error('code');
  const o=JSON.parse(new TextDecoder().decode(u8)); if (!o.t||!o.s) throw new Error('code'); return {type:o.t,sdp:o.s};
}
const rtcIce = (pc,ms)=>new Promise(res=>{ if (pc.iceGatheringState==='complete') return res(); const t=setTimeout(res,ms); pc.addEventListener('icegatheringstatechange',()=>{ if (pc.iceGatheringState==='complete'){ clearTimeout(t); res(); } }); });
function rtcClose(){ try { if (RTC.dc) RTC.dc.close(); } catch(e){} try { if (RTC.pc) RTC.pc.close(); } catch(e){} RTC.pc=null; RTC.dc=null; }
function rtcSend(o){ try { if (RTC.dc && RTC.dc.readyState==='open'){ RTC.dc.send(JSON.stringify(o)); return true; } } catch(e){} return false; }
function rtcWire(dc){
  RTC.dc=dc;
  dc.onopen=()=>{ if (RTC.role==='host'){ const seed=RTC.resume?RTC.resume.seed:((Date.now()^(Math.random()*1e9))&0x7fffffff); const rs=RTC.resume?RTC.resume.responses.slice():[];
      rtcSend({t:'hello',seed,hostSide:RTC.side,responses:rs}); rtcEnter(RTC.side,seed,rs,RTC.resume&&RTC.resume.id); } };
  dc.onmessage=e=>{ let m; try { m=JSON.parse(e.data); } catch(_){ return; } rtcMsg(m); };
  dc.onclose=()=>rtcLost();
}
function rtcLost(){ if (!ON.rtc||!RTC.pc) return; ON.rtcDown=true; toast('Se perdió la conexión directa. La partida queda guardada: reconecta desde la pantalla de inicio.'); onlineStatus(); }
function rtcMsg(m){
  if (m.t==='hello' && RTC.role==='guest'){ rtcEnter(m.hostSide==='I'?'D':'I', m.seed, (m.responses||[]).slice(), RTC.resume&&RTC.resume.id); }
  else if (m.t==='state' && ON.rtc && UI.mode==='ON'){ onlineRemote(Object.assign({},ON.doc,{responses:m.responses||[]})); }
  else if (m.t==='resign' && ON.rtc){ ON.doc=Object.assign({},ON.doc,{status:'over',resigned:m.side,winner:ON.side}); onlineStatus(); toast('Tu rival ha abandonado: ganas.'); }
}
function rtcEnter(side, seed, responses, slot){
  const dlg=$('#rtc'); if (dlg) dlg.hidden=true;
  ON.rtc=true; ON.rtcDown=false; ON.id='rtc'; ON.side=side; ON.names['rtc-me']='Tú'; ON.names['rtc-peer']='Tu rival';
  ON.doc={status:'playing',seed,sideI:side==='I'?'rtc-me':'rtc-peer',sideD:side==='D'?'rtc-me':'rtc-peer',responses:responses.slice()};
  startGame('ON', seed, responses.slice(), null, [], slot||null);
  toast('Conectados en directo. Eres '+(side==='I'?'el Invasor':'el Defensor')+'.');
}
async function rtcHost(side, resume){ rtcClose(); RTC.role='host'; RTC.side=side; RTC.resume=resume||null; const pc=new RTCPeerConnection(RTC_CFG); RTC.pc=pc; rtcWire(pc.createDataChannel('game'));
  pc.onconnectionstatechange=()=>{ if (['failed','closed'].includes(pc.connectionState)) rtcLost(); };
  await pc.setLocalDescription(await pc.createOffer()); await rtcIce(pc,4500); return rtcPack(pc.localDescription); }
async function rtcAnswer(code){ await RTC.pc.setRemoteDescription(await rtcUnpack(code)); }
async function rtcJoin(code, resume){ rtcClose(); RTC.role='guest'; RTC.resume=resume||null; const pc=new RTCPeerConnection(RTC_CFG); RTC.pc=pc; pc.ondatachannel=e=>rtcWire(e.channel);
  pc.onconnectionstatechange=()=>{ if (['failed','closed'].includes(pc.connectionState)) rtcLost(); };
  await pc.setRemoteDescription(await rtcUnpack(code)); await pc.setLocalDescription(await pc.createAnswer()); await rtcIce(pc,4500); return rtcPack(pc.localDescription); }

// ---------- ventana de conexión ----------
function rtcCopy(id){ const t=$('#'+id); if (!t) return; t.select(); try { navigator.clipboard.writeText(t.value).then(()=>toast('Código copiado.'),()=>{ document.execCommand('copy'); toast('Código copiado.'); }); } catch(e){ try { document.execCommand('copy'); toast('Código copiado.'); } catch(_){} } }
function rtcShare(id){ const t=$('#'+id); if (t && navigator.share) navigator.share({text:t.value}).catch(()=>{}); else rtcCopy(id); }
function rtcOpen(opts){
  opts=opts||{}; if (typeof RTCPeerConnection==='undefined'){ toast('Este navegador no permite conexiones directas (WebRTC).'); return; }
  let el=$('#rtc'); if (!el){ el=document.createElement('div'); el.id='rtc'; el.className='ovl'; document.body.appendChild(el); el.addEventListener('click',rtcClick); }
  el.hidden=false; RTC.resume=opts.resume||null; rtcView('start');
}
function rtcView(v, data){
  const el=$('#rtc'); const R=RTC.resume; const head=`<div class="row" style="justify-content:space-between"><h2>Partida directa</h2><button class="btn" data-r="close">Cerrar</button></div>`;
  const note='<p class="small">Conexión directa entre los dos dispositivos, sin servidor de partida. Solo hace falta pasar un código una vez (por mensaje, correo, AirDrop…); después se juega en tiempo real. Ambos tenéis que tener el juego abierto.</p>';
  let b='';
  if (v==='start'){
    b=`${note}${R?`<p class="small"><b>Reconectar partida guardada.</b> Quien pulse «Crear» conserva su bando y su historial; el otro pulsa «Unirme» y recibe la partida.</p>`:''}
      <div class="row wrap">${R?`<button class="btn pri" data-r="host" data-s="${R.side||'I'}">Crear · conservo mi bando</button>`:`<button class="btn pri" data-r="host" data-s="I">Crear · seré el Invasor</button><button class="btn pri" data-r="host" data-s="D">Crear · seré el Defensor</button>`}<button class="btn" data-r="join">Unirme con un código</button></div>`;
  } else if (v==='hostWait'){
    b=`<p class="small"><b>Paso 1.</b> Envía este código a tu rival.</p><textarea id="rtcOffer" readonly rows="4">${data||'Preparando…'}</textarea>
      <div class="row"><button class="btn" data-r="copy" data-t="rtcOffer">Copiar</button><button class="btn" data-r="share" data-t="rtcOffer">Compartir</button></div>
      <p class="small"><b>Paso 2.</b> Cuando tu rival te devuelva su código de respuesta, pégalo aquí.</p><textarea id="rtcAns" rows="3" placeholder="Pega aquí el código de respuesta"></textarea>
      <div class="row"><button class="btn pri" data-r="connect">Conectar</button></div><p class="small" id="rtcMsg"></p>`;
  } else if (v==='join'){
    b=`<p class="small"><b>Paso 1.</b> Pega el código que te ha enviado el anfitrión.</p><textarea id="rtcIn" rows="4" placeholder="Pega aquí el código del anfitrión"></textarea>
      <div class="row"><button class="btn pri" data-r="gen">Generar mi respuesta</button></div>
      <div id="rtcOut" hidden><p class="small"><b>Paso 2.</b> Envía este código de vuelta al anfitrión. Cuando lo pegue, la partida empieza sola.</p><textarea id="rtcAns2" readonly rows="4"></textarea>
      <div class="row"><button class="btn" data-r="copy" data-t="rtcAns2">Copiar</button><button class="btn" data-r="share" data-t="rtcAns2">Compartir</button></div></div><p class="small" id="rtcMsg"></p>`;
  }
  el.innerHTML=`<div class="rulesbox lobbybox">${head}${b}</div>`;
}
async function rtcClick(e){
  const x=e.target.closest('[data-r]'); if (!x) return; const a=x.dataset.r; const msg=t=>{ const m=$('#rtcMsg'); if (m) m.textContent=t; };
  if (a==='close'){ $('#rtc').hidden=true; if (!ON.rtc) rtcClose(); return; }
  if (a==='copy'){ rtcCopy(x.dataset.t); return; } if (a==='share'){ rtcShare(x.dataset.t); return; }
  if (a==='join'){ rtcView('join'); return; }
  if (a==='host'){ rtcView('hostWait'); try { const code=await rtcHost(x.dataset.s, RTC.resume); const t=$('#rtcOffer'); if (t) t.value=code; } catch(err){ msg('No se pudo crear la conexión: '+(err.message||err)); } return; }
  if (a==='connect'){ const v=($('#rtcAns')||{}).value; if (!v||!v.trim()){ msg('Pega primero el código de respuesta.'); return; } try { msg('Conectando…'); await rtcAnswer(v); setTimeout(()=>{ if (!ON.rtc||ON.rtcDown) msg('Aún sin conexión. Si no arranca en unos segundos, comprobad que ambos tenéis el juego abierto y probad de nuevo.'); },9000); } catch(err){ msg('El código no es válido.'); } return; }
  if (a==='gen'){ const v=($('#rtcIn')||{}).value; if (!v||!v.trim()){ msg('Pega primero el código del anfitrión.'); return; } msg('Generando…'); try { const code=await rtcJoin(v, RTC.resume); $('#rtcOut').hidden=false; $('#rtcAns2').value=code; msg('Esperando a que el anfitrión pegue tu código…'); } catch(err){ msg('El código no es válido.'); } return; }
}
