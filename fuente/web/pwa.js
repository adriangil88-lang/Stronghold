// ===== PWA: modo sin conexión + actualización automática (GitHub Pages) =====
const PWA = { hadCtl:false, reg:null, ready:false };
function pwaBar(id,html){ let el=document.getElementById(id); if (!el){ el=document.createElement('div'); el.id=id; document.body.appendChild(el); } el.innerHTML=html; el.hidden=false; return el; }
function pwaUpdateBar(){ if (document.getElementById('updBar')&&!document.getElementById('updBar').hidden) return;
  const el=pwaBar('updBar','<span>Hay una versión nueva</span><button class="btn pri" id="updGo">Actualizar</button><button class="btn" id="updX" aria-label="Más tarde">✕</button>');
  document.getElementById('updGo').onclick=()=>{ try{ if (typeof save==='function'&&UI&&UI.game) save(); }catch(e){} location.reload(); };
  document.getElementById('updX').onclick=()=>{ el.hidden=true; }; }
function pwaOfflineChip(t,ms){ const el=pwaBar('offBar',t); clearTimeout(PWA.t); if (ms) PWA.t=setTimeout(()=>{ el.hidden=true; },ms); }
(function(){
  const okProto=/^https?:$/.test(location.protocol); if (!('serviceWorker' in navigator)||!okProto) return;   // en vistas previas/artefactos no hay service worker: la app funciona igual
  PWA.hadCtl=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{ if (PWA.hadCtl) pwaUpdateBar(); PWA.hadCtl=true; });
  navigator.serviceWorker.addEventListener('message',e=>{ const m=e.data||{};
    if (m.type==='offline-progress') pwaOfflineChip(`Descargando para jugar sin conexión… ${m.done}/${m.total}`);
    else if (m.type==='offline-ready'){ PWA.ready=true; try{ localStorage.setItem('sh-offline',m.version); }catch(x){} pwaOfflineChip('✓ Instalación completa: ya puedes jugar sin conexión',5000); } });
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(reg=>{ PWA.reg=reg;
    const chk=()=>{ try{ reg.update(); }catch(e){} };
    document.addEventListener('visibilitychange',()=>{ if (document.visibilityState==='visible') chk(); });
    addEventListener('pageshow',chk); addEventListener('online',chk); setInterval(chk,30*60*1000);
    reg.addEventListener('updatefound',()=>{ const w=reg.installing; if (w) w.addEventListener('statechange',()=>{ if (w.state==='installed'&&navigator.serviceWorker.controller) pwaUpdateBar(); }); });
    navigator.serviceWorker.ready.then(r=>{ if (r.active) r.active.postMessage('prefetch'); });
  }).catch(()=>{});
  addEventListener('offline',()=>pwaOfflineChip('Sin conexión: puedes seguir jugando (la partida se guarda en este dispositivo)',4000));
  addEventListener('online',()=>{ const e=document.getElementById('offBar'); if (e) e.hidden=true; });
})();
