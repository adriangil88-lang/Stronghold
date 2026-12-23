// ORÁCULO 15 — COBERTURA DE USO del autojuego: ¿la IA (con sus pesos aprendidos, sin forzar nada) llega a jugar CADA mecánica del reglamento?
// Una regla que la IA nunca ejerce queda sin auditar en las partidas normales (y la IA no aprende a usarla). Cuenta, sobre N partidas IA vs IA:
//   cartas de Invasión 2-5 jugadas, acciones del Defensor completadas, Planes, Objetivos completados, Rituales jugados/revelados, Órdenes Heroicas, Órdenes de muralla, máquinas disparadas…
// y falla si alguna mecánica «alcanzable» tiene 0 usos. Las que la IA no usa se listan aparte (límite documentado), no se ocultan.
const A = require('./audit.js'); const { E, D, AI, L } = A;
AI.setWeights('I', process.env.BASEW ? AI.BASE.I : L.I); AI.setWeights('D', process.env.BASEW ? AI.BASE.D : L.D); AI.noise = { I: 0, D: 0 };
const N = +(process.argv[2] || 400), S0 = +(process.argv[3] || 1); const must = (process.argv[4] || '') !== 'info';
// Modo FORZADO (FORCED=1): el reglamento exige que TODAS las mecánicas funcionen aunque la IA aprendida no las elija. Se sustituye (con probabilidad) la decisión de la IA por una legal aleatoria
// (cambios de cartas del Suministro, uso de cualquier carta, recursos, acciones raras del Defensor). Cada mecánica debe llegar a jugarse; sin lista de límites.
const FORCED = !!process.env.FORCED; const P = a => a[Math.floor(Math.random() * a.length)];
function forceResp(G, p, r) {
  if (p.type === 'briefing') { for (let t = 0; t < 40; t++) { const sw = [], used = new Set(); for (let j = 0, k = 1 + (Math.random() < 0.5); j < k; j++) { const inn = P(G.csup), outs = G.line.filter(x => !D.ACTIONS[x].fixed), out = P(outs); if (!inn || !out || used.has(inn) || used.has(out)) continue; used.add(inn); used.add(out); sw.push([out, inn]); } if (sw.length && !(p.validate && p.validate({ swaps: sw }))) return { swaps: sw }; } return r; }
  if (p.type === 'card' && !(r && r.use) && (p.payOpts || []).length && (p.targets || []).length && Math.random() < 0.7) { for (let t = 0; t < 12; t++) { const rr = { use: true, pay: Math.floor(Math.random() * p.payOpts.length), target: P(p.targets), spyUnit: P(['G', 'O', 'T']), bluffs: [] }; if (!(p.validate && p.validate(rr))) return rr; } return r; }
  if (p.type === 'resources' && Math.random() < 0.5) { const o = [null, 'G', 'O', 'T'].filter(u => !u || G.isup[u] > 0); return { unit: P(o) }; }
  if (p.type === 'defTurn' && Math.random() < 0.35) { const spots = ['courtyard', 'barracks', 'guards', ...D.WALL_IDS, ...D.TOWER_IDS], heroes = Object.keys(D.HEROES || {}), dact = Object.keys(D.DACTIONS);
    for (let k = 0; k < 150; k++) { const t = Math.random(); let rr;
      if (t < 0.45) rr = { kind: 'invest', action: P(dact), target: P([...D.WALL_IDS, ...D.AREA_IDS, ...D.TOWER_IDS, ...Object.keys(D.BUILDINGS), 'W', 'E', ...Object.keys(G.machines)]), trapType: P(['G', 'T', 'S']), unit: P(['G', 'O', 'T']), n: P([1, 1, 2]) };
      else if (t < 0.7) rr = { kind: 'hero', hero: P(heroes), order: P(['h1', 'h2', 'h3']), unit: P(['M', 'S', 'V']), unit2: P(['M', 'S', 'V']), from: P(spots), action: P(dact), target: P([...D.WALL_IDS, ...D.AREA_IDS, ...D.TOWER_IDS]), trapType: P(['G', 'T', 'S']) };
      else if (t < 0.85) rr = { kind: 'move', hero: P(heroes), to: P([...D.WALL_IDS, 'courtyard']) };
      else rr = { kind: 'move', from: P(spots), to: P(spots), unit: P(['M', 'S', 'V']) };
      if (E.defenderValidate(G, rr) === null) return rr; } }
  return r; }
const C = {}; const inc = k => C[k] = (C[k] || 0) + 1;
let crash = 0;
for (let s = 0; s < N; s++) {
  const g = new E.Game(S0 * 100000 + s * 7 + 3); let n = 0, prevProg = null;
  try {
    while (g.prompt && g.prompt.type !== 'over' && n++ < 20000) {
      const p = g.prompt, G = g.G; let r = AI.respond(G, p); if (FORCED) r = forceResp(G, p, r);
      const pre = p.type === 'defTurn' ? JSON.stringify(G.done) + JSON.stringify(G.progress) : null; const preDone = p.type === 'defTurn' ? { ...G.done } : null;
      const preLen = G.log.length, preObj = G.objs.map(o => o.state).join(), prePl = G.plans.map(x => x.used).join();
      if (g.respond(r)) break;
      if (p.type === 'card' && r && r.use) inc('carta:' + p.card);
      if (p.type === 'defTurn' && r.kind === 'invest' && !G.lastError) { for (const k of Object.keys(D.DACTIONS)) if (G.done[k] && !preDone[k]) inc('acción:' + k); if (['trainMS', 'trainSV'].includes(r.action) && (G.progress[r.action] || 0) === 0) inc('acción:' + r.action); }
      if (p.type === 'defTurn' && r.kind === 'hero') inc('orden heroica:' + r.order);
      if (p.type === 'defTurn' && r.kind === 'swap') inc('intercambio');
      if (p.type === 'defTurn' && r.kind === 'plan') inc('plan:' + r.id);
      if (p.type === 'planWindow' && r.kind === 'plan') inc('plan:' + r.id);
      if (p.type === 'orders' && r.mode && r.mode !== 'none') for (const o of Object.values(r.place || {})) inc('orden de muralla:' + o);
      if (p.type === 'machineTarget' && r.target) inc('máquina dispara');
      if (p.type === 'volley') inc('descarga');
      if (p.type === 'maneuverChoice') inc('maniobra:' + r.kind);
      if (p.type === 'resources') inc('recursos:' + (r.unit || 'nada'));
      if (p.type === 'briefing' && r.swaps && r.swaps.length) inc('cambio de cartas');
      const o2 = G.objs.map(o => o.state); G.objs.forEach((o, i) => { if (o.state !== preObj.split(',')[i] && o.state !== 'open') inc('objetivo:' + o.id); });
      for (const e of G.log.slice(preLen)) { const t = e.txt;
        if (/Se revela el ritual (\w+)/.test(t)) inc('ritual revelado:' + RegExp.$1.slice(0, 20)); if (/¡Trampa para|descubre una trampa|Torre.*Trampa|Trampa de Trol/i.test(t)) inc('trampa disparada'); if (/Hospital:/.test(t)) inc('hospital'); if (/Resplandor/.test(t)) inc('resplandor'); if (/Merodeadores se unen/.test(t)) inc('merodeadores'); if (/Detonaci|Detona/.test(t)) inc('detonación'); if (/Llamada de los Trols/.test(t)) inc('llamada de trols'); if (/Furia/.test(t)) inc('furia'); if (/Veneno/.test(t)) inc('veneno'); if (/Caldero/.test(t) && /Goblin|Orco|Trol/.test(t)) inc('caldero'); if (/Cañón/.test(t) && /dispara|impacto|fallo/i.test(t)) inc('cañón'); if (/LA FORTALEZA HA CAÍDO/.test(t)) inc('brecha'); if (/ha resistido 7 turnos/.test(t)) inc('resiste 7 turnos'); }
    }
  } catch (e) { crash++; console.log('CRASH', e.message); }
}
const want = [
  ...Object.keys(D.ACTIONS).filter(k => D.ACTIONS[k].ph >= 2 && D.ACTIONS[k].ph <= 5).map(k => 'carta:' + k),
  ...Object.keys(D.DACTIONS).map(k => 'acción:' + k),
  'orden heroica:h1', 'orden heroica:h2', 'orden heroica:h3', 'intercambio',
  'orden de muralla:fury', 'orden de muralla:det', 'orden de muralla:call', 'orden de muralla:bluff',
  'máquina dispara', 'descarga', 'maniobra:major', 'maniobra:minor', 'recursos:G', 'recursos:O', 'recursos:T', 'cambio de cartas',
  'trampa disparada', 'hospital', 'resplandor', 'merodeadores', 'detonación', 'llamada de trols', 'furia', 'veneno', 'caldero', 'cañón', 'brecha', 'resiste 7 turnos'];
// Límites documentados de la IA aprendida (decisiones opcionales que su autoaprendizaje aún no valora): se listan, no se ocultan.
// Todo lo que esté fuera de esta lista y no se ejerza es un fallo (p. ej. que la IA no pueda cambiar cartas de otra Fase: la regla lo permite).
const KNOWN = new Set(['carta:trebuchet', 'carta:siegetower', 'carta:sap', 'carta:poison', 'carta:quartermaster', 'carta:trenchmaster', 'carta:saboteur',
  'carta:bloodstones', 'carta:possession', 'carta:demon', 'carta:specter', 'carta:gale', 'acción:findsab', 'orden heroica:h2', 'orden heroica:h3', 'recursos:T', 'veneno']);
const unused = want.filter(k => !C[k]); const miss = FORCED ? unused : unused.filter(k => !KNOWN.has(k));
if (unused.length) console.log('LÍMITE DOCUMENTADO (la IA no ejerce): ' + unused.filter(k => KNOWN.has(k)).join(', '));
const resurg = [...KNOWN].filter(k => C[k]); if (resurg.length) console.log('Ahora sí se ejercen (pueden salir de la lista de límites): ' + resurg.join(', '));
console.log(`Oráculo 15: ${N} partidas IA vs IA, ${Object.keys(C).length} mecánicas distintas ejercidas, ${crash} caídas`);
console.log('usos:', Object.keys(C).sort().map(k => `${k}=${C[k]}`).join(' '));
console.log(miss.length ? 'SIN USO EN EL AUTOJUEGO (fallo): ' + miss.join(', ') : 'Todas las mecánicas esperadas se ejercen.');
process.exit(must && (miss.length || crash) ? 1 : 0);
