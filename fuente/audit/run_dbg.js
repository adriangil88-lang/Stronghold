// Autojuego auditado: node audit/run.js <partidas> [fuzz_por_partida] [semilla_base]
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const fs = require('fs'), path = require('path');
const A = require('./audit.js');
const { E, D, AI, L, checkState, hookLog, checkPickPrompt, tot } = A;
const O2 = require('./oracle2.js'); const O3 = require('./oracle3.js'); const O4 = require('./oracle4.js'); const O5 = require('./oracle5.js'); const O6 = require('./oracle6.js');

const IDS = { walls: D.WALL_IDS, areas: D.AREA_IDS, towers: D.TOWER_IDS, paths: D.PATHS.map(p => p.id), units: ['G', 'O', 'T', 'M', 'S', 'V', 'siege'], bld: Object.keys(D.BUILDINGS), cards: Object.keys(D.ACTIONS), orders: ['fury', 'det', 'call', 'bluff'], dact: Object.keys(D.DACTIONS), kinds: ['move', 'swap', 'invest', 'done', 'discard', 'hero', 'pass', 'plan', 'use'] };
const ALLIDS = [].concat(...Object.values(IDS));
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// una mutación en un punto aleatorio del JSON de la respuesta
function mutate(r, R) {
  const c = JSON.parse(JSON.stringify(r === undefined ? null : r));
  const sites = []; const walk = (o, p) => { if (o && typeof o === 'object') for (const k of Object.keys(o)) { sites.push([o, k]); walk(o[k], p); } };
  const root = { v: c }; sites.push([root, 'v']); walk(c, []);
  const [o, k] = sites[Math.floor(R() * sites.length)]; const x = o[k]; const pick = a => a[Math.floor(R() * a.length)];
  const op = Math.floor(R() * 7);
  if (typeof x === 'number') o[k] = pick([x + 1, x - 1, x + 7, -1, 0, 0.5, 99, NaN]);
  else if (typeof x === 'string') o[k] = op < 4 ? pick(ALLIDS) : pick(['', 'zz', '__proto__', x + 'x']);
  else if (typeof x === 'boolean') o[k] = !x;
  else if (Array.isArray(x)) { if (op < 2) x.push(pick(ALLIDS)); else if (op < 4 && x.length) x.pop(); else if (op < 5) x.reverse(); else o[k] = []; }
  else if (x && typeof x === 'object') { if (op < 3) delete o[k]; else if (op < 5) x[pick(IDS.units)] = pick([1, 2, 5, -1]); else for (const kk of Object.keys(x)) if (typeof x[kk] === 'number') x[kk] += pick([1, -1, 3]); }
  else o[k] = pick([null, 0, 1, 'x', {}, [], true]);
  return root.v;
}
const snap = G => JSON.stringify(G, (k, v) => (k === 'log' || k === 'lastError' || k === 'prompt' || k === '__invSeen' || k === '__deadSeen' || k === '__zeroSeen' || k === '__trolled' || k === '__o4demon') ? undefined : v);

function addV(store, id, msg, ctx) { const key = id + '|' + String(msg).replace(/\d+/g, '#').slice(0, 90); const e = store.get(key) || { id, msg, n: 0, ctx }; e.n++; store.set(key, e); }

function setupAI(cfg) { // pesos y ruido del autojuego (diversidad de partidas)
  const base = AI.BASE; const mix = (a, b, t) => { const o = {}; for (const k in a) o[k] = (a[k] > 0 && b[k] > 0) ? Math.exp(Math.log(a[k]) * (1 - t) + Math.log(b[k]) * t) : a[k] * (1 - t) + b[k] * t; return o; };
  for (const s of ['I', 'D']) AI.setWeights(s, mix(base[s], L[s], cfg.t[s]));
  AI.setOpp(null); AI.noise = { I: cfg.noise.I, D: cfg.noise.D };
}

function playGame(seed, cfg, store, stats, opts) {
  setupAI(cfg); Math.random = rng(seed ^ 0x9e3779b9);
  const g = new E.Game(seed); const out = []; const cov = stats.cov;
  hookLog(g, out, cov); O2.hookEnd(g, out); O2.hookAssault(g, out); O3.hook(g, out); O6.hook(g, out); const MS = O2.manState();
  let n = 0, rej = 0; const ctx = { seed, cfg, n: 0 };
  const flush = () => { for (const o of out.splice(0)) addV(store, o.id, o.msg, { ...ctx, n, tail: g.G.log.slice(-6).map(x => x.t || x.text || x.msg || JSON.stringify(x)) }); };
  try {
    while (g.prompt && g.prompt.type !== 'over' && n < 20000) {
      const p = g.prompt;
      for (const o of checkPickPrompt(g.G, p)) addV(store, o.id, o.msg, { ...ctx, n });
      { const o2 = []; O2.promptOracle(g.G, p, o2); for (const o of o2) addV(store, o.id, o.msg, { ...ctx, n }); }
      const r = AI.respond(g.G, p);
      g.__pre = JSON.parse(JSON.stringify(g.G.walls));
      const before = opts.fuzz ? snap(g.G) : null;
      if (opts.fuzz && n > 0 && Math.random() < opts.fuzz) fuzzStep(seed, cfg, g, p, r, store, stats, ctx, n, opts);
      let err;
      if (opts.force && p.type === 'card' && !(r && r.use) && Math.random() < opts.force) { const pF = O4.pre4(g.G); // fuerza el uso de cartas (rituales incluidos) para ejercitar ramas raras
        for (let pay = 0; pay < (p.payOpts || []).length && (err === undefined || err); pay++) for (const tg of (p.targets || []).slice().sort(() => Math.random() - 0.5).slice(0, 3)) { const rr = { use: true, pay, target: tg, spyUnit: 'G', bluffs: [] }; if (!g.respond(rr)) { err = null; { const o4 = []; O4.stepOracle4(pF, p, rr, g.G, o4); for (const o of o4) addV(store, o.id, o.msg, { ...ctx, n, forced: 1 }); } break; } err = 1; } 
        if (err === null) { ctx.n = n; flush(); for (const o of checkState(g.G, g.prompt)) addV(store, o.id, o.msg, { ...ctx, n }); stats.steps++; n++; continue; }
      }
      if (opts.forceD && p.type === 'defTurn' && Math.random() < opts.forceD) { const pD = O4.pre4(g.G); // el Defensor ensaya acciones raras (héroes, intercambios, movimientos) por rechazo
        const P = a => a[Math.floor(Math.random() * a.length)]; const spots = ['courtyard', 'barracks', 'guards', ...D.WALL_IDS, ...D.TOWER_IDS]; const heroes = Object.keys(D.HEROES || {}); let ok = false;
        for (let k = 0; k < 250 && !ok; k++) { const t = Math.random(); let rr;
          if (t < 0.15) { const act = P(IDS.dact); rr = { kind: 'invest', action: act, target: P([...D.WALL_IDS, ...D.AREA_IDS, ...D.TOWER_IDS, ...IDS.bld, ...(D.PATHS||[]).map(x=>x.id), 'forge', 'guards', 'W', 'E', ...Object.keys(g.G.machines), ...Object.keys(D.ACTIONS)]), trapType: P(['G', 'T', 'S']), unit: P(['G', 'O', 'T']), n: P([1, 1, 2, 3, 5]) }; }
          else if (t < 0.25) rr = { kind: 'hero', hero: P(heroes), order: P(['h1', 'h2', 'h3']), unit: P(['M', 'S', 'V']), unit2: P(['M', 'S', 'V']), from: P(spots), action: P(IDS.dact), target: P([...D.WALL_IDS, ...D.AREA_IDS, ...D.TOWER_IDS, ...IDS.bld]), trapType: P(['G', 'T', 'S']) };
          else if (t < 0.4) rr = { kind: 'move', hero: P(heroes), to: P([...D.WALL_IDS, 'courtyard']) };
          else if (t < 0.55) rr = { kind: 'swap', hero: P(heroes), hero2: P(heroes) };
          else if (t < 0.8) rr = { kind: 'swap', from: P(spots), to: P(spots), unit: P(['M', 'S', 'V']), unit2: P(['M', 'S', 'V']) };
          else rr = { kind: 'move', from: P(spots), to: P(spots), unit: P(['M', 'S', 'V']) };
          if (!g.respond(rr)) { ok = true; stats.forced = (stats.forced || 0) + 1; { const o4 = []; O4.stepOracle4D(pD, p, rr, g.G, o4); O4.afterStep4(g.G, o4); for (const o of o4) addV(store, o.id, o.msg, { ...ctx, n, forced: 1 }); } } }
        if (ok) { ctx.n = n; flush(); for (const o of checkState(g.G, g.prompt)) addV(store, o.id, o.msg, { ...ctx, n }); stats.steps++; n++; continue; }
      }
      const pre4 = ((p.type === 'card' && r && r.use) || (p.type === 'defTurn' && r && r.kind === 'invest')) ? O4.pre4(g.G) : null;
      let v5 = null; try { v5 = O5.legal(g.G, r, p.type); } catch (e) { v5 = null; }
      if (p.type === 'defTurn' && Math.random() < 0.35 && E.defenderValidate) { const o5 = []; O5.sweep(g.G, E.defenderValidate, o5, 'barrido'); stats.sweep = (stats.sweep || 0) + (o5.cnt || 0); for (const o of o5.slice(0, 5)) addV(store, o.id, o.msg, { ...ctx, n }); }
      const pre5 = (p.type === 'defTurn' && !(v5 === false)) ? (() => { try { return O5.pre5(g.G, r); } catch (e) { return null; } })() : null;
      const pre6 = O6.pre6(g.G);
      const pre2 = O2.preSnap(g.G); const pre3 = p.type === 'maneuverMove' ? O2.fullSnap(g.G) : null;
      err = g.respond(r); ctx.n = n;
      if (v5 === true && err) addV(store, 'O-DLEGAL-REJ', `el motor rechaza («${err}») una respuesta legal: ${JSON.stringify(r).slice(0, 160)}`, { ...ctx, n });
      if (v5 === false && !err) addV(store, 'O-DLEGAL-ACC', `el motor acepta una respuesta ilegal: ${JSON.stringify(r).slice(0, 160)}`, { ...ctx, n });
      if (!err && pre5) { const o5 = []; try { O5.post5(pre5, g.G, r, o5); } catch (e) {} stats.eff5 = (stats.eff5 || 0) + 1; for (const o of o5) addV(store, o.id, o.msg, { ...ctx, n }); }
      if (!err) { try { O6.step6(pre6, p, r, g.G, out); O6.checkpoint(g.G, g.prompt, out); } catch (e) { addV(store, 'O6-CRASH', String(e && e.stack || e).slice(0, 200), { ...ctx, n }); } }
      if (!err) O4.afterStep4(g.G, out);
      if (!err && pre4) { O4.stepOracle4(pre4, p, r, g.G, out); O4.stepOracle4D(pre4, p, r, g.G, out); }
      if (!err) { O2.stepOracle(pre2, p, r, g.G, out); if (pre3) { O2.moveOracle(MS, pre3, p, r, g.G, out); O2.trapOracle(pre3, g.G, p, r, out); } else if (p.type === 'maneuverChoice') { MS.step = 99; MS.choice = r.kind; } }
      if (!err && g.__o3) g.__o3.check(); if (!err && g.__o6) g.__o6.check(); flush();
      if (err) { rej++; stats.aiRej[p.type] = (stats.aiRej[p.type] || 0) + 1; if (rej > 40) break; continue; }
      for (const o of checkState(g.G, g.prompt)) addV(store, o.id, o.msg, { ...ctx, n, tail: g.G.log.slice(-6).map(x => x.t || x.text || x.msg || JSON.stringify(x)), resp: JSON.stringify(r).slice(0, 200), ptype: p.type });
      stats.steps++; n++;
    }
  } catch (e) { addV(store, 'CRASH', e.stack.split('\n').slice(0, 3).join(' | '), { ...ctx, n }); stats.crash++; }
  flush();
  stats.games++; stats.win[g.G.winner || '?'] = (stats.win[g.G.winner || '?'] || 0) + 1; stats.turns += Math.min(g.G.turn, 7);
  return g;
}

// Respuestas alteradas: el motor debe rechazarlas dejando el estado intacto; si acepta alguna, el estado debe seguir siendo válido
function fuzzStep(seed, cfg, g, p, r, store, stats, ctx, n, opts) {
  const R = rng(seed * 31 + n);
  for (let i = 0; i < (opts.mut || 6); i++) {
    const m = mutate(r, R); let c;
    try { c = E.Game.replay(seed, g.responses); } catch (e) { addV(store, 'CRASH', 'replay: ' + e.message, { ...ctx, n }); return; }
    const pre = snap(c.G); const ptype = c.prompt.type; stats.fuzz++; if (n===263) console.log('PRE', ptype, JSON.stringify(c.G.progress), JSON.stringify(c.G.sab), c.G.hg, JSON.stringify(m), 'resp base', JSON.stringify(r));
    let v5 = null; try { v5 = O5.legal(c.G, m, ptype); } catch (e) { v5 = null; }
    let err;
    if (n===263 && JSON.stringify(m).includes('"T":5')) { const c2=E.Game.replay(seed,g.responses); const e2=c2.respond(r); console.log('BASE after', e2, JSON.stringify(c2.G.progress.pole), JSON.stringify(c2.G.progress.glare), c2.prompt.type, c2.G.hg); const c3=E.Game.replay(seed,g.responses); const e3=c3.respond(m); console.log('MUT after', e3, JSON.stringify(c3.G.progress.pole), JSON.stringify(c3.G.progress.glare), c3.prompt.type, c3.G.hg, JSON.stringify(c3.G.log.slice(-4).map(x=>x.txt))); }
    try { err = c.respond(m); } catch (e) { addV(store, 'F-CRASH', `${ptype}: ${e.message} con ${JSON.stringify(m).slice(0, 120)}`, { ...ctx, n, mut: m }); stats.crash++; continue; }
    if (v5 === true && err) addV(store, 'O-DLEGAL-REJ', `el motor rechaza («${err}») una respuesta legal: ${JSON.stringify(m).slice(0, 160)}`, { ...ctx, n, mut: m });
    if (v5 === false && !err) addV(store, 'O-DLEGAL-ACC', `el motor acepta una respuesta ilegal: ${JSON.stringify(m).slice(0, 160)}`, { ...ctx, n, mut: m });
    if (err) { stats.fuzzRej++; const post = snap(c.G); if (post !== pre) addV(store, 'F-STATE', `${ptype}: respuesta rechazada («${err}») pero el estado cambió`, { ...ctx, n, mut: m }); continue; }
    // aceptada: ¿es una respuesta legal por casualidad? Su estado debe cumplir todas las reglas
    stats.fuzzAcc++;
    const same = JSON.stringify(m) === JSON.stringify(r); if (same) continue;
    for (const o of checkState(c.G, c.prompt)) addV(store, 'F-ACC:' + o.id, `${ptype}: ${o.msg}`, { ...ctx, n, mut: m });
    // y la partida debe poder continuar sin romperse
    try { let k = 0; while (c.prompt && c.prompt.type !== 'over' && k < 400) { const rr = AI.respond(c.G, c.prompt); if (c.respond(rr)) break; for (const o of checkState(c.G, c.prompt)) addV(store, 'F-ACC:' + o.id, `${ptype} (tras aceptar mutación): ${o.msg}`, { ...ctx, n, mut: m }); k++; } }
    catch (e) { addV(store, 'F-CRASH', `tras aceptar ${ptype}: ${e.message}`, { ...ctx, n, mut: m }); stats.crash++; }
  }
}

function emptyStats() { return { games: 0, steps: 0, crash: 0, fuzz: 0, fuzzRej: 0, fuzzAcc: 0, win: {}, turns: 0, aiRej: {}, cov: {} }; }
function randCfg(R) { const noises = process.env.NOISES ? process.env.NOISES.split(',').map(Number) : [0, 0, 0.3, 0.7, 1.2, 2.0]; return { t: { I: R() < 0.2 ? 0 : R(), D: R() < 0.2 ? 0 : R() }, noise: { I: noises[Math.floor(R() * noises.length)], D: noises[Math.floor(R() * noises.length)] } }; }

if (process.env.ONLYSEED) { const store = new Map(), stats = emptyStats(); const gg = playGame(+process.env.ONLYSEED, JSON.parse(process.env.CFG), store, stats, { fuzz: +(process.env.FUZZ||0.02), mut: 6, force: 0, forceD: 0 }); for (const [k, v] of store) console.log(k, JSON.stringify(v.ctx).slice(0, 600)); console.log('p', JSON.stringify(gg.G.progress), 'sab', JSON.stringify(gg.G.sab)); process.exit(0); }
if (!isMainThread) {
  const { start, count, fuzz, mut } = workerData; const store = new Map(); const stats = emptyStats(); const R = rng(start);
  for (let i = 0; i < count; i++) { const seed = (start * 100003 + i * 7919) % 2147483647; playGame(seed, randCfg(R), store, stats, { fuzz, mut, force: +process.env.FORCE || 0, forceD: +process.env.FORCED || 0 }); if (i % 25 === 24) parentPort.postMessage({ progress: i + 1 }); }
  stats.cov = Object.assign({}, stats.cov, { __sites: globalThis.__COV || {} });
  if (process.env.O4COV) console.error('O4COV', JSON.stringify(O4.COVER), JSON.stringify(O4.COV));
  parentPort.postMessage({ done: true, store: [...store.entries()], stats });
} else if (require.main === module) {
  const N = +process.argv[2] || 200, FUZZ = +(process.argv[3] || 0.05), BASE = +process.argv[4] || 1;
  const W = 2; const per = Math.ceil(N / W); const results = []; let finished = 0; const t0 = Date.now();
  for (let w = 0; w < W; w++) {
    const wk = new Worker(__filename, { workerData: { start: BASE * 10 + w, count: per, fuzz: FUZZ, mut: 6 } });
    wk.on('message', m => { if (m.progress) { process.stderr.write(`\r  worker ${w}: ${m.progress}/${per} (${((Date.now() - t0) / 1000) | 0}s)   `); } else if (m.done) { results.push(m); if (++finished === W) merge(results, t0, N); } });
    wk.on('error', e => { console.error('worker error', e); process.exit(1); });
  }
}
function merge(results, t0, N) {
  const store = new Map(); const S = emptyStats(); const sites = {};
  for (const r of results) { for (const [k, e] of r.store) { const x = store.get(k); if (x) x.n += e.n; else store.set(k, e); }
    for (const k of ['games', 'steps', 'crash', 'fuzz', 'fuzzRej', 'fuzzAcc', 'turns']) S[k] += r.stats[k];
    for (const k in r.stats.win) S.win[k] = (S.win[k] || 0) + r.stats.win[k];
    for (const k in r.stats.aiRej) S.aiRej[k] = (S.aiRej[k] || 0) + r.stats.aiRej[k];
    for (const k in r.stats.cov) if (k !== '__sites') S.cov[k] = (S.cov[k] || 0) + r.stats.cov[k];
    for (const k in r.stats.cov.__sites) sites[k] = (sites[k] || 0) + r.stats.cov.__sites[k]; }
  const res = { when: new Date().toISOString(), seconds: (Date.now() - t0) / 1000, stats: S, sites, violations: [...store.values()].sort((a, b) => b.n - a.n) };
  const out = process.env.AUDIT_OUT || path.join(__dirname, 'last_run.json'); fs.writeFileSync(out, JSON.stringify(res));
  console.log(`\n${S.games} partidas, ${S.steps} respuestas, ${S.fuzz} respuestas alteradas (${S.fuzzRej} rechazadas, ${S.fuzzAcc} aceptadas), ${(res.seconds).toFixed(0)} s`);
  console.log('victorias', JSON.stringify(S.win), '· turnos medios', (S.turns / S.games).toFixed(2), '· caídas', S.crash);
  console.log('violaciones distintas:', res.violations.length);
  for (const v of res.violations.slice(0, 25)) console.log(` ×${v.n} [${v.id}] ${v.msg}  (semilla ${v.ctx.seed}, paso ${v.ctx.n})`);
  const hit = Object.keys(sites).length; console.log(`cobertura de ramas con mensaje de registro: ${hit}/92`);
}
if (process.env.O6COV) process.on('exit', () => console.log('O6 cobertura', JSON.stringify(O6.COV)));
module.exports = { playGame, mutate, snap, emptyStats, randCfg, rng, addV, setupAI };
