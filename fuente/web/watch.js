// ===== Cámara guiada en el turno de la IA, repetición del turno rival (½× / 1×) y deshacer con re-aleatorización =====
const WATCH = { speed: +(localStorage_get('sh-wspeed')||1)===0.5?0.5:1, cam: localStorage_get('sh-aicam')!=='0', run:null, ping:null };
(function(){ const st=document.createElement('style'); st.textContent=`
#aibar{position:absolute;left:8px;right:8px;top:8px;z-index:30;display:flex;gap:6px;align-items:center;flex-wrap:wrap;background:#1d2026ee;color:#f2eadb;border:1px solid #5b4a2a;border-radius:12px;padding:6px 8px;font-size:14px;pointer-events:auto}
#aibar[hidden]{display:none}#aibar .tx{flex:1 1 180px;min-width:0}#aibar button{background:#394150;color:#fff;border:0;border-radius:8px;padding:6px 10px;font-size:14px;min-height:34px}
#aibar button.on{background:#b8862b;color:#111}
#ping{position:absolute;width:90px;height:90px;margin:-45px 0 0 -45px;border:4px solid #ffd23f;border-radius:50%;pointer-events:none;z-index:25;box-shadow:0 0 18px #ffd23f;animation:pg 1s ease-out infinite}
#ping[hidden]{display:none}@keyframes pg{0%{transform:scale(.35);opacity:1}100%{transform:scale(1.25);opacity:0}}
#undop{position:fixed;inset:0;z-index:55;background:#000a;display:flex;align-items:flex-end;justify-content:center}
#undop[hidden]{display:none}#undop .box{background:#1f2228;color:#eee;border-radius:14px 14px 0 0;width:min(560px,100%);max-height:80vh;overflow:auto;padding:14px calc(14px + env(safe-area-inset-right,0px)) calc(14px + env(safe-area-inset-bottom,0px)) calc(14px + env(safe-area-inset-left,0px))}
#undop h3{margin:0 0 6px}#undop .it{display:flex;gap:8px;align-items:center;border-top:1px solid #333;padding:8px 0;font-size:14px}#undop .it .d{flex:1;min-width:0}
#undop .it button{background:#394150;color:#fff;border:0;border-radius:8px;padding:8px 10px;min-height:38px}#undop .rnd{color:#ffb347;font-size:12px;display:block}`; document.head.appendChild(st); })();
// ---------- posiciones del tablero ----------
function polyCenter(p){ let x=0,y=0; for (const q of p){ x+=q[0]; y+=q[1]; } return [x/p.length,y/p.length]; }
function locPoint(id){
  if (!id) return null; if (WALL_POLYS[id]) return polyCenter(WALL_POLYS[id]); if (AREAS[id]) return AREAS[id].cluster; if (TOWERS[id]) return TOWERS[id].pos;
  if (id==='courtyard') return COURTYARD.pos; if (BUILDINGS[id]) { const r=BUILDINGS[id].rect; return [r[0]+r[2]/2,r[1]+r[3]/2]; }
  if (HERO_ORDERS && HERO_ORDERS[id] && HERO_TILE_POS[id]) return [HERO_TILE_POS[id][0],HERO_TILE_POS[id][1]];
  return null; }
function machinePoint(G,id){ const m=G.machines[id]; return m?locPoint(m.loc):null; }
// Dónde actúa la IA con esta respuesta: devuelve puntos del tablero y un texto
function focusOf(G,p,r){
  const pts=[]; const add=x=>{ const q=Array.isArray(x)&&typeof x[0]==='number'?x:locPoint(x); if (q) pts.push(q); };
  if (!r) return pts;
  switch(p.type){
    case 'defTurn':
      if (r.kind==='move'){ if (r.hero){ add(heroLoc(G,r.hero)); add(r.to); } else { add(r.from); add(r.to); } }
      else if (r.kind==='swap'){ add(r.from); add(r.to); }
      else if (r.kind==='invest'){ const b=DACTIONS[r.action]&&DACTIONS[r.action].b; add(b); if (r.target && !(Array.isArray(r.target))) add(r.target); }
      else if (r.kind==='hero'){ add(heroLoc(G,r.hero)); if (r.from) add(r.from); if (r.target) add(r.target); }
      else if (r.kind==='plan'){ if (r.target) add(r.target); else add('courtyard'); }
      break;
    case 'card': if (r.use){ const t=Array.isArray(r.target)?r.target:[r.target]; for (const x of t) { add(x); if (!locPoint(x) && G.machines && G.machines[x]) add(machinePoint(G,x)); } } break;
    case 'maneuverMove': if (r.kind==='move'){ add(r.from==='supply'?null:r.from); add(r.to); } break;
    case 'orders': if (r.place) for (const w of Object.keys(r.place)) add(w); break;
    case 'machineTarget': case 'poleTarget': case 'cannonTarget': add(r.target); break;
    case 'chooseTower': add(r.tower); break; case 'chooseArea': add(r.area); break;
    case 'volley': if (r.assign) for (const k in r.assign) add(r.assign[k]); break;
    case 'sabComplete': add(r.target); break;
    case 'detonate': add(p.wall); break;
    case 'callTroll': add(r.from); break;
  }
  return pts;
}
// ---------- cámara ----------
function camFocus(pts, ms){
  if (!pts.length) return; let x=0,y=0; for (const q of pts){ x+=q[0]; y+=q[1]; } x/=pts.length; y/=pts.length;
  let span=0; for (const q of pts) span=Math.max(span,Math.hypot(q[0]-x,q[1]-y)*2);
  if (V3.on && V3.ready){ const c=V3.cam; const to={t:v3w(x,y,0),d:Math.min(60,Math.max(26,span*0.012+24)),th:c.theta,ph:Math.max(0.6,Math.min(1.0,c.phi))};
    V3.anim={from:{t:c.target.clone(),d:c.dist,th:c.theta,ph:c.phi},to,t0:performance.now(),dur:ms||700}; }
  else { animVB(x,y,Math.max(1500,span*2.4),ms||700); }
}
function animVB(cx,cy,w,ms){ const el=$('#mapwrap'); const ar=el.clientHeight/Math.max(1,el.clientWidth); const h=w*ar; const a=UI.vb.slice(), b=[cx-w/2,cy-h/2,w,h]; const t0=performance.now(); cancelAnimationFrame(UI._vbAnim);
  const step=t=>{ let k=Math.min(1,(t-t0)/ms); k=k<0.5?2*k*k:1-Math.pow(-2*k+2,2)/2; UI.vb=a.map((v,i)=>v+(b[i]-v)*k); clampVB(); applyVB(); if (k<1) UI._vbAnim=requestAnimationFrame(step); }; UI._vbAnim=requestAnimationFrame(step); }
function boardToScreen(x,y){ const wrap=$('#mapwrap').getBoundingClientRect();
  if (V3.on && V3.ready){ const v=v3w(x,y,0.3).project(V3.camera); const r=V3.canvas.getBoundingClientRect(); return [r.left-wrap.left+(v.x+1)/2*r.width, r.top-wrap.top+(1-v.y)/2*r.height]; }
  const svg=$('#map').getBoundingClientRect(); const [vx,vy,w,h]=UI.vb; const s=Math.max(w/svg.width,h/svg.height); const ox=vx+(w-svg.width*s)/2, oy=vy+(h-svg.height*s)/2;
  return [svg.left-wrap.left+(x-ox)/s, svg.top-wrap.top+(y-oy)/s]; }
function showPing(pts,ms){ let el=$('#ping'); if (!el){ el=document.createElement('div'); el.id='ping'; $('#mapwrap').appendChild(el); } clearTimeout(WATCH.pingT);
  if (!pts.length){ el.hidden=true; return; } el.hidden=false; WATCH.pingPts=pts; const place=()=>{ if (el.hidden) return; const q=pts[pts.length-1]; const [sx,sy]=boardToScreen(q[0],q[1]); el.style.left=sx+'px'; el.style.top=sy+'px'; WATCH.pingRaf=requestAnimationFrame(place); };
  cancelAnimationFrame(WATCH.pingRaf); place(); WATCH.pingT=setTimeout(()=>{ el.hidden=true; cancelAnimationFrame(WATCH.pingRaf); }, ms||1500); }
function newLogLines(G,since){ const i=since?G.log.lastIndexOf(since):-1; return (i>=0?G.log.slice(i+1):G.log.slice(-3)).map(l=>l.txt); }
// ---------- barra de seguimiento de la IA ----------
function aiBar(text, replay){ let el=$('#aibar'); if (!el){ el=document.createElement('div'); el.id='aibar'; $('#mapwrap').appendChild(el);
    el.addEventListener('click',e=>{ const b=e.target.closest('[data-w]'); if (!b) return; const a=b.dataset.w;
      if (a==='h'||a==='1'){ WATCH.speed=a==='h'?0.5:1; localStorage_set('sh-wspeed',String(WATCH.speed)); aiBarSync(); }
      else if (a==='cam'){ WATCH.cam=!WATCH.cam; localStorage_set('sh-aicam',WATCH.cam?'1':'0'); aiBarSync(); }
      else if (a==='pause'){ if (WATCH.run) watchPause(); } else if (a==='skip'){ watchStop(true); } else if (a==='stop'){ watchStop(false); } }); }
  el.hidden=false; el.dataset.replay=replay?'1':''; el.innerHTML=`<span class="tx" id="aitx"></span>
    <button data-w="h" aria-label="Velocidad media">½×</button><button data-w="1" aria-label="Velocidad normal">1×</button>
    ${replay?`<button data-w="pause" id="wpause">⏸</button><button data-w="skip" aria-label="Saltar al final">⏭</button><button data-w="stop" aria-label="Cerrar repetición">✕</button>`:`<button data-w="cam" id="wcam">🎥</button>`}`;
  $('#aitx').textContent=text||''; aiBarSync(); }
function aiBarSync(){ const el=$('#aibar'); if (!el) return; el.querySelector('[data-w=h]').classList.toggle('on',WATCH.speed===0.5); el.querySelector('[data-w="1"]').classList.toggle('on',WATCH.speed===1);
  const c=$('#wcam'); if (c){ c.classList.toggle('on',WATCH.cam); c.title=WATCH.cam?'La cámara sigue a la IA':'Cámara libre'; } }
function aiBarHide(){ const el=$('#aibar'); if (el&&!WATCH.run) el.hidden=true; const p=$('#ping'); if (p) p.hidden=true; }
// retardo de la IA: ½× duplica los tiempos
function aiDelay(base){ return base*(UI.speed>=3?1/3:1)/(WATCH.speed===0.5?0.5:1); }
// Paso de la IA con guía visual: enfoca, espera, ejecuta y cuenta lo que ocurrió
function aiGuidedStep(){
  const g=UI.game; const p=g.prompt; const r=AI.respond(g.G,p); const pts=focusOf(g.G,p,r); const seen=g.G.log[g.G.log.length-1];
  const apply=()=>{ if (UI.replay||UI.game!==g) return; const T=uxTrailPre(g,p,r); const err=g.respond(r); if (err) console.warn('AI error',err,r,p); else uxTrailPost(T,g);
    const lines=newLogLines(g.G,seen); if (lines.length && pts.length) aiBar('IA · '+lines.slice(-2).join(' · ')); else if (!pts.length) aiBarHide(); save(); render(); schedule(); };
  if (!pts.length || UI.speed>=3 || (!WATCH.cam && WATCH.speed===1)){ apply(); return; }
  if (WATCH.cam) camFocus(pts, aiDelay(650)); showPing(pts, aiDelay(1500));
  aiBar('La IA mueve… '+(p.type==='defTurn'?'(Defensor)':'(Invasor)'));
  UI.aiTimer=setTimeout(apply, aiDelay(900));
}
// ---------- repetición del turno del rival ----------
function ownerTrace(g){
  // reconstruye quién respondió a cada paso, el tipo de prompt y el texto que dejó en el registro
  const sb=Game.replay(g.seed,[],[]); const out=[]; const apRs=n=>{ for (const x of g.reseeds) if (x.n===n) sb.G.rs=(sb.G.rs^x.salt)|0; };
  for (let i=0;i<g.responses.length;i++){ apRs(i); const p=sb.prompt; const last=sb.G.log[sb.G.log.length-1]; const rs0=sb.G.rs; sb.respond(g.responses[i]);
    out.push({who:p.player,type:p.type,txt:newLogLines(sb.G,last).slice(-2).join(' · '),rnd:sb.G.rs!==rs0}); }
  return out;
}
const INIT_TYPES=new Set(['card','briefing','resources','maneuverChoice','maneuverMove','orders','defTurn','sabComplete','setupCards','pickObjectives','pickPlans','planWindow']);
function rivalRange(){
  const g=UI.game; if (!g||UI.mode==='ON') return null; const cur=curPrompt(); if (!cur||cur.type==='over'||!UI.human[cur.player]) return null;
  const tr=ownerTrace(g); let i=tr.length-1; while (i>=0 && tr[i].who===cur.player) i--; if (i<0) return null;
  const e=i; let s=i; while (s>=0 && !(tr[s].who===cur.player && INIT_TYPES.has(tr[s].type))) s--; s++;
  if (s>e) return null; return {s,e,tr};
}
function watchStart(){
  const R=rivalRange(); if (!R){ toast('Todavía no hay una jugada del rival para repetir.'); return; }
  const g=UI.game; const sb=Game.replay(g.seed,g.responses.slice(0,R.s),g.reseeds.filter(x=>x.n<=R.s));
  WATCH.run={real:g, sb, i:R.s, s:R.s, e:R.e, paused:false, vb:UI.vb.slice(), cam:V3.on&&V3.ready?{t:V3.cam.target.clone(),d:V3.cam.dist,th:V3.cam.theta,ph:V3.cam.phi}:null, tr:R.tr};
  UI.replay=true; UI.game=sb; UX.prev=null; UI.sel=null; $('#menu').hidden=true; render(); aiBar('Repetición del turno del rival',true); watchStep();
}
function watchStep(){ const W=WATCH.run; if (!W) return; if (W.paused) return; clearTimeout(W.t);
  if (W.i>W.e){ W.t=setTimeout(()=>watchStop(false), aiDelay(900)); return; }
  const g=W.sb, r=W.real.responses[W.i]; const p=g.prompt; const pts=focusOf(g.G,p,r); const seen=g.G.log[g.G.log.length-1];
  if (W.i>W.s) for (const x of W.real.reseeds) if (x.n===W.i) g.G.rs=(g.G.rs^x.salt)|0;
  if (pts.length){ camFocus(pts, aiDelay(650)); showPing(pts, aiDelay(1500)); }
  W.t=setTimeout(()=>{ if (!WATCH.run) return; g.respond(r); W.i++; const L=newLogLines(g.G,seen); render(); const tx=$('#aitx'); if (tx) tx.textContent='Repetición · '+(L.slice(-2).join(' · ')||'…'); W.t=setTimeout(watchStep, aiDelay(pts.length?650:150)); }, pts.length?aiDelay(900):aiDelay(120));
}
function watchPause(){ const W=WATCH.run; if (!W) return; W.paused=!W.paused; const b=$('#wpause'); if (b) b.textContent=W.paused?'▶':'⏸'; if (!W.paused) watchStep(); }
function watchStop(skip){ const W=WATCH.run; if (!W) return; clearTimeout(W.t); cancelAnimationFrame(WATCH.pingRaf);
  WATCH.run=null; UI.replay=false; UI.game=W.real; UX.prev=null; const p=$('#ping'); if (p) p.hidden=true; const b=$('#aibar'); if (b) b.hidden=true;
  if (W.cam&&V3.on&&V3.ready){ V3.anim={from:{t:V3.cam.target.clone(),d:V3.cam.dist,th:V3.cam.theta,ph:V3.cam.phi},to:{t:W.cam.t,d:W.cam.d,th:W.cam.th,ph:W.cam.ph},t0:performance.now(),dur:600}; } else { UI.vb=W.vb; applyVB(); }
  render(); schedule(); }
// ---------- deshacer dentro de tu turno ----------
function undoPoints(){
  const g=UI.game; if (!g||UI.mode==='ON') return []; const cur=curPrompt(); if (!cur||cur.type==='over') return [];
  const tr=ownerTrace(g); let s=tr.length; while (s>0 && tr[s-1].who===cur.player && UI.human[tr[s-1].who]) s--;
  const pts=[]; for (let n=s;n<tr.length;n++) pts.push({n, desc:tr[n].txt||promptLabel({type:tr[n].type}), rnd:tr.slice(n).some(x=>x.rnd)});
  return pts;
}
function undoOpen(){
  const pts=undoPoints(); if (!pts.length){ toast('No hay nada que deshacer en tu turno.'); return; }
  let el=$('#undop'); if (!el){ el=document.createElement('div'); el.id='undop'; document.body.appendChild(el);
    el.addEventListener('click',e=>{ if (e.target===el||e.target.closest('[data-u=close]')){ el.hidden=true; return; } const b=e.target.closest('[data-u]'); if (b&&b.dataset.u!=='close') undoTo(+b.dataset.u); }); }
  el.hidden=false;
  el.innerHTML=`<div class="box"><h3>Deshacer en este turno</h3><p style="margin:0 0 6px;font-size:13px;color:#aab">Vuelve a cualquier punto de tu turno. No se puede volver atrás más allá de lo que hizo el rival. Si lo que deshaces incluye azar (robos, tiradas de máquinas…), al repetirlo el resultado puede ser distinto.</p>
    ${pts.slice().reverse().map(q=>`<div class="it"><div class="d">${esc(q.desc||'Decisión')}${q.rnd?'<span class="rnd">⚠ Incluye azar: se volverá a sortear</span>':''}</div><button data-u="${q.n}">Deshacer hasta aquí</button></div>`).join('')}
    <div class="it"><button data-u="close" style="margin-left:auto">Cancelar</button></div></div>`;
}
function undoTo(n){ const g=UI.game; if (!g) return; $('#undop').hidden=true; const salt=((Math.random()*0x7fffffff)^Date.now())|0;
  UI.game=g.undoTo(n,salt); UX.prev=null; UI.sel=null; save(); render(); schedule(); toast('Turno deshecho. Si había azar, se ha vuelto a sortear.'); }

function watchInitUI(){ document.querySelectorAll('[data-act=speed]').forEach(x=>x.classList.toggle('on',+x.dataset.s!==3&&+x.dataset.s===WATCH.speed)); document.querySelectorAll('[data-act=aicam]').forEach(x=>x.classList.toggle('on',WATCH.cam)); }
