// ORÁCULO 12 — árbitro exhaustivo de las ACCIONES DEL DEFENSOR EN LOS EDIFICIOS (gasto de relojes).
// Modelo independiente (tabla de costes copiada de la Hoja de ayuda, no del motor) de: coste (+1 por Saboteador en el edificio),
// edificio cerrado, acción ya hecha este turno (salvo Entrenamientos), reserva de relojes (+relojes de muebles solo en el Taller),
// reparto (n acotado a reserva y a lo que falta), momento de completar, objetivos válidos de cada acción y límites de fichas,
// tipo de Trampa, unidad del Tirador, y la obligación de gastar todos los relojes (done/discard).
// Además aplica respuestas reales y compara contabilidad: relojes, progreso, hecha, fichas.
const A = require('./audit.js'); const { E, D, AI, L } = A;
AI.setWeights('I', L.I); AI.setWeights('D', L.D); AI.noise = { I: 0, D: 0 };
const SEEDS = (process.argv[2] || '1,2,3').split(',').map(Number), GAMES = +(process.argv[3] || 40);
const COST = { cannon: ['forge', 3], cauldronT: ['forge', 3], cauldronO: ['forge', 2], cauldronG: ['forge', 2],
  pole: ['workshop', 3], dladder: ['workshop', 1], baywindow: ['workshop', 2], wall: ['workshop', 2],
  spy: ['scouts', 2], trap: ['scouts', 2], trap2: ['scouts', 2], malfunction: ['scouts', 1],
  glare: ['cathedral', 4], blessing: ['cathedral', 2], mixup: ['cathedral', 2], sharpshooter: ['cathedral', 2],
  trainMS: ['barracks', 2], trainSV: ['barracks', 2], findsab: ['guards', 3] };
const REPEAT = new Set(['trainMS', 'trainSV']);
const WID = Object.keys(D.WALLS), TID = Object.keys(D.TOWERS);
const tot = u => Object.values(u).reduce((a, b) => a + (b || 0), 0);
const cov = {}; const hit = k => cov[k] = (cov[k] || 0) + 1;
let bad = 0, checks = 0, applied = 0;
const viol = (id, msg, ctx) => { bad++; if (bad < 15) console.log('FALLO', id, msg, ctx || ''); };
const cost = (G, k) => COST[k][1] + (G.sab[COST[k][0]] || 0);
const open = (G, k) => !G.blockedB[COST[k][0]] && (!G.done[k] || REPEAT.has(k));
const invAt = (G, l) => D.WALLS[l] ? G.walls[l].iu : G.areas[l].u;
function targets(G, k) {                                      // objetivos válidos, recalculados desde el texto de la Hoja de ayuda
  const cntMach = m => TID.filter(t => G.towers[t].mach === m).length;
  switch (k) {
    case 'cannon': case 'pole': case 'baywindow': return cntMach(k) >= 3 ? [] : TID.filter(t => !G.towers[t].mach);   // 1 máquina por torre, 3 fichas
    case 'cauldronT': case 'cauldronO': case 'cauldronG': { const c = k[8]; const n = WID.reduce((a, w) => a + G.walls[w].cauldrons.filter(x => x === c).length, 0);
      return n >= 3 ? [] : WID.filter(w => G.walls[w].cauldrons.length < D.WALLS[w].cauldrons.length); }
    case 'dladder': return WID.filter(w => G.walls[w].dladder).length >= 3 ? [] : WID.filter(w => !G.walls[w].dladder);
    case 'wall': return G.comps > 0 ? WID.slice() : [];
    case 'trap': case 'trap2': return (G.traps.G + G.traps.T + G.traps.S) > 0 ? D.PATHS.filter(p => !G.paths[p.id].trap && !G.paths[p.id].bridge).map(p => p.id) : [];
    case 'malfunction': return G.malf ? [] : Object.keys(G.machines).filter(i => ['ballista', 'catapult', 'trebuchet'].includes(G.machines[i].type));
    case 'spy': return Object.keys(G.spies).length >= 3 ? [] : G.line.filter(c => D.ACTIONS[c].ph >= 2 && D.ACTIONS[c].ph <= 5 && !G.spies[c] && G.used[c] === undefined);
    case 'blessing': return G.blessing ? [] : ['W', 'E'];
    case 'glare': return G.glare ? [] : WID.slice();
    case 'sharpshooter': return [...D.AREA_IDS, ...WID].filter(l => tot(invAt(G, l)) > 0);
    case 'mixup': return WID.filter(w => G.walls[w].order);
    case 'trainMS': return (G.barracks.M > 0 && G.barracks.S < 2 && G.dsup.S > 0) ? ['barracks'] : [];
    case 'trainSV': return (G.barracks.S > 0 && G.barracks.V < 2 && G.dsup.V > 0) ? ['barracks'] : [];
    case 'findsab': return (G.guards.M > 0 && Object.values(G.sab).some(x => x > 0)) ? ['guards'] : [];
  } return [];
}
function expect(G, r) {                                        // null = legal; string = causa de rechazo (solo se compara legal/ilegal)
  const k = r.action; if (!COST[k]) return 'desconocida';
  const pool = G.hg + (COST[k][0] === 'workshop' ? G.hgW : 0); const have = G.progress[k] || 0, c = cost(G, k), prepaid = have >= c;   // Saboteador retirado con relojes ya puestos: acción pagada, se completa sin gastar
  if (pool < 1 && !prepaid) return 'sin relojes';
  if (!open(G, k)) return 'cerrada/hecha';
  const n = prepaid ? 0 : Math.max(1, Math.min(r.n || 1, pool, c - have));
  if (have + n >= c) {
    if (!targets(G, k).includes(r.target)) return 'objetivo';
    if ((k === 'trap' || k === 'trap2') && !(['G', 'T', 'S'].includes(r.trapType) && G.traps[r.trapType] > 0)) return 'trampa';
    if (k === 'sharpshooter' && !(invAt(G, r.target)[r.unit] > 0)) return 'unidad';
  }
  return null;
}
function spendPossible(G) {                                    // ¿queda alguna inversión legal con los relojes actuales?
  return Object.keys(COST).some(k => open(G, k) && ((G.progress[k] || 0) + 1 < cost(G, k) || targets(G, k).length > 0));
}
const pick = (a, rnd) => a[Math.floor(rnd() * a.length)];
function scramble(G, rnd) {
  for (const k of Object.keys(COST)) { if (rnd() < 0.3) G.progress[k] = Math.floor(rnd() * (cost(G, k) + 2)); else delete G.progress[k]; if (rnd() < 0.2) G.done[k] = true; else delete G.done[k]; }
  for (const b of ['forge', 'workshop', 'scouts', 'cathedral', 'barracks', 'guards']) { G.sab[b] = rnd() < 0.25 ? 1 + Math.floor(rnd() * 2) : 0; G.blockedB[b] = rnd() < 0.08; }
  G.hg = pick([0, 1, 1, 2, 3, 5], rnd); G.hgW = rnd() < 0.5 ? pick([1, 2, 3], rnd) : 0;
  G.traps = { G: pick([0, 1, 3], rnd), T: pick([0, 1, 3], rnd), S: pick([0, 2, 3], rnd) };
  for (const t of TID) G.towers[t].mach = rnd() < 0.3 ? pick(['cannon', 'pole', 'baywindow'], rnd) : null;
  for (const w of WID) { G.walls[w].dladder = rnd() < 0.2; G.walls[w].cauldrons = G.walls[w].cauldrons.filter(() => rnd() < 0.5); if (rnd() < 0.5 && G.walls[w].cauldrons.length < D.WALLS[w].cauldrons.length) G.walls[w].cauldrons.push(pick(['T', 'O', 'G'], rnd)); }
  G.comps = pick([0, 1, 5], rnd); G.blessing = rnd() < 0.2 ? 'W' : null; G.glare = rnd() < 0.2 ? 'A' : null; G.malf = rnd() < 0.2 ? Object.keys(G.machines)[0] || null : null;
  G.barracks = { M: Math.floor(rnd() * 4), S: Math.floor(rnd() * 3), V: Math.floor(rnd() * 3) }; G.dsup.S = pick([0, 1, 4], rnd); G.dsup.V = pick([0, 1, 2], rnd); G.guards = { M: pick([0, 1], rnd), S: 0, V: 0 };
  for (const p of D.PATHS) { G.paths[p.id].trap = rnd() < 0.15 ? { type: 'G', rev: false } : null; G.paths[p.id].bridge = rnd() < 0.1; }
  G.spies = {}; for (const c of G.line) if (rnd() < 0.15) G.spies[c] = true;
  for (const w of WID) { if (rnd() < 0.3) G.walls[w].order = G.walls[w].order || { type: 'mantelet', up: false }; else G.walls[w].order = null; }
}
function sweep(G, tag) {
  const rs = [];
  for (const k of Object.keys(COST)) {
    const ts = [...new Set([...targets(G, k), 'ZZ', undefined, 'barracks', 'guards', 'W', 'E', ...TID, ...WID, ...D.AREA_IDS, ...D.PATHS.map(p => p.id), ...Object.keys(G.machines), ...G.line])];
    for (const n of [undefined, 0, 1, 2, 4, 9]) for (const t of (n === 4 || n === 0 ? ts.slice(0, 8) : ts)) {
      if (k === 'trap' || k === 'trap2') for (const tt of ['G', 'T', 'S', 'X', undefined]) rs.push({ kind: 'invest', action: k, n, target: t, trapType: tt });
      else if (k === 'sharpshooter') for (const u of ['G', 'O', 'T', 'X']) rs.push({ kind: 'invest', action: k, n, target: t, unit: u });
      else rs.push({ kind: 'invest', action: k, n, target: t });
    }
  }
  rs.push({ kind: 'invest', action: 'nope' }, { kind: 'invest' });
  for (const r of rs) {
    const e = expect(G, r); const got = E.defenderValidate(G, r); checks++;
    if ((e === null) !== (got === null)) viol('O12-INV', `${r.action} n=${r.n} t=${r.target} tt=${r.trapType} u=${r.unit}: oráculo ${e || 'legal'} / motor ${got || 'legal'} (hg=${G.hg} hgW=${G.hgW} prog=${G.progress[r.action] || 0} cost=${COST[r.action] ? cost(G, r.action) : '?'})`, tag);
    else hit(e === null ? 'legal:' + r.action : 'ilegal:' + e);
  }
  // done / discard
  for (const kind of ['done', 'discard']) {
    const sp = spendPossible(G); const e = kind === 'done' ? !(G.hg > 0 && sp) : !sp; const got = E.defenderValidate(G, { kind }) === null; checks++;
    if (e !== got) viol('O12-DONE', `${kind}: oráculo ${e ? 'legal' : 'ilegal'} / motor ${got ? 'legal' : 'ilegal'} (hg=${G.hg} gastable=${sp})`, tag); else hit(`${kind}:${e}`);
  }
  return rs;
}
function legalOf(G, rs, rnd) { let L2 = rs.filter(r => expect(G, r) === null); if (rnd() < 0.6) { const C = L2.filter(r => { const p = G.hg + (COST[r.action][0] === 'workshop' ? G.hgW : 0); return (G.progress[r.action] || 0) + Math.max(1, Math.min(r.n || 1, p, cost(G, r.action) - (G.progress[r.action] || 0))) >= cost(G, r.action); }); if (C.length) L2 = C; } if (rnd() < 0.5) { const B = L2.filter(r => (r.n || 1) >= 4); if (B.length) L2 = B; } return L2.length ? pick(L2, rnd) : null; }
function snapshot(G) { return JSON.parse(JSON.stringify({ hg: G.hg, hgW: G.hgW, progress: G.progress, done: G.done, traps: G.traps, comps: G.comps, spies: G.spies, malf: G.malf, blessing: G.blessing, glare: G.glare, barracks: G.barracks, dsup: G.dsup, guards: G.guards, sab: G.sab })); }
function applyCheck(g, r) {
  const G = g.G, pre = snapshot(G), k = r.action; const pool = G.hg + (COST[k][0] === 'workshop' ? G.hgW : 0);
  const have = G.progress[k] || 0, c = cost(G, k), n = have >= c ? 0 : Math.max(1, Math.min(r.n || 1, pool, c - have)), done = have + n >= c;
  const wUse = COST[k][0] === 'workshop' ? Math.min(G.hgW, n) : 0;
  const err = g.respond(r); applied++;
  if (err) return viol('O12-APPLY', `legal rechazada: ${err}`, JSON.stringify(r));
  const post = snapshot(G);
  if (pre.hg - post.hg !== n - wUse) viol('O12-HG', `${k}: relojes ${pre.hg}->${post.hg}, esperado -${n - wUse}`);
  if (pre.hgW - post.hgW !== wUse) viol('O12-HGW', `${k}: muebles ${pre.hgW}->${post.hgW}, esperado -${wUse}`);
  if (done) {
    if ((post.progress[k] || 0) !== 0) viol('O12-PROG', `${k}: completada y progreso=${post.progress[k]}`);
    if (!REPEAT.has(k) && !post.done[k]) viol('O12-DONE-FLAG', `${k}: completada sin marcar hecha`);
    if (REPEAT.has(k) && post.done[k] && !pre.done[k]) viol('O12-REPEAT', `${k}: Entrenamiento no debe marcarse hecho`);
    if (k === 'trap' || k === 'trap2') { if (pre.traps[r.trapType] - post.traps[r.trapType] !== 1) viol('O12-TRAP', 'ficha de trampa no consumida'); const p = G.paths[r.target].trap; if (!p || p.type !== r.trapType || p.rev) viol('O12-TRAP2', 'trampa mal colocada (debe ir oculta)'); }
    if (k === 'wall' && pre.comps - post.comps !== 1) viol('O12-WALL', 'componente no consumido');
    if (k === 'trainMS' && !(post.barracks.M === pre.barracks.M - 1 && post.barracks.S === pre.barracks.S + 1)) viol('O12-TRAIN', 'M→S mal');
    if (k === 'trainSV' && !(post.barracks.S === pre.barracks.S - 1 && post.barracks.V === pre.barracks.V + 1)) viol('O12-TRAIN', 'S→V mal');
    if (k === 'findsab' && (Object.values(post.sab).some(x => x > 0) || post.guards.M !== pre.guards.M - 1)) viol('O12-FINDSAB', 'Saboteadores no retirados o Arquero no pagado');
    if (k === 'spy' && !post.spies[r.target]) viol('O12-SPY', 'Espía no colocado');
    if (k === 'glare' && post.glare !== r.target) viol('O12-GLARE', 'Cegadora mal'); if (k === 'blessing' && post.blessing !== r.target) viol('O12-BLESS', 'Bendición mal');
    if (k === 'malfunction' && post.malf !== r.target) viol('O12-MALF', 'Malfunción mal');
    hit('apply-completa:' + k);
  } else { if ((post.progress[k] || 0) !== have + n) viol('O12-PROG', `${k}: progreso ${have}+${n} → ${post.progress[k]}`); hit('apply-parcial:' + k); }
}
let R = 99; const rnd = () => { R = (R * 1664525 + 1013904223) >>> 0; return R / 4294967296; };
let states = 0;
for (const seed of SEEDS) for (let gi = 0; gi < GAMES; gi++) {
  Math.random = (() => { let a = (seed * 7919 + gi) * 104729 + 1; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
  const g = new E.Game(seed * 1000 + gi); let n = 0;
  while (g.prompt && g.prompt.type !== 'over' && n++ < 4000) {
    if (g.prompt.type === 'defTurn') {
      const rs = sweep(g.G, `real ${seed}.${gi}.${n}`); states++;
      if (rnd() < 0.3) { const snap = JSON.stringify(g.G); const G0 = g.G;      // estados aleatorios sobre la posición real, sin avanzar la partida
        for (let j = 0; j < 6; j++) { const s2 = JSON.parse(snap); scramble(s2, rnd); const rs2 = sweep(s2, `fuzz ${seed}.${gi}.${n}.${j}`); states++; } }
      if (rnd() < 0.25) { scramble(g.G, rnd); const rs3 = sweep(g.G, `scr ${seed}.${gi}.${n}`); const r = legalOf(g.G, rs3, rnd); if (r) { try { applyCheck(g, r); } catch (e) { viol('O12-CRASH', String(e && e.stack || e).slice(0, 300), JSON.stringify(r)); } } break; }
      if (rnd() < 0.5) { const r = legalOf(g.G, rs, rnd); if (r && g.prompt.type === 'defTurn') { applyCheck(g, r); continue; } }
    }
    if (g.respond(AI.respond(g.G, g.prompt))) break;
  }
}
console.log(`${states} estados, ${checks} respuestas comparadas, ${applied} aplicadas, ${bad} fallos`);
console.log('cobertura:', Object.keys(cov).sort().map(k => `${k}=${cov[k]}`).join(' '));
process.exit(bad ? 1 : 0);
