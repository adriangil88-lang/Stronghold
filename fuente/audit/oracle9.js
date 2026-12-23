// Oráculo 9 — verificación exhaustiva/combinatoria del combate cuerpo a cuerpo (Asalto, págs. 11-14).
// Construye miles de situaciones de muralla (unidades, piezas, Estandarte, Veneno, Calderos, Torre de asedio, Ventana, Héroes, Furia, Detonación, Resplandor),
// ejecuta el Asalto REAL del motor y lo compara con un modelo escrito aquí desde el texto del reglamento. En cada elección de bajas comprueba el validador del motor
// contra TODAS las selecciones posibles. Uso: node oracle9.js [casos=20000] [semilla=1]
const fs = require('fs'), path = require('path'), Module = require('module');
const N = +process.argv[2] || 20000, S0 = +process.argv[3] || 1;
const src = fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8') + '\nmodule.exports.__t={assaultFlow,newGame};';
const m = new Module(path.join(__dirname, 'engine_t9.js'), module); m.filename = path.join(__dirname, 'engine_t9.js'); m.paths = Module._nodeModulePaths(__dirname); m._compile(src, m.filename);
const { assaultFlow, newGame } = m.exports.__t; const D = require('./data.js'); const { WALLS, WALL_IDS, AREA_IDS, TOWER_IDS } = D;
const viol = new Map(); let checks = 0, validated = 0, prompts = 0;
const V = (id, msg, ctx) => { const k = id + '|' + String(msg).replace(/\d+/g, '#').slice(0, 110); const e = viol.get(k) || { id, msg, n: 0, ctx }; e.n++; viol.set(k, e); };
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// ---- Fuerzas del reglamento (págs. 12): escritas aquí, no leídas del motor
const IS = { G: 1, O: 2, T: 3 }, DS = { M: 1, S: 2, V: 3 }, HS = { officer: 3, warrior: 2 };
const sum = (o, s) => Object.keys(s).reduce((a, k) => a + (o[k] || 0) * s[k], 0), cnt = o => Object.values(o).reduce((a, b) => a + b, 0);
// todas las selecciones u ≤ pool con fuerza total máxima ≤ adv (regla: «lose Units (counted in Strength points) equal to the Advantage»; si una unidad no cabe, no se pierde)
function allSub(pool) { const ks = Object.keys(pool).filter(k => pool[k] > 0), out = []; const rec = (i, cur) => { if (i === ks.length) { out.push({ ...cur }); return; } for (let n = 0; n <= pool[ks[i]]; n++) { cur[ks[i]] = n; rec(i + 1, cur); } delete cur[ks[i]]; }; rec(0, {}); return out; }
function maximal(pool, S, adv) { const subs = allSub(pool); let best = 0; for (const u of subs) { const s = sum(u, S); if (s <= adv && s > best) best = s; } return { best, set: subs.filter(u => sum(u, S) === best) }; }

function runCase(seed, R) {
  const w = WALL_IDS[Math.floor(R() * WALL_IDS.length)]; const Wd = WALLS[w]; const pick = a => a[Math.floor(R() * a.length)];
  const G = newGame(seed); G.turn = 1 + Math.floor(R() * 7);
  for (const a of AREA_IDS) G.areas[a].u = { G: 0, O: 0, T: 0 };
  for (const x of WALL_IDS) { G.walls[x].iu = { G: 0, O: 0, T: 0 }; G.walls[x].du = { M: 0, S: 0, V: 0 }; G.walls[x].stone = 0; G.walls[x].woodc = 0; G.walls[x].heroes = []; G.walls[x].equip = []; G.walls[x].cauldrons = []; G.walls[x].order = null; G.walls[x].siege = []; }
  const heavy = R() < 0.5; const cap = Wd.inv.length, dcap = Wd.def.length;
  const iu = { G: 0, O: 0, T: 0 }; let room = cap + (R() < 0.3 ? 1 : 0); for (const t of ['G', 'O', 'T']) { const n = Math.floor(R() * (heavy ? 5 : 3)); iu[t] = Math.min(n, room); room -= iu[t]; }
  if (R() < 0.12) iu.G = iu.O = iu.T = 0;
  const du = { M: 0, S: 0, V: 0 }; let droom = dcap; for (const t of ['M', 'S', 'V']) { const n = Math.floor(R() * 4); du[t] = Math.min(n, droom); droom -= du[t]; }
  const cfg = { w, iu, du, stone: Math.floor(R() * 3), woodc: Math.floor(R() * 3), banner: R() < 0.3, poison: R() < 0.2, siege: R() < 0.15,
    cauldrons: R() < 0.3 ? [pick(['G', 'O', 'T']), ...(R() < 0.4 ? [pick(['G', 'O', 'T'])] : [])] : [], heroes: R() < 0.35 ? [pick(['officer', 'warrior'])] : [],
    order: pick([null, null, 'fury', 'fury', 'det', 'bluff']), up: R() < 0.4, glare: R() < 0.06, bay: Wd.towers.filter(() => R() < 0.4).map(t => [t, 1 + Math.floor(R() * 2)]) };
  const W = G.walls[w]; W.iu = { ...iu }; W.du = { ...du }; W.stone = cfg.stone; W.woodc = cfg.woodc; if (cfg.banner) W.equip.push('banner'); if (cfg.poison) W.equip.push('poison'); if (cfg.siege) W.siege = ['x'];
  W.cauldrons = cfg.cauldrons.slice(); W.heroes = cfg.heroes.slice(); if (cfg.order) { W.order = { type: cfg.order, up: cfg.up }; G.orders.pool.splice(Math.max(0, G.orders.pool.indexOf(cfg.order)), 1); }
  for (const [t, mk] of cfg.bay) { G.towers[t].mach = 'baywindow'; G.towers[t].m = mk; }
  if (cfg.glare) G.glare = w;
  const pre = { hosp: { ...G.hospital }, dead: { ...G.dead }, comps: G.comps, removed: G.orders.removed.length };
  // ---- modelo (texto del reglamento)
  const M = { iu: { ...iu }, du: { ...du }, stone: cfg.stone, woodc: cfg.woodc, hosp: { M: 0, S: 0, V: 0 }, dead: { G: 0, O: 0, T: 0 }, winner: null, compsBack: 0, orderRemoved: false, picks: [] };
  const fights = cnt(M.iu) > 0 && !cfg.glare;
  const kill = (t, n) => { n = Math.min(n, M.iu[t]); M.iu[t] -= n; M.dead[t] += n; };
  const comps = () => M.stone + M.woodc;
  // el modelo declara cada elección que se necesitaría: devuelve la lista de opciones máximas; el arnés elige una al azar y se la pasa
  const choose = (kind, pool, S, adv) => { const mx = maximal(pool, S, adv); if (mx.set.length === 1) return { forced: mx.set[0], mx }; const ch = mx.set[Math.floor(R() * mx.set.length)]; M.picks.push({ kind, pool: { ...pool }, adv, mx }); return { forced: null, chosen: ch, mx }; };
  const script = []; // respuestas de elección en orden, que el arnés dará al motor
  if (fights) {
    if (cfg.poison && M.du.M > 0) { M.du.M--; M.hosp.M++; }
    if (!cfg.siege) for (const c of cfg.cauldrons) { if (c === 'G') kill('G', M.iu.G); else kill(c, 1); }
    let fury = false, orderActive = !!cfg.order && cfg.order !== 'bluff';
    if (cfg.order && cnt(M.iu) === 0) { M.orderRemoved = true; orderActive = false; }
    if (orderActive && cnt(M.iu) > 0) {
      if (cfg.order === 'fury' && M.iu.G > 0) fury = true;
      if (cfg.order === 'det' && M.iu.O > 0) { const n = 1 + Math.floor(R() * M.iu.O); script.push({ kind: 'detonate', n }); kill('O', n); for (let i = 0; i < n; i++) if (comps() > 0) { if (M.woodc) M.woodc--; else M.stone--; M.compsBack++; } }
    }
    if (cnt(M.iu) > 0) {
      const bay = cfg.bay.filter(([, mk]) => mk > 0).length;
      const I = M.iu.G * (fury ? 3 : 1) + M.iu.O * 2 + M.iu.T * 3 + (cfg.banner ? 1 : 0);
      const Dd = sum(M.du, DS) + sum({ officer: cfg.heroes.includes('officer') ? 1 : 0, warrior: cfg.heroes.includes('warrior') ? 1 : 0 }, HS) + bay + (cfg.siege ? 0 : comps());
      M.I = I; M.D = Dd;
      if (I > Dd) { const adv = I - Dd; if (adv > sum(M.du, DS)) M.winner = 'I'; else { const c = choose('def', M.du, DS, adv); if (!c.forced) script.push({ kind: 'pick', pool: { ...M.du }, S: DS, adv, c }); const u = c.forced || c.chosen; for (const k in u) { M.du[k] -= u[k]; M.hosp[k] += u[k]; } if (fury) kill('G', M.iu.G); } }
      else if (Dd > I) { const adv = Dd - I; if (fury) kill('G', M.iu.G); if (cnt(M.iu) > 0) { const c = choose('inv', M.iu, IS, adv); if (!c.forced) script.push({ kind: 'pick', pool: { ...M.iu }, S: IS, adv, c }); const u = c.forced || c.chosen; for (const k in u) kill(k, u[k]); } }
      else { if (fury) kill('G', M.iu.G); } } }
  // ---- motor
  const gen = assaultFlow(G); let s = gen.next(), si = 0, steps = 0; const seen = [];
  while (!s.done && steps++ < 200) { const p = s.value; prompts++;
    if (p.type === 'pick') { const sc = script[si++]; seen.push('pick');
      if (!sc || sc.kind !== 'pick') { V('O9-PROMPT', `el motor pide elegir bajas («${p.title}») y el modelo no`, { seed, cfg: JSON.stringify(cfg) }); s = gen.next({ units: {} }); continue; }
      // validador del motor contra TODAS las selecciones posibles
      const ok = new Set(sc.c.mx.set.map(u => JSON.stringify(Object.keys(u).sort().map(k => [k, u[k]]).filter(x => x[1])))); const pool = sc.pool;
      for (const u of allSub(pool)) { const key = JSON.stringify(Object.keys(u).sort().map(k => [k, u[k]]).filter(x => x[1])); const want = ok.has(key); const err = p.validate({ units: u }); validated++; checks++;
        if (want !== (err === null)) { V('O9-VALIDATE', `selección ${JSON.stringify(u)} (Fuerza ${sum(u, sc.S)}) con Ventaja ${sc.adv} en ${JSON.stringify(pool)}: el motor ${err === null ? 'acepta' : 'rechaza'}, el reglamento ${want ? 'exige aceptar' : 'exige rechazar'}`, { seed }); break; } }
      if (JSON.stringify(p.pool) !== JSON.stringify(Object.fromEntries(Object.entries(pool).filter(([, v]) => v > 0))) && JSON.stringify(p.pool) !== JSON.stringify(pool)) { /* el motor puede omitir claves a cero */ }
      s = gen.next({ units: sc.c.forced || sc.c.chosen }); continue; }
    if (p.type === 'detonate') { const sc = script[si++]; seen.push('det'); if (!sc || sc.kind !== 'detonate') { V('O9-PROMPT', 'el motor pide detonar y el modelo no', { seed, cfg: JSON.stringify(cfg) }); s = gen.next({ n: 1 }); continue; } s = gen.next({ n: sc.n }); continue; }
    if (p.type === 'fireOrder') { s = gen.next({ order: p.ids.slice() }); continue; }
    if (p.type === 'planWindow') { s = gen.next({ kind: 'pass' }); continue; }
    V('O9-PROMPT', `prompt inesperado ${p.type}`, { seed, cfg: JSON.stringify(cfg) }); break; }
  checks++; if (si !== script.length) V('O9-PROMPT', `el modelo esperaba ${script.length} elecciones y el motor pidió ${si}`, { seed, cfg: JSON.stringify(cfg) });
  // ---- comparación
  const cmp = (id, a, b, txt) => { checks++; if (JSON.stringify(a) !== JSON.stringify(b)) V(id, `${txt}: motor ${JSON.stringify(a)} ≠ reglamento ${JSON.stringify(b)}  [${cfg.iu.G}G${cfg.iu.O}O${cfg.iu.T}T vs ${cfg.du.M}M${cfg.du.S}S${cfg.du.V}V, piezas ${cfg.stone}+${cfg.woodc}${cfg.banner ? ', estandarte' : ''}${cfg.poison ? ', veneno' : ''}${cfg.siege ? ', torre' : ''}${cfg.cauldrons.length ? ', calderos ' + cfg.cauldrons : ''}${cfg.heroes.length ? ', ' + cfg.heroes : ''}${cfg.order ? ', orden ' + cfg.order : ''}${cfg.bay.length ? ', ventana' : ''}${cfg.glare ? ', resplandor' : ''}]`, { seed }); };
  const d = (a, b) => Object.fromEntries(Object.keys(a).map(k => [k, a[k] - b[k]]));
  cmp('O9-WINNER', G.winner || null, M.winner, 'ganador');
  if (!M.winner) { cmp('O9-IU', G.walls[w].iu, M.iu, 'invasores en la muralla'); cmp('O9-DU', G.walls[w].du, M.du, 'defensores en la muralla'); }
  else { cmp('O9-BREACH-WALL', G.breach, w, 'muralla de la brecha'); }
  if (!M.winner) { cmp('O9-HOSP', d(G.hospital, pre.hosp), M.hosp, 'Hospital'); cmp('O9-DEAD', d(G.dead, pre.dead), M.dead, 'bajas invasoras'); cmp('O9-COMPS', [G.walls[w].stone + G.walls[w].woodc, G.comps - pre.comps], [M.stone + M.woodc, M.compsBack], 'piezas de muralla (en la muralla / devueltas)'); }
  if (!M.winner && cfg.order) { const removed = G.orders.removed.length - pre.removed; cmp('O9-ORDER-REMOVED', removed > 0, M.orderRemoved, 'la Orden se retira cuando caen todos los invasores'); }
  const cv = (k) => { COV[k] = (COV[k] || 0) + 1; }; if (fights) { cv('luchas'); if (M.winner) cv('brecha'); else if (M.I > M.D) cv('gana Invasor'); else if (M.D > M.I) cv('gana Defensor'); else if (M.I === M.D) cv('empate'); if (cfg.order === 'fury') cv('furia'); if (cfg.order === 'det') cv('detonación'); if (cfg.poison) cv('veneno'); if (cfg.cauldrons.length) cv('calderos'); if (cfg.siege) cv('torre'); if (cfg.heroes.length) cv('héroe'); if (cfg.bay.length) cv('ventana'); if (cfg.banner) cv('estandarte'); if (M.orderRemoved) cv('orden retirada'); } else cv(cfg.glare ? 'resplandor' : 'sin lucha');
  return cfg;
}
const COV = {};

// ======================= Descarga de Arqueros (págs. 11-12, Bendición p.10) =======================
const RAMP = D.RAMPART_IDS, SIDE = r => D.AREAS[r].side;
function runVolley(seed, R) {
  const pick = a => a[Math.floor(R() * a.length)];
  const G = newGame(seed); G.turn = 1 + Math.floor(R() * 7);
  for (const a of AREA_IDS) G.areas[a].u = { G: 0, O: 0, T: 0 }; for (const a of AREA_IDS) G.areas[a].mach = [];
  for (const x of WALL_IDS) { G.walls[x].iu = { G: 0, O: 0, T: 0 }; G.walls[x].du = { M: 0, S: 0, V: 0 }; G.walls[x].stone = 0; G.walls[x].woodc = 0; G.walls[x].heroes = []; G.walls[x].equip = []; G.walls[x].cauldrons = []; G.walls[x].order = null; G.walls[x].siege = []; }
  const cfg = { ramp: {}, mant: [], wallM: {}, wallInv: [], towerM: {}, blessing: R() < 0.3 ? pick(['W', 'E']) : null };
  for (const r of RAMP) { const u = { G: Math.floor(R() * 4), O: Math.floor(R() * 3), T: Math.floor(R() * 2) }; if (R() < 0.3) u.G = u.O = u.T = 0; G.areas[r].u = { ...u }; cfg.ramp[r] = u; if (R() < 0.15) { G.machines['mt' + r] = { id: 'mt' + r, type: 'mantelet', loc: r }; G.areas[r].mach = ['mt' + r]; cfg.mant.push(r); } }
  for (const w of WALL_IDS) { const n = Math.floor(R() * 4); G.walls[w].du.M = Math.min(n, WALLS[w].def.length); cfg.wallM[w] = G.walls[w].du.M; if (R() < 0.15) { G.walls[w].iu = { G: 1, O: 0, T: 0 }; cfg.wallInv.push(w); } }
  for (const t of TOWER_IDS) { G.towers[t].mach = R() < 0.5 ? 'cannon' === 'x' ? null : 'baywindow' : null; G.towers[t].m = Math.floor(R() * 3); cfg.towerM[t] = G.towers[t].m; }
  G.blessing = cfg.blessing;
  // ---- modelo
  const src = []; // fuentes que pueden disparar (reglamento p.11)
  for (const w of WALL_IDS) if (cfg.wallM[w] > 0 && !cfg.wallInv.includes(w)) src.push({ id: w, n: cfg.wallM[w], side: WALLS[w].side, opts: WALLS[w].ramparts.slice() });
  for (const t of TOWER_IDS) if (cfg.towerM[t] > 0) src.push({ id: t, n: cfg.towerM[t], side: D.TOWERS[t].side, opts: D.TOWERS[t].opp.slice() });
  for (const x of src) { if (cfg.blessing === x.side) x.opts = RAMP.filter(r => SIDE(r) === x.side); x.opts = x.opts.filter(r => cnt(cfg.ramp[r]) > 0); }
  const live = src.filter(x => x.opts.length);
  // asignación: cada fuente reparte sus Arqueros entre sus Trincheras (con Bendición: todos los del lado, a una sola)
  const assign = {}; let target = null;
  if (cfg.blessing) { const bs = live.filter(x => x.side === cfg.blessing); const common = bs.length ? bs.map(x => new Set(x.opts)).reduce((a, b) => new Set([...a].filter(y => b.has(y)))) : new Set(); target = common.size ? pick([...common]) : null; }
  const vol = {};
  for (const x of live) { if (cfg.blessing === x.side) { if (target) { assign[x.id] = { [target]: x.n }; vol[target] = (vol[target] || 0) + x.n; } else { assign[x.id] = null; } continue; }
    if (R() < 0.15) { assign[x.id] = null; continue; } const a = {}; let left = x.n; while (left > 0 && R() < 0.85) { const k = 1 + Math.floor(R() * left); const rp = pick(x.opts); a[rp] = (a[rp] || 0) + k; left -= k; vol[rp] = (vol[rp] || 0) + k; } assign[x.id] = a; }
  if (cfg.blessing && !target) for (const x of live) if (x.side === cfg.blessing) assign[x.id] = null; // sin Trinchera común: no disparan (el motor no debe exigir lo imposible)
  const pre = { dead: { ...G.dead } }; const exp = { ramp: {}, picks: [] }; const dead = { G: 0, O: 0, T: 0 };
  for (const r of RAMP) exp.ramp[r] = { ...cfg.ramp[r] };
  const rampScript = [];
  for (const rp of Object.keys(vol)) { const V = vol[rp]; if (cfg.mant.includes(rp)) continue; const mx = maximal(cfg.ramp[rp], IS, V); if (mx.best === 0) continue;
    const ch = mx.set.length === 1 ? mx.set[0] : mx.set[Math.floor(R() * mx.set.length)]; if (mx.set.length > 1) rampScript.push({ rp, V, pool: { ...cfg.ramp[rp] }, mx, ch });
    for (const k in ch) { exp.ramp[rp][k] -= ch[k]; dead[k] += ch[k]; } }
  // ---- motor
  const gen = assaultFlow(G); let s = gen.next(), steps = 0, used = new Set(); let volleySeen = false;
  while (!s.done && steps++ < 100) { const p = s.value; prompts++;
    if (p.type === 'fireOrder') { s = gen.next({ order: p.ids.slice() }); continue; } if (p.type === 'planWindow') { s = gen.next({ kind: 'pass' }); continue; }
    if (p.type === 'volley') { volleySeen = true;
      // fuentes que ofrece el motor = fuentes del modelo
      const norm = a => JSON.stringify(a.map(x => [x.id, x.n, x.opts.slice().sort()]).sort()); checks++; if (norm(p.sources) !== norm(live)) V('O9-VOLLEY-SRC', `fuentes de la descarga: motor ${norm(p.sources)} ≠ reglamento ${norm(live)}`, { seed });
      // validador: la asignación legal se acepta; mutaciones ilegales se rechazan
      checks++; const e0 = p.validate({ assign }); if (e0) V('O9-VOLLEY-LEGAL', `el motor rechaza una descarga legal (${e0}): ${JSON.stringify(assign)} bendición ${cfg.blessing}`, { seed });
      for (const x of live) { const bad1 = { ...assign, [x.id]: { [x.opts[0]]: x.n + 1 } }; checks++; if (!p.validate({ assign: bad1 }) && !(cfg.blessing === x.side)) V('O9-VOLLEY-OVER', `el motor acepta que ${x.id} dispare con ${x.n + 1} Arqueros teniendo ${x.n}`, { seed });
        const far = RAMP.filter(r => !x.opts.includes(r) && !(cfg.blessing === x.side)); if (far.length) { const bad2 = { ...assign, [x.id]: { [far[0]]: 1 } }; checks++; if (!p.validate({ assign: bad2 })) V('O9-VOLLEY-FAR', `el motor acepta que ${x.id} dispare a ${far[0]} (no conectada/opuesta)`, { seed }); } }
      if (cfg.blessing) { const bs = live.filter(x => x.side === cfg.blessing); if (bs.length >= 1 && bs.map(x => new Set(x.opts)).reduce((a, b) => new Set([...a].filter(y => b.has(y)))).size >= 2 && bs.length >= 2) { const rps = [...bs.map(x => new Set(x.opts)).reduce((a, b) => new Set([...a].filter(y => b.has(y))))]; const bad = { ...assign }; bs.forEach((x, i) => { bad[x.id] = { [rps[i % 2]]: x.n }; }); checks++; if (!p.validate({ assign: bad })) V('O9-BLESS-SPLIT', 'Bendición: el motor acepta que los Arqueros del lado disparen a dos Trincheras distintas', { seed }); } }
      s = gen.next({ assign }); continue; }
    if (p.type === 'pick') { const sc = rampScript.find((q, i) => !used.has(i) && q.V === p.rule.max && JSON.stringify(Object.fromEntries(Object.entries(q.pool))) === JSON.stringify(Object.fromEntries(Object.entries(p.pool))));
      if (!sc) { V('O9-PROMPT', `elección de bajas inesperada en la descarga (${p.title})`, { seed }); s = gen.next({ units: {} }); continue; } used.add(rampScript.indexOf(sc));
      const ok = new Set(sc.mx.set.map(u => JSON.stringify(Object.keys(u).sort().map(k => [k, u[k]]).filter(x => x[1])))); for (const u of allSub(sc.pool)) { const key = JSON.stringify(Object.keys(u).sort().map(k => [k, u[k]]).filter(x => x[1])); const want = ok.has(key); const err = p.validate({ units: u }); validated++; checks++; if (want !== (err === null)) { V('O9-VOLLEY-VALIDATE', `descarga de Fuerza ${sc.V} contra ${JSON.stringify(sc.pool)}: selección ${JSON.stringify(u)} el motor ${err === null ? 'acepta' : 'rechaza'}, el reglamento ${want ? 'exige aceptar' : 'exige rechazar'}`, { seed }); break; } }
      s = gen.next({ units: sc.ch }); continue; }
    V('O9-PROMPT', `prompt inesperado ${p.type} en la descarga`, { seed }); break; }
  checks++; if (!volleySeen && live.length) V('O9-VOLLEY-NONE', 'hay Arqueros que pueden disparar y el motor no ofrece la descarga', { seed });
  checks++; if (used.size !== rampScript.length) V('O9-PROMPT', `el modelo esperaba ${rampScript.length} elecciones de bajas en la descarga y el motor pidió ${used.size}`, { seed });
  for (const r of RAMP) { checks++; if (JSON.stringify(G.areas[r].u) !== JSON.stringify(exp.ramp[r])) V('O9-VOLLEY-RAMP', `Trinchera ${r}: motor ${JSON.stringify(G.areas[r].u)} ≠ reglamento ${JSON.stringify(exp.ramp[r])} (descarga ${vol[r] || 0}${cfg.mant.includes(r) ? ', Cobertura' : ''})`, { seed }); }
  { const gone = { G: 0, O: 0, T: 0 }; for (const r of RAMP) for (const k of 'GOT') gone[k] += cfg.ramp[r][k] - G.areas[r].u[k]; for (const k of 'GOT') { checks++; if (gone[k] !== dead[k]) V('O9-VOLLEY-DEAD', `bajas de ${k} en las Trincheras: motor ${gone[k]} ≠ reglamento ${dead[k]}`, { seed }); } } // (las bajas de las murallas con invasores son de la melé)
  COV.descargas = (COV.descargas || 0) + (volleySeen ? 1 : 0); if (cfg.blessing && volleySeen) COV.bendición = (COV.bendición || 0) + 1; if (rampScript.length) COV['descarga con elección'] = (COV['descarga con elección'] || 0) + 1;
}

const t0 = Date.now(); const R = rng(S0 * 104729 + 7); for (let i = 0; i < N; i++) runCase(S0 * 1000003 + i, R);
const R2 = rng(S0 * 15485863 + 11); for (let i = 0; i < Math.max(1, Math.floor(N / 2)); i++) runVolley(S0 * 2000003 + i, R2);
const rows = [...viol.values()].sort((a, b) => b.n - a.n);
console.log(`Oráculo 9: ${N} situaciones de combate, ${prompts} prompts, ${validated} selecciones de bajas validadas una a una, ${checks} comprobaciones, ${rows.length} violaciones distintas (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
for (const v of rows.slice(0, 30)) console.log(`  ✗ ×${v.n} [${v.id}] ${v.msg}  (semilla ${v.ctx && v.ctx.seed})`);
console.log('cobertura', JSON.stringify(COV));
process.exit(rows.length ? 1 : 0);
