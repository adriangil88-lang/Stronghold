// Escenarios 13 — PRUEBAS QUE FIJAN LAS DUDAS DE INTERPRETACIÓN (cada una la referencia dudas_interpretacion.json).
// ID = S12-p<página>-<n>. Cifras y reglas escritas aquí a mano desde el texto, no leídas del motor.
const fs = require('fs'), path = require('path'), Module = require('module');
const A = require('./audit.js'); const { E, D, AI, L, tot } = A; const { WALLS, WALL_IDS, AREA_IDS, TOWER_IDS, AREAS, TOWERS } = D;
AI.setWeights('I', L.I); AI.setWeights('D', L.D); AI.noise = { I: 0, D: 0 };
const src = fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8') + '\nmodule.exports.__t={completeDAction,wallFull,revealRitual,ritualAt,defenderPhase,assaultFlow,doManeuver,endTurn,newGame,placeSpecters,playPlan,heroLoc,dcost,dTargets,sabFreedCompletions,pickUnits,cardTargets,investable,invCardFlow,applyInvest,completeDAction,volleyFlow,maneuverFlow,applyMove,turnFlow,gameFlow,checkObjectives};';
const m = new Module(path.join(__dirname, 'engine_s12.js'), module); m.filename = path.join(__dirname, 'engine_s12.js'); m.paths = Module._nodeModulePaths(__dirname);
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
function aRun2(G, h) { const gen = T.assaultFlow(G); let s = gen.next(), n = 0; const seen = [];
  while (!s.done && n++ < 300) { const p = s.value; seen.push(p.type); let r;
    if (h && h[p.type]) r = h[p.type](p);
    else if (p.type === 'pick') r = p.rule && p.rule.opts ? { units: p.rule.opts[0] } : { units: {} };
    else if (p.type === 'fireOrder') r = { order: p.ids.slice() }; else if (p.type === 'planWindow') r = { kind: 'pass' }; else if (p.type === 'detonate') r = { n: 0 }; else r = {};
    s = gen.next(r); }
  return seen; }
// D01 madera antes que piedra al destruir una pieza (Catapulta)
{ const R = WALLS[W0].ramparts[0]; const G = aSetup({ iu: { O: 1 }, du: { S: 3 }, stone: 1, wood: 1 }); G.machines.m1 = { id: 'm1', type: 'catapult', loc: R, deck: ['H'] }; G.areas[R].mach = ['m1']; aRun2(G, { machineTarget: p => ({ target: W0 }) });
  check('S13-D01', G.walls[W0].woodc === 0 && G.walls[W0].stone === 1, 'Catapulta con 1 pieza de piedra y 1 de madera: se destruye primero la de MADERA (queda la de piedra)'); }
// D02 Vendaval en las dos murallas del movimiento
{ const G = baseG().G; const B = WALLS.A.adj[0]; G.rituals = [{ type: 'gale', loc: 'A', target: true, revealed: true }, { type: 'gale', loc: B, target: true, revealed: true }]; G.hg = 9; G.walls.A.du = { M: 0, S: 1, V: 0 }; G.walls[B].du = { M: 0, S: 0, V: 0 }; G.hg = 3; const e3 = E.defenderValidate(G, { kind: 'move', from: 'A', to: B, unit: 'S' }); G.hg = 2; const e2 = E.defenderValidate(G, { kind: 'move', from: 'A', to: B, unit: 'S' });
  check('S13-D02', e3 === null && e2 !== null, 'Vendaval (Objetivo) en AMBAS murallas de un movimiento: cuesta 1 + 1 + 1 = 3 relojes (con 2 no se puede)'); }
// D03 Torre ↔ Torre no está conectada
{ const G = baseG().G; for (const t of TOWER_IDS) G.towers[t] = { mach: null, m: 0 }; G.towers.T1.m = 1; G.hg = 9; check('S13-D03', TOWER_IDS.filter(t => t !== 'T1').every(t => E.defenderValidate(G, { kind: 'move', from: 'T1', to: t, unit: 'M' }) !== null), 'Un Arquero no pasa de una Torre a otra directamente (solo Torre ↔ muralla conectada, Edificios o Patio)'); }
// D04 Héroes: Oficial en C y Guerrero en F al empezar
{ const G = fresh(); check('S13-D04', G.walls.C.heroes.join() === 'officer' && G.walls.F.heroes.join() === 'warrior', 'Preparación: Oficial en la muralla C y Guerrero en la F (marca del tablero; no deducible del texto)'); }
// D05 capacidades Cuartel y Garita
{ const G = baseG().G; check('S13-D05', D.BARRACKS_CAP && D.BARRACKS_CAP.M === 3 && D.BARRACKS_CAP.S === 2 && D.BARRACKS_CAP.V === 2 && D.GUARDS_CAP === 1, 'Cuartel 3 Arqueros / 2 Soldados / 2 Veteranos y Garita 1 Arquero (espacios del tablero, no del texto)'); }
// D07 Demonio: se dispara al COMPLETAR la acción, no al gastar relojes
{ const G = baseG().G; G.rituals = [{ type: 'demon', loc: 'forge', target: true, revealed: false }]; G.courtyard = { M: 0, S: 1, V: 0 }; G.hospital = { M: 0, S: 0, V: 0 }; G.hg = 3; G.progress = {}; G.done = {}; G.sab = {}; G.plans = [];
  const gen = T.defenderPhase(G, 0); let s = gen.next(); s = gen.next({ kind: 'invest', action: 'cauldronO', n: 1, target: 'A' }); const mid = G.courtyard.S; check('S13-D07a', mid === 1 && G.rituals[0].revealed === false, 'Demonio en la Herrería: gastar 1 reloj en una acción NO completada no lo activa (Patio intacto)');
  const G2 = baseG().G; G2.rituals = [{ type: 'demon', loc: 'forge', target: true, revealed: false }]; G2.courtyard = { M: 0, S: 1, V: 0 }; G2.hospital = { M: 0, S: 0, V: 0 }; G2.sab = {}; G2.plans = []; G2.done = {}; G2.progress = {}; G2.hg = 2; const g2 = T.defenderPhase(G2, 0); g2.next(); g2.next({ kind: 'invest', action: 'cauldronO', n: 2, target: 'A' }); check('S13-D07b', G2.courtyard.S === 0 && G2.hospital.S === 1, 'Al COMPLETAR la acción (Caldero Orco, 2 relojes) el Demonio mata 1 unidad del Patio, que va al Hospital'); }
// D08 «muralla llena» para los objetivos cuenta la Escalera
{ const G = baseG().G; clearBoardX(G); G.objs = [{ id: 'orco', state: 'open' }]; const cap = id => WALLS[id].inv.length; G.walls.A.iu = { G: 0, O: cap('A'), T: 0 }; G.walls.B.iu = { G: 0, O: cap('B'), T: 0 }; G.walls.B.equip = ['ladder']; const g = T.checkObjectives(G, 'x'); let s = g.next(); while (!s.done) s = g.next({}); const noFill = G.objs[0].state === 'open';
  G.walls.B.iu.O = cap('B') + 1; const g2 = T.checkObjectives(G, 'x'); s = g2.next(); while (!s.done) s = g2.next({}); check('S13-D08', noFill && G.objs[0].state !== 'open', 'Objetivo «Asedio orco»: con Escalera la muralla solo está llena con un espacio más (cap+1); sin ese espacio extra ocupado el objetivo no se cumple'); }
function clearBoardX(G) { for (const a of AREA_IDS) G.areas[a].u = { G: 0, O: 0, T: 0 }; for (const w of WALL_IDS) { G.walls[w].iu = { G: 0, O: 0, T: 0 }; G.walls[w].equip = []; } }
// D10 Furia: también en empate los Goblins mueren
{ const G = aSetup({ iu: { G: 2 }, du: { S: 3 }, order: 'fury' }); aRun2(G); check('S13-D10', G.walls[W0].iu.G === 0 && !G.winner && tot(G.hospital) === 0, 'Furia Goblin con EMPATE (2 Goblins ×3 = 6 = 3 Soldados... 6): sin bajas defensoras, pero los Goblins mueren igualmente al terminar'); }
// D11 Merodeadores sin sitio en la última Trinchera
{ const G = baseG().G; clearBoard(G); G.areas.R7.u = { G: 0, O: 5, T: 0 }; G.areas.R6.u = { G: 0, O: 1, T: 0 }; G.marauders = { G: 1, O: 1, T: 0 }; const gen = T.doManeuver(G, 5, 1); gen.next(); gen.next({ kind: 'move', from: 'R6', to: 'R7', units: { O: 1 } }); check('S13-D11', tot(G.areas.R7.u) === 7 && G.areas.R7.u.O === 7 && G.marauders.O === 0, 'Merodeadores con sitio para uno solo en la última Trinchera: llega el Orco (verde) y el Goblin (blanco) se queda sin entrar (sitio 7)'); }
// D12 Volea: el Defensor debe matar la Fuerza máxima posible
{ const tw = TOWER_IDS.find(t => TOWERS[t].opp.length); const G = aSetup({}); G.towers[tw].m = 2; const opp = TOWERS[tw].opp[0]; G.areas[opp].u = { G: 3, O: 0, T: 0 }; const seen = aRun2(G, { volley: p => ({ assign: { [tw]: opp } }) });
  check('S13-D12', G.areas[opp].u.G === 1 && !seen.includes('pick'), 'Volea de Fuerza 2 contra 3 Goblins: mueren exactamente 2 (única opción óptima, sin preguntar): el Defensor no puede elegir matar menos («must reduce … if possible»)'); }
// D14 Ballesta puede abstenerse si no hay defensores en ninguna muralla objetivo
{ const R = WALLS[W0].ramparts[0]; const G = aSetup({ iu: { O: 1 } }); G.machines.m1 = { id: 'm1', type: 'ballista', loc: R, deck: ['H'] }; G.areas[R].mach = ['m1']; let e = null; aRun2(G, { machineTarget: p => { e = p.validate({ target: null }); return { target: null }; } });
  const G2 = aSetup({ iu: { O: 1 }, du: { S: 1 } }); G2.machines.m1 = { id: 'm1', type: 'ballista', loc: R, deck: ['H'] }; G2.areas[R].mach = ['m1']; let e2 = null; aRun2(G2, { machineTarget: p => { e2 = p.validate({ target: null }); return { target: p.opts[0] }; } });
  check('S13-D14', e === null && e2 !== null, 'Una máquina debe disparar; la Ballesta solo puede abstenerse si en ninguna muralla objetivo hay defensores (mata también a un invasor)'); }
const finalLine = fails ? `\nFALLOS: ${fails} de ${n}` : `\nescenarios 13: ${n} comprobaciones, todas correctas`; console.log(finalLine); process.exit(fails ? 1 : 0);
