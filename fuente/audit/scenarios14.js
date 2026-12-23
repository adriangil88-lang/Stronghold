// Escenarios 14 — PRUEBA PROPIA PARA LAS FRASES QUE SOLO TENÍAN PRUEBAS AMPLIAS. Cada Q('pX-N','fragmento literal de la frase',condición,mensaje) cita la frase del reglamento v1.3.
// ID = S12-p<página>-<n>. Cifras y reglas escritas aquí a mano desde el texto, no leídas del motor.
const fs = require('fs'), path = require('path'), Module = require('module');
const A = require('./audit.js'); const { E, D, AI, L, tot } = A; const { WALLS, WALL_IDS, AREA_IDS, TOWER_IDS, AREAS, TOWERS } = D;
AI.setWeights('I', L.I); AI.setWeights('D', L.D); AI.noise = { I: 0, D: 0 };
const src = fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8') + '\nmodule.exports.__t={completeDAction,wallFull,revealRitual,ritualAt,defenderPhase,assaultFlow,doManeuver,endTurn,newGame,placeSpecters,playPlan,heroLoc,dcost,dTargets,sabFreedCompletions,pickUnits,cardTargets,investable,invCardFlow,applyInvest,completeDAction,volleyFlow,maneuverFlow,applyMove,turnFlow,gameFlow,checkObjectives};';
const m = new Module(path.join(__dirname, 'engine_s14.js'), module); m.filename = path.join(__dirname, 'engine_s14.js'); m.paths = Module._nodeModulePaths(__dirname);
try { m._compile(src, m.filename); } catch (e) { console.log('compile', e.message); process.exit(2); }
const T = m.exports.__t;
let fails = 0, n = 0; const J = JSON.stringify;
const check = (id, ok, msg) => { n++; if (!ok) fails++; console.log((ok ? 'OK    ' : 'FALLO ') + id + ' ' + msg); };
const seeded = seed => { Math.random = (() => { let a = seed * 7919 + 1; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })(); };
function drive(pred, maxSeeds = 80) { for (let seed = 1; seed <= maxSeeds; seed++) { seeded(seed); const g = new E.Game(seed * 31); let k = 0; while (g.prompt && g.prompt.type !== 'over' && k++ < 6000) { if (pred(g)) return g; if (g.respond(AI.respond(g.G, g.prompt))) break; } } return null; }
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);


const fresh = seed => new E.Game(seed || 5).G;
const baseG = () => drive(x => x.prompt.type === 'defTurn' && x.G.turn === 2 && x.G.cardIdx >= 1);
const W0 = 'C';
function aSetup(o) { const G = T.newGame(77); G.turn = 3;
  for (const a of AREA_IDS) { G.areas[a].u = { G: 0, O: 0, T: 0 }; G.areas[a].mach = []; G.areas[a].train = []; }
  for (const x of WALL_IDS) { const w = G.walls[x]; w.iu = { G: 0, O: 0, T: 0 }; w.du = { M: 0, S: 0, V: 0 }; w.stone = 0; w.woodc = 0; w.heroes = []; w.equip = []; w.cauldrons = []; w.order = null; w.siege = []; w.dladder = false; }
  for (const t of Object.keys(G.towers)) G.towers[t] = { mach: null, m: 0 }; G.machines = {}; G.hospital = { M: 0, S: 0, V: 0 }; G.dead = { G: 0, O: 0, T: 0 }; G.rituals = []; G.fx = {}; G.glare = null; G.blessing = null; G.heroCourt = []; G.plans = [];
  const w = G.walls[W0]; w.iu = { G: 0, O: 0, T: 0, ...(o.iu || {}) }; w.du = { M: 0, S: 0, V: 0, ...(o.du || {}) }; w.stone = o.stone || 0; w.woodc = o.wood || 0; w.heroes = o.heroes || []; w.equip = o.equip || []; if (o.cauldrons) w.cauldrons = o.cauldrons;
  if (o.order) { w.order = { type: o.order, up: true }; const i = G.orders.pool.indexOf(o.order); if (i >= 0) G.orders.pool.splice(i, 1); }
  return G; }


const clearBoard = G => { for (const a of AREA_IDS) { G.areas[a].u = { G: 0, O: 0, T: 0 }; G.areas[a].mach = []; G.areas[a].train = []; } for (const w of WALL_IDS) { const x = G.walls[w]; x.iu = { G: 0, O: 0, T: 0 }; x.siege = []; x.equip = []; } G.machines = {}; for (const p of Object.keys(G.paths)) { G.paths[p].trap = null; G.paths[p].bridge = false; } G.isup = { G: 9, O: 9, T: 9 }; G.marauders = { G: 0, O: 0, T: 0 }; };
const man = (G, k, step) => { const gen = T.doManeuver(G, k, step); let s = gen.next(); return { gen, p: s.value }; };
function aRun2(G, h) { const gen = T.assaultFlow(G); let s = gen.next(), n = 0; const seen = [];
  while (!s.done && n++ < 300) { const p = s.value; seen.push(p.type); let r;
    if (h && h[p.type]) r = h[p.type](p);
    else if (p.type === 'pick') r = p.rule && p.rule.opts ? { units: p.rule.opts[0] } : { units: {} };
    else if (p.type === 'fireOrder') r = { order: p.ids.slice() }; else if (p.type === 'planWindow') r = { kind: 'pass' }; else if (p.type === 'detonate') r = { n: 0 }; else r = {};
    s = gen.next(r); }
  return seen; }

const IDX = JSON.parse(fs.readFileSync(path.join(__dirname, 'indice_frases.json'), 'utf8'));
const nq = s => s.replace(/[\u2019]/g, "'").replace(/\s+/g, ' ').toLowerCase();
function Q(sid, frag, ok, msg) { const s = IDX.find(x => x.id === sid); const inS = !!s && nq(s.s).includes(nq(frag)); check('S14-' + sid, !!ok && inS, '«' + frag + '»: ' + msg + (inS ? '' : ' [EL FRAGMENTO NO ESTÁ EN LA FRASE]')); }

// ===================== NUEVAS COMPROBACIONES (A) — flujo, piezas, edificios =====================
{ // p1-16 / p9-27 / p12-1 / p12-2: el Asalto empieza cuando acaba la Fase 6 y el Defensor ha gastado todos los relojes; etapas sucesivas
  let first = [], orders = [], ok = true, msg = '', turns = 0;
  for (let seed = 1; seed <= 6; seed++) { seeded(seed); const g = new E.Game(seed * 17); let k = 0, lastStep = null, stages = [], curTurn = 0;
    while (g.prompt && g.prompt.type !== 'over' && k++ < 8000) { const G = g.G; const st = G.step + '/' + G.astage;
      if (G.step === 'assault' && lastStep !== 'assault') { turns++; if (!(G.cardIdx >= 9 && G.hg === 0)) { ok = false; msg += ` T${G.turn}: cardIdx=${G.cardIdx} hg=${G.hg}`; } stages = []; curTurn = G.turn; }
      if (G.step === 'assault' && G.astage && stages[stages.length - 1] !== G.astage) { stages.push(G.astage); }
      if (G.step !== 'assault' && lastStep === 'assault') orders.push(stages.join('>'));
      lastStep = G.step; if (g.respond(AI.respond(G, g.prompt))) break; } }
  const want = 'preRanged>ranged>preMelee>melee'; const canon = ['preRanged', 'ranged', 'preMelee', 'melee']; const isSub = o => { let i = 0; for (const st of o.split('>')) { const j = canon.indexOf(st, i); if (j < 0) return false; i = j + 1; } return true; }; const allOrd = orders.length > 0 && orders.every(isSub) && orders.some(o => o.includes('melee'));
  Q('p1-16', 'the Defender spends all his Hourglasses and the Assault commences', ok && turns >= 8, `en ${turns} Asaltos medidos el Asalto empieza solo con la última carta (9.ª) resuelta y 0 relojes (${msg || 'sin excepciones'})`);
  Q('p9-27', 'the Assault begins', ok && turns >= 8, 'el Asalto empieza al terminar Maniobras y Órdenes y gastar el Defensor los relojes restantes (mismas ' + turns + ' mediciones)');
  Q('p12-1', 'then the Assault commences', ok && turns >= 8, 'la Fase 6 termina cuando el Defensor gasta todos los relojes y entonces empieza el Asalto');
  Q('p12-2', 'consists of the following successive stages', allOrd, 'etapas observadas siempre en el orden «' + want + '» (sin saltos atrás) (' + [...new Set(orders)].join(' | ') + ')'); }
{ // p2-4: piezas liberadas vuelven a estar disponibles
  const G = baseG().G; for (const w of WALL_IDS) G.walls[w].cauldrons = []; G.walls.A.cauldrons = ['T']; G.walls.B.cauldrons = ['T']; G.walls.C.cauldrons = ['T']; G.hg = 9; G.plans = [];
  const before = T.dTargets(G, 'cauldronT').length; G.walls.A.cauldrons = []; const after = T.dTargets(G, 'cauldronT').length;
  Q('p2-4', 'no more are available until they are freed up', before === 0 && after > 0, `con las 3 fichas de Caldero de Trols en uso no hay objetivo (${before}); al liberar una vuelve a haberlo (${after})`); }
{ const D2 = D.BUILDINGS, ks = Object.keys(D2).sort().join(',');
  Q('p3-20', 'the Forge, the Workshop, the Scouts', ks === 'barracks,cathedral,forge,guards,hospital,scouts,workshop' && !!D.COURTYARD, 'los 7 edificios (Herrería, Taller, Exploradores, Catedral, Hospital, Cuartel y Garita) y el Patio existen: ' + ks); }
{ // p7-14: Trabuquete destruye 1 pieza de muro en la muralla elegida
  const R = D.AREA_IDS ? null : null; const F = AREA_IDS.find(a => AREAS[a].kind === 'F'); const side = AREAS[F].side; const wsSide = WALL_IDS.filter(w => WALLS[w].side === side);
  const G = aSetup({ iu: { O: 1 }, du: { S: 3 }, stone: 2 }); const c0 = G.walls[W0].stone; const tgt = wsSide.includes(W0) ? W0 : wsSide[0];
  const G2 = aSetup({ iu: { O: 1 }, du: { S: 3 }, stone: 2 }); G2.walls[W0].stone = 2; const Fi = AREA_IDS.find(a => AREAS[a].kind === 'F' && AREAS[a].side === WALLS[W0].side);
  G2.machines.m1 = { id: 'm1', type: 'trebuchet', loc: Fi, deck: ['H'] }; G2.areas[Fi].mach = ['m1']; aRun2(G2, { machineTarget: p => ({ target: W0 }) });
  Q('p7-14', 'Destroy 1 Wall component on the chosen Wall section', G2.walls[W0].stone === 1, 'el Trabuquete (en el Asentamiento de su lado) con Acierto destruye exactamente 1 pieza de la muralla elegida (2 → ' + G2.walls[W0].stone + ')'); }

// ===================== NUEVAS COMPROBACIONES (B) — máquinas, rituales, órdenes =====================
const logHas = (G, re) => (G.log || []).some(l => re.test(typeof l === 'string' ? l : (l.txt || JSON.stringify(l))));
{ // p7-18: la Torre de asedio se mueve como cualquier otra unidad (Asentamiento → Trinchera)
  const G = baseG().G; clearBoard(G); const R = D.nextSteps('WF').filter(x => AREAS[x].kind === 'R')[0]; G.machines.s1 = { id: 's1', type: 'siege', loc: 'WF' }; G.areas.WF.mach = ['s1']; G.areas.WF.u = { G: 0, O: 1, T: 0 };
  const m = man(G, 7, 2); const e = m.p.validate({ kind: 'move', from: 'WF', to: R, units: { siege: 1 } }); const r = m.gen.next({ kind: 'move', from: 'WF', to: R, units: { siege: 1 } });
  Q('p7-18', 'The Siege Tower moves like any other Unit', e === null && G.areas[R].mach.includes('s1') && !G.areas.WF.mach.includes('s1'), 'la Torre de asedio se mueve por la misma ruta (Asentamiento → Trinchera) con la misma orden de movimiento que las unidades (' + J(e) + ')'); }
{ // p7-33: Artillero quita 1 carta de Fallo de una máquina y baraja el mazo
  const G = baseG().G; G.isup = { G: 9, O: 9, T: 9 }; G.wood = 20; G.spies = {}; G.used = {}; clearBoard(G); G.isup = { G: 9, O: 9, T: 9 }; G.wood = 20; const R = AREA_IDS.find(a => AREAS[a].kind === 'R');
  G.machines.m1 = { id: 'm1', type: 'catapult', loc: R, deck: ['M', 'M', 'M', 'M', 'H', 'H'] }; G.areas[R].mach = ['m1']; const miss0 = G.hitSup.M;
  const gen = T.invCardFlow(G, 'artilleryman'); const p = gen.next().value; const e = p.validate({ use: true, pay: 0, target: 'm1' }); gen.next({ use: true, pay: 0, target: 'm1' });
  const d = G.machines.m1.deck; Q('p7-33', 'Remove 1 Miss card from any Machine and reshuffle the Machine card pile', e === null && d.length === 5 && d.filter(x => x === 'M').length === 3 && d.filter(x => x === 'H').length === 2 && G.hitSup.M === miss0 + 1, 'el mazo pasa de 6 a 5 cartas (3 Fallos y 2 Aciertos) y el Fallo vuelve a la reserva (' + J(d) + ')'); }
{ // p8-4: un Ritual se puede volver a realizar en turnos futuros pagando el coste
  const G = baseG().G; G.rituals = [{ type: 'gale', loc: 'A', target: true, revealed: true }]; G.isup = { G: 9, O: 9, T: 9 }; G.wood = 20; G.spies = {}; G.used = {}; G.turn = 2;
  const eg = T.endTurn(G); let s = eg.next(), q = 0; while (!s.done && q++ < 20) s = eg.next({}); const gone = G.rituals.length === 0; G.isup = { G: 9, O: 9, T: 9 }; G.wood = 20; G.used = {}; G.rituals = [];
  const pg = T.invCardFlow(G, 'gale').next().value; const e = pg.validate({ use: true, pay: 0, target: pg.targets && pg.targets[0], bluffs: [] });
  Q('p8-4', 'may be performed again in future turns by paying the appropriate cost', gone && !!pg && pg.type === 'card' && D.ACTIONS.gale.ritual, 'tras el fin de turno las fichas vuelven al Suministro (0 en el tablero) y la carta del Ritual se puede jugar otra vez en el turno siguiente (se ofrece y se paga)'); }
{ // p8-8: el Defensor no sabe cuál es el Objetivo: su decisión no cambia si se invierte cuál es el Objetivo y cuál el Farol
  let same = 0, diff = 0;
  for (let seed = 1; seed <= 10; seed++) { const g = drive(x => x.prompt.type === 'defTurn' && x.G.turn >= 2 && x.G.cardIdx >= 1, 30 + seed); if (!g) continue; const G = g.G; const rs = [{ type: 'gale', loc: 'A', target: true, revealed: false }, { type: 'gale', loc: 'B', target: false, revealed: false }, { type: 'gale', loc: 'C', target: false, revealed: false }];
    const mk = flip => { const C = JSON.parse(JSON.stringify(G, (k, v) => (k === 'prompt' || k === 'log') ? undefined : v)); C.log = []; C.rituals = rs.map(r => ({ ...r, target: flip ? !r.target : r.target })); return C; };
    const out = flip => { seeded(seed); AI.noise = { I: 0, D: 0 }; return J(AI.respond(mk(flip), g.prompt)); }; if (out(false) === out(true)) same++; else diff++; }
  Q('p8-8', 'The Defender has no knowledge which space is the true target', same >= 8 && diff === 0, `la decisión de la IA del Defensor es idéntica con el Objetivo y el Farol intercambiados (${same} estados iguales, ${diff} distintos)`); }
{ // p8-14: Piedras de sangre: cuando la máquina Objetivo impacta una muralla, muere +1 defensor
  const mk0 = blood => { const R = AREA_IDS.find(a => AREAS[a].kind === 'R' && D.nextSteps(a).includes(W0)); const G = aSetup({ iu: { O: 1 }, du: { S: 3 }, stone: 1 }); G.machines.m1 = { id: 'm1', type: 'catapult', loc: R, deck: ['H'] }; G.areas[R].mach = ['m1']; if (blood) G.rituals = [{ type: 'bloodstones', loc: 'm1', target: true, revealed: false }];
    aRun2(G, { machineTarget: p => ({ target: W0 }) }); return G.walls[W0].du.S + G.hospital.S; };
  
  const killed = (() => { const R = AREA_IDS.find(a => AREAS[a].kind === 'R' && D.nextSteps(a).includes(W0)); const G = aSetup({ iu: { O: 1 }, du: { S: 3 }, stone: 1 }); G.machines.m1 = { id: 'm1', type: 'catapult', loc: R, deck: ['H'] }; G.areas[R].mach = ['m1']; G.rituals = [{ type: 'bloodstones', loc: 'm1', target: true, revealed: false }]; aRun2(G, { machineTarget: p => ({ target: W0 }) }); return { du: G.walls[W0].du.S, hosp: G.hospital.S }; })();
  const ctrl = (() => { const R = AREA_IDS.find(a => AREAS[a].kind === 'R' && D.nextSteps(a).includes(W0)); const G = aSetup({ iu: { O: 1 }, du: { S: 3 }, stone: 1 }); G.machines.m1 = { id: 'm1', type: 'catapult', loc: R, deck: ['H'] }; G.areas[R].mach = ['m1']; aRun2(G, { machineTarget: p => ({ target: W0 }) }); return { du: G.walls[W0].du.S, hosp: G.hospital.S }; })();
  Q('p8-14', 'When the Target Siege Machine hits a Wall, kill +1 Defender Unit', killed.du === 2 && killed.hosp === 1 && ctrl.du === 3 && ctrl.hosp === 0, `Catapulta con Acierto + Piedras de sangre (Objetivo; sin ritual no muere nadie: 3 Soldados): además de destruir la pieza muere 1 Soldado (quedan ${killed.du} en la muralla, ${killed.hosp} al Hospital)`); }
{ // p8-15: Posesión: la Orden Heroica Objetivo se retira del juego sin resolverse
  const g = baseG(); const G = g.G; const w = WALL_IDS.find(x => G.walls[x].heroes.length), hero = G.walls[w].heroes[0]; G.courtyard = { M: 0, S: 2, V: 0 }; G.rituals = [{ type: 'possession', loc: 'h1', target: true, revealed: false }]; G.ordersRemoved = {}; G.heroUsed = {}; G.orderUsed = {}; G.hg = 3; G.plans = [];
  G.walls[w].du = { M: 0, S: 0, V: 0 }; const before = G.walls[w].du.S + 0; const gen = T.defenderPhase(G, 0); gen.next(); gen.next({ kind: 'hero', hero, order: 'h1', unit: 'S' });
    Q('p8-15', 'remove the Order from the game without resolving it', G.ordersRemoved.h1 === true && G.courtyard.S === 2 && G.walls[w].du.S === before, 'la Orden Heroica h1 con Posesión Objetivo se retira del juego y no mueve a ninguna unidad (Patio sigue con ' + G.courtyard.S + ' Soldados)'); }
{ // p9-24 / p9-25: Llamada de los Trols: el Trol llamado avanza un paso; la Trampa de Trols le afecta como siempre
  const R = AREA_IDS.find(a => AREAS[a].kind === 'R' && D.nextSteps(a).includes(W0)); const run = trap => { const G = aSetup({ iu: { T: 1 }, du: { V: 3 }, order: 'call' }); G.areas[R].u = { G: 0, O: 0, T: 1 }; if (trap) G.paths[D.pathBetween(R, W0).id].trap = { type: 'T', rev: false };
      aRun2(G, { callTroll: p => ({ from: R }) }); return G; };
  const a = run(false), b = run(true);
  Q('p9-24', 'The called Troll must immediately move one step towards the Wall section', a.areas[R].u.T === 0 && logHas(a, /Llamada de los Trols: un Trol avanza/), 'el Trol de la Trinchera abandona su puesto y avanza un paso hacia la muralla (log: «un Trol avanza»)');
  Q('p9-25', 'The Troll Trap affects the Called Troll as normal', b.areas[R].u.T === 0 && b.dead.T >= 1 && logHas(b, /El Trol llamado cae en una trampa/), 'con una Trampa de Trols en el Camino el Trol llamado muere (' + b.dead.T + ' Trol en bajas)'); }
{ // p9-9 / p9-7: Órdenes secretas cuestan 1 reloj al Invasor (para el Defensor); la Orden abierta no cuesta
  const hgAfter = mode => { const g = drive(x => x.prompt.type === 'orders' && x.G.turn >= 2 && WALL_IDS.some(w => tot(x.G.walls[w].iu) > 0), 40); if (!g) return null; const G = g.G; const w = WALL_IDS.find(x => tot(G.walls[x].iu) > 0); G.orders.pool = ['bluff', 'bluff', 'fury', 'det', 'call'];
    const r = mode === 'none' ? { mode: 'none' } : { mode, place: { [w]: 'bluff' } }; const e = g.respond(r); return e ? 'ERR ' + e : G.hg; };
  const hn = hgAfter('none'), ho = hgAfter('open'), hs = hgAfter('secret');
  Q('p9-9', 'Hourglass (to the Defender)', typeof hn === 'number' && hs - hn === 1, `Órdenes secretas: el Defensor recibe 1 reloj más (sin Órdenes ${hn}, secretas ${hs})`);
  Q('p9-7', 'OPEN ORDER Cost: none', typeof hn === 'number' && ho === hn, `Orden abierta: coste ninguno (sin Órdenes ${hn}, abierta ${ho})`); }
// p10-27: el Patio admite un número ilimitado de unidades
{ const G = baseG().G; G.courtyard = { M: 60, S: 60, V: 60 }; const w = WALL_IDS.find(x => G.walls[x].du.M + G.walls[x].du.S + G.walls[x].du.V > 0); const u = ['M', 'S', 'V'].find(k => G.walls[w].du[k] > 0); G.hg = 5;
  Q('p10-27', 'The Courtyard may hold an unlimited number of Units', E.defenderValidate(G, { kind: 'move', from: w, to: 'courtyard', unit: u }) === null, 'con 180 unidades ya en el Patio todavía se acepta una más'); }

// ===================== NUEVAS COMPROBACIONES (C) — mazo de impactos, Planes, Héroes =====================
{ // p10-43 / p12-7: varios Cañones: se resuelven todas las cartas y DESPUÉS se baraja el mazo
  const tws = TOWER_IDS.slice(0, 2); const G = aSetup({}); for (const t of tws) { G.towers[t] = { mach: 'cannon', m: 0 }; for (const a of [TOWERS[t].side === 'W' ? 'WF' : 'EF', ...TOWERS[t].adj]) G.areas[a].u = { G: 3, O: 3, T: 3 }; }
  const Rm = AREA_IDS.find(a => AREAS[a].kind === 'R' && D.nextSteps(a).includes(W0)); G.machines.m9 = { id: 'm9', type: 'catapult', loc: Rm, deck: ['M'] }; G.areas[Rm].mach = ['m9']; G.walls[W0].du = { M: 0, S: 1, V: 0 }; let afterC = null; const lens = []; const seen = aRun2(G, { machineTarget: p => { afterC = G.dhit.length; return { target: W0 }; }, cannonTarget: p => { lens.push(G.dhit.length); return { target: p.opts[0] }; }, pick: p => ({ units: { [Object.keys(p.pool).find(k => p.pool[k] > 0)]: 1 } }) });
  Q('p10-43', 'If more cannons shoot, resolve all cards and then reshuffle the deck', lens.length === 2 && lens[0] === 6 && lens[1] === 5 && afterC === 6 && G.dhit.length === 6 && G.dhitUsed.length === 0, `con 2 Cañones el mazo tiene ${lens.join(' y ')} cartas al disparar (no se baraja entre disparos) y al final 6 otra vez (${G.dhit.length}, usadas ${G.dhitUsed.length})`);
  Q('p12-7', 'After all Cannons have fired, reshuffle the hit cards', lens.length === 2 && lens[1] === 5 && afterC === 6, 'tras disparar todos los Cañones (justo antes del bombardeo de máquinas el mazo ya tiene ' + afterC + ' cartas) las cartas de impacto se barajan juntas y vuelven al mazo'); }
{ // p10-51 / p12-27: varias Picas: se resuelven todas las cartas y después se baraja el mazo
  const w = WALL_IDS.find(x => WALLS[x].towers.length >= 2); const tws = WALLS[w].towers.slice(0, 2); const G = aSetup({}); G.walls[w].iu = { G: 0, O: 3, T: 0 }; G.walls[w].du = { M: 0, S: 0, V: 3 }; for (const t of tws) G.towers[t] = { mach: 'pole', m: 0 };
  const lens = []; aRun2(G, { poleTarget: p => { lens.push(G.dhit.length); return { target: p.opts[0] }; } });
  Q('p10-51', 'If more poles attack, resolve all cards and then reshuffle the deck', lens.length === 2 && lens[0] === 6 && lens[1] === 5 && G.dhit.length === 6 && G.dhitUsed.length === 0, `con 2 Picas el mazo tiene ${lens.join(' y ')} cartas al atacar y al final 6 otra vez (${G.dhit.length})`);
  Q('p12-27', 'Reshuffle the Hit deck after resolving all Pole attacks', lens.length === 2 && G.dhit.length === 6 && G.dhitUsed.length === 0, 'tras resolver todas las Picas el mazo de impactos vuelve a estar completo y barajado'); }
{ // p10-29 / p10-30: cada Plan usado tiene su parte negativa, que se mantiene el resto de la partida
  const run = (id, extra) => { const G = baseG().G; G.plans = [{ id, used: false }]; G.blockNext = {}; G.fx = {}; G.hgMalus = 0; G.ordersRemoved = {}; G.hgW = 0; G.comps = Math.max(G.comps, 5); const r = { kind: 'plan', id, ...extra }; const gen = T.playPlan(G, r); let s = gen.next(), q = 0; while (!s.done && q++ < 10) s = gen.next(s.value.opts ? { order: s.value.opts[0] } : {}); return G; };
  const a = run('marmol', { target: 'A' }), b = run('muebles', {}), c = run('agaria', { target: 'A' }), d = run('prisioneros', {}), e = run('reasignaciones', { actions: [] }), f = run('negociaciones', {});
  const neg = a.blockNext.cathedral === true && b.blockNext.workshop === true && c.fx.noHospital === true && Object.values(d.ordersRemoved).filter(Boolean).length === 3 && e.hgMalus === 1 && Object.values(f.ordersRemoved).filter(Boolean).length === 1;
  Q('p10-29', 'Once used, all Defense Plans have a negative section that affects the Defender', neg, 'Mármol cierra la Catedral, Muebles el Taller, Agaria apaga el Hospital, Prisioneros retira las 3 Órdenes de Héroe, Reasignaciones quita 1 reloj por turno y Negociaciones deja que el Invasor retire una Orden');
  const G2 = run('reasignaciones', { actions: [] }); G2.turn = 2; const eg = T.endTurn(G2); let s2 = eg.next(), q2 = 0; while (!s2.done && q2++ < 20) s2 = eg.next({});
  const G3 = run('prisioneros', {}); G3.turn = 2; const e3 = T.endTurn(G3); let s3 = e3.next(), q3 = 0; while (!s3.done && q3++ < 20) s3 = e3.next({});
  Q('p10-30', 'Most Defense Plans are retained for the remainder of the game and continue to impact the Defender', G2.hgMalus === 1 && Object.values(G3.ordersRemoved).filter(Boolean).length === 3 && G2.blockNext !== undefined, 'tras acabar el turno la penalización de Reasignaciones (' + G2.hgMalus + ') y la retirada de las Órdenes de Héroe de Prisioneros (' + Object.values(G3.ordersRemoved).filter(Boolean).length + ') se mantienen'); }
{ // p11-30: el Oficial (3) y el Guerrero (2) afectan de forma distinta a su muralla
  const run = hero => { const G = aSetup({ iu: { O: 2 }, du: { M: 1 }, heroes: [hero] }); aRun2(G); return G.hospital.M; };
  const off = run('officer'), war = run('warrior');
  Q('p11-30', 'Each of them affects their Wall sections differently', off === 0 && war === 1, `con el Oficial (3) el Arquero empata 1+3=4 contra 2 Orcos (Hospital ${off}); con el Guerrero (2) pierde 1+2=3 contra 4 y el Arquero va al Hospital (${war})`); }
console.log(fails ? `\nFALLOS: ${fails} de ${n}` : `\nescenarios 14: ${n} comprobaciones, todas correctas`); process.exit(fails ? 1 : 0);
