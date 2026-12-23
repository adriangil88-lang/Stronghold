// ===== Stronghold UI =====
const $ = s=>document.querySelector(s);
const esc = s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const UI = { game:null, mode:null, human:{I:true,D:false}, viewer:'I', sel:null, tab:'act', speed:1, aiTimer:null, handoff:null, lastHuman:null, inspect:null, vb:[0,0,BOARD_W,BOARD_H] };
const SAVE_KEY='stronghold2e-save-v2';

// ---------- persistence ----------
function save(){ saveCurrent(); }
function loadSaved(){ try{ const s=localStorage.getItem(SAVE_KEY); return s?JSON.parse(s):null; }catch(e){ return null; } }
function clearSave(){ try{ localStorage.removeItem(SAVE_KEY); }catch(e){} }

// ---------- setup ----------
const MODES = {
  I:{ label:'Invasor contra la IA', human:{I:true,D:false} },
  D:{ label:'Defensor contra la IA', human:{I:false,D:true} },
  HS:{ label:'2 jugadores en este dispositivo', human:{I:true,D:true} },
  AI:{ label:'Demostración IA contra IA', human:{I:false,D:false} },
  ON:{ label:'En línea', human:{I:false,D:false} },
};
function startGame(mode, seed, responses, explore, reseeds, slot){
  UI.mode=mode; UI.human={...MODES[mode].human};
  if (mode==='ON') UI.human={I:ON.side==='I', D:ON.side==='D'};
  else onlineLeaveGame();
  document.body.classList.toggle('online', mode==='ON');
  // IA que aprende: contra una persona explora una variación de sus pesos y aprende del resultado
  UI.explore = (mode==='I'||mode==='D') && typeof learnNewExplore==='function' && LEARN.prof ? (explore || learnNewExplore(mode==='I'?'D':'I', learnLevel())) : null;
  if (typeof learnApply==='function') learnApply(UI.explore);
  UI.game = responses ? Game.replay(seed, responses, reseeds||[]) : new Game(seed ?? (Date.now() & 0x7fffffff));
  UI.sel=null; UI.handoff=null; UI.lastHuman=null; UI.inspect=null; UI.slot=slot||null; uxTrailReset(); if (UX.noPieces) piecesToggle(true);
  UI.viewer = mode==='ON'? ON.side : mode==='D'?'D': mode==='I'?'I':'I';
  $('#setup').hidden=true; $('#app').hidden=false;
  fitView(); save(); render(); schedule();
}
function showSetup(){
  onlineLeaveGame(); onlineRenderAvail(); if (typeof learnRenderInfo==='function') learnRenderInfo();
  $('#setup').hidden=false; $('#app').hidden=true; $('#continue').hidden=true; savesRender();
}

// ---------- visibility ----------
function sees(side){ // can the current viewer see hidden info of `side`?
  if (UI.mode==='AI') return true;
  if (UI.mode==='HS') return UI.viewer===side;
  if (UI.mode==='ON') return ON.side===side;
  return UI.human[side];
}
function curPrompt(){ return UI.game && UI.game.prompt; }
function isHumanTurn(){ const p=curPrompt(); return !UI.replay && p && p.player && UI.human[p.player]; }

// ---------- AI driver ----------
function schedule(){
  clearTimeout(UI.aiTimer); if (UI.replay) return;
  const p=curPrompt(); if (!p) return;
  if (p.type==='over'){ gameOverHook(); return; }
  if (UI.mode==='ON'){ onlineStatus(); return; }   // en línea: nunca juega la IA; se espera la jugada del rival
  if (UI.human[p.player]){
    if (UI.mode==='HS' && UI.lastHuman && UI.lastHuman!==p.player && !UI.handoff){ UI.handoff=p.player; render(); }
    UI.lastHuman=p.player; UI.viewer = UI.mode==='HS'? p.player : UI.viewer;
    return;
  }
  const delay = aiDelay(({defTurn:420, maneuverMove:520, pick:500}[p.type] || 700));
  UI.aiTimer=setTimeout(aiGuidedStep, delay);
}
function respond(r, after, _ok){
  const g=UI.game;
  if (!_ok && UX.confirm && !UI.replay && isHumanTurn() && !UI.handoff){ uxAskConfirm(r, after); return false; }
  const T=uxTrailPre(g,g.prompt,r); const L0=g.G.log.length; const err=g.respond(r);
  if (err){ toast(err); return false; }
  { const av=g.G.log.slice(Math.max(L0-(g.G.log.length>=600?1:0),0)).filter(e=>e.cls==='aviso'); if (av.length) toast(av[av.length-1].txt,6000); }
  uxTrailPost(T,g);
  UI.sel=null; if (typeof aiBarHide==='function') aiBarHide(); save(); render(); schedule(); if (UI.mode==='ON') onlinePush(); if (after) after(); return true;
}
async function gameOverHook(){
  if (!UI.explore || UI.explore.done) return;
  const r=await learnFinish(UI.game, UI.mode, UI.explore); save();
  if (r){ const L=LEARN.prof.levels[UI.explore.level]; toast(`La IA ${LEARN_LEVELS[UI.explore.level].name.toLowerCase()} ha aprendido de esta partida (${L.games} partida${L.games>1?'s':''} contra ti en este nivel).`); }
  if (typeof learnRenderInfo==='function') learnRenderInfo();
}
function undo(){
  const g=UI.game; if (!g) return;
  if (UI.mode==='ON'){ toast('En las partidas en línea no se puede deshacer.'); return; }
  const res=g.responses.slice();
  // find last human response index
  const replay=Game.replay(g.G.seed, []); const owners=[];
  for (const r of res){ owners.push(replay.prompt.player); replay.respond(r); }
  let i=owners.length-1; while (i>=0 && !UI.human[owners[i]]) i--;
  if (i<0){ toast('No hay nada que deshacer.'); return; }
  UI.game = Game.replay(g.G.seed, res.slice(0,i)); UX.prev=null;
  UI.sel=null; save(); render(); schedule(); toast('Deshecha tu última decisión.');
}

// ---------- map view (pan/zoom) ----------
function applyVB(){ const [x,y,w,h]=UI.vb; $('#map').setAttribute('viewBox',`${x} ${y} ${w} ${h}`); }
function fitView(){ UI.vb=[0,0,BOARD_W,BOARD_H]; applyVB(); }
function viewTo(x,y,w){ const el=$('#mapwrap'); const ar=el.clientHeight/Math.max(1,el.clientWidth); const h=w*ar; UI.vb=[x-w/2,y-h/2,w,h]; clampVB(); applyVB(); }
function clampVB(){ let [x,y,w,h]=UI.vb; w=Math.min(Math.max(w,500),BOARD_W*1.6); const el=$('#mapwrap'); h=w*el.clientHeight/Math.max(1,el.clientWidth);
  x=Math.min(Math.max(x,-w*0.3),BOARD_W-w*0.7); y=Math.min(Math.max(y,-h*0.3),BOARD_H-h*0.7); UI.vb=[x,y,w,h]; }
function zoomAt(f,cx,cy){ const [x,y,w,h]=UI.vb; const nw=w*f, nh=h*f; UI.vb=[cx-(cx-x)*f, cy-(cy-y)*f, nw, nh]; clampVB(); applyVB(); }
function clientToBoard(ev){ const svg=$('#map'); const r=svg.getBoundingClientRect(); const [x,y,w,h]=UI.vb; const s=Math.max(w/r.width,h/r.height);
  const ox=x+(w-r.width*s)/2, oy=y+(h-r.height*s)/2; return [ox+(ev.clientX-r.left)*s, oy+(ev.clientY-r.top)*s]; }
function initPanZoom(){
  const svg=$('#map'); const pts=new Map(); let start=null, moved=false, pinch=null, hold=null;
  const holdCancel=()=>{ if (hold){ clearTimeout(hold); hold=null; } };
  const rebase=()=>{ // un solo dedo que sigue en pantalla: su arrastre parte de donde está ahora (evita el salto del mapa al soltar un dedo del pellizco)
    const q=[...pts.values()][0]; start=q?{x:q.x,y:q.y,vb:UI.vb.slice()}:null; };
  svg.addEventListener('pointerdown',e=>{ try{ svg.setPointerCapture(e.pointerId); }catch(_){} pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if (pts.size===1){ moved=false; start={x:e.clientX,y:e.clientY,vb:UI.vb.slice()}; holdCancel();
      const hx=e.clientX, hy=e.clientY; hold=setTimeout(()=>{ hold=null; if (moved||pts.size!==1) return; moved=true; uxHold2D(hx,hy); },UX_HOLD_MS); }
    if (pts.size===2){ holdCancel(); moved=true; const [a,b]=[...pts.values()]; pinch={d:Math.hypot(a.x-b.x,a.y-b.y), vb:UI.vb.slice(), c:clientToBoard({clientX:(a.x+b.x)/2,clientY:(a.y+b.y)/2})}; } });
  svg.addEventListener('pointermove',e=>{ if(!pts.has(e.pointerId)) return; pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if (pts.size===2 && pinch){ const [a,b]=[...pts.values()]; const d=Math.hypot(a.x-b.x,a.y-b.y); const f=pinch.d/Math.max(d,1);
      UI.vb=pinch.vb.slice(); zoomAt(f,pinch.c[0],pinch.c[1]);
      // el punto del mapa que había entre los dedos al empezar sigue entre los dedos (el pellizco también arrastra, sin saltos)
      const cur=clientToBoard({clientX:(a.x+b.x)/2,clientY:(a.y+b.y)/2}); UI.vb=[UI.vb[0]+pinch.c[0]-cur[0], UI.vb[1]+pinch.c[1]-cur[1], UI.vb[2], UI.vb[3]]; clampVB(); applyVB(); moved=true; return; }
    if (pts.size===1 && start){ const dx=e.clientX-start.x, dy=e.clientY-start.y; if (Math.hypot(dx,dy)>8){ moved=true; holdCancel(); } if(!moved) return;
      const r=svg.getBoundingClientRect(); const s=Math.max(start.vb[2]/r.width,start.vb[3]/r.height);
      UI.vb=[start.vb[0]-dx*s,start.vb[1]-dy*s,start.vb[2],start.vb[3]]; clampVB(); applyVB(); } });
  const end=e=>{ const wasMoved=moved; holdCancel(); pts.delete(e.pointerId); if (pts.size<2) pinch=null;
    if (pts.size===1) rebase();
    if (pts.size===0){ start=null; if (!wasMoved && e.type==='pointerup'){ const hit=document.elementFromPoint(e.clientX,e.clientY); const z=hit&&hit.closest&&hit.closest('[data-z]'); if (z){ if (!uxDoubleZone(z.dataset.z)) onZone(z.dataset.z); } else { UI.inspect=null; renderPanel(); } } } };
  svg.addEventListener('pointerup',end); svg.addEventListener('pointercancel',end);
  svg.addEventListener('wheel',e=>{ e.preventDefault(); const [bx,by]=clientToBoard(e); zoomAt(e.deltaY>0?1.15:1/1.15,bx,by); },{passive:false});
  // iOS Safari: el pellizco no debe hacer zoom ni desplazar la página
  for (const ev of ['gesturestart','gesturechange','gestureend']) $('#mapwrap').addEventListener(ev,e=>e.preventDefault(),{passive:false});
  window.addEventListener('resize',()=>{ clampVB(); applyVB(); });
}

// ---------- icons ----------
function defs(){
  const k=Object.keys(ASSETS).filter(x=>x!=='map'&&x!=='cover'&&!x.startsWith('card_'));
  return '<defs>'+k.map(n=>`<symbol id="i-${n}" viewBox="0 0 100 100"><image href="${ASSETS[n]}" x="0" y="0" width="100" height="100" preserveAspectRatio="xMidYMid meet"/></symbol>`).join('')+
  `<filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#000" flood-opacity=".7"/></filter></defs>`;
}
const ic=(n,x,y,s,extra='')=>`<use href="#i-${n}" x="${x-s/2}" y="${y-s/2}" width="${s}" height="${s}" ${extra}/>`;
function badge(x,y,txt,cls=''){ const w=Math.max(34, String(txt).length*17+14); return `<g class="badge ${cls}"><rect x="${x-w/2}" y="${y-19}" width="${w}" height="38" rx="19"/><text x="${x}" y="${y+9}">${esc(txt)}</text></g>`; }
function disc(x,y,r,cls,txt){ return `<g class="disc ${cls}"><circle cx="${x}" cy="${y}" r="${r}"/>${txt?`<text x="${x}" y="${y+r*0.36}" font-size="${r*1.05}">${esc(txt)}</text>`:''}</g>`; }

// ---------- highlight computation ----------
function highlights(){
  const p=curPrompt(); const H=new Set(); if (!p || !isHumanTurn() || UI.handoff) return H;
  const G=UI.game.G; const s=UI.sel;
  const add=a=>a.forEach(x=>H.add(x));
  switch(p.type){
    case 'card': if (s && s.card===p.card) { if (ACTIONS[p.card].ritual && s.target) add(p.targets.filter(t=>t!==s.target)); else add(p.targets); } else add(p.targets); break;
    case 'cannonTarget': case 'poleTarget': case 'machineTarget': add(p.opts); break;
    case 'callTroll': add(p.opts); break;
    case 'chooseTower': case 'chooseArea': add(p.opts); break;
    case 'maneuverMove': {
      if (s && s.from) add(moveDests(G,p.step,s.from).filter(d=>!validateMove(G,{kind:'move',from:s.from,to:d,units:minUnitsFor(s)})||true));
      else add(moveSources(G,p.step).filter(x=>x!=='supply' && tot(movableAt(G,x))+movableAt(G,x).siege>0 - 0));
      break; }
    case 'orders': add(WALL_IDS.filter(w=>tot(G.walls[w].iu)>0)); break;
    case 'planWindow': if (s && s.kind==='plan'){ if (['marmol','agaria'].includes(s.id)) add(WALL_IDS); if (s.id==='sudor') add(WALL_IDS.filter(w=>G.walls[w].heroes.length)); if (s.id==='farlorn') add(['WF','EF']); } break;
    case 'defTurn': {
      if (s && s.kind==='move' && s.unit){ add(defDests(G,s.from,s.unit,s.hero)); }
      else if (s && s.kind==='target'){ add(dTargets(G,s.action).filter(t=>typeof t==='string')); }
      else if (s && s.kind==='plan'){ if (['marmol','agaria'].includes(s.id)) add(WALL_IDS); if (s.id==='sudor') add(WALL_IDS.filter(w=>G.walls[w].heroes.length)); if (s.id==='farlorn') add(['WF','EF']); }
      else if (s && s.kind==='h2src'){ add(defSpotsWithUnits(G)); }
      else add(defSpotsWithUnits(G));
      break; }
    case 'volley': if (s && s.src){ const x=p.sources.find(q=>q.id===s.src); if(x) add(x.opts); } else add(p.sources.map(x=>x.id)); break;
  }
  return H;
}
function minUnitsFor(s){ return s.units||{G:0,O:0,T:0,siege:0}; }
function defSpotsWithUnits(G){
  const r=[]; for (const w of WALL_IDS) if (tot(G.walls[w].du)>0 || G.walls[w].heroes.length) r.push(w);
  for (const t of TOWER_IDS) if (G.towers[t].m>0) r.push(t);
  if (tot(G.courtyard)>0 || G.heroCourt.length) r.push('courtyard');
  if (tot(G.barracks)>0) r.push('barracks'); if (tot(G.guards)>0) r.push('guards');
  for (const b of BUILD_HOLD) if (tot(G.bunits[b])>0) r.push(b);
  return r;
}
function defDests(G,from,unit,hero){
  const all=[...WALL_IDS,...TOWER_IDS,'courtyard','barracks','guards'];
  if (hero) return all.filter(to=>!legalHeroMove(G,hero,from,to));
  return all.filter(to=>to!==from && connected(from,to) && (!legalDefMove(G,from,to,unit) || swapCandidates(G,from,to,unit).length));
}
function swapCandidates(G,from,to,unit){
  if (!connected(from,to)) return [];
  if (TOWERS[to] && unit!=='M') return [];
  const res=[]; for (const t2 of ['M','S','V']){ if (!spotHas(G,to,t2)) continue; if (t2===unit) continue;
    const r={kind:'swap',from,to,unit,unit2:t2}; if (!defenderValidate(G,r)) res.push(t2); }
  return res;
}

// ---------- map render ----------
function renderMap(){
  const G=UI.game.G; const H=highlights(); const seeD=sees('D'), seeI=sees('I');
  const hl=id=>H.has(id)?' hl':''; const sel=id=>(UI.sel && (UI.sel.from===id||UI.sel.src===id||UI.sel.target===id))?' selz':'';
  let o='';
  // Marcador de ronda sobre las 7 casillas impresas del tablero de la 2ª edición (reglamento p.3)
  ROUND_TRACK.forEach(([cx,cy],i)=>{ const t=i+1;
    o+=`<g class="rspace${t<G.turn?' past':''}${t===G.turn?' cur':''}"><circle cx="${cx}" cy="${cy}" r="58"/></g>`;
    if (t===Math.min(G.turn,7)) o+=ic('turn',cx,cy,110,'filter="url(#sh)"'); });
  // buildings
  for (const [b,B] of Object.entries(BUILDINGS)){ o+=buildingSVG(G,b,B,hl(b)+sel(b)); }
  o+=heroTilesSVG(G);
  // courtyard
  o+=`<g data-z="courtyard" class="zone${hl('courtyard')}${sel('courtyard')}"><circle class="zhit" cx="${COURTYARD.pos[0]}" cy="${COURTYARD.pos[1]}" r="${COURTYARD.r}"/></g>`;
  o+=courtyardSVG(G);
  // areas
  for (const a of AREA_IDS){ const A=AREAS[a]; o+=`<g data-z="${a}" class="zone${hl(a)}${sel(a)}"><polygon class="zhit" points="${A.poly.map(p=>p.join(',')).join(' ')}"/></g>`; o+=areaSVG(G,a); }
  // marauders
  if (tot(G.marauders)){ const [mx,my]=MARAUDERS_POS; o+=`<g class="maraud"><rect x="${mx-80}" y="${my-46}" width="160" height="92" rx="20"/>`; let i=0; for (const t of ['G','O']) for(let n=0;n<G.marauders[t];n++){ o+=ic(t,mx-36+i*72,my,62); i++; } o+=`<text x="${mx}" y="${my+80}" class="tiny">Merodeadores</text></g>`; }
  // walls
  for (const w of WALL_IDS){ o+=`<g data-z="${w}" class="zone${hl(w)}${sel(w)}"><polygon class="zhit" points="${WALL_POLYS[w].map(p=>p.join(',')).join(' ')}"/></g>`; o+=wallSVG(G,w,seeD,seeI); }
  // towers
  for (const t of TOWER_IDS){ const T=TOWERS[t], g=G.towers[t]; const [x,y]=T.pos;
    o+=`<g data-z="${t}" class="zone tower${hl(t)}${sel(t)}"><circle class="zhit" cx="${x}" cy="${y}" r="62"/></g>`;
    if (g.mach) o+=ic(g.mach,x,y-4,96,'filter="url(#sh)"');
    for (let i=0;i<g.m;i++) o+=ic('M',x-34+i*68,y+40,52,'filter="url(#sh)"');
  }
  // paths
  for (const p of PATHS){ const P=G.paths[p.id]; const [x,y]=p.pos;
    o+=`<g data-z="${p.id}" class="zone path${hl(p.id)}${sel(p.id)}"><circle class="zhit" cx="${x}" cy="${y}" r="44"/></g>`;
    if (P.bridge) o+=ic('bridge',x,y,78,'filter="url(#sh)"');
    if (P.trap && (seeD || P.trap.rev)){ const dx=P.bridge?44:0;
      o+=ic({G:'trapG',T:'trapT',S:'trapS'}[P.trap.type],x+dx,y,74,`filter="url(#sh)" class="${P.trap.rev?'':'ghost'}" data-up="${P.trap.rev?1:0}"`); }
  }
  o+=uxTrailSVG();
  $('#dyn').innerHTML = o; uxScan();
  applyVB();
  if (typeof V3!=='undefined' && V3.on) v3Sync();
}
const D_ICON={cannon:'cannon',cauldronT:'cT',cauldronO:'cO',cauldronG:'cG',pole:'pole',baywindow:'baywindow',dladder:'dladder',wall:'comp',trap:'trapBack',trap2:'trapBack',malfunction:'malfunction',spy:'spy',blessing:'blessing',glare:'glare',sharpshooter:'T',mixup:'oBack',trainMS:'S',trainSV:'V',findsab:'saboteur'};
function buildingSVG(G,b,B,cls){
  const [x,y,w,h]=B.rect; const sx=w/B.tw, sy=h/B.th; const P=(px,py)=>[x+px*sx, y+py*sy];
  let o=`<g data-z="${b}" class="zone bld${cls}"><rect class="bldbg" x="${x-4}" y="${y-4}" width="${w+8}" height="${h+8}" rx="14"/>`;
  o+=`<image href="${ASSETS['tile_'+b]}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"/>`;
  const hs=Math.min(64*sx/0.42, 34);
  for (const [k,row] of Object.entries(B.rows||{})){ const D=DACTIONS[k]; if(!D) continue;
    const have=G.progress[k]||0, done=G.done[k]&&!D.repeat, sab=G.sab[b]||0;
    row.x.forEach((px,i)=>{ const [cx,cy]=P(px,row.y); if (done||i<have) o+=ic('hg',cx,cy,hs*1.25,'filter="url(#sh)"'); });
    if (B.sab!=null && sab){ const [cx,cy]=P(B.sab,row.y); o+=`<circle class="sabslot" cx="${cx}" cy="${cy}" r="${hs*0.62}"/>`; if (done || have>D.cost) o+=ic('hg',cx,cy,hs*1.25,'filter="url(#sh)"'); }
    if (done){ const [cx,cy]=P(row.x[row.x.length-1]+70,row.y); o+=`<text class="donemk" x="${cx+20}" y="${cy+14}">✓</text>`; }
  }
  const hold = b==='barracks'?G.barracks : b==='guards'?G.guards : b==='hospital'?G.hospital : BUILD_HOLD.includes(b)?G.bunits[b] : null;
  if (hold && BUILD_HOLD.includes(b)){ let i=0; for (const t of ['M','S','V']) for(let n=0;n<hold[t];n++){ const [cx,cy]=P(90+(i%6)*90,B.th-70-Math.floor(i/6)*80); o+=ic(t,cx,cy,44,'filter="url(#sh)"'); i++; } }
  else if (hold && B.slots){ for (const t of ['M','S','V']) (B.slots[t]||[]).forEach((p,n)=>{ if (n<hold[t]){ const [cx,cy]=P(p[0],p[1]); o+=ic(t,cx,cy,42,'filter="url(#sh)"'); } }); }
  else if (hold){ let i=0; for (const t of ['M','S','V']) for(let n=0;n<hold[t];n++){ const [cx,cy]=P(90+(i%3)*110,280+Math.floor(i/3)*100); o+=ic(t,cx,cy,44,'filter="url(#sh)"'); i++; } }
  if (G.sab[b] && B.sabPos) for (let i=0;i<G.sab[b];i++){ const [cx,cy]=P(B.sabPos[0]+i*40,B.sabPos[1]); o+=ic('saboteur',cx,cy,84,'filter="url(#sh)"'); }
  const dm=G.rituals.find(r=>r.type==='demon'&&r.loc===b); if (dm){ const [cx,cy]=P(B.tw*0.16,B.th*0.25); o+=ritualTok(dm,cx,cy); }
  if (G.blockedB[b]) o+=`<rect class="closed" x="${x}" y="${y}" width="${w}" height="${h}" rx="10"/><text class="closedtx" x="${x+w/2}" y="${y+h/2+16}">Cerrado</text>`;
  if (b==='hospital' && G.fx && G.fx.noHospital) o+=`<rect class="closed" x="${x}" y="${y}" width="${w}" height="${h}" rx="10"/><text class="closedtx sm" x="${x+w/2}" y="${y+h/2}">Sin servicio</text>`;
  return o+'</g>';
}
function heroTilesSVG(G){
  let o='';
  for (const [k,[x,y,s]] of Object.entries(HERO_TILE_POS)){
    const gone=G.ordersRemoved[k], used=G.orderUsed[k];
    o+=`<g class="hotile${gone?' gone':used?' used':''}"><image href="${ASSETS['tile_ho'+k.slice(1)]}" x="${x}" y="${y}" width="${s}" height="${s}"/>${gone?`<path d="M${x+10} ${y+10} L${x+s-10} ${y+s-10} M${x+s-10} ${y+10} L${x+10} ${y+s-10}" class="xmark"/>`:''}</g>`;
    const ps=G.rituals.find(r=>r.type==='possession'&&r.loc===k); if (ps) o+=ritualTok(ps,x+s-10,y+18);
  }
  return o;
}
function shortName(k){ return {cannon:'Cañón',cauldronT:'Caldero Trol',cauldronO:'Caldero Orco',cauldronG:'Caldero Goblin',pole:'Lanza',baywindow:'Ventana voladiza',dladder:'Escalera',wall:'Muralla +1',trap:'Trampa',malfunction:'Malfunción',spy:'Espía',blessing:'Bendición',glare:'Resplandor',sharpshooter:'Tirador de primera',mixup:'Confusión',trainMS:'Arq→Sol',trainSV:'Sol→Vet',findsab:'Rastrear'}[k]; }
function courtyardSVG(G){
  const [cx,cy]=COURTYARD.pos; const items=[]; for (const h of G.heroCourt) items.push(h); for (const t of ['V','S','M']) for (let n=0;n<G.courtyard[t];n++) items.push(t);
  let o=`<defs><clipPath id="ctclip"><circle cx="${cx}" cy="${cy}" r="${COURTYARD.r-6}"/></clipPath></defs><image href="${ASSETS.tile_courtyard}" x="${cx-COURTYARD.r*1.12}" y="${cy-COURTYARD.r*1.12}" width="${COURTYARD.r*2.24}" height="${COURTYARD.r*2.24}" class="ctart" clip-path="url(#ctclip)"/><circle cx="${cx}" cy="${cy}" r="${COURTYARD.r-6}" class="ctring"/>`;
  const cols=6, s=56; items.forEach((it,i)=>{ const r=Math.floor(i/cols), c=i%cols; const n=Math.min(cols, items.length-r*cols); o+=ic(it, cx-(n-1)*s/2+c*s, cy-60+r*60, it.length>1?66:52,'filter="url(#sh)"'); });
  return o;
}
function areaSVG(G,a){
  const A=AREAS[a], g=G.areas[a]; const [cx,cy]=A.cluster; let o='';
  const list=[]; for (const t of ['T','O','G']) for (let n=0;n<g.u[t];n++) list.push(t);
  const cols=A.kind==='F'?5:4, s=64;
  const sl=AREA_SLOTS[a];
  list.forEach((t,i)=>{ if (sl && i<sl.length){ o+=ic(t, sl[i][0], sl[i][1], 52,'filter="url(#sh)"'); return; }
    const r=Math.floor(i/cols), c=i%cols; const n=Math.min(cols,list.length-r*cols); o+=ic(t, cx-(n-1)*s/2+c*s, cy+r*62, 60,'filter="url(#sh)"'); });
  const tot_=list.length; const bp=sl?[sl.reduce((a,p)=>a+p[0],0)/sl.length, Math.min(...sl.map(p=>p[1]))-50]:[cx,cy-62]; o+=badge(bp[0], bp[1], `${tot_}/${A.cap}`, tot_>=A.cap?'full':'');
  g.mach.forEach((id,i)=>{ const m=UI.game.G.machines[id]; const p=A.mach[i%A.mach.length]; const off=Math.floor(i/A.mach.length)*40; const name=m.type;
    o+=`<g data-z="${id}" class="zone mach${highlights().has(id)?' hl':''}">${ic(name,p[0]+off,p[1]+off,name==='trebuchet'?120:96,'filter="url(#sh)"')}<circle class="zhit" cx="${p[0]+off}" cy="${p[1]+off}" r="52"/></g>`;
    if (m.deck) o+=badge(p[0]+off+50,p[1]+off+44,`${m.deck.filter(x=>x==='H').length}/${m.deck.length}`,'deck');
    if (UI.game.G.malf===id) o+=ic('malfunction',p[0]+off-46,p[1]+off-44,62,'filter="url(#sh)"');
    const bs=UI.game.G.rituals.find(r=>r.type==='bloodstones'&&r.loc===id); if (bs) o+=ritualTok(bs,p[0]+off+46,p[1]+off-42);
  });
  (g.train||[]).forEach((t,i)=>{ const p=A.train[i]; o+=ic(t,p[0],p[1],72,'filter="url(#sh)"'); });
  return o;
}
function ritualTok(r,x,y){
  const showT = sees('I') || r.revealed;
  let o=ic(r.type,x,y,62,`filter="url(#sh)" data-up="${r.revealed?1:0}" data-tgt="${r.target?1:0}"`);
  if (showT) o+=badge(x,y+40, r.target?'OBJ':'farol', r.target?'obj':'bluff'); else o+=badge(x,y+40,'?','');
  return o;
}
function wallSVG(G,w,seeD,seeI){
  const W=WALLS[w], g=G.walls[w]; let o='';
  // invader units in slots
  const inv=[]; for (const t of ['T','O','G']) for (let n=0;n<g.iu[t];n++) inv.push(t);
  const slots=W.inv.slice(); while (slots.length<inv.length+g.siege.length){ const a=slots[slots.length-2], b=slots[slots.length-1]; slots.push([2*b[0]-a[0],2*b[1]-a[1]]); }
  inv.forEach((t,i)=>{ o+=ic(t,slots[i][0],slots[i][1],56,'filter="url(#sh)"'); });
  g.siege.forEach((id,i)=>{ const s=slots[inv.length+i]; o+=ic('siege',s[0],s[1],84,'filter="url(#sh)"'); });
  // defenders
  const def=[]; for (const t of ['V','S','M']) for (let n=0;n<g.du[t];n++) def.push(t);
  const ds=W.def.slice(); if (g.dladder) ds.push(W.ladder);
  while (ds.length<def.length){ const a=ds[ds.length-2], b=ds[ds.length-1]; ds.push([2*b[0]-a[0],2*b[1]-a[1]]); }
  def.forEach((t,i)=>{ o+=ic(t,ds[i][0],ds[i][1],54,'filter="url(#sh)"'); });
  if (g.dladder) o+=ic('dladder',W.ladder[0]-40,W.ladder[1]-34,44,'filter="url(#sh)"');
  // heroes
  const hp = W.hero;
  g.heroes.forEach((h,i)=>{ o+=ic(h,hp[0]+i*40,hp[1]+i*30,70,'filter="url(#sh)"'); });
  // components
  const nc=wallComps(G,w);
  if (nc>0){ W.comp.forEach((p,i)=>{ if (i<nc) o+=ic('comp',p[0],p[1],78,'filter="url(#sh)"'); });
    if (nc>2) o+=badge(W.comp[1][0]+50,W.comp[1][1]-30,'+'+(nc-2),'comp'); }
  // cauldron
  g.cauldrons.forEach((c,i)=>{ const p=W.cauldrons[i]; if (p) o+=ic('c'+c,p[0],p[1],60,'filter="url(#sh)"'); });
  // equipment
  g.equip.forEach((e,i)=>{ const p=W.equip[i]; o+=ic(e,p[0],p[1],78,'filter="url(#sh)"'); });
  // order
  if (g.order){ const p=[W.equip[0][0]+(W.side==='W'?-80:80), W.equip[0][1]+60]; const show=g.order.up||seeI;
    o+=ic(show?{fury:'oFury',det:'oDet',call:'oCall',bluff:'oBluff'}[g.order.type]:'oBack',p[0],p[1],96,`filter="url(#sh)" data-up="${g.order.up?1:0}"`); if(!g.order.up&&seeI) o+=badge(p[0],p[1]+48,'oculta',''); }
  // rituals
  G.rituals.filter(r=>r.loc===w).forEach((r,i)=>{ const p=[W.equip[1][0]+(W.side==='W'?-80:80), W.equip[1][1]+i*70]; o+=ritualTok(r,p[0],p[1]); });
  if (G.glare===w) o+=`<image class="glareimg" href="${ASSETS.glare}" x="${W.def[0][0]-90}" y="${W.def[0][1]-40}" width="180" height="64" opacity=".95"/>`;
  // strength badge
  const I=invMeleeStr(G,w,false), D=defMeleeStr(G,w);
  const bx = (W.inv[0][0]+W.def[0][0])/2, by=(W.inv[0][1]+W.def[0][1])/2;
  const label = `${w}`;
  const wdt = I? 196:130;
  o+=`<g class="wbadge${I>D?' danger':''}"><rect x="${bx-wdt/2}" y="${by-28}" width="${wdt}" height="56" rx="14"/><text x="${bx-wdt/2+30}" y="${by+12}" class="wl">${label}</text>${I?`<text x="${bx-wdt/2+92}" y="${by+11}" class="wi">${I}</text><text x="${bx-wdt/2+120}" y="${by+9}" class="ws" style="fill:#888;font-size:24px">vs</text>`:''}<text x="${bx+wdt/2-34}" y="${by+11}" class="ws">${D}</text></g>`;
  return o;
}

// ---------- top bar ----------
function renderTop(){
  const G=UI.game.G, p=curPrompt();
  const who = !p||p.type==='over' ? (G.winner==='I'?'¡Victoria invasora!':'¡La fortaleza resiste!') : (p.player==='I'?'Invasor':'Defensor') + (UI.human[p.player]?'':(UI.mode==='ON'?' (rival)':' (IA)'));
  $('#turn').textContent = `Turno ${Math.min(G.turn,7)}/7`;
  $('#phase').textContent = G.step==='assault'?'Asalto': G.step==='end'?'Fin de turno' : (G.phaseName||'');
  $('#who').textContent = who; $('#who').className = 'who '+(p&&p.player==='I'?'inv':p&&p.player==='D'?'def':'');
  $('#hg').textContent = G.hg; $('#hgwrap').classList.toggle('on', G.hg>0);
  $('#wood').textContent = G.wood; $('#isup').textContent = tot(G.isup);
}

// ---------- side panel ----------
function render(){ if(!UI.game) return; renderTop(); renderMap(); renderPanel(); renderTab(); renderHandoff(); uxAfterRender();
  const p=curPrompt(); const key=p?(p.type+'|'+p.player+'|'+(UI.game.G.cardIdx)):'';
  if (key!==UI.lastKey){ UI.lastKey=key; const sd=$('#side'); if (sd && sd.scrollTop>0) sd.scrollTop=0; $('#prompt').scrollTop=0; } }
function renderHandoff(){
  const el=$('#handoff');
  if (!UI.handoff){ el.hidden=true; return; }
  el.hidden=false; el.querySelector('h2').textContent = UI.handoff==='I'?'Turno del Invasor':'Turno del Defensor';
  el.className='handoff '+(UI.handoff==='I'?'inv':'def');
}
function chip(label, act, data='', cls=''){ return `<button class="chip ${cls}" data-act="${act}" ${data}>${label}</button>`; }
function btn(label, act, data='', cls=''){ return `<button class="btn ${cls}" data-act="${act}" ${data}>${label}</button>`; }
function uIcon(t){ return `<img class="ui-ic" src="${ASSETS[t]}" alt="">`; }
function stepper(id, val, max, label, icon){ return `<div class="stp"><span class="stp-l">${icon?uIcon(icon):''}${label}</span><button class="sb" data-act="stp" data-id="${id}" data-d="-1">−</button><b>${val}</b><button class="sb" data-act="stp" data-id="${id}" data-d="1">+</button><small>/${max}</small></div>`; }
function payText(p){ return Object.keys(p).filter(k=>p[k]).map(k=>`${p[k]} ${p[k]>1?INV_PL[k]:INV_NAME[k]}`).join(' + '); }
function cardCostText(key){ const A=ACTIONS[key]; if (!A.pay) return ''; return `${A.wood?A.wood+' madera + ':''}${A.pay.map(p=>payText({...p})).join(' ó ')}`; }

function renderPanel(){
  const G=UI.game.G, p=curPrompt(); const el=$('#prompt');
  let h='';
  if (G.lastError && isHumanTurn()) h+=`<div class="err">${esc(G.lastError)}</div>`;
  if (UI.replay){ el.innerHTML='<div class="waiting"><div class="spin"></div><div><b>Repitiendo el turno del rival</b><br><small>Mira el tablero: la cámara sigue cada jugada. Puedes cambiar la velocidad (½× / 1×) o cerrar con ✕.</small></div></div>'; return; }
  if (!p || p.type==='over'){
    h+=`<div class="over ${G.winner==='I'?'inv':'def'}"><h2>${G.winner==='I'?'La fortaleza ha caído':'La fortaleza resiste'}</h2><p>${G.winner==='I'?`El Invasor rompió la muralla ${G.breach} en el turno ${G.turn}.`:'Siete turnos de asedio y las murallas siguen en pie.'}</p>${btn('Nueva partida','newgame','','pri')}</div>`;
    el.innerHTML=h; return;
  }
  if (!isHumanTurn()){
    h+=`<div class="waiting"><div class="spin"></div><div><b>${p.player==='I'?'El Invasor':'El Defensor'} (IA) está pensando…</b><br><small>${esc(promptLabel(p))}</small></div></div>`;
  } else {
    h+=humanPrompt(G,p);
  }
  if (G.step==='assault' && G.lastCard) h+=lastCardHTML(G.lastCard);
  if (UI.inspect) h+=inspector(G,UI.inspect);
  const last=G.log.slice(-4).reverse();
  h+=`<div class="recent">${last.map(l=>`<div class="lg ${l.cls}">${esc(l.txt)}</div>`).join('')}</div>`;
  el.innerHTML=h;
}
function lastCardHTML(c){
  if (c.kind==='a') return `<div class="lastc"><img src="${ASSETS[c.hit?'mHit':'mMiss']}" alt=""><div><b>${esc(c.who)}</b><br>${c.hit?'¡Impacto!':'Fallo: la carta se retira del mazo'}</div></div>`;
  const k=c.card; return `<div class="lastc"><div class="dcard"><div class="dsec"><img src="${ASSETS.cannon}" alt="">${k.cannon.length?k.cannon.map(t=>`<img class="cb" src="${ASSETS[t]}" alt="">`).join('/'):'—'}</div><div class="dsec"><img src="${ASSETS.pole}" alt="">${k.pole.length?k.pole.map(t=>`<img class="cb" src="${ASSETS[t]}" alt="">`).join('/'):'—'}</div></div><div><b>${esc(c.who)}</b><br>Carta de Impacto del Defensor</div></div>`;
}
function promptLabel(p){ return ({planWindow:'Planes de Defensa',pickObjectives:'Eligiendo Objetivos',pickPlans:'Eligiendo Planes',removeHeroOrder:'Negociaciones',setupCards:'Preparando cartas',sabComplete:'Acción liberada',fireOrder:'Eligiendo orden',briefing:'Instrucciones y cartas',resources:'Recursos',card:'Carta '+(p.card?ACTIONS[p.card].name:''),defTurn:'Gastando relojes de arena',maneuverChoice:'Eligiendo Maniobra',maneuverMove:'Moviendo tropas',orders:'Dando Órdenes',cannonTarget:'Apuntando cañones',machineTarget:'Disparando máquinas de asedio',volley:'Descarga de Arqueros',pick:'Eligiendo bajas',poleTarget:'Lanzas',detonate:'Detonación',callTroll:'Llamada de los Trols',hospital:'Hospital',chooseTower:'Objetivo',chooseCauldron:'Caldero',chooseArea:'Espectro'})[p.type]||p.type; }

function humanPrompt(G,p){
  let s=UI.sel||{};
  const side = p.player==='I'?'inv':'def';
  let h=`<div class="pcard ${side}">`;
  switch(p.type){
    case 'fireOrder': { const ord=s.ford||[]; const T={cannon:['Orden de disparo de los Cañones','Elige qué Cañón dispara primero.'],machine:['Orden de disparo de las máquinas','Elige qué máquina de asedio dispara primero.'],pole:['Orden de las Lanzas','Elige qué Lanza ataca primero.'],order:['Orden de resolución','Elige en qué orden se resuelven tus Órdenes.']}[p.kind];
      h+=`<h3>${T[0]}</h3><p>${T[1]} Toca en el orden deseado.</p><div class="row wrap">${p.ids.map(id=>{ const i=ord.indexOf(id); return chip((i>=0?`<b>${i+1}.</b> `:'')+esc(p.labels[id]||id),'ford',`data-k="${id}"`,i>=0?'on':''); }).join('')}</div>`;
      h+=`<div class="row">${btn(ord.length===p.ids.length?'Confirmar orden':'En este orden','fordOk','','pri')}${ord.length?btn('Anular','fordClr'):''}</div>`; break; }
    case 'sabComplete': { const k=p.action, D=DACTIONS[k];
      h+=`<h3>Buscar saboteadores</h3><p>Sin Saboteadores, <b>${D.name}</b> ya tiene relojes suficientes y se completa ahora: ${esc(D.desc)}</p>`;
      if ((k==='trap'||k==='trap2') && !s.trapType){ h+=`<div class="lbl">Tipo de trampa</div><div class="row">${[['T','Trol'],['G','Goblin'],['S','Torre de asedio']].map(([q,n])=>chip(`${n} (${G.traps[q]})`,'sctrap',`data-k="${q}"`,G.traps[q]?'':'dis')).join('')}</div>`; }
      else if (k==='sharpshooter' && s.target){ const u=locInvUnits(G,s.target); h+=`<div class="lbl">Unidad a abatir en ${LOCNAME(s.target)}</div><div class="row">${['T','O','G'].filter(t=>u[t]).map(t=>chip(uIcon(t)+INV_NAME[t],'scsharp',`data-u="${t}"`)).join('')}</div>`; }
      else h+=`<div class="lbl">Elige dónde</div><div class="row wrap">${dTargets(G,k).map(t=>chip(dTargetName(G,k,t),'sctgt',`data-t="${t}"`)).join('')}</div>`;
      break; }
    case 'setupCards': {
      const src=s.preset?p.preset:p.random; const mid=src.line.slice(2,-1); const ord=(s.order&&s.order.length===mid.length&&mid.every(k=>s.order.includes(k)))?s.order:mid;
      h+=`<h3>Cartas de acción</h3><p>El reglamento recomienda las cartas <b>predefinidas</b> (línea roja) para las primeras partidas; con las <b>aleatorias</b> se roban 3 de cada fase. Las de fase 2 y 3 entran en juego; las de 4 y 5 forman tu reserva. Dentro de una misma fase puedes elegir el orden (◀ ▶).</p>`;
      h+=`<div class="row">${btn('Aleatorias','scMode','data-v="0"',s.preset?'':'pri')}${btn('Predefinidas','scMode','data-v="1"',s.preset?'pri':'')}</div>`;
      h+=`<div class="lbl">Cartas en juego</div>${lineEditor(G,['briefing','resources'],ord,'maneuver')}`;
      h+=`<div class="lbl">Reserva de cartas</div><div class="cards">${src.sup.map(k=>miniCard(G,k,'')).join('')}</div>`;
      h+=`<div class="row">${btn('Empezar con estas cartas','scOk','','pri')}</div>`; break; }
    case 'briefing': {
      const sw=s.swaps||[];
      { const line=G.line.slice(), sup=G.csup.slice(); for (const [a,b] of sw){ line[line.indexOf(a)]=b; sup[sup.indexOf(b)]=a; }
        let mid=line.slice(2,-1); if (sw.length) mid=sortedMid(mid);
        const ord=(s.order&&s.order.length===mid.length&&mid.every(k=>s.order.includes(k)))?s.order:mid;
        s.projMid=mid; s.curOrder=ord; UI.sel=s; }
      const reord = s.curOrder.join()!==G.line.slice(2,-1).join() && !sw.length;
      h+=`<h3>Fase 1 · Instrucciones</h3><p>Has recibido 14 unidades y 5 de madera. Puedes intercambiar cartas de acción (fases 2-5) con las de tu reserva por <b>1 reloj</b> para el Defensor.</p>`;
      h+=`<div class="lbl">Cartas en juego</div><div class="cards">${G.line.map(k=>miniCard(G,k, sw.some(x=>x[0]===k)?'swap': s.pickLine===k?'sel':'', 'pickLine')).join('')}</div>`;
      h+=`<div class="lbl">Reserva de cartas</div><div class="cards">${G.csup.map(k=>miniCard(G,k, sw.some(x=>x[1]===k)?'swap': '', 'pickSup')).join('')||'<small>Vacía</small>'}</div>`;
      if (sw.length) h+=`<p class="note">Intercambios: ${sw.map(([a,b])=>ACTIONS[a].name+' ⇄ '+ACTIONS[b].name).join(' · ')}</p>`;
      h+=`<div class="lbl">Orden resultante (puedes reordenar cartas de la misma fase con ◀ ▶; reordenar también cuesta 1 reloj)</div>${lineEditor(G,['briefing','resources'],s.curOrder,'maneuver')}`;
      const chg=sw.length||reord;
      h+=`<div class="row">${btn(sw.length?'Confirmar intercambio (+1 reloj)':reord?'Confirmar nuevo orden (+1 reloj)':'Continuar sin intercambiar','briefOk','', 'pri')}${chg?btn('Anular','briefClear'):''}</div>`;
      break; }
    case 'resources':
      h+=`<h3>Fase 1 · Recursos</h3><p>Descarta 1 unidad de tu reserva para obtener madera (te quedan ${G.woodPool} en el suministro). El Defensor recibe 1 reloj.</p><div class="row">`;
      for (const [t,n] of [['G',1],['O',2],['T',3]]) h+=btn(`${uIcon(t)} ${INV_NAME[t]} → +${n}`, 'res', `data-u="${t}"`, G.isup[t]?'':'dis');
      h+=`</div><div class="row">${btn('No usar','res','data-u=""')}</div>`; break;
    case 'card': h+=cardPrompt(G,p,s); break;
    case 'pickObjectives': case 'pickPlans': { const isO=p.type==='pickObjectives'; const keep=s.keep||[];
      h+=`<h3>${isO?'Objetivos del Invasor':'Planes de Defensa'}</h3><p>${isO?'Has robado 3 Objetivos: quédate con 2. Son públicos y te dan una ventaja al cumplirlos.':'Has robado 3 Planes: quédate con 2. Están ocultos y puedes jugarlos en tus fases; todos tienen un «pero».'}</p><div class="pickcards">`;
      for (const id of p.opts){ const D=isO?OBJECTIVES[id]:PLANS[id]; h+=`<button class="pc ${keep.includes(id)?'on':''}" data-act="pkeep" data-k="${id}">${cardImg(D.card)}<b>${esc(D.name)}</b></button>`; }
      h+=`</div><div class="row">${btn('Quedarme con estos 2','pkOk','',keep.length===2?'pri':'dis')}</div>`; break; }
    case 'planWindow': {
      h+=`<h3>${p.stage==='preRanged'?'Antes del combate a distancia':'Antes del cuerpo a cuerpo'}</h3>`;
      if (s.kind==='plan'){ h+=planPanel(G,s); break; }
      h+=`<p>Puedes jugar un Plan de Defensa ahora.</p><div class="plans">`;
      for (const pl of G.plans.filter(x=>!x.used)){ const D=PLANS[pl.id]; h+=`<div class="plan">${cardImg(D.card)}<div><b>${esc(D.name)}</b><small>${esc(D.good)} <i>Pero: ${esc(D.bad)}</i></small>${btn('Jugar','plplay',`data-k="${pl.id}"`)}</div></div>`; }
      h+=`</div><div class="row">${btn('Continuar sin jugar','plpass','','pri')}</div>`; break; }
    case 'removeHeroOrder':
      h+=`<h3>Negociaciones</h3><p>El Defensor ha negociado: retira del juego 1 Orden de Héroe.</p><div class="row wrap">${p.opts.map(o=>chip(`<img class="hot" src="${ASSETS['tile_ho'+o.slice(1)]}" alt="">${HERO_ORDERS[o].name}`,'rmho',`data-o="${o}"`)).join('')}</div>`; break;
    case 'defTurn': h+=defPrompt(G,p,s); break;
    case 'maneuverChoice':
      h+=`<h3>Fase 6 · Maniobra</h3><p>Mueve tropas hacia las murallas. Cada Maniobra solo una vez por turno; al menos una es obligatoria. Los relojes se entregan al final de la fase.</p><div class="row">`;
      if (p.avail.includes('major')) h+=btn('Maniobra Mayor · 7 por zona · 5 relojes','man','data-k="major"','pri');
      if (p.avail.includes('minor')) h+=btn('Maniobra Menor · 5 por zona · 3 relojes','man','data-k="minor"', p.avail.includes('major')?'':'pri');
      if (p.canStop) h+=btn('Terminar maniobras','man','data-k="none"');
      h+='</div>'; break;
    case 'maneuverMove': h+=manPrompt(G,p,s); break;
    case 'orders': h+=ordersPrompt(G,p,s); break;
    case 'cannonTarget':
      h+=`<h3>Cañón · torre ${p.tower.slice(1)}</h3><p>Elige el Asentamiento o Trinchera al que dispara.</p><div class="row">${p.opts.map(o=>chip(`${LOCNAME(o)} (${fmtI(G.areas[o].u)})`,'tgt',`data-t="${o}"`)).join('')}</div><div class="row">${btn('No disparar','tgt','data-t=""')}</div>`; break;
    case 'machineTarget': { const m=G.machines[p.machine];
      h+=`<h3>${ACTIONS[m.type].name} · ${LOCNAME(m.loc)}</h3><p>Mazo: ${m.deck.filter(x=>x==='H').length} impactos de ${m.deck.length} cartas. Elige la muralla.</p><div class="row">${p.opts.map(o=>chip(`Muralla ${o} · ${wallComps(G,o)} comp.`,'tgt',`data-t="${o}"`)).join('')}</div>${(!p.opts.length || (m.type==='ballista' && p.opts.every(o=>tot(G.walls[o].du)===0)))?`<div class="row">${btn('No disparar','tgt','data-t=""')}</div>`:''}`; break; }
    case 'poleTarget':
      h+=`<h3>Lanza · torre ${p.tower.slice(1)}</h3><div class="row">${p.opts.map(o=>chip('Muralla '+o,'tgt',`data-t="${o}"`)).join('')}</div><div class="row">${btn('No usar','tgt','data-t=""')}</div>`; break;
    case 'chooseTower':
      h+=`<h3>¿Qué torre recibe el impacto?</h3><div class="row">${p.opts.map(o=>chip('Torre '+o.slice(1)+' ('+DACTIONS[G.towers[o].mach].name+')','tower',`data-t="${o}"`)).join('')}</div>`; break;
    case 'chooseCauldron':
      h+=`<h3>¿Qué Caldero de la muralla ${p.wall} se destruye?</h3><div class="row">${p.opts.map(o=>chip('Caldero '+({G:'Goblin',O:'Orco',T:'Trol'})[o],'cdn',`data-t="${o}"`)).join('')}</div>`; break;
    case 'chooseArea':
      h+=`<h3>${esc(p.title)}</h3><div class="row">${p.opts.map(o=>chip(LOCNAME(o),'area',`data-t="${o}"`)).join('')}</div>`; break;
    case 'callTroll':
      h+=`<h3>Llamada de los Trols · muralla ${p.wall}</h3><p>Elige de dónde avanza un Trol un paso hacia la muralla (la Orden debe cumplirse si es posible).</p><div class="row">${p.opts.map(o=>chip(LOCNAME(o),'call',`data-t="${o}"`)).join('')}</div>`; break;
    case 'detonate': { const n=s.n||Math.min(p.max, wallComps(G,p.wall))||1;
      h+=`<h3>Detonación Orca · muralla ${p.wall}</h3><p>Cada Orco que estalla destruye 1 componente (hay ${wallComps(G,p.wall)}).</p>${stepper('det',n,p.max,'Orcos',"O")}<div class="row">${btn('Detonar','detOk','','pri')}</div>`; break; }
    case 'volley': h+=volleyPrompt(G,p,s); break;
    case 'pick': h+=pickPrompt(G,p,s); break;
    case 'hospital': { if (!s.hInit){ UI.sel={hInit:true, units:{M:0,S:0,V:0,...AI.defender(G,p).units}}; s=UI.sel; } const u=s.units;
      h+=`<h3>Hospital</h3><p>Elige las 2 unidades que se recuperan y vuelven al Patio. El resto no sobrevive.</p>${['M','S','V'].filter(t=>p.pool[t]).map(t=>stepper('h'+t,u[t],p.pool[t],DEF_PL[t],t)).join('')}<div class="row">${btn('Confirmar','hospOk','','pri')}</div>`; break; }
  }
  return h+'</div>';
}
const CARD_ART={artilleryman:'mMiss',briefing:'cardBack',resources:'wood',maneuver:'oFury',trainer:'T',siegetower:'siege'};
function cubes(p){ return Object.keys(p).filter(k=>p[k]).map(k=>`<img class="cb" src="${ASSETS[k]}" alt="">`.repeat(p[k])).join(''); }
function costHTML(k){
  const A=ACTIONS[k];
  if (k==='briefing') return `<span class="cc">14 ${cubes({O:1})} · 5 <img class="cb" src="${ASSETS.wood}" alt=""></span>`;
  if (k==='resources') return `<span class="cc">${cubes({G:1})}→1 ${cubes({O:1})}→2 ${cubes({T:1})}→3 <img class="cb" src="${ASSETS.wood}" alt=""></span>`;
  if (k==='maneuver') return `<span class="cc">5 → 3<img class="cb" src="${ASSETS.hg}" alt=""> · 7 → 5<img class="cb" src="${ASSETS.hg}" alt=""></span>`;
  return `<span class="cc">${A.wood?`${A.wood}<img class="cb" src="${ASSETS.wood}" alt=""> + `:''}${A.pay.map(cubes).join('<i>/</i>')}</span>`;
}
function lineEditor(G,pre,mid,post){
  const fx=k=>`<div class="lec">${miniCard(G,k,'')}<div class="lea"></div></div>`;
  let h='<div class="cards lineed">'+pre.map(fx).join('');
  mid.forEach((k,i)=>{ const ph=ACTIONS[k].ph; const l=i>0&&ACTIONS[mid[i-1]].ph===ph, r=i<mid.length-1&&ACTIONS[mid[i+1]].ph===ph;
    h+=`<div class="lec">${miniCard(G,k,'')}<div class="lea">${l?`<button data-act="lmove" data-i="${i}" data-dir="-1" aria-label="Mover a la izquierda">◀</button>`:'<span></span>'}${r?`<button data-act="lmove" data-i="${i}" data-dir="1" aria-label="Mover a la derecha">▶</button>`:'<span></span>'}</div></div>`; });
  return h+post.split(',').map(fx).join('')+'</div>';
}
function miniCard(G,k,cls,act){
  const A=ACTIONS[k]; const used=G.used[k]; const st = used==='skip'?'skip': used?'used':'';
  const cur = G.step==='inv' && G.line[G.cardIdx]===k ? 'cur':'';
  return `<button class="mc ${cls} ${st} ${cur}" ${act?`data-act="${act}" data-k="${k}"`:`data-act="zoomcard" data-c="${A.card}"`} title="${esc(A.name+': '+A.desc)}"><img src="${ASSETS['card_'+A.card]}" alt="${esc(A.name)}">${G.spies[k]?`<img class="spytok" src="${ASSETS.spy}" alt="Espía">`:''}${st==='used'?'<span class="mcst">usada</span>':st==='skip'?'<span class="mcst">pasada</span>':''}</button>`;
}
function bigCard(G,k){
  const A=ACTIONS[k];
  return `<div class="bc"><img src="${ASSETS['card_'+A.card]}" alt="${esc(A.name)}">${G.spies[k]?`<img class="spytok" src="${ASSETS.spy}" alt="Espía">`:''}<p>${esc(A.desc)}</p></div>`;
}
function cardImg(id,cls=''){ return `<img class="cimg ${cls}" src="${ASSETS['card_'+id]}" alt="">`; }
function cardPrompt(G,p,s){
  const A=ACTIONS[p.card]; const key=p.card;
  if (s.card!==key){ UI.sel={card:key, pay:p.payOpts.length?0:null, target:null, bluffs:[], trainer:[]}; s=UI.sel; }
  let h=`<h3>Fase ${A.ph} · ${PHASE_NAMES[A.ph]}</h3>${bigCard(G,key)}<p class="cost">Coste: ${cardCostText(key)}${G.spies[key]?' <b>+1 unidad (Espía)</b>':''}</p>`;
  if (!p.payOpts.length || !p.targets.length){
    h+=`<p class="note">${!p.payOpts.length?'No tienes recursos suficientes.':'No hay ningún lugar válido.'}</p><div class="row">${btn('Pasar','cardSkip','','pri')}</div>`; return h; }
  h+=`<div class="lbl">Pago</div><div class="row">${p.payOpts.map((o,i)=>chip(payText(o)+(A.wood?` + ${A.wood} madera`:''),'cpay',`data-i="${i}"`,s.pay===i?'on':'')).join('')}</div>`;
  if (G.spies[key]) h+=`<div class="lbl">Unidad extra por el Espía</div><div class="row">${['G','O','T'].filter(t=>G.isup[t]>((p.payOpts[s.pay]||{})[t]||0)).map(t=>chip(uIcon(t)+INV_NAME[t],'cspy',`data-u="${t}"`,s.spyUnit===t?'on':'')).join('')}</div>`;
  if (key==='trainer'){
    h+=`<div class="lbl">Asentamiento de cada Trol</div>`;
    for (let i=0;i<2;i++) h+=`<div class="row">Trol ${i+1}: ${['WF','EF'].map(f=>chip(LOCNAME(f),'ctrain',`data-i="${i}" data-t="${f}"`,s.trainer[i]===f?'on':'')).join('')}</div>`;
  } else if (A.ritual){
    h+=`<div class="lbl">Objetivo real (toca en el mapa o aquí)</div><div class="row wrap">${p.targets.map(t=>chip(uiRitualLoc(t),'ctgt',`data-t="${t}"`,s.target===t?'on':'')).join('')}</div>`;
    if (s.target) h+=`<div class="lbl">Faroles (hasta 2, opcionales)</div><div class="row wrap">${p.targets.filter(t=>t!==s.target).map(t=>chip(uiRitualLoc(t),'cbluff',`data-t="${t}"`,s.bluffs.includes(t)?'on':'')).join('')}</div>`;
  } else {
    h+=`<div class="lbl">Dónde (toca en el mapa o aquí)</div><div class="row wrap">${p.targets.map(t=>chip(targetName(G,key,t),'ctgt',`data-t="${t}"`,s.target===t?'on':'')).join('')}</div>`;
  }
  const ready = s.pay!=null && (key==='trainer'? s.trainer.filter(Boolean).length===2 : !!s.target) && (!G.spies[key]||s.spyUnit);
  h+=`<div class="row">${btn('Usar '+A.name,'cardUse','',ready?'pri':'dis')}${btn('Pasar','cardSkip')}</div>`;
  return h;
}
function targetName(G,key,t){
  if (PATHS.find(p=>p.id===t)){ const P=PATHS.find(p=>p.id===t); return `Camino ${LOCNAME(P.from)} → ${LOCNAME(P.to)}`; }
  if (G.machines[t]){ const m=G.machines[t]; return `${ACTIONS[m.type].name} (${LOCNAME(m.loc)})`; }
  return LOCNAME(t);
}
function uiRitualLoc(t){ const G=UI.game.G; if (HERO_ORDERS[t]) return 'Orden: '+HERO_ORDERS[t].name; if (G.machines[t]) return targetName(G,'',t); return LOCNAME(t); }

// ----- defender prompt -----
function defPrompt(G,p,s){
  let h=`<h3>Defensor · ${G.hg} reloj${G.hg!==1?'es':''} de arena</h3>`;
  if (s.kind==='move' && s.unit){
    h+=`<p>Mueve ${s.hero?HEROES[s.hero].name:DEF_NAME[s.unit]} desde ${LOCNAME(s.from)}: toca un destino resaltado.</p>`;
    if (s.swapTo){ h+=`<div class="lbl">${LOCNAME(s.swapTo)} está lleno. Intercambiar con:</div><div class="row">${swapCandidates(G,s.from,s.swapTo,s.unit).map(t=>chip(uIcon(t)+DEF_NAME[t],'dswap',`data-u="${t}"`)).join('')}</div>`; }
    h+=`<div class="row wrap">${defDests(G,s.from,s.unit,s.hero).map(d=>chip(LOCNAME(d),'ddest',`data-t="${d}"`)).join('')}</div>`;
    if (s.hero){ const o=s.hero==='officer'?'warrior':'officer'; const a=heroLoc(G,s.hero), b=heroLoc(G,o);
      if (!G.heroGone[o] && WALLS[a] && WALLS[b] && WALLS[a].adj.includes(b)) h+=`<div class="row">${btn(`Intercambiar con ${HEROES[o].name} (${b}) · ${moveCost(G,a,b)} reloj`,'dhswap',`data-h="${o}"`)}</div>`; }
    h+=`<div class="row">${btn('Cancelar','dcancel')}</div>`;
    return h;
  }
  if (s.kind==='move' && s.from){
    const hs = WALLS[s.from]?G.walls[s.from].heroes: s.from==='courtyard'?G.heroCourt:[];
    h+=`<p>${LOCNAME(s.from)}: ¿qué unidad mueves? (1 reloj por movimiento)</p><div class="row wrap">`;
    for (const t of ['M','S','V']) if (spotHas(G,s.from,t)) h+=chip(uIcon(t)+DEF_NAME[t]+(TOWERS[s.from]?'':` ×${dspot(G,s.from)[t]}`),'dunit',`data-u="${t}"`);
    for (const hh of hs) h+=chip(uIcon(hh)+HEROES[hh].name,'dhero',`data-h="${hh}"`);
    h+=`</div><div class="row">${btn('Cancelar','dcancel')}</div>`; return h;
  }
  if (s.kind==='target'){
    const D=DACTIONS[s.action];
    h+=`<p>Completa <b>${D.name}</b>: ${esc(D.desc)}</p>`;
    if ((s.action==='trap'||s.action==='trap2') && !s.trapType){ h+=`<div class="lbl">Tipo de trampa</div><div class="row">${[['T','Trol'],['G','Goblin'],['S','Torre de asedio']].map(([k,n])=>chip(`${n} (${G.traps[k]})`,'dtrap',`data-k="${k}"`,G.traps[k]?'':'dis')).join('')}</div>`; }
    else if (s.action==='sharpshooter' && s.target){ const u=locInvUnits(G,s.target); h+=`<div class="lbl">Unidad a abatir en ${LOCNAME(s.target)}</div><div class="row">${['T','O','G'].filter(t=>u[t]).map(t=>chip(uIcon(t)+INV_NAME[t],'dsharp',`data-u="${t}"`)).join('')}</div>`; }
    else { const ts=dTargets(G,s.action); h+=`<div class="lbl">Elige dónde (mapa o lista)</div><div class="row wrap">${ts.map(t=>chip(dTargetName(G,s.action,t),'dtgt',`data-t="${t}"`)).join('')}</div>`; }
    h+=`<div class="row">${btn('Cancelar','dcancel')}</div>`; return h;
  }
  if (s.kind==='hero'){ return h+heroOrderPanel(G,s); }
  if (s.kind==='plan'){ return h+planPanel(G,s); }
  h+=`<p>Toca una unidad en el mapa para moverla, o invierte relojes en un edificio. ${G.hg>0?'Debes gastarlos todos antes de continuar.':''}</p>`;
  // buildings
  h+=`<div class="blds">`;
  for (const b of ['forge','workshop','scouts','cathedral','barracks','guards']){
    const acts=Object.keys(DACTIONS).filter(k=>DACTIONS[k].b===b);
    const dm=G.rituals.find(r=>r.type==='demon'&&r.loc===b);
    h+=`<details class="bd" ${UI.openB===b?'open':''} data-b="${b}"><summary>${BUILDINGS[b].name}${G.blockedB[b]?' <span class="tag bad">cerrado</span>':''}${G.sab[b]?` <span class="tag bad">saboteador +${G.sab[b]}</span>`:''}${dm?' <span class="tag bad">ritual Demonio</span>':''}</summary>`;
    for (const k of acts){ const D=DACTIONS[k]; const cost=dcost(G,k), have=G.progress[k]||0, done=G.done[k]&&!D.repeat; const can=!done && (G.hg>0 || have>=cost);
      const ts=dTargets(G,k); const blocked = have+1>=cost && !ts.length;
      h+=`<div class="act ${done?'done':''}"><div class="an"><b>${D.name}</b><small>${esc(D.desc)}</small></div><div class="ap">${Array.from({length:cost},(_,i)=>`<span class="hgs${i<have?' on':''}${i>=D.cost?' sab':''}"><img src="${ASSETS.hg}" alt=""></span>`).join('')}</div>`;
      h+= done? '<span class="tag">hecho</span>' : `<button class="sb ${(!can||blocked)?'dis':''}" data-act="dinv" data-k="${k}" title="${blocked?'Sin objetivo válido':''}">${have>=cost?'Completar':'+1'}</button>${cost-have>1 && G.hg>=cost-have && !blocked?`<button class="sb wide" data-act="dfill" data-k="${k}">Completar</button>`:''}`;
      h+='</div>'; }
    h+='</details>'; }
  h+='</div>';
  // defense plans
  const hand=G.plans.filter(x=>!x.used);
  if (hand.length){ h+=`<div class="lbl">Planes de Defensa (ocultos)</div><div class="plans">`;
    for (const pl of hand){ const D=PLANS[pl.id]; h+=`<div class="plan">${cardImg(D.card)}<div><b>${esc(D.name)}</b><small>${esc(D.good)} <i>Pero: ${esc(D.bad)}</i></small>${btn('Jugar','plplay',`data-k="${pl.id}"`)}</div></div>`; }
    h+='</div>'; }
  if (G.hgW>0) h+=`<p class="note">Tienes ${G.hgW} reloj(es) extra solo para el Taller.</p>`;
  // hero orders
  h+=`<div class="lbl">Órdenes heroicas (gratis, una por héroe y turno)</div><div class="row wrap">`;
  for (const [o,O] of Object.entries(HERO_ORDERS)){ const off=G.orderUsed[o]||G.ordersRemoved[o]; const pos=G.rituals.find(r=>r.type==='possession'&&r.loc===o);
    h+=chip(`<img class="hot" src="${ASSETS['ho'+o.slice(1)]}" alt="">${O.name}${pos?' ⚠':''}`,'horder',`data-o="${o}" title="${esc(O.desc)}"`, off||(G.heroUsed.officer&&G.heroUsed.warrior)?'dis':''); }
  h+='</div>';
  const canDone = G.hg===0 || !anySpendPossible(G);
  h+=`<div class="row">${btn(G.hg===0?'Terminar fase del Defensor':(canDone?'Descartar relojes y terminar':`Te quedan ${G.hg} relojes`),'ddone','',canDone?'pri':'dis')}</div>`;
  return h;
}
function planPanel(G,s){
  const D=PLANS[s.id]; let h=`<div class="plan big">${cardImg(D.card)}<div><b>${esc(D.name)}</b><small>${esc(D.good)} <i>Pero: ${esc(D.bad)}</i></small></div></div>`;
  const go=extra=>btn('Jugar el Plan','plgo',extra||'','pri');
  switch(s.id){
    case 'marmol': case 'agaria': { const ws=WALL_IDS.filter(w=>s.id!=='marmol'||wallComps(G,w)<2); h+=`<div class="lbl">Elige la muralla</div><div class="row wrap">${ws.map(w=>chip(`Muralla ${w} · ${wallComps(G,w)} piezas · ${invMeleeStr(G,w,false)} vs ${defMeleeStr(G,w)}`,'pltgt',`data-t="${w}"`,s.target===w?'on':'')).join('')}</div>`; if (s.target) h+=`<div class="row">${go()}</div>`; break; }
    case 'sudor': { const ws=WALL_IDS.filter(w=>G.walls[w].heroes.length); h+=`<div class="lbl">Muralla con Héroe</div><div class="row wrap">${ws.map(w=>chip(`Muralla ${w} (${G.walls[w].heroes.map(x=>HEROES[x].name).join(', ')})`,'pltgt',`data-t="${w}"`,s.target===w?'on':'')).join('')||'<small>Ningún Héroe está en una muralla.</small>'}</div>`; if (s.target) h+=`<div class="row">${go()}</div>`; break; }
    case 'farlorn': { const u=s.units||(UI.sel.units={M:0,S:0,V:0}); h+=`<div class="lbl">Unidades del Patio que sacrificas</div>`; for (const t of ['M','S','V']) if (G.courtyard[t]) h+=stepper('f'+t,u[t],G.courtyard[t],DEF_PL[t],t);
      h+=`<div class="lbl">Asentamiento objetivo</div><div class="row">${['WF','EF'].map(f=>chip(`${LOCNAME(f)} (${fmtI(G.areas[f].u)})`,'pltgt',`data-t="${f}"`,s.target===f?'on':'')).join('')}</div>`;
      if (s.target && tot(u)) h+=`<div class="row">${go()}</div>`; break; }
    case 'reasignaciones': { const acts=Object.keys(G.progress).filter(k=>(G.progress[k]||0)>0 && !(G.done[k]&&!DACTIONS[k].repeat)); const sel=s.acts||(UI.sel.acts=acts.slice());
      h+=`<div class="lbl">Acciones a vaciar</div><div class="row wrap">${acts.map(k=>chip(`${BUILDINGS[DACTIONS[k].b].name}: ${DACTIONS[k].name} (${G.progress[k]})`,'plact',`data-k="${k}"`,sel.includes(k)?'on':'')).join('')||'<small>No hay relojes en acciones sin acabar.</small>'}</div><div class="row">${go()}</div>`; break; }
    default: h+=`<div class="row">${go()}</div>`;
  }
  return h+`<div class="row">${btn('Cancelar','dcancel')}</div>`;
}
function dTargetName(G,a,t){
  if (TOWERS[t]) return 'Torre '+t.slice(1);
  if (PATHS.find(p=>p.id===t)) return targetName(G,'',t);
  if (G.machines[t]) return targetName(G,'',t);
  if (ACTIONS[t]) return 'Carta '+ACTIONS[t].name;
  if (t==='W'||t==='E') return t==='W'?'Lado Oeste':'Lado Este';
  return LOCNAME(t);
}
function heroOrderPanel(G,s){
  const O=HERO_ORDERS[s.order]; let h=`<p><b>${O.name}</b>: ${esc(O.desc)}</p>`;
  const heroes=['officer','warrior'].filter(x=>!G.heroUsed[x]);
  h+=`<div class="lbl">Héroe</div><div class="row">${heroes.map(x=>chip(uIcon(x)+HEROES[x].name+' ('+LOCNAME(heroLoc(G,x))+')','hsel',`data-h="${x}"`,s.hero===x?'on':'')).join('')}</div>`;
  if (s.hero){
    const hl=heroLoc(G,s.hero);
    if (s.order==='h1'){ h+=`<div class="lbl">Unidad del Patio</div><div class="row">${['V','S','M'].filter(t=>G.courtyard[t]).map(t=>chip(uIcon(t)+DEF_NAME[t],'hgo',`data-u="${t}"`)).join('')||'<small>El Patio está vacío.</small>'}</div>`; if(!WALLS[hl]) h+='<p class="note">El héroe debe estar en una muralla.</p>'; }
    if (s.order==='h3'){ const ws=WALL_IDS.filter(w=>WALLS[hl]&&WALLS[w].side===WALLS[hl].side&&tot(G.walls[w].du)); h+=`<div class="lbl">Unidad a retirar</div><div class="row wrap">${ws.map(w=>['V','S','M'].filter(t=>G.walls[w].du[t]).map(t=>chip(`${w}: ${DEF_NAME[t]}`,'hgo',`data-w="${w}" data-u="${t}"`)).join('')).join('')}</div>`; }
    if (s.order==='h2'){
      if (!s.from){ h+=`<div class="lbl">Unidad que va al edificio elegido</div><div class="row wrap">${defSpotsWithUnits(G).map(l=>['V','S','M'].filter(t=>spotHas(G,l,t)).map(t=>chip(`${LOCNAME(l)}: ${DEF_NAME[t]}`,'h2u',`data-l="${l}" data-u="${t}"`)).join('')).join('')}</div>`; }
      else if (!s.action){ h+=`<div class="lbl">Acción que recibe +1 reloj</div><div class="row wrap">${Object.keys(DACTIONS).filter(k=>!['guards','barracks'].includes(DACTIONS[k].b)&&investable(G,k)).map(k=>chip(`${BUILDINGS[DACTIONS[k].b].name}: ${DACTIONS[k].name} (${G.progress[k]||0}/${dcost(G,k)})`,'h2a',`data-k="${k}"`)).join('')}</div>`; }
      else { const k=s.action; const needT=(G.progress[k]||0)+1>=dcost(G,k);
        if (!needT) h+=`<div class="row">${btn('Confirmar','h2ok','','pri')}</div>`;
        else if ((k==='trap'||k==='trap2') && !s.trapType) h+=`<div class="row">${[['T','Trol'],['G','Goblin'],['S','Torre']].map(([q,n])=>chip(n,'h2trap',`data-k="${q}"`,G.traps[q]?'':'dis')).join('')}</div>`;
        else if (k==='sharpshooter' && s.target){ const u=locInvUnits(G,s.target); h+=`<div class="row">${['T','O','G'].filter(t=>u[t]).map(t=>chip(INV_NAME[t],'h2sharp',`data-u="${t}"`)).join('')}</div>`; }
        else h+=`<div class="row wrap">${dTargets(G,k).map(t=>chip(dTargetName(G,k,t),'h2t',`data-t="${t}"`)).join('')}</div>`; }
    }
  }
  return h+`<div class="row">${btn('Cancelar','dcancel')}</div>`;
}

// ----- maneuver -----
function manPrompt(G,p,s){
  const M=G.man; let h=`<h3>${p.bonus?'Asalto planificado · movimiento extra':`Maniobra ${p.k===7?'Mayor':'Menor'} · paso ${p.step+1}/4`}</h3><p><b>${MSTEPS[p.step]}</b>. Hasta ${p.k} unidades desde cada ${p.step===3?'… a cada Asentamiento':'zona'}.${p.step===1?' Mueve primero la Trinchera 7 si quieres que el 6 avance hasta él.':''}${p.step===2?' Con Intendente, 1 unidad puede saltar la Trinchera e ir directa a la muralla.':''}</p>`;
  const srcs=moveSources(G,p.step).filter(x=>{ const mv=movableAt(G,x); return mv.G+mv.O+mv.T+mv.siege>0; });
  if (!s.from){
    if (!srcs.length) h+='<p class="note">No hay unidades que puedan moverse en este paso.</p>';
    else h+=`<div class="lbl">Origen</div><div class="row wrap">${srcs.map(x=>{ const mv=movableAt(G,x); const used=x==='supply'?'':` · ${(M.moved[x]||0)}/${p.k}`; return chip(`${x==='supply'?'Suministro':LOCNAME(x)} (${fmtI(mv)}${mv.siege?' + torre':''})${used}`,'msrc',`data-t="${x}"`); }).join('')}</div>`;
  } else {
    const mv=movableAt(G,s.from); const u=s.units;
    h+=`<div class="lbl">Desde ${s.from==='supply'?'el Suministro':LOCNAME(s.from)}</div>`;
    for (const t of ['T','O','G']) if (mv[t]) h+=stepper('m'+t,u[t],mv[t],INV_PL[t],t);
    if (mv.siege) h+=stepper('msiege',u.siege,mv.siege,'Torres de asedio','siege');
    const dests=moveDests(G,p.step,s.from);
    h+=`<div class="lbl">Destino (toca en el mapa)</div><div class="row wrap">${dests.map(d=>{ const lim = p.step===3? `${M.moved['sup>'+d]||0}/${p.k} enviados · `:''; return chip(`${LOCNAME(d)} · ${lim}libres ${roomAt(G,d)}`,'mdst',`data-t="${d}"`); }).join('')}</div>`;
    h+=`<div class="row">${btn('Cambiar origen','mclear')}</div>`;
  }
  h+=`<div class="row">${btn(p.step<3?'Siguiente paso →':'Terminar esta Maniobra','mnext','','pri')}</div>`;
  return h;
}
function ordersPrompt(G,p,s){
  if (!s.ordersInit){ UI.sel={ordersInit:true, mode:'open', place:{}}; s=UI.sel; }
  const pool=G.orders.pool.slice(); for (const o of Object.values(s.place)) pool.splice(pool.indexOf(o),1);
  let h=`<h3>Órdenes</h3><p>Abierta: 1 ficha boca arriba, gratis. Secretas: varias boca abajo (una por muralla) por 1 reloj.</p><div class="row">${chip('Abierta','omode','data-m="open"',s.mode==='open'?'on':'')}${chip('Secretas (+1 reloj)','omode','data-m="classified"',s.mode==='classified'?'on':'')}</div>`;
  const walls=WALL_IDS.filter(w=>tot(G.walls[w].iu)>0);
  if (!walls.length) h+='<p class="note">No tienes unidades en las murallas.</p>';
  for (const w of walls){ const u=G.walls[w].iu;
    h+=`<div class="orow"><b>Muralla ${w}</b> <small>${fmtI(u)}</small><div class="row wrap">`;
    for (const o of ['fury','det','call','bluff']){ const avail = s.place[w]===o || pool.includes(o); if (!avail) continue;
      const ok = o==='bluff' || (o==='fury'&&u.G) || (o==='det'&&u.O) || (o==='call'&&u.T); if(!ok) continue;
      h+=chip(ORDER_NAMES[o],'oplace',`data-w="${w}" data-o="${o}"`,s.place[w]===o?'on':''); }
    h+='</div></div>'; }
  h+=`<p class="note">Fichas disponibles: ${G.orders.pool.map(o=>ORDER_NAMES[o]).join(', ')||'ninguna'}${G.orders.removed.length?` · retiradas: ${G.orders.removed.map(o=>ORDER_NAMES[o]).join(', ')}`:''}</p>`;
  const n=Object.keys(s.place).length;
  h+=`<div class="row">${btn(n?'Dar órdenes':'Sin órdenes','oOk','','pri')}</div>`;
  return h;
}
function volleyPrompt(G,p,s){
  if (!s.vInit){ const sug=AI.defender(G,p); UI.sel={vInit:true, assign:{...sug.assign}}; s=UI.sel; }
  let h=`<h3>Descarga de Arqueros</h3><p>Cada grupo dispara a una Trinchera. La fuerza total mata invasores de esa fuerza (un Trol necesita 3).${G.blessing?' Con la Bendición, los Arqueros de ese lado disparan juntos al misma Trinchera.':''}</p>`;
  const rl=r=>`${LOCNAME(r)} (${fmtI(G.areas[r].u)})${G.areas[r].mach.some(id=>G.machines[id].type==='mantelet')?' 🛡':''}`;
  for (const x of p.sources){ const a=s.assign[x.id]; const canSplit=x.n>1&&x.opts.length>1;
    h+=`<div class="orow"><b>${LOCNAME(x.id)}</b> <small>${x.n} Arquero${x.n>1?'es':''}</small>`;
    if (a && typeof a==='object'){ const used=Object.values(a).reduce((p,q)=>p+q,0);
      h+=`<div class="row wrap">${x.opts.map(r=>`<span class="chip">${rl(r)} ${btn('−','vstep',`data-s="${x.id}" data-t="${r}" data-d="-1"`,(a[r]||0)>0?'':'dis')} <b>${a[r]||0}</b> ${btn('+','vstep',`data-s="${x.id}" data-t="${r}" data-d="1"`,used<x.n?'':'dis')}</span>`).join('')}${chip('Todos a uno','vsplit',`data-s="${x.id}" data-v="0"`)}</div>`; }
    else h+=`<div class="row wrap">${x.opts.map(r=>chip(rl(r),'vset',`data-s="${x.id}" data-t="${r}"`,a===r?'on':'')).join('')}${chip('No disparar','vset',`data-s="${x.id}" data-t=""`,!a?'on':'')}${canSplit?chip('Repartir Arqueros','vsplit',`data-s="${x.id}" data-v="1"`):''}</div>`;
    h+='</div>'; }
  const vol={}; for (const x of p.sources) for (const [r,k] of volAlloc(x,s.assign[x.id])) if (k) vol[r]=(vol[r]||0)+k;
  h+=`<p class="note">${Object.entries(vol).map(([r,v])=>`${LOCNAME(r)}: fuerza ${v}`).join(' · ')||'Sin disparos'}</p><div class="row">${btn('Disparar','vOk','','pri')}</div>`;
  return h;
}
function pickPrompt(G,p,s){
  const r=p.rule; const str=r.str;
  if (!s.pInit){ const sug=(p.player==='I'?AI.invader:AI.defender)(G,p); UI.sel={pInit:true, units:{...Object.fromEntries(Object.keys(p.pool).map(k=>[k,0])),...sug.units}}; s=UI.sel; }
  const names = str===INV_STR? INV_PL : DEF_PL;
  const sum=Object.keys(s.units).reduce((a,k)=>a+s.units[k]*str[k],0), n=tot(s.units);
  let h=`<h3>${esc(p.title)}</h3>`;
  if (r.exact!=null) h+=`<p>Elige exactamente ${r.exact} unidad${r.exact>1?'es':''}.</p>`;
  if (r.max!=null) h+=`<p>Fuerza disponible: <b>${r.max}</b>${r.must?' (debes eliminar la mayor fuerza posible)':''}. Elegido: ${sum}.</p>`;
  if (r.best!=null) h+=`<p>Ventaja <b>${r.adv}</b>: elige bajas hasta reducirla al mínimo posible (${r.best}). Elegido: ${sum}.</p>`;
  for (const k of Object.keys(p.pool)) if (p.pool[k]) h+=stepper('p'+k,s.units[k]||0,p.pool[k],names[k]+` (F${str[k]})`,k);
  h+=`<div class="row">${btn('Confirmar','pOk','','pri')}</div>`;
  return h;
}

// ---------- inspector ----------
function inspector(G,z){
  let t='', b='';
  if (WALLS[z]){ const g=G.walls[z]; t='Muralla '+z+(WALLS[z].side==='W'?' (lado Oeste)':' (lado Este)');
    b+=`<div>Invasores: ${fmtI(g.iu)}${g.siege.length?' + Torre de asedio':''} · espacios ${tot(g.iu)}/${wallInvCap(G,z)}</div>`;
    b+=`<div>Defensores: ${fmtD(g.du)}${g.heroes.length?' + '+g.heroes.map(h=>HEROES[h].name).join(', '):''} · espacios ${tot(g.du)}/${wallDefCap(G,z)}</div>`;
    b+=`<div>Componentes: ${wallComps(G,z)} · Calderos: ${WALLS[z].cauldrons.length?(g.cauldrons.map(c=>({G:'Goblin',O:'Orco',T:'Trol'})[c]).join(', ')||'ninguno')+` (${WALLS[z].cauldrons.length} espacio${WALLS[z].cauldrons.length>1?'s':''})`:'sin espacio'}</div>`;
    if (g.equip.length) b+=`<div>Equipo: ${g.equip.map(e=>ACTIONS[e].name).join(', ')}</div>`;
    b+=`<div><b>Fuerza ahora: Invasor ${invMeleeStr(G,z,false)} · Defensor ${defMeleeStr(G,z)}</b>${siegeAt(G,z)?' (torre de asedio: sin muros ni caldero)':''}</div>`;
    b+=`<div><small>Trincheras: ${WALLS[z].ramparts.map(r=>LOCNAME(r)).join(', ')} · Torres: ${WALLS[z].towers.map(x=>x.slice(1)).join(', ')}</small></div>`; }
  else if (AREAS[z]){ const g=G.areas[z]; t=LOCNAME(z); b+=`<div>${fmtI(g.u)} · ${tot(g.u)}/${AREAS[z].cap}</div>`;
    if (g.mach.length) b+=`<div>Máquinas: ${g.mach.map(id=>{ const m=G.machines[id]; return (ACTIONS[m.type==='siege'?'siegetower':m.type]||{name:m.type}).name+(m.deck?` (${m.deck.filter(x=>x==='H').length}/${m.deck.length})`:''); }).join(', ')}</div>`;
    if (g.train.length) b+=`<div>Entrenamiento: ${g.train.map(x=>ACTIONS[x].name).join(', ')}</div>`;
    b+=`<div><small>Conecta con: ${nextSteps(z).map(LOCNAME).join(', ')}</small></div>`; }
  else if (TOWERS[z]){ const g=G.towers[z]; t='Torre '+z.slice(1); b+=`<div>${g.mach?DACTIONS[g.mach].name:'Sin máquina'} · Arqueros ${g.m}/2</div><div><small>Murallas: ${TOWERS[z].walls.join(', ')} · enfrente: ${TOWERS[z].opp.map(LOCNAME).join(', ')}</small></div>`; }
  else if (z==='courtyard'){ t='Patio'; b=`<div>${fmtD(G.courtyard)}${G.heroCourt.length?' + '+G.heroCourt.map(h=>HEROES[h].name).join(', '):''}</div>`; }
  else if (BUILDINGS[z]){ t=BUILDINGS[z].name; const hold=z==='barracks'?G.barracks:z==='guards'?G.guards:z==='hospital'?G.hospital:BUILD_HOLD.includes(z)?G.bunits[z]:null; if(hold) b+=`<div>${fmtD(hold)||'Sin unidades'}</div>`; b+=Object.keys(DACTIONS).filter(k=>DACTIONS[k].b===z).map(k=>`<div><b>${DACTIONS[k].name}</b> (${G.progress[k]||0}/${dcost(G,k)}${G.done[k]?', hecho':''}): <small>${esc(DACTIONS[k].desc)}</small></div>`).join(''); }
  else if (z.startsWith('P')){ const P=PATHS.find(p=>p.id===z); t=`Camino ${LOCNAME(P.from)} → ${LOCNAME(P.to)}`; const g=G.paths[z]; b=`<div>${g.bridge?'Puente. ':''}${g.trap&&(sees('D')||g.trap.rev)?'Trampa: '+{G:'Goblin',T:'Trol',S:'Torre de asedio'}[g.trap.type]:'Sin trampas visibles'}</div>`; }
  else if (G.machines[z]){ const m=G.machines[z]; t=(ACTIONS[m.type==='siege'?'siegetower':m.type]||{}).name; b=`<div>${esc((ACTIONS[m.type==='siege'?'siegetower':m.type]||{}).desc||'')}</div>${m.deck?`<div>Mazo: ${m.deck.filter(x=>x==='H').length} impactos / ${m.deck.length}</div>`:''}`; }
  return `<div class="insp"><div class="insp-h"><b>${esc(t)}</b><button class="x" data-act="closeInsp">×</button></div>${b}</div>`;
}

// ---------- zone clicks ----------
function onZone(z){
  const p=curPrompt(); const G=UI.game.G; const s=UI.sel||{};
  const H=highlights();
  if (!isHumanTurn() || UI.handoff || !H.has(z)){ if (document.body.classList.contains('phoneland')){ uxBreakdown(z); return; } UI.inspect=z; renderPanel(); return; }
  UI.inspect=null;
  switch(p.type){
    case 'card': if (ACTIONS[p.card].ritual && s.target && s.target!==z){ toggleBluff(z); } else { UI.sel.target=z; } break;
    case 'cannonTarget': case 'poleTarget': case 'machineTarget': respond({target:z}); return;
    case 'callTroll': respond({from:z}); return;
    case 'chooseTower': respond({tower:z}); return;
    case 'chooseArea': respond({area:z}); return;
    case 'maneuverMove':
      if (s.from && moveDests(G,p.step,s.from).includes(z)) { doMove(z); return; }
      selectManSource(z); break;
    case 'orders': UI.inspect=z; break;
    case 'planWindow': if (s.kind==='plan') UI.sel.target=z; break;
    case 'defTurn': defZone(z); return;
    case 'volley': UI.sel.src = UI.sel.src===z?null:z; break;
  }
  render();
}
function toggleBluff(z){ const b=UI.sel.bluffs; const i=b.indexOf(z); if(i>=0) b.splice(i,1); else if (b.length<2) b.push(z); }
function selectManSource(z){ const G=UI.game.G; const mv=movableAt(G,z); const M=G.man; const left=M.k-(M.moved[z]||0);
  const u={G:0,O:0,T:0,siege:0}; let n=0; for (const t of ['T','O','G']){ const m=Math.min(mv[t],left-n); u[t]=Math.max(0,m); n+=u[t]; }
  if (mv.siege && n<left) u.siege=1;
  UI.sel={from:z, units:u}; }
function doMove(to){ const s=UI.sel; const G=UI.game.G; const units={...s.units};
  const room=roomAt(G,to)-(WALLS[to]?(units.siege||0):0); let n=units.G+units.O+units.T;
  // trim automatically to the room left (keeping strongest)
  if (n>room){ let over=n-room; for (const t of ['G','O','T']){ const d=Math.min(units[t],over); units[t]-=d; over-=d; } }
  const vias=(G.man&&G.man.step>=1&&G.man.step<=2&&typeof qmVias==='function')?qmVias(G,s.from,to):[];
  if (vias.length>1){ const fromZ=s.from; polChoose('Intendente: ¿qué Trinchera ignora la unidad?', vias.map(v=>({v, t:LOCNAME(v)})), v=>{ respond({kind:'move',from:fromZ,to,units,via:v}, ()=>{ const mv=movableAt(UI.game.G,fromZ); if (UI.game.prompt && UI.game.prompt.type==='maneuverMove' && tot(mv)+mv.siege>0) { selectManSource(fromZ); render(); } }); }); return; }
  respond({kind:'move',from:s.from,to,units}, ()=>{ const mv=movableAt(UI.game.G,s.from); if (UI.game.prompt && UI.game.prompt.type==='maneuverMove' && tot(mv)+mv.siege>0) { selectManSource(s.from); render(); } });
}
function defZone(z){
  const G=UI.game.G; const s=UI.sel||{};
  if (s.kind==='plan'){ UI.sel.target=z; render(); return; }
  if (s.kind==='target'){
    if (s.action==='sharpshooter'){ UI.sel.target=z; render(); return; }
    respond({kind:'invest',action:s.action,n:s.n||1,target:z,trapType:s.trapType}); return; }
  if (s.kind==='move' && s.unit){ defDest(z); return; }
  UI.sel={kind:'move',from:z}; render();
}
function defDest(z){
  const G=UI.game.G; const s=UI.sel;
  if (s.hero){ respond({kind:'move',hero:s.hero,to:z}); return; }
  if (!legalDefMove(G,s.from,z,s.unit)) { respond({kind:'move',from:s.from,to:z,unit:s.unit}); return; }
  const sw=swapCandidates(G,s.from,z,s.unit);
  if (sw.length===1){ respond({kind:'swap',from:s.from,to:z,unit:s.unit,unit2:sw[0]}); return; }
  if (sw.length>1){ UI.sel.swapTo=z; render(); return; }
  toast(legalDefMove(G,s.from,z,s.unit));
}

// ---------- panel actions ----------
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]'); if (!b) return;
  if (b.classList.contains('dis')) { return; }
  const a=b.dataset.act, d=b.dataset; const G=UI.game?UI.game.G:null; const p=curPrompt(); const s=UI.sel||{};
  const R=()=>render();
  switch(a){
    case 'newgame': showSetup(); return;
    case 'pkeep': { const k=s.keep?s.keep.slice():[]; const i=k.indexOf(d.k); if (i>=0) k.splice(i,1); else { if (k.length>=2) k.shift(); k.push(d.k); } UI.sel={keep:k}; R(); return; }
    case 'pkOk': respond({keep:s.keep}); return;
    case 'rmho': respond({order:d.o}); return;
    case 'plpass': respond({kind:'pass'}); return;
    case 'plplay': UI.sel={kind:'plan', id:d.k}; R(); return;
    case 'pltgt': UI.sel.target=d.t; R(); return;
    case 'plact': { const a2=UI.sel.acts; const i=a2.indexOf(d.k); if (i>=0) a2.splice(i,1); else a2.push(d.k); R(); return; }
    case 'plgo': respond({kind:'plan', id:s.id, target:s.target, units:s.units, actions:s.acts}); return;
    case 'zoomcard': showCard(d.c); return;
    case 'closeInsp': UI.inspect=null; renderPanel(); return;
    case 'pickLine': { if (ACTIONS[d.k].fixed) return; UI.sel={...s, pickLine: s.pickLine===d.k?null:d.k, swaps:s.swaps||[]}; R(); return; }
    case 'pickSup': { if (!s.pickLine){ toast('Toca primero la carta en juego que quieres cambiar.'); return; } const sw=(s.swaps||[]).filter(x=>x[0]!==s.pickLine && x[1]!==d.k); sw.push([s.pickLine,d.k]); UI.sel={swaps:sw}; R(); return; }
    case 'briefClear': UI.sel={}; R(); return;
    case 'briefOk': { const sw=s.swaps||[]; const ord=s.curOrder; const def=sw.length?sortedMid(s.projMid):G.line.slice(2,-1);
      respond(ord&&ord.join()!==def.join()?{swaps:sw,order:ord}:{swaps:sw}); return; }
    case 'ford': { const o=(s.ford||[]).slice(); const i=o.indexOf(d.k); if (i>=0) o.splice(i,1); else o.push(d.k); UI.sel={ford:o}; R(); return; }
    case 'fordClr': UI.sel={}; R(); return;
    case 'fordOk': { const o=(s.ford||[]).slice(); for (const id of p.ids) if (!o.includes(id)) o.push(id); respond({order:o}); return; }
    case 'sctrap': UI.sel={...s,trapType:d.k}; R(); return;
    case 'sctgt': if (p.action==='sharpshooter'){ UI.sel={...s,target:d.t}; R(); return; } respond({target:d.t,trapType:s.trapType}); return;
    case 'scsharp': respond({target:s.target,unit:d.u}); return;
    case 'scMode': UI.sel={preset:d.v==='1'}; R(); return;
    case 'scOk': { const src=s.preset?p.preset:p.random; respond(s.order?{preset:!!s.preset,order:s.order}:{preset:!!s.preset}); return; }
    case 'lmove': { const cur = p.type==='setupCards' ? (s.order||(s.preset?p.preset:p.random).line.slice(2,-1)) : s.curOrder;
      const o=cur.slice(); const i=+d.i, j=i+(+d.dir); [o[i],o[j]]=[o[j],o[i]]; UI.sel={...s,order:o}; R(); return; }
    case 'res': respond({unit:d.u||null}); return;
    case 'cpay': UI.sel.pay=+d.i; R(); return;
    case 'cspy': UI.sel.spyUnit=d.u; R(); return;
    case 'ctrain': UI.sel.trainer[+d.i]=d.t; R(); return;
    case 'ctgt': if (ACTIONS[p.card].ritual && UI.sel.target!==d.t){ UI.sel.target=d.t; UI.sel.bluffs=UI.sel.bluffs.filter(x=>x!==d.t);} else UI.sel.target=d.t; R(); return;
    case 'cbluff': toggleBluff(d.t); R(); return;
    case 'cardUse': respond({use:true, pay:s.pay, spyUnit:s.spyUnit, target: p.card==='trainer'?s.trainer:s.target, bluffs:s.bluffs}); return;
    case 'cardSkip': respond({use:false}); return;
    case 'man': respond({kind:d.k}); return;
    case 'msrc': selectManSource(d.t); R(); return;
    case 'mclear': UI.sel=null; R(); return;
    case 'mdst': doMove(d.t); return;
    case 'mnext': respond({kind:'next'}); return;
    case 'stp': { const id=d.id, dv=+d.d;
      if (id.startsWith('m')){ const k=id.slice(1); const mv=movableAt(G,s.from); UI.sel.units[k]=Math.max(0,Math.min(mv[k],UI.sel.units[k]+dv)); }
      else if (id.startsWith('p')){ const k=id.slice(1); UI.sel.units[k]=Math.max(0,Math.min(p.pool[k],(UI.sel.units[k]||0)+dv)); }
      else if (id.startsWith('h')){ const k=id.slice(1); const u=UI.sel.units; if (dv>0 && tot(u)>=2) { toast('Solo se recuperan 2 unidades.'); return; } u[k]=Math.max(0,Math.min(p.pool[k],u[k]+dv)); }
      else if (id.startsWith('f')){ const k=id.slice(1); UI.sel.units[k]=Math.max(0,Math.min(G.courtyard[k],UI.sel.units[k]+dv)); }
      else if (id==='det'){ UI.sel={n:Math.max(1,Math.min(p.max,(s.n||Math.min(p.max,wallComps(G,p.wall))||1)+dv))}; }
      R(); return; }
    case 'detOk': respond({n:s.n||Math.max(1,Math.min(p.max, wallComps(G,p.wall)))}); return;
    case 'tgt': respond({target:d.t||null}); return;
    case 'tower': respond({tower:d.t}); return;
    case 'cdn': respond({c:d.t}); return;
    case 'area': respond({area:d.t}); return;
    case 'call': respond({from:d.t||null}); return;
    case 'omode': UI.sel.mode=d.m; if (d.m==='open'){ const k=Object.keys(UI.sel.place); if(k.length>1){ UI.sel.place={[k[0]]:UI.sel.place[k[0]]}; } } R(); return;
    case 'oplace': { const pl=UI.sel.place; if (pl[d.w]===d.o) delete pl[d.w]; else { if (UI.sel.mode==='open') UI.sel.place={}; UI.sel.place[d.w]=d.o; } R(); return; }
    case 'oOk': { const n=Object.keys(s.place).length; respond(n?{mode:s.mode,place:s.place}:{mode:'none'}); return; }
    case 'vset': UI.sel.assign[d.s]=d.t||null; R(); return;
    case 'vsplit': { const x=p.sources.find(q=>q.id===d.s); const cur=UI.sel.assign[d.s];
      if (d.v==='1'){ const o={}; for (const r of x.opts) o[r]=0; if (typeof cur==='string') o[cur]=x.n; UI.sel.assign[d.s]=o; }
      else { const best=Object.entries(cur||{}).sort((a,b)=>b[1]-a[1])[0]; UI.sel.assign[d.s]=best&&best[1]?best[0]:x.opts[0]; }
      R(); return; }
    case 'vstep': { const o={...UI.sel.assign[d.s]}; o[d.t]=Math.max(0,(o[d.t]||0)+(+d.d)); UI.sel.assign[d.s]=o; R(); return; }
    case 'vOk': respond({assign:s.assign}); return;
    case 'pOk': respond({units:s.units}); return;
    case 'hospOk': respond({units:{M:0,S:0,V:0,...(s.units||{})}}); return;
    // defender
    case 'dcancel': UI.sel=null; R(); return;
    case 'dunit': UI.sel.unit=d.u; R(); return;
    case 'dhswap': respond({kind:'swap',hero:s.hero,hero2:d.h}); return;
    case 'dhero': UI.sel.hero=d.h; UI.sel.unit='H'; R(); return;
    case 'ddest': defDest(d.t); return;
    case 'dswap': respond({kind:'swap',from:s.from,to:s.swapTo,unit:s.unit,unit2:d.u}); return;
    case 'dinv': case 'dfill': { const k=d.k; const cost=dcost(G,k), have=G.progress[k]||0; const n = a==='dfill'? cost-have : 1;
      UI.openB=DACTIONS[k].b;
      if (have+n>=cost){ UI.sel={kind:'target',action:k,n}; const ts=dTargets(G,k); if (ts.length===1 && k!=='trap' && k!=='trap2' && k!=='sharpshooter'){ respond({kind:'invest',action:k,n,target:ts[0]}); return; } R(); return; }
      respond({kind:'invest',action:k,n}); return; }
    case 'dtrap': UI.sel.trapType=d.k; R(); return;
    case 'dtgt': if (s.action==='sharpshooter'){ UI.sel.target=d.t; R(); return; } respond({kind:'invest',action:s.action,n:s.n||1,target:d.t,trapType:s.trapType}); return;
    case 'dsharp': respond({kind:'invest',action:'sharpshooter',n:s.n||1,target:s.target,unit:d.u}); return;
    case 'ddone': respond({kind: G.hg===0?'done':'discard'}); return;
    case 'horder': UI.sel={kind:'hero',order:d.o}; const av=['officer','warrior'].filter(x=>!G.heroUsed[x]); if (av.length===1) UI.sel.hero=av[0]; R(); return;
    case 'hsel': UI.sel.hero=d.h; R(); return;
    case 'hgo': respond({kind:'hero',hero:s.hero,order:s.order,unit:d.u,from:d.w}); return;
    case 'h2u': UI.sel.from=d.l; UI.sel.unit=d.u; R(); return;
    case 'h2a': UI.sel.action=d.k; R(); return;
    case 'h2trap': UI.sel.trapType=d.k; R(); return;
    case 'h2t': if (s.action==='sharpshooter'){ UI.sel.target=d.t; R(); return; } respond({kind:'hero',hero:s.hero,order:'h2',from:s.from,unit:s.unit,action:s.action,target:d.t,trapType:s.trapType}); return;
    case 'h2sharp': respond({kind:'hero',hero:s.hero,order:'h2',from:s.from,unit:s.unit,action:'sharpshooter',target:s.target,unit2:d.u}); return;
    case 'h2ok': respond({kind:'hero',hero:s.hero,order:'h2',from:s.from,unit:s.unit,action:s.action}); return;
    // UI chrome
    case 'tab': UI.tab=d.t; renderTab(); document.querySelectorAll('.tabs button').forEach(x=>x.classList.toggle('on',x.dataset.t===UI.tab)); return;
    case 'view': { const v=d.v; if (V3.on){ v3View(v); return; } if (v==='all') fitView(); else if (v==='W') viewTo(800,1500,1900); else if (v==='E') viewTo(3300,1450,1900); else if (v==='C') viewTo(2050,1950,1800); return; }
    case 'zin': { if (V3.on){ V3.anim=null; V3.cam.dist/=1.25; v3ApplyCam(); return; } const [x,y,w,h]=UI.vb; zoomAt(1/1.3,x+w/2,y+h/2); return; }
    case 'zout': { if (V3.on){ V3.anim=null; V3.cam.dist*=1.25; v3ApplyCam(); return; } const [x,y,w,h]=UI.vb; zoomAt(1.3,x+w/2,y+h/2); return; }
    case 'v3': v3Toggle(); return;
    case 'v3rot': v3Rotate180(); return;
    case 'v3top': v3View('top'); return;
    case 'undo': undoOpen(); return;
    case 'watch': watchStart(); return;
    case 'pdf': pdfOpen(d.d); return;
    case 'menu': $('#menu').hidden=!$('#menu').hidden; return;
    case 'rules': guideOpen(); return;
    case 'rulesCtx': guideOpen(guideContext()); return;
    case 'guideSec': GUIDE.sec=d.s; GUIDE.q=''; $('#guideQ').value=''; guideRender(); return;
    case 'closeRules': $('#guide').hidden=true; return;
    case 'speed': { const s=+d.s; if (s===3){ UI.speed=3; } else { UI.speed=1; WATCH.speed=s===0.5?0.5:1; localStorage_set('sh-wspeed',String(WATCH.speed)); } document.querySelectorAll('[data-act=speed]').forEach(x=>x.classList.toggle('on',(+x.dataset.s===3)?UI.speed===3:(UI.speed!==3&&+x.dataset.s===WATCH.speed))); aiBarSync(); return; }
    case 'aicam': WATCH.cam=!WATCH.cam; localStorage_set('sh-aicam',WATCH.cam?'1':'0'); document.querySelectorAll('[data-act=aicam]').forEach(x=>x.classList.toggle('on',WATCH.cam)); return;
    case 'quit': $('#menu').hidden=true; clearTimeout(UI.aiTimer); showSetup(); return;
    case 'handoff': UI.handoff=null; render(); return;
    case 'closeCard': if (Date.now()-UX.zoomT<450) return; $('#cardzoom').hidden=true; return;
    case 'mode': startGame(d.m); return;
    case 'continue': { const sv=savesAll().sort((x,y)=>(y.updated||0)-(x.updated||0))[0]; if (sv) savesLoad(sv.id); return; }
    case 'loadSave': savesLoad(d.id); return;
    case 'delSave': savesDelete(d.id); return;
    case 'pieces': piecesToggle(); return;
    case 'uxconfirm': uxToggleConfirm(); return;
    case 'uxtrail': uxToggleTrail(); return;
    case 'uxui': uxSetUi(d.v); return;
    case 'drawer': document.body.classList.toggle('drawer'); return;
    case 'online': onlineOpenLobby(); return;
    case 'rtc': rtcOpen(); return;
    case 'closeLobby': onlineCloseLobby(); return;
    case 'onCreate': onlineCreate(d.s); return;
    case 'onJoin': onlineJoin(d.id); return;
    case 'onResume': case 'onView': { const g=[...ON.lobby.mine].find(x=>x.id===d.id); if (g) onlineEnter(g.id, g.sideI===ON.uid?'I':'D', g); return; }
    case 'onResign': $('#menu').hidden=true; if (confirmResign()) onlineResign(); return;
    case 'aiReset': learnReset(); toast('La IA de los tres niveles vuelve a sus pesos de partida y olvida tu estilo.'); return;
    case 'aiLevel': learnSetLevel(d.l); learnRenderInfo(); return;
  }
});
// keep building <details> open state
document.addEventListener('toggle',e=>{ const d=e.target; if (d.classList && d.classList.contains('bd') && d.open) UI.openB=d.dataset.b; },true);

// ---------- tabs ----------
function renderTab(){
  const G=UI.game.G; const el=$('#tabbody'); let h='';
  if (UI.tab==='act'){
    h+=`<div class="sec inv"><h4>Invasor</h4><div class="stats">${['G','O','T'].map(t=>`<span>${uIcon(t)} ${G.isup[t]}</span>`).join('')}<span>${uIcon('wood')} ${G.wood}</span><span title="Bolsa">Bolsa ${tot(G.pouch)}</span></div>`;
    h+=`<div class="lbl">Cartas de acción del turno</div><div class="cards">${G.line.map(k=>miniCard(G,k,'','')).join('')}</div>`;
    h+=`<div class="lbl">Reserva de cartas</div><div class="cards">${G.csup.map(k=>miniCard(G,k,'','')).join('')}</div>`;
    h+=`<div class="lbl">Objetivos</div><div class="objs">${G.objs.map(o=>`<button class="objc ${o.state}" data-act="zoomcard" data-c="${OBJECTIVES[o.id].card}">${cardImg(OBJECTIVES[o.id].card)}<span>${o.state==='done'?'cumplido':o.state==='active'?'en juego':o.state==='armed'?'listo':'pendiente'}</span></button>`).join('')}</div>`;
    h+=`<div class="lbl">Órdenes</div><p class="small">${G.orders.pool.map(o=>ORDER_NAMES[o]).join(', ')}${G.orders.removed.length?' · retiradas: '+G.orders.removed.map(o=>ORDER_NAMES[o]).join(', '):''}</p></div>`;
    h+=`<div class="sec def"><h4>Defensor</h4><div class="stats"><span>${uIcon('hg')} ${G.hg}</span><span>Reserva: ${fmtD(G.dsup)}</span></div>`;
    h+=`<div class="small">Patio: ${fmtD(G.courtyard)}${G.heroCourt.length?' + '+G.heroCourt.map(x=>HEROES[x].name).join(', '):''} · Hospital: ${fmtD(G.hospital)}</div>`;
    h+=`<div class="small">Trampas en reserva: Trol ${G.traps.T}, Goblin ${G.traps.G}, Torre ${G.traps.S} · Componentes de muralla libres: ${G.comps}</div>`;
    h+=`<div class="small">Órdenes heroicas usadas: ${Object.keys(G.orderUsed).map(o=>HERO_ORDERS[o].name).join(', ')||'ninguna'}${Object.keys(G.ordersRemoved).length?' · perdidas: '+Object.keys(G.ordersRemoved).map(o=>HERO_ORDERS[o].name).join(', '):''}</div>`;
    const myPlans = sees('D');
    h+=`<div class="lbl">Planes de Defensa</div><div class="objs">${G.plans.map(p=>p.used||myPlans?`<button class="objc ${p.used?'done':''}" data-act="zoomcard" data-c="${PLANS[p.id].card}">${cardImg(PLANS[p.id].card)}<span>${p.used?'jugado':'en mano'}</span></button>`:`<div class="objc"><img class="cimg" src="${ASSETS.planBack}" alt=""><span>oculto</span></div>`).join('')}</div>`;
    if (G.blessing) h+=`<div class="small">Bendición de Arqueros: lado ${G.blessing==='W'?'Oeste':'Este'}</div>`;
    h+='</div>';
  } else {
    h+=`<div class="log">${G.log.slice().reverse().map(l=>`<div class="lg ${l.cls}"><span>T${l.t}</span> ${esc(l.txt)}</div>`).join('')}</div>`;
  }
  el.innerHTML=h;
}

function showCard(id){ const el=$('#cardzoom'); el.querySelector('img').src=ASSETS['card_'+id]; el.hidden=false; UX.zoomT=Date.now(); }
// ---------- toast ----------
let toastT=null;
function toast(m,ms){ const t=$('#toast'); t.textContent=m; t.hidden=false; clearTimeout(toastT); toastT=setTimeout(()=>t.hidden=true,ms||2600); }

// ---------- boot ----------
function toBlobURLs(){
  for (const k of Object.keys(ASSETS)){ const d=ASSETS[k]; const i=d.indexOf(','); if (i<0 || !d.startsWith('data:')) continue;
    try{ const mime=d.slice(5,d.indexOf(';')); const bin=atob(d.slice(i+1)); const u8=new Uint8Array(bin.length); for(let j=0;j<bin.length;j++) u8[j]=bin.charCodeAt(j);
      ASSETS[k]=URL.createObjectURL(new Blob([u8],{type:mime})); }catch(e){} }
}
function boot(){
  toBlobURLs();
  $('#map').innerHTML = defs()+`<image href="${ASSETS.map}" x="0" y="0" width="${BOARD_W}" height="${BOARD_H}"/><g id="dyn"></g>`;
  $('#setupArt').src=ASSETS.cover;
  document.querySelectorAll('[data-asset]').forEach(i=>i.src=ASSETS[i.dataset.asset]);
  initPanZoom();
  if (typeof watchInitUI==='function') watchInitUI();
  onlineInit();
  $('#v3q').addEventListener('change',e=>{ if (V3.ready) v3Quality(e.target.value); });
  uxLayout(); uxSetBtn('[data-act=uxconfirm]',UX.confirm); uxSetBtn('[data-act=uxtrail]',UX.trailOn);
  showSetup();
  if (typeof THREE!=='undefined' && localStorage_get('sh-v3')!=='0') v3Toggle(true);
}
boot();

// confirmación sin diálogos del navegador: segundo toque en 4 s
let _resignT=0; function confirmResign(){ const now=Date.now(); if (now-_resignT<4000){ _resignT=0; return true; } _resignT=now; toast('Toca otra vez «Abandonar partida» para confirmarlo.'); return false; }
function learnRenderInfo(){ const el=$('#aiinfo'); if (!el || !LEARN.prof) return; const lv=learnLevel(); const P=LEARN.prof.levels[lv];
  const chips=Object.entries(LEARN_LEVELS).map(([k,L])=>`<button class="chip${k===lv?' on':''}" data-act="aiLevel" data-l="${k}">${L.name}</button>`).join('');
  const desc={facil:'parte de su estrategia sin entrenar y se equivoca a menudo', medio:'combina lo básico con lo aprendido y comete algún error', dificil:'juega con todo lo aprendido por autojuego y sin errores deliberados'}[lv];
  el.innerHTML = `<span class="lvl">Nivel de la IA</span><span class="row lvrow">${chips}</span><br>${LEARN_LEVELS[lv].name}: ${desc}. `
    + (P.games ? `Ha aprendido de ${P.games} partida${P.games>1?'s':''} contra ti en este nivel (IA ${P.rec.ai} – ${P.rec.you} tú) y se adapta a tu estilo. <button class="linkbtn" data-act="aiReset">Reiniciar su aprendizaje</button>` : 'Aprenderá de cada partida que juegues contra ella en este nivel y se adaptará a tu estilo.'); }

