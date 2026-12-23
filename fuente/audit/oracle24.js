// Escenarios 12 — AUDITORÍA FRASE A FRASE DEL REGLAMENTO v1.3 (págs. 1-15): cada comprobación cita la frase del libro y contrasta el motor REAL.
// ID = S12-p<página>-<n>. Cifras y reglas escritas aquí a mano desde el texto, no leídas del motor.
const fs = require('fs'), path = require('path'), Module = require('module');
const A = require('./audit.js'); const { E, D, AI, L, tot } = A; const { WALLS, WALL_IDS, AREA_IDS, TOWER_IDS, AREAS, TOWERS } = D;
AI.setWeights('I', L.I); AI.setWeights('D', L.D); AI.noise = { I: 0, D: 0 };
const src = fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8') + '\nmodule.exports.__t={revealRitual,ritualAt,defenderPhase,assaultFlow,doManeuver,endTurn,newGame,placeSpecters,playPlan,heroLoc,dcost,dTargets,sabFreedCompletions,pickUnits,cardTargets,investable,invCardFlow,applyInvest,completeDAction,volleyFlow,maneuverFlow,applyMove,turnFlow,gameFlow,checkObjectives};';
const m = new Module(path.join(__dirname, 'engine_s12.js'), module); m.filename = path.join(__dirname, 'engine_s12.js'); m.paths = Module._nodeModulePaths(__dirname);
try { m._compile(src, m.filename); } catch (e) { console.log('compile', e.message); process.exit(2); }
const T = m.exports.__t;
let fails = 0, n = 0; const J = JSON.stringify;
const check = (id, ok, msg) => { n++; if (!ok) fails++; console.log((ok ? 'OK    ' : 'FALLO ') + id + ' ' + msg); };
const seeded = seed => { Math.random = (() => { let a = seed * 7919 + 1; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })(); };
function drive(pred, maxSeeds = 80) { for (let seed = 1; seed <= maxSeeds; seed++) { seeded(seed); const g = new E.Game(seed * 31); let k = 0; while (g.prompt && g.prompt.type !== 'over' && k++ < 6000) { if (pred(g)) return g; if (g.respond(AI.respond(g.G, g.prompt))) break; } } return null; }
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);

const { combate } = require('./modelo_combate.js');
const W0 = 'C';
function aSetup(o) { const G = T.newGame(77); G.turn = 3;
  for (const a of AREA_IDS) { G.areas[a].u = { G: 0, O: 0, T: 0 }; G.areas[a].mach = []; G.areas[a].train = []; }
  for (const x of WALL_IDS) { const w = G.walls[x]; w.iu = { G: 0, O: 0, T: 0 }; w.du = { M: 0, S: 0, V: 0 }; w.stone = 0; w.woodc = 0; w.heroes = []; w.equip = []; w.cauldrons = []; w.order = null; w.siege = []; w.dladder = false; }
  for (const t of Object.keys(G.towers)) G.towers[t] = { mach: null, m: 0 }; G.machines = {}; G.hospital = { M: 0, S: 0, V: 0 }; G.dead = { G: 0, O: 0, T: 0 }; G.rituals = []; G.fx = {}; G.glare = null; G.blessing = null; G.heroCourt = []; G.plans = [];
  const w = G.walls[W0]; w.iu = { G: 0, O: 0, T: 0, ...(o.iu || {}) }; w.du = { M: 0, S: 0, V: 0, ...(o.du || {}) }; w.stone = o.stone || 0; w.woodc = o.wood || 0; w.heroes = o.heroes || []; w.equip = o.equip || []; if (o.cauldrons) w.cauldrons = o.cauldrons;
  if (o.order) { w.order = { type: o.order, up: true }; const i = G.orders.pool.indexOf(o.order); if (i >= 0) G.orders.pool.splice(i, 1); }
  return G; }

const N = +process.argv[2] || 3000; let seed = +process.argv[3] || 4242; const rnd = n => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor(seed / 4294967296 * (n + 1)); };
const pick = a => a[rnd(a.length - 1)];
const CARDS = { 1: [], 2: ['G'], 3: ['G', 'O'], 4: ['G', 'O'], 5: ['G', 'O', 'T'], 6: ['G', 'O', 'T'] };
const twC = WALLS[W0].towers; let bad = [], tested = 0, prompts = 0, branches = { breach: 0, defLoses: 0, invLoses: 0, tie: 0, fury: 0, det: 0, poles: 0, caul: 0, siege: 0, poison: 0, orderRemoved: 0, choice: 0 };
for (let i = 0; i < N; i++) {
  const st = { iu: { G: rnd(4), O: rnd(4), T: rnd(3) }, du: { M: rnd(4), S: rnd(3), V: rnd(2) }, stone: rnd(3), wood: rnd(2), banner: rnd(1) === 1, heroes: [[], [], ['officer'], ['warrior'], ['officer', 'warrior']][rnd(4)], siegeTower: rnd(5) === 0, poison: rnd(3) === 0, cauldrons: [], order: [null, null, 'fury', 'det', 'bluff'][rnd(4)], poles: [], bay: 0 };
  for (let k = rnd(2); k > 0; k--) st.cauldrons.push(pick(['G', 'O', 'T']));
  const polesAt = []; for (const t of twC) { const kind = pick([null, null, 'pole', 'baywindow']); if (kind === 'pole') polesAt.push(t); }
  const bays = []; for (const t of twC) if (!polesAt.includes(t) && rnd(2) === 0) bays.push(t);
  const cardIds = polesAt.map(() => 1 + rnd(5)); st.poles = cardIds.map(id => ({ pole: CARDS[id] }));
  const baym = bays.map(() => rnd(1)); st.bay = baym.filter(x => x > 0).length;
  const equip = []; if (st.banner) equip.push('banner'); if (st.poison) equip.push('poison');
  const G = aSetup({ iu: st.iu, du: st.du, stone: st.stone, wood: st.wood, equip, heroes: st.heroes.slice(), cauldrons: st.cauldrons.slice(), order: st.order });
  if (st.siegeTower) G.walls[W0].siege = ['siegetower']; polesAt.forEach(t => G.towers[t].mach = 'pole'); bays.forEach((t, j) => { G.towers[t].mach = 'baywindow'; G.towers[t].m = baym[j]; });
  const dec = { defRec: [], invRec: [], detonate: 0 }; let pi = 0; let ndet = 1 + rnd(3);
  const gen = T.assaultFlow(G); let s = gen.next(), guard = 0;
  while (!s.done && guard++ < 300) { const p = s.value; let r;
    if (p.type === 'pick') { const o = p.rule && p.rule.opts ? p.rule.opts : null; const u = o ? pick(o) : {}; (p.player === 'I' ? dec.defRec : dec.invRec).push(u); prompts++; r = { units: u }; }
    else if (p.type === 'poleTarget') { G.dhit = [cardIds[pi++]]; r = { target: W0 }; }
    else if (p.type === 'detonate') { dec.detonate = Math.min(ndet, G.walls[W0].iu.O); r = { n: dec.detonate }; }
    else if (p.type === 'fireOrder') r = { order: p.ids.slice() }; else if (p.type === 'planWindow') r = { kind: 'pass' }; else r = {};
    s = gen.next(r); }
  const w = G.walls[W0]; const eng = { iu: { ...w.iu }, du: { ...w.du }, hosp: { ...G.hospital }, dead: { ...G.dead }, breach: G.winner === 'I', comps: w.stone + w.woodc, orderRemoved: G.orders.removed.includes(st.order) };
  let di = 0, ii = 0; const modelDec = { detonate: dec.detonate, chooseDef: o => { if (o.length === 1) return 0; const u = dec.defRec[di++]; const j = u ? o.findIndex(x => ['M', 'S', 'V'].every(k => (x[k] || 0) === (u[k] || 0))) : (o.length === 1 ? 0 : -9); if (j < 0) throw new Error('engine eligió/auto-resolvió unas bajas del Defensor que el modelo no considera óptimas: ' + JSON.stringify(u) + ' vs ' + JSON.stringify(o)); return j; },
    chooseInv: o => { if (o.length === 1) return 0; const u = dec.invRec[ii++]; const j = u ? o.findIndex(x => ['G', 'O', 'T'].every(k => (x[k] || 0) === (u[k] || 0))) : (o.length === 1 ? 0 : -9); if (j < 0) throw new Error('bajas del Invasor no óptimas para el modelo: ' + JSON.stringify(u) + ' vs ' + JSON.stringify(o)); return j; } };
  let mod; try { mod = combate(st, modelDec); } catch (e) { bad.push(e.message + ' :: ' + JSON.stringify(st)); continue; }
  tested++; const same = (a, b, ks) => ks.every(k => (a[k] || 0) === (b[k] || 0));
  const diffs = [];
  if (mod.breach !== eng.breach) diffs.push(`brecha modelo ${mod.breach} motor ${eng.breach}`);
  if (!mod.breach) { if (!same(mod.iu, eng.iu, ['G', 'O', 'T'])) diffs.push(`invasores modelo ${JSON.stringify(mod.iu)} motor ${JSON.stringify(eng.iu)}`); if (!same(mod.du, eng.du, ['M', 'S', 'V'])) diffs.push(`defensores modelo ${JSON.stringify(mod.du)} motor ${JSON.stringify(eng.du)}`);
    if (!same(mod.hospital, eng.hosp, ['M', 'S', 'V'])) diffs.push(`hospital modelo ${JSON.stringify(mod.hospital)} motor ${JSON.stringify(eng.hosp)}`); if (!same(mod.deadInv, eng.dead, ['G', 'O', 'T'])) diffs.push(`muertos invasores modelo ${JSON.stringify(mod.deadInv)} motor ${JSON.stringify(eng.dead)}`);
    if (mod.compsLeft !== eng.comps) diffs.push(`piezas modelo ${mod.compsLeft} motor ${eng.comps}`); if (!!mod.orderRemoved !== !!eng.orderRemoved && st.order && st.order !== 'bluff') diffs.push(`orden retirada modelo ${mod.orderRemoved} motor ${eng.orderRemoved}`); }
  if (di !== dec.defRec.length && !(mod.breach)) diffs.push(`el motor pidió ${dec.defRec.length} elecciones de bajas del Defensor y el modelo ${di}`);
  if (ii !== dec.invRec.length) diffs.push(`el motor pidió ${dec.invRec.length} elecciones de bajas del Invasor y el modelo ${ii}`);
  if (diffs.length) bad.push(diffs.join(' | ') + ' :: ' + JSON.stringify(st) + ' cartas ' + JSON.stringify(cardIds));
  if (mod.breach) branches.breach++; else if (mod.optionsDef) branches.defLoses++; else if (mod.optionsInv) branches.invLoses++; else branches.tie++;
  if (st.order === 'fury') branches.fury++; if (st.order === 'det') branches.det++; if (st.poles.length) branches.poles++; if (st.cauldrons.length) branches.caul++; if (st.siegeTower) branches.siege++; if (st.poison) branches.poison++; if (mod.orderRemoved) branches.orderRemoved++; if ((mod.optionsDef && mod.optionsDef.length > 1) || (mod.optionsInv && mod.optionsInv.length > 1)) branches.choice++;
}
console.log(`MODELO INDEPENDIENTE DE COMBATE vs MOTOR: ${tested} estados aleatorios, ${prompts} decisiones de bajas, ${bad.length} diferencias`); console.log('ramas ejercitadas:', JSON.stringify(branches));
for (const b of bad.slice(0, 5)) console.log(' ✗', b.slice(0, 600));
const need = ['breach', 'defLoses', 'invLoses', 'tie', 'fury', 'det', 'poles', 'caul', 'siege', 'poison', 'orderRemoved', 'choice']; const lazy = need.filter(k => !branches[k]);
if (lazy.length) { console.log(' ✗ ramas sin ejercitar:', lazy.join()); }
console.log('LÍMITES: el modelo cubre UNA muralla en melé (Veneno, Calderos, Lanzas, Furia/Detonación/Farol, Estandarte, Héroes, Ventana voladiza, Torre de asedio, piezas, bajas óptimas); NO cubre Llamada de los Trols (mueve unidades fuera de la muralla), Resplandor, Planes, Espectros, objetivos, descargas ni máquinas (ver S12-p12-32…57 y oracle16).');
process.exit(bad.length || lazy.length ? 1 : 0);
