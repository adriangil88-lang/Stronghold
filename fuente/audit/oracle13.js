// ORÁCULO 13 — árbitro exhaustivo de la FASE DEL INVASOR: Acciones 2-5 (pago, madera, Espía, objetivos, límites de fichas, Rituales con faroles),
// Recursos (madera = fuerza de la unidad, tope por reserva de 20), Instrucciones (14 unidades, 5 de madera, intercambio y orden de cartas) y Órdenes.
// Modelo independiente: costes (contrastados con las imágenes de las 18 cartas) escritos aquí; legalidad y contabilidad calculadas desde el texto del reglamento.
// Usa prompt.validate del motor y la respuesta real; no llama a ninguna función de reglas del motor.
const A = require('./audit.js'); const { E, D, AI, L } = A;
AI.setWeights('I', L.I); AI.setWeights('D', L.D); AI.noise = { I: 0, D: 0 };
const SEEDS = (process.argv[2] || '1,2').split(',').map(Number), GAMES = +(process.argv[3] || 30);
const C = { ballista: [5, [{ T: 1 }, { G: 2 }]], catapult: [5, [{ T: 1 }, { G: 2 }]], trebuchet: [8, [{ T: 1 }, { G: 2 }]], mantelet: [4, [{ T: 1 }, { G: 2 }]], siegetower: [8, [{ T: 1 }, { G: 2 }]],
  banner: [1, [{ O: 1 }, { G: 2 }]], ladder: [2, [{ O: 1 }, { G: 2 }]], sap: [1, [{ O: 1 }, { G: 2 }]], bridge: [1, [{ O: 1 }, { G: 2 }]], poison: [1, [{ O: 1 }, { G: 2 }]],
  artilleryman: [0, [{ O: 1 }, { G: 2 }]], quartermaster: [1, [{ O: 1 }]], trenchmaster: [0, [{ O: 1 }]], saboteur: [0, [{ O: 2 }, { G: 3 }]], trainer: [0, [{ G: 2 }]],
  bloodstones: [1, [{ G: 2 }]], possession: [1, [{ G: 1 }]], demon: [1, [{ G: 1 }]], specter: [1, [{ G: 1 }]], gale: [1, [{ G: 1 }]] };
const RIT = new Set(['bloodstones', 'possession', 'demon', 'specter', 'gale']);
const MACHT = { ballista: 'ballista', catapult: 'catapult', trebuchet: 'trebuchet', mantelet: 'mantelet', siegetower: 'siege' };
const WID = Object.keys(D.WALLS), RID = D.RAMPART_IDS, FID = ['WF', 'EF'], BLD = ['forge', 'workshop', 'scouts', 'cathedral', 'barracks', 'guards'];
const tot = u => Object.values(u).reduce((a, b) => a + (b || 0), 0), STR = { G: 1, O: 2, T: 3 };
const cov = {}; const hit = k => cov[k] = (cov[k] || 0) + 1; let bad = 0, checks = 0, applied = 0;
const viol = (id, msg, ctx) => { bad++; if (bad < 15) console.log('FALLO', id, msg, ctx || ''); };
const machs = (G, t) => Object.values(G.machines).filter(m => m.type === t).length;
const barrage = G => Object.values(G.machines).filter(m => ['ballista', 'catapult', 'trebuchet'].includes(m.type)).length;
const eqN = (G, e) => e === 'bridge' ? Object.values(G.paths).filter(p => p.bridge).length : WID.filter(w => G.walls[w].equip.includes(e)).length;
const trN = (G, t) => RID.filter(r => G.areas[r].train.includes(t)).length;
const sabN = G => Object.values(G.sab).reduce((a, b) => a + b, 0);
const sangre = G => G.objs.some(o => o.id === 'sangre' && o.state === 'active');
function payOpts(G, k) {                                         // alternativas de pago en el orden de la carta
  const [wood, alts] = C[k]; const spy = !!G.spies[k];
  if (G.wood < wood) return [];
  const list = (RIT.has(k) && sangre(G)) ? [{}] : alts;
  return list.filter(p => ['G', 'O', 'T'].every(u => G.isup[u] >= (p[u] || 0)) && (!spy || tot(G.isup) >= tot(p) + 1));
}
function tgts(G, k) {
  const free = a => 2 - G.areas[a].mach.length > 0;
  switch (k) {
    case 'ballista': case 'catapult': return (barrage(G) >= 4 || machs(G, k) >= 3) ? [] : RID.filter(free);
    case 'mantelet': return machs(G, 'mantelet') >= 3 ? [] : RID.filter(free);
    case 'trebuchet': return (barrage(G) >= 4 || machs(G, 'trebuchet') >= 2) ? [] : FID.filter(free);
    case 'siegetower': return machs(G, 'siege') >= 3 ? [] : FID.filter(free);
    case 'banner': case 'ladder': case 'sap': case 'poison': return eqN(G, k) >= 3 ? [] : WID.filter(w => G.walls[w].equip.length < 2 && !G.walls[w].equip.includes(k));
    case 'bridge': return eqN(G, 'bridge') >= 3 ? [] : D.PATHS.map(p => p.id).filter(i => !G.paths[i].bridge && !(G.paths[i].trap && G.paths[i].trap.rev) && !(G.bridgeProbe && G.bridgeProbe[i] && G.paths[i].trap));
    case 'artilleryman': return Object.keys(G.machines).filter(i => G.machines[i].deck && G.machines[i].deck.includes('M'));
    case 'quartermaster': case 'trenchmaster': return trN(G, k) >= 3 ? [] : RID.filter(r => G.areas[r].train.length < 2 && !G.areas[r].train.includes(k));
    case 'saboteur': return sabN(G) >= 3 ? [] : BLD;
    case 'trainer': return G.pouch.T > 0 ? FID.filter(f => tot(G.areas[f].u) < D.AREAS[f].cap) : [];
    case 'bloodstones': return Object.keys(G.machines).filter(i => ['ballista', 'catapult', 'trebuchet'].includes(G.machines[i].type));
    case 'possession': return Object.keys(D.HERO_ORDERS).filter(h => !G.ordersRemoved[h]);
    case 'demon': return BLD;
    case 'specter': case 'gale': return WID.slice();
  } return [];
}
function expect(G, k, r) {                                       // null = legal
  if (!r.use) return null;
  const po = payOpts(G, k), p = po[r.pay]; if (!p) return 'pago';
  const spy = !!G.spies[k];
  if (spy && !(['G', 'O', 'T'].includes(r.spyUnit) && G.isup[r.spyUnit] >= (p[r.spyUnit] || 0) + 1)) return 'espía';
  const ts = tgts(G, k);
  if (RIT.has(k)) { if (!r.target || !ts.includes(r.target)) return 'objetivo'; const b = r.bluffs || []; if (b.length > 2) return 'faroles>2'; if (new Set([r.target, ...b]).size !== b.length + 1) return 'repetido'; if (b.some(x => !ts.includes(x))) return 'farol'; return null; }
  if (k === 'trainer') return (Array.isArray(r.target) && r.target.length >= 1 && r.target.length <= 2 && r.target.every(x => ts.includes(x))) ? null : 'objetivo';
  return ts.includes(r.target) ? null : 'objetivo';
}
function sweepCard(G, prompt, tag) {
  const k = prompt.card; const rs = [{ use: false }];
  const universe = [...new Set([...tgts(G, k), 'ZZ', undefined, ...FID, ...RID, ...WID, ...D.PATHS.map(p => p.id), ...Object.keys(G.machines), ...BLD, 'h1', 'h2', 'h3'])];
  const spyU = G.spies[k] ? ['G', 'O', 'T', 'X'] : [undefined, 'G'];
  for (const pay of [undefined, -1, 0, 1, 2]) for (const su of spyU) for (const t of universe) {
    if (k === 'trainer') { for (const tt of [[t], [t, t], [t, 'WF'], [t, 'EF', 'WF'], []]) rs.push({ use: true, pay, spyUnit: su, target: tt }); }
    else if (RIT.has(k)) { for (const bl of [undefined, [], [universe[0]], [universe[1], universe[2]], [universe[1], universe[1]], [universe[0], universe[1], universe[2]]]) rs.push({ use: true, pay, spyUnit: su, target: t, bluffs: bl }); }
    else rs.push({ use: true, pay, spyUnit: su, target: t });
  }
  for (const r of rs) {
    const e = expect(G, k, r); let got; try { got = prompt.validate(r); } catch (x) { got = 'EXC ' + x.message; } checks++;
    if ((e === null) !== (got === null)) viol('O13-CARD', `${k} ${JSON.stringify(r)}: oráculo ${e || 'legal'} / motor ${got || 'legal'} (madera=${G.wood} sup=${JSON.stringify(G.isup)})`, tag);
    else hit((e === null ? 'legal:' : 'ilegal:') + (e || k));
  }
  // lo que el motor ofrece (payOpts/targets del prompt) debe coincidir con el modelo
  const mo = JSON.stringify(payOpts(G, k).map(p => ['G', 'O', 'T'].map(u => p[u] || 0))), eo = JSON.stringify((prompt.payOpts || []).map(p => ['G', 'O', 'T'].map(u => p[u] || 0)));
  if (mo !== eo) viol('O13-OPTS', `${k}: opciones de pago modelo ${mo} / motor ${eo}`, tag);
  const mt = JSON.stringify(tgts(G, k).slice().sort()), et = JSON.stringify((prompt.targets || []).slice().sort()); if (mt !== et) viol('O13-TGTS', `${k}: objetivos modelo ${mt} / motor ${et}`, tag);
  return rs;
}
function scrambleI(G, rnd) {
  const pick = a => a[Math.floor(rnd() * a.length)];
  G.isup = { G: pick([0, 1, 2, 3, 6]), O: pick([0, 1, 2, 5]), T: pick([0, 1, 2]) }; G.wood = pick([0, 1, 4, 5, 8, 13]);
  G.spies = {}; for (const k of Object.keys(C)) if (rnd() < 0.3) G.spies[k] = true;
  G.pouch = { G: pick([0, 20, 60]), O: pick([0, 50]), T: pick([0, 1, 40]) };
  for (const f of FID) { G.areas[f].u = { G: Math.floor(rnd() * 5), O: Math.floor(rnd() * 5), T: rnd() < 0.2 ? 1 : 0 }; if (rnd() < 0.15) G.areas[f].u.G = D.AREAS[f].cap - 1; }
  for (const w of WID) { G.walls[w].equip = []; const n = pick([0, 0, 1, 2]); const es = ['banner', 'ladder', 'sap', 'poison']; while (G.walls[w].equip.length < n) { const e = pick(es); if (!G.walls[w].equip.includes(e)) G.walls[w].equip.push(e); } }
  for (const r of RID) { G.areas[r].train = []; const n = pick([0, 0, 1, 2]); const ts = ['quartermaster', 'trenchmaster']; while (G.areas[r].train.length < n) { const t = pick(ts); if (!G.areas[r].train.includes(t)) G.areas[r].train.push(t); } }
  G.sab = {}; for (const b of BLD) if (rnd() < 0.2) G.sab[b] = 1;
  for (const p of D.PATHS) { G.paths[p.id].bridge = rnd() < 0.12; G.paths[p.id].trap = rnd() < 0.2 ? { type: 'G', rev: rnd() < 0.5 } : null; }
  G.ordersRemoved = {}; for (const h of Object.keys(D.HERO_ORDERS)) if (rnd() < 0.3) G.ordersRemoved[h] = true;
  G.objs = G.objs.map(o => o.id === 'sangre' ? { ...o, state: rnd() < 0.5 ? 'active' : 'open' } : o);
  if (rnd() < 0.3 && !G.objs.some(o => o.id === 'sangre')) G.objs.push({ id: 'sangre', state: 'active' });
  for (const a of [...FID, ...RID]) { while (G.areas[a].mach.length > 2) G.areas[a].mach.pop(); }
}
function snap(G) { return JSON.parse(JSON.stringify({ isup: G.isup, wood: G.wood, woodSpent: G.woodSpent, woodPool: G.woodPool, pouch: G.pouch, used: G.used, hitSup: G.hitSup, nm: Object.keys(G.machines).length, rit: G.rituals.length, goblinsRitual: G.goblinsRitual })); }
function applyCard(g, r) {
  const G = g.G, k = g.prompt.card, pre = snap(G); pre.sangre = sangre(G); pre.sabAt = r.use ? (G.sab[r.target] || 0) : 0; pre.mids = Object.keys(G.machines); if (k === 'artilleryman' && r.use && G.machines[r.target]) { pre.deckLen = G.machines[r.target].deck.length; pre.deckMiss = G.machines[r.target].deck.filter(c => c === 'M').length; } pre.spy = !!G.spies[k]; pre.trapHidden = k === 'bridge' && r.use && G.paths[r.target] && G.paths[r.target].trap && !G.paths[r.target].trap.rev; const po = payOpts(G, k), p = po[r.pay]; const err = g.respond(r); applied++;
  if (err) return viol('O13-APPLY', `legal rechazada: ${err}`, k + JSON.stringify(r));
  if (!r.use) { hit('apply-skip'); return; }
  if (k === 'bridge' && pre.trapHidden) { const post0 = snap(G); if (JSON.stringify(post0.isup) !== JSON.stringify(pre.isup) || post0.wood !== pre.wood) viol('O13-PROBE', 'Puente sobre Trampa oculta: no debe costar nada'); if (!(G.bridgeProbe && G.bridgeProbe[r.target])) viol('O13-PROBE2', 'no se anota el aviso'); if (G.paths[r.target].bridge) viol('O13-PROBE3', 'Puente tendido sobre Trampa'); hit('probe'); return; }
  const post = snap(G), pay = { G: 0, O: 0, T: 0, ...p }; if (pre.spy) pay[r.spyUnit]++; 
  for (const u of ['G', 'O', 'T']) { if (RIT.has(k) && pre.sangre) { if (pre.isup[u] - post.isup[u] !== (u === r.spyUnit && pre.spy ? 1 : 0)) viol('O13-PAYU', `${k}: Sangre mágica ${u}`); } else if (pre.isup[u] - post.isup[u] !== pay[u] && !(k === 'trainer')) viol('O13-PAYU', `${k}: unidades ${u}: -${pre.isup[u] - post.isup[u]} esperado -${pay[u]}`); }
  if (pre.wood - post.wood !== C[k][0]) viol('O13-WOOD', `${k}: madera -${pre.wood - post.wood}, esperado -${C[k][0]}`);
  if (post.woodSpent - pre.woodSpent !== C[k][0]) viol('O13-WOODSP', `${k}: madera gastada`);
  if (MACHT[k]) { if (post.nm - pre.nm !== 1) viol('O13-MACH', `${k}: máquina no creada`); if (['ballista', 'catapult', 'trebuchet'].includes(k) && (pre.hitSup.H - post.hitSup.H !== 2 || pre.hitSup.M - post.hitSup.M !== 4)) viol('O13-DECK', `${k}: mazo 2 aciertos + 4 fallos`); }
  if (RIT.has(k) && post.rit - pre.rit !== 1 + (r.bluffs || []).length) viol('O13-RIT', `${k}: fichas de ritual ${post.rit - pre.rit}`);
  if (k === 'trainer') { const placed = (pre.pouch.T - post.pouch.T); if (placed < 0 || placed > 2) viol('O13-TRAINER', `trols robados ${placed}`); }
  { const t = r.target;
    if (['banner', 'ladder', 'sap', 'poison'].includes(k) && !G.walls[t].equip.includes(k)) viol('O13-PLACE', `${k} no colocado en ${t}`);
    if (k === 'bridge' && !G.paths[t].bridge) viol('O13-PLACE', 'Puente no tendido');
    if (['quartermaster', 'trenchmaster'].includes(k) && !G.areas[t].train.includes(k)) viol('O13-PLACE', `${k} no entrenado en ${t}`);
    if (k === 'saboteur' && (G.sab[t] || 0) !== (pre.sabAt || 0) + 1) viol('O13-PLACE', 'Saboteador no colocado');
    if (MACHT[k]) { const m = Object.values(G.machines).find(x => x.loc === t && x.type === MACHT[k] && !pre.mids.includes(x.id)); if (!m) viol('O13-PLACE', `${k} no creada en ${t}`); else if (k !== 'mantelet' && k !== 'siegetower' && !(m.deck.length === 6 && m.deck.filter(c => c === 'H').length === 2)) viol('O13-DECK2', 'mazo de máquina mal'); }
    if (RIT.has(k)) { const nw = G.rituals.slice(-(1 + (r.bluffs || []).length)); if (nw.filter(x => x.target).length !== 1 || nw.some(x => x.revealed) || !nw.find(x => x.target && x.loc === t) || !(r.bluffs || []).every(b => nw.find(x => !x.target && x.loc === b))) viol('O13-RITPLACE', `${k}: fichas mal (1 objetivo + faroles, boca abajo)`); }
    if (k === 'artilleryman') { const m = G.machines[t]; if (m.deck.length !== pre.deckLen - 1 || m.deck.filter(c => c === 'M').length !== pre.deckMiss - 1 || pre.hitM !== undefined && false) viol('O13-ART', 'mazo tras Artillero'); } }
  hit('apply:' + k);
}
function checkResources(G, prompt, rnd, tag) {
  for (const u of [undefined, 'G', 'O', 'T', 'X']) { const e = (u === undefined) ? null : (G.isup[u] > 0 ? null : 'sin unidad'); const got = prompt.validate({ unit: u }); checks++; if (u === 'X' && got === null) viol('O13-RES', 'unidad desconocida aceptada', tag); else if (u !== 'X' && (e === null) !== (got === null)) viol('O13-RES', `unidad ${u}: ${e || 'legal'} / motor ${got || 'legal'}`, tag); else hit('res:' + u); }
}
function checkBriefDraw(G, tag) {
  const e = [...G.log].reverse().find(x => /^Instrucciones: el Invasor recibe/.test(x.txt)); if (!e) return;
  const m = e.txt.match(/recibe (.*) y (\d+) de madera/); if (!m) return viol('O13-DRAW', 'texto ilegible ' + e.txt, tag);
  const units = (m[1].match(/\d+/g) || []).map(Number).reduce((a, b) => a + b, 0), wood = +m[2]; checks += 2;
  if (units !== 14 && tot(G.pouch) > 0) viol('O13-DRAW', `Instrucciones: ${units} unidades robadas, esperado 14`, tag);
  if (wood !== 5 && G.woodPool > 0) viol('O13-WOOD5', `Instrucciones: ${wood} de madera, esperado 5`, tag); hit('draw-ok');
}
function checkBriefing(G, prompt, tag) {
  checkBriefDraw(G, tag);
  const mid = G.line.slice(2, -1), sup = G.csup; const ph = k => D.ACTIONS[k].ph; const rs = [{ swaps: [] }, { swaps: [], order: mid.slice().reverse() }, { swaps: [], order: mid.slice() }, null, {}];
  for (const a of [...mid, 'briefing', 'maneuver', 'nada']) for (const b of [...sup, mid[0], 'resources']) { rs.push({ swaps: [[a, b]] }); rs.push({ swaps: [[a, b]], order: [...mid.filter(x => x !== a), b].sort((x, y) => ph(x) - ph(y)) }); rs.push({ swaps: [[a, b]], order: [...mid.filter(x => x !== a), b] }); }
  for (const r of rs) {
    let e = null;
    if (!r || !Array.isArray(r.swaps)) e = 'inválida'; else { const line = G.line.slice(), s = G.csup.slice(); for (const [a, b] of r.swaps) { const ia = line.indexOf(a), ib = s.indexOf(b); if (ia < 0 || ib < 0 || ph(a) === 1 || ph(a) === 6) { e = 'swap'; break; } line[ia] = b; s[ib] = a; }
      if (!e && r.order) { const m = line.slice(2, -1); if (!Array.isArray(r.order) || r.order.length !== m.length || !m.every(x => r.order.includes(x)) || !r.order.every(x => m.includes(x))) e = 'orden'; else for (let i = 1; i < r.order.length; i++) if (ph(r.order[i]) < ph(r.order[i - 1])) e = 'ascendente'; } }
    const got = prompt.validate(r); checks++;
    if ((e === null) !== (got === null)) viol('O13-BRIEF', `${JSON.stringify(r)}: oráculo ${e || 'legal'} / motor ${got || 'legal'}`, tag); else hit('brief:' + (e || 'legal'));
  }
}
function checkOrders(G, prompt, tag) {
  const pool = G.orders.pool; const types = [...new Set(pool)];
  const rs = [{ mode: 'none' }, null, {}, { mode: 'open', place: {} }];
  for (const w of WID) for (const o of [...types, 'fury', 'det', 'call', 'zzz']) { rs.push({ mode: 'open', place: { [w]: o } }); rs.push({ mode: 'closed', place: { [w]: o } }); }
  for (const w of WID.slice(0, 3)) for (const v of WID.slice(3, 6)) rs.push({ mode: 'open', place: { [w]: types[0], [v]: types[types.length - 1] } }, { mode: 'closed', place: { [w]: types[0], [v]: types[0] } });
  for (const r of rs) {
    let e = null;
    if (!r || !r.mode) e = 'x'; else if (r.mode !== 'none') { const pl = Object.entries(r.place || {}); if (r.mode === 'open' && pl.length > 1) e = 'abierta'; const pp = pool.slice();
      if (!e) for (const [w, o] of pl) { const i = pp.indexOf(o); if (i < 0) { e = 'ficha'; break; } pp.splice(i, 1); const u = G.walls[w].iu; if (!tot(u)) { e = 'sin invasores'; break; } if (o === 'fury' && !u.G) { e = 'furia'; break; } if (o === 'det' && !u.O) { e = 'det'; break; } if (o === 'call' && !u.T) { e = 'llamada'; break; } } }
    const got = prompt.validate(r); checks++;
    if ((e === null) !== (got === null)) viol('O13-ORD', `${JSON.stringify(r)}: oráculo ${e || 'legal'} / motor ${got || 'legal'} (pool=${pool})`, tag); else hit('ord:' + (e || 'legal'));
  }
}
let R = 77; const rnd = () => { R = (R * 1664525 + 1013904223) >>> 0; return R / 4294967296; }; const pickr = a => a[Math.floor(rnd() * a.length)];
let states = 0;
for (const seed of SEEDS) for (let gi = 0; gi < GAMES; gi++) {
  Math.random = (() => { let a = (seed * 7919 + gi) * 104729 + 3; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
  const g = new E.Game(seed * 1000 + gi + 500); let n = 0;
  while (g.prompt && g.prompt.type !== 'over' && n++ < 4000) {
    const pr = g.prompt;
    if (pr.type === 'card') {
      const rs = sweepCard(g.G, pr, `real ${seed}.${gi}.${n}`); states++;
      for (let j = 0; j < 4; j++) { const s2 = JSON.parse(JSON.stringify(g.G)); scrambleI(s2, rnd); states++;   // estados aleatorios: ofertas del motor (pago/objetivos) contra el modelo
        for (const k of Object.keys(C)) { const mo = JSON.stringify(payOpts(s2, k).map(p => ['G', 'O', 'T'].map(u => p[u] || 0))), eo = JSON.stringify(E.cardCostOptions(s2, k).map(p => ['G', 'O', 'T'].map(u => p[u] || 0))); checks++;
          if (mo !== eo) viol('O13-OPTS', `${k}: modelo ${mo} / motor ${eo}`, `fuzz ${seed}.${gi}.${n}.${j}`); else hit('opts-ok');
          const mt = JSON.stringify(tgts(s2, k).slice().sort()), et = JSON.stringify(E.cardTargets(s2, k).slice().sort()); checks++; if (mt !== et) viol('O13-TGTS', `${k}: modelo ${mt} / motor ${et}`, `fuzz ${seed}.${gi}.${n}.${j}`); else hit('tgts-ok'); } }
      if (rnd() < 0.2) { scrambleI(g.G, rnd); if (g.respond({ use: false })) break; continue; }   // el siguiente prompt se construye sobre el estado aleatorio
      const L2 = rs.filter(r => r.use && expect(g.G, pr.card, r) === null);
      if (L2.length && rnd() < (D.ACTIONS[pr.card].ph >= 4 ? 0.95 : 0.5)) { applyCard(g, pr.card === 'bridge' && rnd() < 0.5 && L2.find(r => g.G.paths[r.target] && g.G.paths[r.target].trap) || pickr(L2)); continue; }
    } else if (pr.type === 'resources') { checkResources(g.G, pr, rnd, `real ${seed}.${gi}.${n}`); states++;
      if (rnd() < 0.5) { const u = pickr(['G', 'O', 'T'].filter(x => g.G.isup[x] > 0)); if (u) { const pre = snap(g.G); const gain = Math.min(STR[u], g.G.woodPool); const e = g.respond({ unit: u }); applied++; if (e) viol('O13-RES', e); else { const po = snap(g.G); if (po.wood - pre.wood !== gain || pre.isup[u] - po.isup[u] !== 1 || pre.woodPool - po.woodPool !== gain) viol('O13-RESACC', `${u}: madera +${po.wood - pre.wood} esperado +${gain}`); hit('res-apply:' + u); } continue; } } }
    else if (pr.type === 'briefing') { checkBriefing(g.G, pr, `real ${seed}.${gi}.${n}`); states++;
      if (rnd() < 0.7 && g.G.csup.length) { const line = g.G.line.slice(), sup = g.G.csup.slice(), sw = []; for (let j = 0; j < 1 + Math.floor(rnd() * 3); j++) { const mid = line.slice(2, -1).filter(x => !sw.some(y => y[1] === x)); const sp = sup.filter(x => !sw.some(y => y[0] === x)); if (!mid.length || !sp.length) break; const a = pickr(mid), b = pickr(sp); sw.push([a, b]); line[line.indexOf(a)] = b; sup[sup.indexOf(b)] = a; }
        const order = line.slice(2, -1).sort((x, y) => D.ACTIONS[x].ph - D.ACTIONS[y].ph); const e = g.respond({ swaps: sw, order }); if (e) { viol('O13-BRIEF', 'intercambio legal rechazado: ' + e, JSON.stringify(sw)); break; } hit('brief-apply'); continue; } }
    else if (pr.type === 'orders') { checkOrders(g.G, pr, `real ${seed}.${gi}.${n}`); states++; }
    if (g.respond(AI.respond(g.G, pr))) break;
  }
}
console.log(`${states} estados, ${checks} respuestas comparadas, ${applied} aplicadas, ${bad} fallos`);
console.log('cobertura:', Object.keys(cov).sort().map(k => `${k}=${cov[k]}`).join(' '));
process.exit(bad ? 1 : 0);
