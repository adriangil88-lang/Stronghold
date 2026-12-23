// ===== UX: ocultar fichas, confirmar acciones, rastro del rival, doble toque, deslizamiento de fichas,
//        partidas guardadas, interfaz adaptativa (móvil / iPad / PC, vertical y horizontal) =====
const UX = { confirm: localStorage_get('sh-confirm')==='1', trailOn: localStorage_get('sh-trail')!=='0', noPieces:false,
  uiMode: localStorage_get('sh-ui')||'auto', tr:{I:[],D:[]}, lastInit:null, prev:null, zoomT:0, tapZ:{z:null,t:0}, tapC:{k:null,t:0}, actBtns:[], delT:{} };

(function(){ const st=document.createElement('style'); st.textContent=`
body.nopieces #dyn use,body.nopieces #dyn .disc,body.nopieces #dyn .badge,body.nopieces #dyn .wbadge,body.nopieces #dyn .maraud{display:none!important}
.mapctl button.on{background:#b8862b;color:#111}
#cfm,#bks{position:fixed;inset:0;z-index:58;background:#000b;display:flex;align-items:center;justify-content:center;padding:max(14px,env(safe-area-inset-top,0px)) max(14px,env(safe-area-inset-right,0px)) max(14px,env(safe-area-inset-bottom,0px)) max(14px,env(safe-area-inset-left,0px))}
#cfm[hidden],#bks[hidden]{display:none!important}
#cfm .box,#bks .box{background:var(--parch);color:var(--ink);border-radius:16px;width:min(480px,100%);max-height:86vh;overflow:auto;padding:16px 18px;box-shadow:0 20px 60px #000;border-top:6px solid var(--gold)}
#cfm h3,#bks h3{margin:0 0 6px;font-family:var(--f-disp);font-size:24px;line-height:1.1}
#cfm .sum{margin:6px 0;font-size:15px}#cfm .sum li{margin:2px 0}#cfm .res{font-size:13px;color:#5b4a35;font-style:italic;margin-top:6px}
#cfm .row{display:flex;gap:10px;margin-top:14px}#cfm .row button{flex:1;min-height:46px;font-size:16px}
#bks .hd{display:flex;justify-content:space-between;align-items:center;gap:8px}#bks .x{background:none;border:0;font-size:28px;line-height:1;cursor:pointer;color:var(--ink);min-width:44px;min-height:44px}
#bks .grp{margin:10px 0 2px;font-weight:700;font-size:13px;text-transform:uppercase;letter-spacing:.05em;color:#6b5a44}
#bks .it{display:flex;align-items:center;gap:10px;padding:6px 0;border-bottom:1px solid #0002;font-size:17px}#bks .it img{width:38px;height:38px}#bks .it b{min-width:34px}
#bks .more{margin-top:10px;font-size:14px;display:flex;flex-direction:column;gap:3px}
#trbar{position:absolute;left:10px;bottom:58px;z-index:20;max-width:min(360px,calc(100% - 90px));background:#1d2026ee;color:#f2eadb;border:1px solid #5b4a2a;border-radius:12px;font-size:13px;overflow:hidden}
#trbar .h{display:flex;align-items:center;gap:6px;padding:6px 8px;cursor:pointer;min-height:34px}#trbar .h b{flex:1}
#trbar .h button{background:none;border:0;color:#f2eadb;font-size:16px;min-width:30px;min-height:30px;cursor:pointer}
#trbar .l{padding:0 10px 8px;display:none}#trbar.open .l{display:block}#trbar .l div{margin:2px 0}
#trbar .n{display:inline-block;min-width:18px;height:18px;border-radius:9px;text-align:center;line-height:18px;font-size:12px;font-weight:700;color:#111;margin-right:5px}
#trbar .n.I{background:#ff7a5c}#trbar .n.D{background:#5fe39a}
#trail .trl{stroke-width:28;stroke-linecap:round;stroke-dasharray:64 44;opacity:.9;animation:trd 1.2s linear infinite}
#trail .trf{fill:none;stroke-width:16;stroke-dasharray:30 20;opacity:.9}
#trail .trt{fill:none;stroke-width:22;animation:trp 1.6s ease-in-out infinite;filter:drop-shadow(0 0 10px currentColor)}
#trail .trh{opacity:.95}
#trail .trn circle{stroke:#111;stroke-width:8}#trail .trn text{font:700 62px sans-serif;fill:#111;text-anchor:middle}
@keyframes trd{to{stroke-dashoffset:-108}}@keyframes trp{0%,100%{opacity:.55}50%{opacity:1}}
@media (prefers-reduced-motion:reduce){#trail .trl,#trail .trt{animation:none}}
.v3l.trN{background:#ffd23f;color:#111;border-radius:50%;min-width:22px;height:22px;text-align:center;font-weight:700;padding:0 4px}
/* partidas guardadas */
#saves{margin:0 0 14px}#saves .lbl{margin:0 0 6px;color:var(--muted);font-weight:700;text-transform:uppercase;font-size:12px;letter-spacing:.06em}
.srow{display:flex;align-items:center;gap:8px;background:var(--stone2);border:1px solid var(--line);border-radius:12px;padding:8px 10px;margin:0 0 6px}
.srow>div{flex:1;min-width:0}.srow b{display:block}.srow small{color:var(--muted)}
.srow .btn{min-height:42px}.srow .del{min-width:44px}.srow .del.arm{background:var(--blood-d);color:#fff}
/* desplegable de acciones (móvil horizontal) */
#actbar{display:none}
body.phoneland #actbar{display:flex;position:absolute;left:8px;top:8px;z-index:26;gap:6px;align-items:center;max-width:calc(100% - 70px);background:#1d2026ee;border:1px solid #5b4a2a;border-radius:12px;padding:4px 6px}
#actbar select{background:#394150;color:#fff;border:0;border-radius:8px;padding:6px 8px;font-size:15px;min-height:38px;max-width:46vw}
#actbar .cap{font-size:12px;color:#f2eadb;max-width:30vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#actbar button{background:#394150;color:#fff;border:0;border-radius:8px;min-width:40px;min-height:38px;font-size:16px}
body.phoneland #top{padding-top:3px;padding-bottom:3px;gap:6px}
body.phoneland #top .brand,body.phoneland #top .st .ph,body.phoneland #top .res .hide-s{display:none}
body.phoneland #top .tb{padding:3px 8px;min-height:32px}
body.phoneland #main{grid-template-columns:1fr!important;grid-template-rows:1fr!important}
body.phoneland #side{position:fixed;right:0;top:calc(40px + env(safe-area-inset-top,0px));bottom:0;width:min(440px,62vw);z-index:35;transform:translateX(102%);transition:transform .22s;border-left:1px solid var(--line);border-top:0;overflow:auto;box-shadow:-10px 0 30px #000a}
body.phoneland.drawer #side{transform:none}
#drawerx{display:none}body.phoneland #drawerx{display:block;position:sticky;top:0;z-index:2;width:100%;margin:0;border-radius:0;min-height:40px;background:#394150;color:#fff;border:0;font-weight:700}
body.phoneland #prompt{max-height:none;overflow:visible}body.phoneland #tabbody{overflow:visible}
body.phoneland .mapctl button{min-width:34px;height:34px}
body.phoneland #trbar{bottom:50px}
body.phoneland #aibar{left:auto;right:8px;top:auto;bottom:8px;max-width:60%}
body.tabport #main{grid-template-columns:1fr;grid-template-rows:minmax(320px,56%) 1fr}
body.tabport #side{border-left:0;border-top:1px solid var(--line);overflow:auto}
body.tabport #prompt{max-height:none;overflow:visible}body.tabport #tabbody{overflow:visible}
body.tabport #top{padding-top:10px;padding-bottom:10px}body.tabport .st .ph{max-width:60vw}
body.tablet #main{grid-template-columns:1fr minmax(320px,380px)}
body.tablet.tabport #main{grid-template-columns:1fr}
body.touch .tb,body.touch .chip,body.touch .btn{min-height:44px}
body.touch .mapctl button,body.touch .mapctl select{min-height:38px;min-width:38px;height:38px}
body.touch button,body.touch .mc,body.touch .objc{touch-action:manipulation}
body.desktop{--wide:1}
@media (min-width:1500px){body.desktop #main{grid-template-columns:1fr minmax(420px,480px)}}
#menu{max-height:calc(100vh - 70px);overflow:auto}
#menu .sub{color:var(--muted);font-size:12px;margin:4px 0 0}
`; document.head.appendChild(st); })();

// =============== utilidades ===============
function uxViewer(){ if (UI.mode==='HS') return UI.viewer; if (UI.mode==='ON') return ON.side; if (UI.mode==='I') return 'I'; if (UI.mode==='D') return 'D'; return null; }
const uxOther = s=>s==='I'?'D':'I';
function uxSetBtn(sel,on){ document.querySelectorAll(sel).forEach(x=>x.classList.toggle('on',!!on)); }
function uxLoc(x){ try { return Array.isArray(x)?x.map(uxLoc).join(', '):(typeof x==='string'?LOCNAME(x):String(x)); } catch(e){ return String(x); } }

// =============== 1. ocultar / mostrar fichas ===============
function piecesToggle(silent){
  UX.noPieces=!UX.noPieces; document.body.classList.toggle('nopieces',UX.noPieces); uxSetBtn('#pcbtn',UX.noPieces);
  const b=$('#pcbtn'); if (b){ b.textContent=UX.noPieces?'🚫':'👁'; b.title=UX.noPieces?'Mostrar las fichas':'Ocultar las fichas'; }
  UX.prev=null; if (UI.game) renderMap();
  if (!silent) toast(UX.noPieces?'Mapa sin fichas. Vuelve a pulsar el botón para verlas donde estaban.':'Fichas de nuevo en su sitio.');
}

// =============== 2. confirmar mis acciones ===============
const KEYL={from:'Desde',to:'Hacia',target:'Objetivo',tower:'Torre',area:'Zona',action:'Acción',unit:'Unidad',unit2:'Se cambia por',hero:'Héroe',hero2:'Con el héroe',n:'Cantidad',order:'Orden',id:'Plan',trapType:'Trampa',wall:'Muralla',mode:'Modo',place:'Colocación',keep:'Conserva',swaps:'Cambios',pay:'Pago',spyUnit:'Espía',trainer:'Entrena',bluffs:'Faroles',assign:'Reparto',units:'Unidades',actions:'Acciones',c:'Elección',preset:'Preestablecido'};
const KINDL={move:'Mover',swap:'Intercambiar',invest:'Invertir relojes',hero:'Orden de héroe',plan:'Jugar un Plan de Defensa',pass:'Pasar',done:'Terminar el turno',discard:'Descartar y terminar',next:'Terminar el movimiento'};
function uxName(k){ try { return (DACTIONS[k]&&DACTIONS[k].name)||(ACTIONS[k]&&ACTIONS[k].name)||(HEROES[k]&&HEROES[k].name)||(HERO_ORDERS[k]&&HERO_ORDERS[k].name)||INV_NAME[k]||DEF_NAME[k]||(PLANS[k]&&PLANS[k].name)||k; } catch(e){ return String(k); } }
function uxVal(k,v){
  if (v===null||v===undefined) return 'ninguno'; if (v===true) return 'sí'; if (v===false) return 'no';
  if (['from','to','target','tower','area','wall'].includes(k)) return uxLoc(v);
  if (k==='units'&&v&&typeof v==='object'&&!Array.isArray(v)){ try { const t=fmtI({G:0,O:0,T:0,siege:0,...v}); if (t) return t; } catch(e){} }
  if (Array.isArray(v)) return v.map(x=>uxName(x)).join(', ')||'—';
  if (typeof v==='object') return Object.entries(v).filter(e=>e[1]).map(e=>(['G','O','T','M','S','V'].includes(e[0])?`${e[1]} ${uxName(e[0])}`:`${uxLoc(e[0])}: ${typeof e[1]==='object'?uxVal('x',e[1]):uxName(e[1])}`)).join(' · ')||'—';
  return uxName(v);
}
function uxDescribe(p,r){
  const items=[]; if (r.kind) items.push('<b>'+esc(KINDL[r.kind]||r.kind)+'</b>');
  if (p.type==='card' && 'use' in r) items.push('<b>'+(r.use?'Jugar la carta':'No usar la carta')+'</b>');
  for (const [k,v] of Object.entries(r)){ if (['kind','use'].includes(k)) continue; if (v===undefined||v===null||v===false||(typeof v==='object'&&!Object.keys(v).length)) continue; items.push(`${esc(KEYL[k]||k)}: ${esc(uxVal(k,v))}`); }
  return items;
}
function uxPreview(r){ // resultado exacto solo si no depende del azar (si no, se podría espiar y cancelar)
  try { const g=UI.game; const sb=Game.replay(g.seed,g.responses.slice(),(g.reseeds||[]).slice()); const rs0=sb.G.rs; const seen=sb.G.log[sb.G.log.length-1]; const err=sb.respond(r);
    if (err) return {err}; if (sb.G.rs!==rs0) return {rnd:true}; return {lines:newLogLines(sb.G,seen).slice(-4)}; } catch(e){ return {}; }
}
function uxAskConfirm(r, after){
  const g=UI.game, p=g.prompt; const pv=uxPreview(r); if (pv.err){ toast(pv.err); return; }
  let el=$('#cfm'); if (!el){ el=document.createElement('div'); el.id='cfm'; document.body.appendChild(el);
    el.addEventListener('click',e=>{ const b=e.target.closest('[data-c]'); if (!b) return; const ok=b.dataset.c==='ok'; const f=UX.pend; el.hidden=true; UX.pend=null; if (ok&&f) respond(f.r,f.after,true); }); }
  UX.pend={r,after};
  const lines=pv.lines&&pv.lines.length?`<div class="res">Resultado: ${pv.lines.map(esc).join(' · ')}</div>`:(pv.rnd?'<div class="res">El resultado depende del azar y se verá al confirmar.</div>':'');
  el.innerHTML=`<div class="box" role="dialog" aria-label="Confirmar acción"><h3>${esc(promptLabel(p))}</h3><ul class="sum">${uxDescribe(p,r).map(x=>`<li>${x}</li>`).join('')||'<li>Continuar</li>'}</ul>${lines}
    <div class="row"><button class="btn" data-c="no">Cancelar</button><button class="btn pri" data-c="ok">Confirmar</button></div></div>`;
  el.hidden=false; const b=el.querySelector('[data-c=ok]'); if (b) b.focus();
}
document.addEventListener('keydown',e=>{ const el=$('#cfm'); if (el&&!el.hidden){ if (e.key==='Escape'){ el.hidden=true; UX.pend=null; } else if (e.key==='Enter'){ const f=UX.pend; el.hidden=true; UX.pend=null; if (f) respond(f.r,f.after,true); } } });
function uxToggleConfirm(){ UX.confirm=!UX.confirm; localStorage_set('sh-confirm',UX.confirm?'1':'0'); uxSetBtn('[data-act=uxconfirm]',UX.confirm); toast(UX.confirm?'Se te pedirá confirmar cada acción antes de ejecutarla.':'Las acciones se ejecutan al elegirlas.'); }

// =============== 3. rastro de lo que hace el rival ===============
function uxTrailPre(g,p,r){
  if (!p||!p.player||!r) return null; const G=g.G; const pts=[]; try { for (const q of focusOf(G,p,r)) pts.push(q); } catch(e){}
  let from=null,to=null,units=null;
  try {
    if (p.type==='maneuverMove'&&r.kind==='move'){ from=r.from==='supply'?null:locPoint(r.from); to=locPoint(r.to); units=r.units; }
    else if (p.type==='defTurn'&&(r.kind==='move'||r.kind==='swap')){ const f=r.hero&&r.kind==='move'?heroLoc(G,r.hero):r.from; from=locPoint(f); to=locPoint(r.to); }
  } catch(e){}
  if (!pts.length&&!(from&&to)) return null;
  const hid = p.type==='defTurn'&&r.kind==='invest'&&(r.action==='trap'||r.action==='trap2');
  return { who:p.player, type:p.type, pts, from, to, hid, init:INIT_TYPES.has(p.type), seen:G.log[G.log.length-1] };
}
function uxTrailPost(T,g){
  if (!T) return; const lines=newLogLines(g.G,T.seen).slice(-2).join(' · '); T.label=lines||'';
  if (T.init && UX.lastInit!==T.who){ UX.tr[T.who]=[]; UX.lastInit=T.who; }
  else if (!UX.lastInit) UX.lastInit=T.who;
  const L=UX.tr[T.who]; L.push({who:T.who,pts:T.pts,from:T.from,to:T.to,hid:T.hid,label:T.label||promptLabel({type:T.type})}); if (L.length>14) L.shift();
}
function uxTrailReset(){ UX.tr={I:[],D:[]}; UX.lastInit=null; UX.prev=null; }
function uxTrailItems(){
  const vs=uxViewer(); const src=vs?UX.tr[uxOther(vs)]:UX.tr[UX.lastInit||'I'];
  return src.filter(it=>!(it.hid&&!sees(it.who)));
}
function uxTrailSVG(){
  if (!UX.trailOn||UI.mode==null) return ''; const items=uxTrailItems(); if (!items.length) return '';
  let o='<g id="trail" pointer-events="none">'; let k=0;
  for (const it of items){ k++; const col=it.who==='I'?'#ff7a5c':'#5fe39a';
    if (it.from&&it.to){ const [x1,y1]=it.from,[x2,y2]=it.to; const dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy)||1,ux=dx/L,uy=dy/L; const ex=x2-ux*120,ey=y2-uy*120;
      if (L>260){ o+=`<line class="trl" x1="${x1+ux*90}" y1="${y1+uy*90}" x2="${ex}" y2="${ey}" stroke="${col}"/>`;
        o+=`<polygon class="trh" fill="${col}" points="${x2-ux*92},${y2-uy*92} ${ex-uy*52},${ey+ux*52} ${ex+uy*52},${ey-ux*52}"/>`; }
      o+=`<circle class="trf" cx="${x1}" cy="${y1}" r="84" stroke="${col}"/>`; }
    const dest=it.to?[it.to]:it.pts; for (const q of dest) o+=`<circle class="trt" cx="${q[0]}" cy="${q[1]}" r="104" stroke="${col}" style="color:${col}"/>`;
    const q=dest[dest.length-1]; if (q) o+=`<g class="trn"><circle cx="${q[0]+90}" cy="${q[1]-90}" r="48" fill="${col}"/><text x="${q[0]+90}" y="${q[1]-69}">${k}</text></g>`; }
  return o+'</g>';
}
function uxTrail3D(){
  if (!UX.trailOn||!V3.ready) return; const items=uxTrailItems(); let k=0;
  for (const it of items){ k++; const col=it.who==='I'?0xff7a5c:0x5fe39a; const mat=new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:0.85,depthTest:false,side:THREE.DoubleSide});
    const ring=(pt,r)=>{ const m=new THREE.Mesh(new THREE.RingGeometry(r*0.82,r,40),mat); m.rotation.x=-Math.PI/2; m.position.copy(v3w(pt[0],pt[1],0.16)); m.renderOrder=6; V3.hl.add(m); };
    if (it.from&&it.to){ const a=v3w(it.from[0],it.from[1],0.16), b=v3w(it.to[0],it.to[1],0.16); const d=b.clone().sub(a); const L=d.length();
      if (L>2.4){ const grp=new THREE.Group(); grp.position.copy(a.clone().add(b).multiplyScalar(0.5)); grp.rotation.y=-Math.atan2(d.z,d.x);
        const bar=new THREE.Mesh(new THREE.PlaneGeometry(L-3.2,0.3),mat); bar.rotation.x=-Math.PI/2; bar.renderOrder=6; grp.add(bar);
        const cone=new THREE.Mesh(new THREE.ConeGeometry(0.7,1.4,16),mat); cone.rotation.z=-Math.PI/2; cone.position.x=L/2-2.2; cone.renderOrder=6; grp.add(cone); V3.hl.add(grp); }
      ring(it.from,1.3); }
    const dest=it.to?[it.to]:it.pts; for (const q of dest) ring(q,1.9);
    const q=dest[dest.length-1]; if (q) v3Label(v3w(q[0]+60,q[1]-60,1.6),String(k),'trN'); }
}
function uxTrailBar(){
  let el=$('#trbar'); const items=UI.replay||!UI.game?[]:uxTrailItems();
  if (!UX.trailOn||!items.length||UX.trHide===items.length+':'+(UX.lastInit||'')+items.map(i=>i.label).join('|')){ if (el) el.hidden=true; return; }
  if (!el){ el=document.createElement('div'); el.id='trbar'; $('#mapwrap').appendChild(el);
    el.addEventListener('click',e=>{ if (e.target.closest('[data-x]')){ el.hidden=true; UX.trHide=UX.trKey; return; } el.classList.toggle('open'); }); }
  UX.trKey=items.length+':'+(UX.lastInit||'')+items.map(i=>i.label).join('|');
  el.hidden=false; const who=items[0].who==='I'?'Invasor':'Defensor';
  el.innerHTML=`<div class="h"><span>👣</span><b>${who}: ${items.length} jugada${items.length>1?'s':''} resaltada${items.length>1?'s':''}</b><button data-x aria-label="Ocultar">✕</button></div><div class="l">${items.map((it,i)=>`<div><span class="n ${it.who}">${i+1}</span>${esc(it.label)}</div>`).join('')}</div>`;
}
function uxToggleTrail(){ UX.trailOn=!UX.trailOn; localStorage_set('sh-trail',UX.trailOn?'1':'0'); uxSetBtn('[data-act=uxtrail]',UX.trailOn); if (UI.game){ UX.trHide=null; renderMap(); uxTrailBar(); } }

// =============== 4. doble toque: zoom de cartas y desglose de ubicaciones ===============
function uxZoomSrc(src,tok){ const el=$('#cardzoom'); const im=el.querySelector('img'); im.src=src; im.style.boxShadow=tok?'none':''; im.style.filter=tok?'drop-shadow(0 18px 28px #000c)':''; im.style.borderRadius=tok?'0':''; el.hidden=false; UX.zoomT=Date.now(); }
document.addEventListener('pointerup',e=>{
  const c=e.target.closest&&e.target.closest('.mc,.objc,.gcard,.cimg,.lastcard'); if (!c) return; const im=c.tagName==='IMG'?c:c.querySelector('img'); if (!im||!im.src) return;
  const key=im.src, now=Date.now();
  if (UX.tapC.k===key && now-UX.tapC.t<400){ UX.tapC={k:null,t:0}; if (!c.closest('#cardzoom')) uxZoomSrc(im.src); return; }
  UX.tapC={k:key,t:now}; },true);
function uxDoubleZone(z){ const now=Date.now(); const dbl=UX.tapZ.z===z && now-UX.tapZ.t<420; UX.tapZ=dbl?{z:null,t:0}:{z,t:now}; if (dbl){ uxBreakdown(z); return true; } return false; }
function uxUnitRows(G,z){
  const row=(t,n,label)=>n>0?`<div class="it">${t?uIcon(t):''}<b>×${n}</b><span>${esc(label)}</span></div>`:''; const grp=h=>`<div class="grp">${h}</div>`; let h='';
  const inv=u=>['T','O','G'].map(t=>row(t,(u||{})[t]||0,INV_NAME[t]+((u||{})[t]>1?'s':''))).join('');
  const def=u=>['V','S','M'].map(t=>row(t,(u||{})[t]||0,DEF_NAME[t]+((u||{})[t]>1?'s':''))).join('');
  const heroes=a=>(a||[]).map(x=>`<div class="it"><span>🛡️</span><b></b><span>${esc(HEROES[x].name)}</span></div>`).join('');
  if (WALLS[z]){ const g=G.walls[z]; h+=grp('Invasores')+(inv(g.iu)+row('siege',g.siege.length,'Torre de asedio')||'<div class="it">Nadie</div>'); h+=grp('Defensores')+((def(g.du)+heroes(g.heroes))||'<div class="it">Nadie</div>');
    if (g.cauldrons.length) h+=grp('Calderos')+g.cauldrons.map(c=>row(({G:'cG',O:'cO',T:'cT'})[c],1,'Caldero '+({G:'Goblin',O:'Orco',T:'Trol'})[c])).join('');
    if (g.equip.length) h+=grp('Equipo')+g.equip.map(e=>`<div class="it"><b></b><span>${esc(ACTIONS[e].name)}</span></div>`).join(''); }
  else if (AREAS[z]){ const g=G.areas[z]; h+=grp('Unidades')+(inv(g.u)||'<div class="it">Nadie</div>');
    if (g.mach.length) h+=grp('Máquinas')+g.mach.map(id=>{ const m=G.machines[id]; return `<div class="it"><b></b><span>${esc((ACTIONS[m.type==='siege'?'siegetower':m.type]||{name:m.type}).name)}${m.deck?` (${m.deck.filter(x=>x==='H').length}/${m.deck.length})`:''}</span></div>`; }).join('');
    if (g.train.length) h+=grp('Entrenamiento')+g.train.map(x=>`<div class="it"><b></b><span>${esc(ACTIONS[x].name)}</span></div>`).join(''); }
  else if (TOWERS[z]){ const g=G.towers[z]; h+=grp('Torre')+(row('M',g.m,'Arqueros')+(g.mach?`<div class="it"><b></b><span>${esc(DACTIONS[g.mach].name)}</span></div>`:'')||'<div class="it">Vacía</div>'); }
  else if (z==='courtyard'){ h+=grp('Patio')+((def(G.courtyard)+heroes(G.heroCourt))||'<div class="it">Vacío</div>'); }
  else if (BUILDINGS[z]){ const hold=z==='barracks'?G.barracks:z==='guards'?G.guards:z==='hospital'?G.hospital:BUILD_HOLD.includes(z)?G.bunits[z]:null; if (hold) h+=grp('Unidades')+(def(hold)||'<div class="it">Vacío</div>'); }
  return h;
}
function uxBreakdown(z){
  if (!UI.game) return; const G=UI.game.G; let el=$('#bks'); if (!el){ el=document.createElement('div'); el.id='bks'; document.body.appendChild(el); el.addEventListener('click',e=>{ if (e.target.closest('[data-x]')) el.hidden=true; }); }
  let ins=''; try { ins=inspector(G,z); } catch(e){}
  const title=(ins.match(/<b>([^<]*)<\/b>/)||[])[1]||uxLoc(z); const body=ins.replace(/<div class="insp-h">[\s\S]*?<\/div>/,'').replace(/^<div class="insp">/,'').replace(/<\/div>$/,'');
  el.innerHTML=`<div class="box" role="dialog"><div class="hd"><h3>${title}</h3><button class="x" data-x aria-label="Cerrar">×</button></div>${uxUnitRows(G,z)}<div class="more">${body}</div></div>`; el.hidden=false;
}

// =============== 5. deslizamiento de fichas ===============
function uxDur(){ return Math.max(160,Math.round(aiDelay(520))); }
function uxScan(){
  const cur=[...document.querySelectorAll('#dyn use')].map(u=>{ const w=+u.getAttribute('width'); return {el:u,name:(u.getAttribute('href')||'').replace('#i-',''),x:+u.getAttribute('x')+w/2,y:+u.getAttribute('y')+w/2}; });
  const prev=UX.prev; UX.prev=cur.map(c=>({name:c.name,x:c.x,y:c.y})); UX.pops=0;
  if (!prev||UX.noPieces) return;
  const byN=(a)=>{ const m={}; for (const q of a) (m[q.name]=m[q.name]||[]).push(q); return m; }; const P=byN(prev), C=byN(cur); const pairs=[]; const pops=[];
  for (const n of Object.keys(C)){ let o=(P[n]||[]).slice(), c=C[n].slice();
    for (let i=c.length-1;i>=0;i--){ const j=o.findIndex(q=>Math.abs(q.x-c[i].x)<2&&Math.abs(q.y-c[i].y)<2); if (j>=0){ o.splice(j,1); c.splice(i,1); } }
    const cand=[]; for (let i=0;i<c.length;i++) for (let j=0;j<o.length;j++) cand.push([Math.hypot(c[i].x-o[j].x,c[i].y-o[j].y),i,j]); cand.sort((a,b)=>a[0]-b[0]);
    const ui=new Set(), uj=new Set(); for (const [d,i,j] of cand){ if (ui.has(i)||uj.has(j)||d>3400) continue; ui.add(i); uj.add(j); pairs.push({el:c[i].el,fx:o[j].x,fy:o[j].y,tx:c[i].x,ty:c[i].y}); }
    c.forEach((q,i)=>{ if (!ui.has(i)) pops.push(q.el); }); }
  if (pairs.length>90||pops.length>70) return;
  const dur=uxDur(); UX.slides=pairs; UX.pops=pops.length;
  for (const pr of pairs){ pr.el.dataset.fx=pr.fx; pr.el.dataset.fy=pr.fy; }
  for (const el of pops) el.dataset.pop='1';
  if (V3.on) return;
  for (const pr of pairs){ try { pr.el.animate([{transform:`translate(${pr.fx-pr.tx}px,${pr.fy-pr.ty}px)`},{transform:'translate(0px,0px)'}],{duration:dur,easing:'cubic-bezier(.25,.8,.3,1)'}); } catch(e){} }
  for (const el of pops){ try { el.animate([{opacity:0},{opacity:1}],{duration:dur,easing:'ease-out'}); } catch(e){} }
}
function uxSlide3D(p,u){ // desliza (con un saltito) o hace aparecer la pieza 3D
  if (!u.dataset||(!u.dataset.fx&&!u.dataset.pop)) return;
  V3.slides=V3.slides||[]; const to=p.position.clone(); const s={o:p,to,t0:performance.now(),dur:uxDur()};
  if (u.dataset.fx){ const f=v3w(+u.dataset.fx,+u.dataset.fy,0); s.from=new THREE.Vector3(f.x,to.y,f.z); p.position.copy(s.from); } else { s.pop=true; p.scale.multiplyScalar(0.01); s.sc=p.scale.clone().multiplyScalar(100); }
  V3.slides.push(s);
}
function uxSlideTick(t){ const a=V3.slides; if (!a||!a.length) return false;
  for (let i=a.length-1;i>=0;i--){ const s=a[i]; let k=Math.min(1,(t-s.t0)/s.dur); const e=k<0.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
    if (s.pop){ s.o.scale.copy(s.sc).multiplyScalar(0.01+0.99*e); } else { s.o.position.lerpVectors(s.from,s.to,e); s.o.position.y=s.to.y+Math.sin(Math.PI*k)*1.1; }
    if (k>=1){ if (s.pop) s.o.scale.copy(s.sc); else s.o.position.copy(s.to); a.splice(i,1); } }
  return true; }

// =============== 6. partidas guardadas ===============
const SAVES_KEY='stronghold2e-saves-v1';
function savesAll(){ try { const a=JSON.parse(localStorage.getItem(SAVES_KEY)||'[]'); return Array.isArray(a)?a:[]; } catch(e){ return []; } }
function savesWrite(a){ try { localStorage.setItem(SAVES_KEY,JSON.stringify(a.slice(0,24))); } catch(e){ try { localStorage.setItem(SAVES_KEY,JSON.stringify(a.slice(0,6))); } catch(_){} } }
function savesMigrate(){ try { const old=localStorage.getItem(SAVE_KEY); if (!old) return; const s=JSON.parse(old); localStorage.removeItem(SAVE_KEY); if (!s||!s.seed) return; const a=savesAll();
  a.push({id:'old'+Date.now().toString(36),mode:s.mode,seed:s.seed,responses:s.responses||[],reseeds:s.reseeds||[],explore:s.explore||null,turn:1,over:false,updated:Date.now()-1000}); savesWrite(a); } catch(e){} }
function saveCurrent(){
  const g=UI.game; if (!g||(UI.mode==='ON'&&!ON.rtc)||UI.mode==='AI'||UI.replay||!g.responses.length) return;
  if (!UI.slot) UI.slot='s'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
  const G=g.G, p=g.prompt; const rec={id:UI.slot,mode:UI.mode,seed:G.seed,responses:g.responses,reseeds:g.reseeds||[],explore:UI.explore||null,turn:Math.min(G.turn,7),over:!!(p&&p.type==='over'),winner:G.winner||null,updated:Date.now()};
  if (UI.mode==='ON'){ rec.rtc=true; rec.side=ON.side; }
  const a=savesAll().filter(x=>x.id!==UI.slot); a.unshift(rec); savesWrite(a);
}
function savesAgo(t){ const m=Math.round((Date.now()-t)/60000); if (m<1) return 'hace un momento'; if (m<60) return `hace ${m} min`; const h=Math.round(m/60); if (h<24) return `hace ${h} h`; const d=Math.round(h/24); return `hace ${d} día${d>1?'s':''}`; }
function savesRender(){
  savesMigrate(); const el=$('#saves'); if (!el) return; const a=savesAll().sort((x,y)=>(y.updated||0)-(x.updated||0));
  if (!a.length){ el.innerHTML=''; el.hidden=true; return; } el.hidden=false;
  el.innerHTML=`<div class="lbl">Partidas guardadas (${a.length})</div>`+a.map(s=>{ const m=s.rtc?'Partida directa con otra persona':((MODES[s.mode]||{}).label||s.mode); const st=s.over?`Terminada · ${s.winner==='I'?'victoria invasora':'la fortaleza resistió'}`:`Turno ${s.turn||1}/7`;
    return `<div class="srow"><div><b>${esc(m)}</b><small>${st} · ${s.responses.length} jugadas · ${savesAgo(s.updated||0)}</small></div><button class="btn pri" data-act="loadSave" data-id="${s.id}">${s.over?'Ver':(s.rtc?'Reconectar':'Continuar')}</button><button class="btn del" data-act="delSave" data-id="${s.id}" aria-label="Borrar partida guardada">🗑</button></div>`; }).join('');
}
function savesDelete(id){ const now=Date.now(); if (!UX.delT[id]||now-UX.delT[id]>4000){ UX.delT[id]=now; savesRender(); const b=document.querySelector(`[data-act=delSave][data-id="${id}"]`); if (b){ b.classList.add('arm'); b.textContent='¿Borrar?'; } toast('Toca otra vez para borrar la partida.'); return; }
  delete UX.delT[id]; savesWrite(savesAll().filter(x=>x.id!==id)); savesRender(); }
function savesLoad(id){ const s=savesAll().find(x=>x.id===id); if (!s) return; if (s.rtc){ rtcOpen({resume:s}); return; } startGame(s.mode,s.seed,s.responses,s.explore||null,s.reseeds||[],s.id); }

// =============== 7. interfaz adaptativa ===============
function uxLayout(){
  const w=window.innerWidth,h=window.innerHeight,mn=Math.min(w,h),land=w>h; const coarse=!!(window.matchMedia&&matchMedia('(pointer:coarse)').matches);
  let dev=UX.uiMode==='phone'||UX.uiMode==='tablet'||UX.uiMode==='desktop'?UX.uiMode:(mn<500?'phone':(coarse&&mn<900&&Math.max(w,h)<1400?'tablet':'desktop'));
  const b=document.body; b.classList.toggle('phone',dev==='phone'); b.classList.toggle('tablet',dev==='tablet'); b.classList.toggle('desktop',dev==='desktop');
  b.classList.toggle('touch',coarse||dev!=='desktop'); b.classList.toggle('land',land); b.classList.toggle('port',!land);
  const pl=dev==='phone'&&land&&h<560; b.classList.toggle('phoneland',pl); b.classList.toggle('tabport',dev==='tablet'&&!land);
  if (!pl) b.classList.remove('drawer');
  uxSetBtn('[data-act=uxui]',false); document.querySelectorAll('[data-act=uxui]').forEach(x=>x.classList.toggle('on',x.dataset.v===UX.uiMode));
  if (typeof clampVB==='function'&&UI.game){ clampVB(); applyVB(); }
  uxActSync();
}
function uxSetUi(v){ UX.uiMode=v; localStorage_set('sh-ui',v); uxLayout(); }
function uxActSync(){
  if (!document.body.classList.contains('phoneland')||!UI.game) return; let bar=$('#actbar');
  if (!bar){ bar=document.createElement('div'); bar.id='actbar'; bar.innerHTML='<select id="actsel" aria-label="Acción a realizar"></select><span class="cap" id="actcap"></span><button data-act="drawer" aria-label="Abrir el panel completo">📋</button>'; $('#mapwrap').appendChild(bar);
    $('#actsel').addEventListener('change',e=>{ const i=+e.target.value; const b=UX.actBtns[i]; e.target.value=''; if (b&&document.contains(b)){ b.click(); setTimeout(()=>{ if (document.querySelector('#prompt .stp, #prompt .lbl + .row.wrap .chip.on')) document.body.classList.add('drawer'); },60); } }); }
  const sel=$('#actsel'); const btns=[...document.querySelectorAll('#prompt button[data-act]')].filter(b=>!b.classList.contains('dis')&&!b.classList.contains('sb')&&!b.closest('.insp')&&!['stp','closeInsp'].includes(b.dataset.act));
  UX.actBtns=btns; const groups=new Map();
  btns.forEach((b,i)=>{ let lab=(b.textContent||'').replace(/\s+/g,' ').trim()||b.title||b.getAttribute('aria-label')||('Opción '+(i+1)); if (lab.length>46) lab=lab.slice(0,44)+'…'; let g='Acciones'; let n=b.closest('.row,.cards,.objs'); while (n&&n.previousElementSibling&&!n.previousElementSibling.classList.contains('lbl')) n=null; if (n&&n.previousElementSibling) g=n.previousElementSibling.textContent.trim()||g; if (!groups.has(g)) groups.set(g,[]); groups.get(g).push([i,lab]); });
  let h=`<option value="">${btns.length?`Elegir acción… (${btns.length})`:'Toca el mapa'}</option>`;
  for (const [g,o] of groups) h+=`<optgroup label="${esc(g)}">${o.map(([i,l])=>`<option value="${i}">${esc(l)}</option>`).join('')}</optgroup>`;
  sel.innerHTML=h; const t=document.querySelector('#prompt h3'); $('#actcap').textContent=t?t.textContent:'';
}
function uxAfterRender(){ uxTrailBar(); uxActSync(); }
window.addEventListener('resize',()=>uxLayout()); window.addEventListener('orientationchange',()=>setTimeout(uxLayout,150));


// =============== 5. mantener pulsado: carta / ficha ampliada ===============
const UX_HOLD_MS=420;
const UX_GENERIC_ICON=new Set(['G','O','T','M','S','V','hg','wood','comp']);   // cubos, figuras y fichas sueltas: se amplía el desglose de la ubicación
function uxHoldShow(src, zone){
  try{ if (navigator.vibrate) navigator.vibrate(12); }catch(e){}
  if (src){ uxZoomSrc(src,true); return true; }
  if (zone){ uxBreakdown(zone); return true; }
  return false;
}
function uxHold2D(cx,cy){
  let zone=null; for (const el of document.elementsFromPoint(cx,cy)){ const g=el.closest&&el.closest('[data-z]'); if (g){ zone=g.dataset.z; break; } }
  // piezas e imágenes del mapa: se buscan por su rectángulo en pantalla (no reciben toques); gana la más pequeña y la de más arriba
  let best=null, bestA=1e12;
  for (const el of document.querySelectorAll('#dyn use, #dyn image')){
    const q=el.getBoundingClientRect(); if (cx<q.left||cx>q.right||cy<q.top||cy>q.bottom||q.width<3) continue;
    let src=null;
    if (el.tagName==='use'){ const h=(el.getAttribute('href')||'').replace('#i-',''); if (ASSETS[h] && !UX_GENERIC_ICON.has(h)) src=ASSETS[h]; }
    else { const h=el.getAttribute('href'); if (h && h.startsWith('data:')) src=h; }
    if (!src) continue; const a=q.width*q.height; if (a<=bestA){ bestA=a; best=src; } }
  uxHoldShow(best,zone);
}
