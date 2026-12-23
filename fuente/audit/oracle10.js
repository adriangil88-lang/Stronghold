// Oráculo 10 — verificación exhaustiva del fuego a distancia y las Lanzas (págs. 10-12): Cañones, Máquinas de asedio (Ballesta, Catapulta, Trabuquete), Malfunción, Resplandor y Lanzas.
// Cada caso fija el mazo (cartas de impacto y de máquina) y las elecciones, ejecuta el assaultFlow REAL y lo compara con un modelo escrito desde el texto del reglamento.
// Uso: node oracle10.js [casos=20000] [semilla=1]
const fs = require('fs'), path = require('path'), Module = require('module');
const N = +process.argv[2] || 20000, S0 = +process.argv[3] || 1;
const src = fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8') + '\nmodule.exports.__t={assaultFlow,newGame};';
const m = new Module(path.join(__dirname, 'engine_t10.js'), module); m.filename = path.join(__dirname, 'engine_t10.js'); m.paths = Module._nodeModulePaths(__dirname); m._compile(src, m.filename);
const { assaultFlow, newGame } = m.exports.__t; const D = require('./data.js'); const { WALLS, WALL_IDS, AREA_IDS, TOWER_IDS, AREAS, TOWERS } = D;
const viol = new Map(); let checks = 0, prompts = 0; const COV = {};
const cv = k => { COV[k] = (COV[k] || 0) + 1; };
const V = (id, msg, ctx) => { const k = id + '|' + String(msg).replace(/\d+/g, '#').slice(0, 120); const e = viol.get(k) || { id, msg, n: 0, ctx }; e.n++; viol.set(k, e); };
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const cnt = o => Object.values(o).reduce((a, b) => a + (b || 0), 0), IS = { G: 1, O: 2, T: 3 };
const RAMP = D.RAMPART_IDS, FG = ['WF', 'EF'];
// Cartas de impacto del Defensor (reverso del reglamento: cada carta indica las unidades afectadas por Cañón y Lanza)
const CARD = { 1: { c: [], p: [] }, 2: { c: ['G'], p: ['G'] }, 3: { c: ['G', 'O'], p: ['G', 'O'] }, 4: { c: ['G', 'O'], p: ['G', 'O'] }, 5: { c: ['G', 'O', 'T'], p: ['G', 'O', 'T'] }, 6: { c: ['G', 'O', 'T'], p: ['G', 'O', 'T'] } };
function perm(a, R) { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; }
function blank(seed, R) { const G = newGame(seed); G.turn = 1 + Math.floor(R() * 7);
  for (const a of AREA_IDS) { G.areas[a].u = { G: 0, O: 0, T: 0 }; G.areas[a].mach = []; G.areas[a].train = []; }
  for (const x of WALL_IDS) { const W = G.walls[x]; W.iu = { G: 0, O: 0, T: 0 }; W.du = { M: 0, S: 0, V: 0 }; W.stone = 0; W.woodc = 0; W.heroes = []; W.equip = []; W.cauldrons = []; W.order = null; W.siege = []; }
  G.glare = null; G.malf = null; G.plans = [{ id: 'marmol', used: false }]; // sólo para tener una ventana de Plan en «preMelee» y detenerse justo después del fuego a distancia
  return G; }
const allSub = pool => { const ks = Object.keys(pool).filter(k => pool[k] > 0), out = []; const rec = (i, cur) => { if (i === ks.length) { out.push({ ...cur }); return; } for (let n = 0; n <= pool[ks[i]]; n++) { cur[ks[i]] = n; rec(i + 1, cur); } delete cur[ks[i]]; }; rec(0, {}); return out; };
// respuesta neutra para prompts que no son el objeto del caso
function neutral(p) { if (p.type === 'fireOrder') return { order: p.ids.slice() }; if (p.type === 'planWindow') return { kind: 'pass' }; if (p.type === 'volley') return { assign: {} }; if (p.type === 'detonate') return { n: 1 };
  if (p.type === 'pick') return { units: (p.rule.opts && p.rule.opts[0]) || {} }; return null; }
// elección «exactamente 1» validada contra todas las selecciones
function checkExact1(p, who, seed) { for (const u of allSub(p.pool)) { const want = cnt(u) === 1; const err = p.validate({ units: u }); checks++; if (want !== (err === null)) { V('O9X-EXACT1', `${who}: selección ${JSON.stringify(u)} de ${JSON.stringify(p.pool)}: el motor ${err === null ? 'acepta' : 'rechaza'} y el reglamento ${want ? 'exige aceptar' : 'exige rechazar'} («Kill one…»)`, { seed }); break; } } }

// ======================= CAÑONES =======================
function runCannon(seed, R) {
  const pick = a => a[Math.floor(R() * a.length)]; const G = blank(seed, R);
  const towers = perm(TOWER_IDS, R).slice(0, 1 + Math.floor(R() * 3)); for (const t of towers) { G.towers[t].mach = 'cannon'; G.towers[t].m = 0; }
  const units = {}; for (const a of [...RAMP, ...FG]) { units[a] = { G: Math.floor(R() * 3), O: Math.floor(R() * 3), T: Math.floor(R() * 2) }; if (R() < 0.3) units[a] = { G: 0, O: 0, T: 0 }; G.areas[a].u = { ...units[a] }; if (RAMP.includes(a) && R() < 0.2) G.areas[a].train = ['trenchmaster']; }
  const deck = perm([1, 2, 3, 4, 5, 6], R); G.dhit = deck.slice();
  const model = JSON.parse(JSON.stringify(units)); let di = 0; const fired = towers.filter(t => [(TOWERS[t].side === 'W' ? 'WF' : 'EF'), ...TOWERS[t].adj].some(a => cnt(units[a]) > 0));
  const order = perm(fired, R); const script = {}; // objetivos y elecciones por cañón
  for (const t of order) { const opts = [(TOWERS[t].side === 'W' ? 'WF' : 'EF'), ...TOWERS[t].adj].filter(a => cnt(model[a]) > 0); if (!opts.length) continue;
    const tg = R() < 0.1 ? null : pick(opts); script[t] = { tg, opts }; if (!tg) continue; const card = CARD[deck[di++ % 6]]; const tm = G.areas[tg].train.includes('trenchmaster');
    if (tm) { script[t].res = 'trench'; continue; } const cand = card.c.filter(x => model[tg][x] > 0); if (!cand.length) { script[t].res = 'fail'; continue; } const ch = pick(cand); script[t].cand = cand.slice(); script[t].ch = ch; script[t].res = 'kill'; model[tg][ch]--; }
  const gen = assaultFlow(G); let s = gen.next(), steps = 0; const seq = []; let curTower = null;
  while (!s.done && steps++ < 100) { const p = s.value; prompts++;
    if (p.type === 'planWindow' && G.astage === 'preMelee') break;
    if (p.type === 'fireOrder' && p.kind === 'cannon') { s = gen.next({ order: order.map(t => t) }); continue; }
    if (p.type === 'cannonTarget') { const sc = script[p.tower]; checks++; if (!sc) { V('O10-CANNON-PROMPT', `el motor pide objetivo al Cañón ${p.tower} y no hay invasores a su alcance`, { seed }); s = gen.next({ target: null }); continue; }
      if (JSON.stringify(p.opts.slice().sort()) !== JSON.stringify(sc.opts.slice().sort())) V('O10-CANNON-OPTS', `Cañón ${p.tower}: objetivos ${p.opts} ≠ reglamento ${sc.opts} (Asentamiento de su lado o Trinchera opuesta/adyacente con invasores)`, { seed });
      for (const a of [...RAMP, ...FG]) { const legal = sc.opts.includes(a); checks++; const e = p.validate({ target: a }); if (legal !== (e === null)) { V('O10-CANNON-TGT', `Cañón ${p.tower}: objetivo ${a} el motor ${e === null ? 'acepta' : 'rechaza'} y el reglamento ${legal ? 'acepta' : 'rechaza'}`, { seed }); break; } }
      curTower = p.tower; s = gen.next({ target: sc.tg }); continue; }
    if (p.type === 'pick') { const sc = script[curTower]; checkExact1(p, 'Cañón', seed); checks++; if (p.player !== 'D') V('O10-GOLDEN', `Cañón: elige ${p.player} la unidad abatida; «Kill one of the indicated Units» la elige el Defensor`, { seed }); const want = sc && sc.cand ? sc.cand : null; checks++; if (!want || JSON.stringify(Object.keys(p.pool).filter(k => p.pool[k] > 0).sort()) !== JSON.stringify(want.slice().sort())) V('O10-CANNON-CAND', `Cañón: unidades elegibles ${Object.keys(p.pool).filter(k => p.pool[k] > 0)} ≠ las indicadas en la carta presentes ${want}`, { seed });
      s = gen.next({ units: { [sc.ch]: 1 } }); continue; }
    const r = neutral(p); if (!r) { V('O10-PROMPT', 'prompt inesperado ' + p.type, { seed }); break; } s = gen.next(r); }
  for (const a of [...RAMP, ...FG]) { checks++; if (JSON.stringify(G.areas[a].u) !== JSON.stringify(model[a])) V('O10-CANNON-STATE', `${a}: motor ${JSON.stringify(G.areas[a].u)} ≠ reglamento ${JSON.stringify(model[a])}`, { seed }); }
  checks++; if (G.dhit.length !== 6 || G.dhit.slice().sort().join() !== '1,2,3,4,5,6') V('O10-CANNON-RESHUFFLE', `tras los Cañones el mazo de impactos no se reordena entero (${G.dhit})`, { seed });
  cv('cañones'); for (const t of order) { const sc = script[t]; if (sc && sc.res) cv('cañón ' + sc.res); } }

// ======================= MÁQUINAS DE ASEDIO =======================
function runMachines(seed, R) {
  const pick = a => a[Math.floor(R() * a.length)]; const G = blank(seed, R);
  // paredes: defensores, invasores, piezas, calderos y máquinas de torre al azar (sin Arqueros ni Héroes: no habría descarga)
  for (const w of WALL_IDS) { const W = G.walls[w]; W.du = { M: 0, S: Math.floor(R() * 3), V: Math.floor(R() * 2) }; if (R() < 0.2) W.du = { M: 0, S: 0, V: 0 }; W.iu = { G: Math.floor(R() * 2), O: Math.floor(R() * 2), T: Math.floor(R() * 2) }; W.stone = Math.floor(R() * 3); W.woodc = Math.floor(R() * 2); if (R() < 0.4) W.cauldrons = [pick(['G', 'O', 'T']), ...(R() < 0.3 ? [pick(['G', 'O', 'T'])] : [])]; }
  for (const t of TOWER_IDS) { G.towers[t].mach = R() < 0.4 ? pick(['cannon', 'pole', 'baywindow']) : null; G.towers[t].m = 0; }
  // las murallas con invasores se pelearían después: se detiene antes de la melé (ventana de Plan «preMelee»)
  const ms = []; const nm = 1 + Math.floor(R() * 4); let tries = 0;
  while (ms.length < nm && tries++ < 20) { const type = pick(['ballista', 'catapult', 'trebuchet']); const locs = type === 'trebuchet' ? FG : RAMP; const loc = pick(locs); if (G.areas[loc].mach.length >= 2) continue; const id = 'q' + ms.length; const nMiss = 4 - Math.floor(R() * 3); const deck = perm(['H', 'H', ...Array(nMiss).fill('M')], R);
    G.machines[id] = { id, type, loc, deck: deck.slice() }; G.areas[loc].mach.push(id); ms.push({ id, type, loc, deck }); }
  const glare = R() < 0.2 ? pick(WALL_IDS) : null; G.glare = glare; const malf = R() < 0.25 ? pick(ms).id : null; G.malf = malf;
  const sideOf = loc => AREAS[loc].side; const tgts = mm => (mm.type === 'trebuchet' ? WALL_IDS.filter(w => WALLS[w].side === sideOf(mm.loc)) : D.PATHS.filter(p => p.from === mm.loc && WALLS[p.to]).map(p => p.to)).filter(w => w !== glare);
  // ---- modelo
  const M = { du: {}, iu: {}, st: {}, wc: {}, cau: {}, mach: {}, hosp: { M: 0, S: 0, V: 0 }, dead: { G: 0, O: 0, T: 0 }, missBack: 0, comps: 0, deckLen: {} };
  for (const w of WALL_IDS) { const W = G.walls[w]; M.du[w] = { ...W.du }; M.iu[w] = { ...W.iu }; M.st[w] = W.stone + W.woodc; M.cau[w] = W.cauldrons.slice(); }
  for (const t of TOWER_IDS) M.mach[t] = G.towers[t].mach; for (const mm of ms) M.deckLen[mm.id] = mm.deck.length;
  const order = perm(ms.map(x => x.id), R); const script = []; const pre = { hitM: G.hitSup.M, hosp: { ...G.hospital }, dead: { ...G.dead }, comps: G.comps };
  for (const id of order) { const mm = ms.find(x => x.id === id); if (malf === id) { cv('malfunción'); continue; } const opts = tgts(mm); const noDef = opts.every(w => cnt(M.du[w]) === 0);
    const canNull = !opts.length || (mm.type === 'ballista' && noDef); const tg = !opts.length ? null : (canNull && R() < 0.3 ? null : pick(opts)); const sc = { id, mm, opts, canNull, tg, steps: [] }; script.push(sc); if (!tg) { cv('máquina sin disparo'); continue; }
    const card = mm.deck[0]; sc.card = card; if (card === 'M') { M.missBack++; M.deckLen[id]--; cv('fallo ' + mm.type); continue; } cv('impacto ' + mm.type);
    const w = tg;
    if (mm.type === 'ballista') { if (cnt(M.du[w]) > 0) { const ks = Object.keys(M.du[w]).filter(k => M.du[w][k] > 0); const k = pick(ks); sc.steps.push({ kind: 'defpick', ch: k, pool: { ...M.du[w] } }); M.du[w][k]--; M.hosp[k]++; } if (cnt(M.iu[w]) > 0) { const ks = Object.keys(M.iu[w]).filter(k => M.iu[w][k] > 0); const k = pick(ks); sc.steps.push({ kind: 'invpick', ch: k, pool: { ...M.iu[w] } }); M.iu[w][k]--; M.dead[k]++; } }
    else if (M.st[w] > 0) { M.st[w]--; M.comps++; }
    else if (M.cau[w].length) { const kinds = [...new Set(M.cau[w])]; const c = pick(kinds); if (kinds.length > 1) sc.steps.push({ kind: 'cauldron', ch: c, kinds }); M.cau[w].splice(M.cau[w].indexOf(c), 1); }
    else { const ts = WALLS[w].towers.filter(t => M.mach[t]); if (ts.length) { const t = pick(ts); if (ts.length > 1) sc.steps.push({ kind: 'tower', ch: t, ts }); M.mach[t] = null; } } }
  // ---- motor
  const gen = assaultFlow(G); let s = gen.next(), steps = 0, si = 0, ci = 0, cur = null;
  while (!s.done && steps++ < 200) { const p = s.value; prompts++;
    if (p.type === 'planWindow' && G.astage === 'preMelee') break;
    if (p.type === 'fireOrder' && p.kind === 'machine') { s = gen.next({ order: order.slice() }); continue; }
    if (p.type === 'machineTarget') { cur = script[si++]; checks++; if (!cur || cur.id !== p.machine) { V('O10-MACH-ORDER', `la máquina que dispara (${p.machine}) no es la esperada (${cur && cur.id})`, { seed }); s = gen.next({ target: null }); continue; }
      if (JSON.stringify(p.opts.slice().sort()) !== JSON.stringify(cur.opts.slice().sort())) V('O10-MACH-OPTS', `${cur.mm.type} en ${cur.mm.loc}: muros alcanzables ${p.opts} ≠ reglamento ${cur.opts}${glare ? ' (Resplandor en ' + glare + ')' : ''}`, { seed });
      for (const w of WALL_IDS) { const legal = cur.opts.includes(w); checks++; const e = p.validate({ target: w }); if (legal !== (e === null)) { V('O10-MACH-TGT', `${cur.mm.type} en ${cur.mm.loc}: objetivo ${w} el motor ${e === null ? 'acepta' : 'rechaza'} y el reglamento ${legal ? 'acepta' : 'rechaza'}`, { seed }); break; } }
      checks++; const en = p.validate({ target: null }); if ((en === null) !== cur.canNull) V('O10-MACH-NULL', `${cur.mm.type}: abstenerse de disparar el motor ${en === null ? 'lo permite' : 'lo prohíbe'} y el modelo ${cur.canNull ? 'lo permite' : 'lo prohíbe'} (sin objetivos / Ballesta sin defensores)`, { seed });
      ci = 0; s = gen.next({ target: cur.tg }); continue; }
    if (p.type === 'pick') { const kd = /defensor/.test(p.title||'') ? 'defpick' : 'invpick'; const ix = cur ? cur.steps.findIndex((x, j) => j >= ci && x.kind === kd) : -1; const st = ix >= 0 ? cur.steps[ix] : null; if (ix >= 0) cur.steps.splice(ix, 1); checkExact1(p, 'Máquina', seed); if (!st || (st.kind !== 'defpick' && st.kind !== 'invpick')) { V('O10-MACH-PICK', `elección de baja inesperada (${p.title})`, { seed }); s = gen.next({ units: {} }); continue; }
      const wantPlayer = st.kind === 'defpick' ? 'I' : 'D'; checks++; if (p.player !== wantPlayer) V('O10-GOLDEN', `${st.kind === 'defpick' ? 'bajas defensoras' : 'bajas invasoras'}: las elige ${p.player}, la Regla de Oro («your opponent chooses») dice ${wantPlayer}`, { seed });
      s = gen.next({ units: { [st.ch]: 1 } }); continue; }
    if (p.type === 'chooseCauldron') { const st = cur.steps[ci++]; checks++; if (!st || st.kind !== 'cauldron') { V('O10-MACH-CAUL', 'elección de Caldero inesperada', { seed }); s = gen.next({ c: p.opts[0] }); continue; } if (JSON.stringify(p.opts.slice().sort()) !== JSON.stringify(st.kinds.slice().sort())) V('O10-MACH-CAUL', `calderos ofrecidos ${p.opts} ≠ ${st.kinds}`, { seed }); s = gen.next({ c: st.ch }); continue; }
    if (p.type === 'chooseTower') { const st = cur.steps[ci++]; checks++; if (!st || st.kind !== 'tower') { V('O10-MACH-TOWER', 'elección de Torre inesperada', { seed }); s = gen.next({ tower: p.opts[0] }); continue; } if (JSON.stringify(p.opts.slice().sort()) !== JSON.stringify(st.ts.slice().sort())) V('O10-MACH-TOWER', `torres ofrecidas ${p.opts} ≠ ${st.ts}`, { seed }); s = gen.next({ tower: st.ch }); continue; }
    const r = neutral(p); if (!r) { V('O10-PROMPT', 'prompt inesperado ' + p.type, { seed }); break; } s = gen.next(r); }
  checks++; if (si !== script.length) V('O10-MACH-COUNT', `el motor preguntó el objetivo a ${si} máquinas y el reglamento exige ${script.length} (cada máquina sin Malfunción dispara)`, { seed });
  const cmp = (id, a, b, txt) => { checks++; if (JSON.stringify(a) !== JSON.stringify(b)) V(id, `${txt}: motor ${JSON.stringify(a)} ≠ reglamento ${JSON.stringify(b)}`, { seed }); };
  for (const w of WALL_IDS) { cmp('O10-MACH-DU', G.walls[w].du, M.du[w], `defensores en ${w}`); cmp('O10-MACH-IU', G.walls[w].iu, M.iu[w], `invasores en ${w}`); cmp('O10-MACH-COMP', G.walls[w].stone + G.walls[w].woodc, M.st[w], `piezas en ${w}`); cmp('O10-MACH-CAU', G.walls[w].cauldrons.slice().sort(), M.cau[w].slice().sort(), `calderos en ${w}`); }
  for (const t of TOWER_IDS) cmp('O10-MACH-TOWERM', G.towers[t].mach, M.mach[t], `máquina de la torre ${t}`);
  cmp('O10-MACH-HOSP', ['M', 'S', 'V'].map(k => G.hospital[k] - pre.hosp[k]), ['M', 'S', 'V'].map(k => M.hosp[k]), 'Hospital'); cmp('O10-MACH-DEAD', ['G', 'O', 'T'].map(k => G.dead[k] - pre.dead[k]), ['G', 'O', 'T'].map(k => M.dead[k]), 'bajas invasoras');
  cmp('O10-MACH-HITSUP', G.hitSup.M - pre.hitM, M.missBack, 'cartas de fallo devueltas a la reserva'); cmp('O10-MACH-COMPS', G.comps - pre.comps, M.comps, 'piezas devueltas al suministro');
  for (const mm of ms) { const dk = G.machines[mm.id].deck; cmp('O10-MACH-DECK', [dk.length, dk.filter(x => x === 'H').length], [M.deckLen[mm.id], 2], `mazo de la máquina ${mm.id} (tras un impacto vuelve; un fallo se retira)`); }
  cv('máquinas'); }

// ======================= LANZAS =======================
function runPoles(seed, R) {
  const pick = a => a[Math.floor(R() * a.length)]; const G = blank(seed, R); G.plans = [];
  const poles = perm(TOWER_IDS, R).slice(0, 1 + Math.floor(R() * 3)); for (const t of poles) { G.towers[t].mach = 'pole'; G.towers[t].m = 0; }
  for (const w of WALL_IDS) { const W = G.walls[w]; W.iu = { G: Math.floor(R() * 3), O: Math.floor(R() * 3), T: Math.floor(R() * 2) }; if (R() < 0.25) W.iu = { G: 0, O: 0, T: 0 }; W.du = { M: 0, S: 2 + Math.floor(R() * 2), V: 1 }; W.stone = 3; }
  const deck = perm([1, 2, 3, 4, 5, 6], R); G.dhit = deck.slice(); const model = {}; for (const w of WALL_IDS) model[w] = { ...G.walls[w].iu };
  G.glare = R() < 0.25 ? pick(WALL_IDS) : null; if (G.glare) cv('lanza+resplandor');
  const fight = WALL_IDS.filter(w => cnt(model[w]) > 0 && w !== G.glare); const active = poles.filter(t => TOWERS[t].walls.some(w => fight.includes(w))); const order = perm(active, R); const kills = []; let di = 0; const script = {};
  for (const t of order) { const opts = TOWERS[t].walls.filter(w => fight.includes(w) && cnt(model[w]) > 0); if (!opts.length) continue; const tg = R() < 0.1 ? null : pick(opts); script[t] = { tg, opts }; if (!tg) continue; const card = CARD[deck[di++ % 6]]; const k = ['G', 'O', 'T'].find(x => card.p.includes(x) && model[tg][x] > 0); if (k) { model[tg][k]--; kills.push([tg, k]); } else cv('lanza sin efecto'); }
  const gen = assaultFlow(G); let s = gen.next(), steps = 0, deckSet = false; const got = [];
  const tm = { }; for (const k of ['G', 'O', 'T']) { tm[D.INV_NAME[k]] = k; tm[D.INV_PL[k]] = k; }
  while (!s.done && steps++ < 300) { const p = s.value; prompts++;
    if (!deckSet && (p.type === 'poleTarget' || (p.type === 'fireOrder' && p.kind === 'pole'))) { G.dhit = deck.slice(); deckSet = true; } // el motor baraja el mazo tras la fase de Cañones (reshuffleDHit)
    if (p.type === 'fireOrder' && p.kind === 'pole') { s = gen.next({ order: order.slice() }); continue; }
    if (p.type === 'poleTarget') { const sc = script[p.tower]; checks++; if (!sc) { V('O10-POLE-PROMPT', `el motor pide objetivo a la Lanza ${p.tower} sin invasores en sus murallas`, { seed }); s = gen.next({ target: null }); continue; }
      if (JSON.stringify(p.opts.slice().sort()) !== JSON.stringify(sc.opts.slice().sort())) V('O10-POLE-OPTS', `Lanza ${p.tower}: murallas ${p.opts} ≠ reglamento ${sc.opts} (adyacentes a la Torre y con invasores)`, { seed });
      for (const w of WALL_IDS) { const legal = sc.opts.includes(w); checks++; const e = p.validate({ target: w }); if (legal !== (e === null)) { V('O10-POLE-TGT', `Lanza ${p.tower}: objetivo ${w} el motor ${e === null ? 'acepta' : 'rechaza'} y el reglamento ${legal ? 'acepta' : 'rechaza'}`, { seed }); break; } }
      s = gen.next({ target: sc.tg }); continue; }
    const r = neutral(p); if (!r) { V('O10-PROMPT', 'prompt inesperado ' + p.type, { seed }); break; } s = gen.next(r); }
  // bajas por Lanza: se leen del registro «Mueren n X en <lugar> (Lanza)»
  for (const e of G.log) { const t = e.txt || ''; const mt = /^Mueren (\d+) (.+?) en (.+?) \(Lanza\)\.$/.exec(t); if (/Lanza\)/.test(t) && !mt) V('O10-LOGFMT', t, { seed }); if (mt) { const k = tm[mt[2]]; const w = WALL_IDS.find(x => mt[3].endsWith(x)); got.push([w, k, +mt[1]]); } }
  checks++; if (JSON.stringify(got.map(x => [x[0], x[1]])) !== JSON.stringify(kills)) V('O10-POLE-KILLS', `bajas por Lanza: motor ${JSON.stringify(got.map(x => x.slice(0, 2)))} ≠ reglamento ${JSON.stringify(kills)} (se mata la unidad más débil de las indicadas por la carta)`, { seed });
  checks++; if (G.dhit.length !== 6) V('O10-POLE-RESHUFFLE', 'tras las Lanzas el mazo de impactos no se reordena', { seed });
  cv('lanzas'); if (kills.length) cv('lanza mata'); }

const t0 = Date.now(); const R = rng(S0 * 7919 + 3);
for (let i = 0; i < N; i++) { const seed = S0 * 3000017 + i; if (i % 3 === 0) runCannon(seed, R); else if (i % 3 === 1) runMachines(seed, R); else runPoles(seed, R); }
const rows = [...viol.values()].sort((a, b) => b.n - a.n);
console.log(`Oráculo 10: ${N} situaciones de fuego a distancia/lanzas, ${prompts} prompts, ${checks} comprobaciones, ${rows.length} violaciones distintas (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
for (const v of rows.slice(0, 30)) console.log(`  ✗ ×${v.n} [${v.id}] ${v.msg}  (semilla ${v.ctx && v.ctx.seed})`);
console.log('cobertura', JSON.stringify(COV)); process.exit(rows.length ? 1 : 0);
