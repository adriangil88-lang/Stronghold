// ===== PWA: modo sin conexión + actualización automática (GitHub Pages) =====
const PWA = { hadCtl:false, reg:null, ready:false, pending:false };
function pwaBar(id,html){ let el=document.getElementById(id); if (!el){ el=document.createElement('div'); el.id=id; document.body.appendChild(el); } el.innerHTML=html; el.hidden=false; return el; }
// ¿se puede recargar sin molestar? Sí si estás en el menú o la partida ha terminado. En plena partida solo se avisa (la partida se guarda sola).
function pwaIdle(){ try{ const app=document.getElementById('app'); if (!app||app.hidden) return true; const p=(typeof curPrompt==='function')?curPrompt():null; return !UI||!UI.game||!p||p.type==='over'; }catch(e){ return false; } }
function pwaApply(){ try{ if (typeof save==='function'&&UI&&UI.game) save(); }catch(e){} location.reload(); }
function pwaUpdateBar(){
  PWA.pending=true;
  if (pwaIdle()){ pwaOfflineChip('Actualizando a la versión nueva…'); setTimeout(()=>{ if (pwaIdle()) pwaApply(); else pwaUpdateBar(); },1200); return; }   // automático
  if (document.getElementById('updBar')&&!document.getElementById('updBar').hidden) return;
  const el=pwaBar('updBar','<span>Hay una versión nueva</span><button class="btn pri" id="updGo">Actualizar</button><button class="btn" id="updX" aria-label="Más tarde">✕</button>');
  document.getElementById('updGo').onclick=pwaApply;
  document.getElementById('updX').onclick=()=>{ el.hidden=true; }; }
// si había una actualización pendiente y llegas al menú o termina la partida, se aplica sola
setInterval(()=>{ if (PWA.pending&&pwaIdle()){ PWA.pending=false; pwaUpdateBar(); } },4000);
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
    addEventListener('pageshow',chk); addEventListener('focus',chk); addEventListener('online',chk); setInterval(chk,5*60*1000);   // escritorio: pestañas abiertas horas
    reg.addEventListener('updatefound',()=>{ const w=reg.installing; if (w) w.addEventListener('statechange',()=>{ if (w.state==='installed'&&navigator.serviceWorker.controller) pwaUpdateBar(); }); });
    navigator.serviceWorker.ready.then(r=>{ if (r.active) r.active.postMessage('prefetch'); });
  }).catch(()=>{});
  addEventListener('offline',()=>pwaOfflineChip('Sin conexión: puedes seguir jugando (la partida se guarda en este dispositivo)',4000));
  addEventListener('online',()=>{ const e=document.getElementById('offBar'); if (e) e.hidden=true; });
})();
