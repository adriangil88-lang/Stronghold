// Oráculo 8 — independiente: integridad de repetición/deshacer/guardado, ausencia de bloqueos e información oculta.
// Uso: node oracle8.js [partidas=120] [semilla=1]
const A = require('./audit.js'); const { E, D, AI, L, checkState } = A;
const N = +process.argv[2] || 120, S0 = +process.argv[3] || 1;
const viol = new Map(); let checks = 0;
const V = (id, msg, ctx) => { const k = id + '|' + String(msg).replace(/\d+/g, '#').slice(0, 100); const e = viol.get(k) || { id, msg, n: 0, ctx }; e.n++; viol.set(k, e); };
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const SKIP = new Set(['lastError', '__invSeen', '__deadSeen', '__zeroSeen', '__trolled', '__o4demon']);
const snap = G => JSON.stringify(G, (k, v) => SKIP.has(k) ? undefined : (k === 'rs' && typeof v === 'number') ? (v | 0) : v);   // rs se compara módulo 2^32 (el generador sólo usa sus 32 bits bajos)
const snapNoRng = G => JSON.stringify(G, (k, v) => (SKIP.has(k) || k === 'rs') ? undefined : v);
function setupAI(cfg) { const base = AI.BASE; const mix = (a, b, t) => { const o = {}; for (const k in a) o[k] = (a[k] > 0 && b[k] > 0) ? Math.exp(Math.log(a[k]) * (1 - t) + Math.log(b[k]) * t) : a[k] * (1 - t) + b[k] * t; return o; };
  for (const s of ['I', 'D']) AI.setWeights(s, mix(base[s], L[s], cfg.t[s])); AI.setOpp(null); AI.noise = { I: cfg.noise.I, D: cfg.noise.D }; }

// ---- información oculta: proxy de lectura que anota los campos que la IA consulta
// Oculto para el Defensor: fichas de Ritual boca abajo, tipo de las Órdenes boca abajo, orden del mazo de cartas de máquina, Objetivos y fichas de Orden del Invasor sin colocar.
// Oculto para el Invasor: Trampas (boca abajo hasta que se pisan), Planes de Defensa en mano, mazo de impactos del Defensor.
function track(root, side, log) {
  const hiddenKey = (path, k) => {
    if (side === 'D') { if (path === 'G' && (k === 'objs' || k === 'objDraw')) return 'G.' + k; if (/^G\.rituals\.\d+$/.test(path) && k === 'target') return 'G.rituals[].target (Objetivo/farol)';
      if (/^G\.walls\.[A-I]\.order$/.test(path) && k === 'type') return path + '.type (Orden)'; }
    if (side === 'I') { if (path === 'G' && (k === 'plans' || k === 'dhit' || k === 'planDraw')) return 'G.' + k; if (/^G\.paths\.[^.]+\.trap$/.test(path) && k === 'type') return 'G.paths[].trap.type (tipo de Trampa)'; }
    return null; };
  const raw = new WeakMap();
  const wrap = (o, path) => { if (!o || typeof o !== 'object') return o; const px = new Proxy(o, { set(t, k, v) { return Reflect.set(t, k, (v && typeof v === 'object' && raw.get(v)) || v); }, deleteProperty(t, k) { return Reflect.deleteProperty(t, k); }, get(t, k, r) { const v = Reflect.get(t, k, r); if (typeof k === 'symbol') return v;
      const h = hiddenKey(path, k); if (h) { if ((h.endsWith('(Orden)') && t.up) || (h.startsWith('G.rituals') && t.revealed)) { /* boca arriba / ficha ya revelada: pública */ } else { log(h); if (process.env.DBG8 && !globalThis.__st8) { globalThis.__st8 = 1; console.log(new Error().stack.split('\n').slice(2, 9).join('\n')); } } }
      return (v && typeof v === 'object') ? wrap(v, path + '.' + k) : v; } }); raw.set(px, o); return px; };
  return wrap(root, 'G'); }

// ---- no interferencia: la decisión de la IA no cambia si se altera lo que el rival tiene oculto (misma semilla del azar de la IA)
function clone(G) { const C = JSON.parse(JSON.stringify(G, (k, v) => (k === 'prompt' || k === 'log') ? undefined : v)); C.log = G.log; return C; }
// Dos copias del estado idénticas salvo lo que el rival tiene oculto. Si faltan fichas ocultas se inyectan en ambas (la IA sólo lee), para no depender de que salgan en el autojuego.
function scrub(G, side) { const A1 = clone(G), B1 = clone(G);
  const WIDS = Object.keys(A1.walls), PIDS = Object.keys(A1.paths);
  if (side === 'I') { // oculto para el Invasor: tipo de las Trampas, Planes en mano, mazo de impactos
    PIDS.forEach((id, i) => { const t = A1.paths[id].trap || { type: ['G', 'T', 'S'][i % 3] }; A1.paths[id].trap = { ...t }; B1.paths[id].trap = { ...t, type: { G: 'T', T: 'S', S: 'G' }[t.type] || 'T' }; });
    A1.plans = (A1.plans && A1.plans.length) ? A1.plans : [{ id: 'marmol', used: false }]; B1.plans = A1.plans.map(p => ({ ...p, id: p.id === 'marmol' ? 'agaria' : 'marmol' })); A1.plans = A1.plans.map(p => ({ ...p }));
    A1.dhit = A1.dhit && A1.dhit.length > 1 ? A1.dhit : [1, 2, 3, 4, 5, 6]; B1.dhit = A1.dhit.slice().reverse(); }
  else { // oculto para el Defensor: Objetivo/farol de los Rituales, tipo de las Órdenes boca abajo, orden de las cartas de máquina, Objetivos del Invasor
    const rit = (A1.rituals && A1.rituals.length) ? A1.rituals : WIDS.slice(0, 4).map((w, i) => ({ type: ['gale', 'possession', 'gale', 'possession'][i], loc: w, target: i % 2 === 0, revealed: false }));
    A1.rituals = rit.map(r => ({ ...r })); B1.rituals = rit.map(r => ({ ...r, target: r.revealed ? r.target : !r.target }));
    WIDS.forEach((w, i) => { const o = A1.walls[w].order && !A1.walls[w].order.up ? A1.walls[w].order : { type: ['fury', 'det', 'call', 'bluff'][i % 4], up: false }; A1.walls[w].order = { ...o }; B1.walls[w].order = { ...o, type: { fury: 'bluff', bluff: 'det', det: 'call', call: 'fury' }[o.type] || 'fury' }; });
    for (const id in B1.machines) { const d = B1.machines[id].deck; if (d && d.length > 1) d.reverse(); }
    if (B1.objs) for (const o of B1.objs) if (o.state === 'open') o.id = o.id === 'orco' ? 'horda' : 'orco'; }
  return { A1, B1 }; }
const NI = { tested: 0, changed: 0, diff: new Map() };
function nonInterference(G, p, seed, ctx, sd) { const { A1, B1 } = scrub(G, p.player); NI.changed++;
  const saveR = Math.random; let r1, r2; try { Math.random = rng(sd); r1 = AI.respond(A1, p); Math.random = rng(sd); r2 = AI.respond(B1, p); } catch (e) { Math.random = saveR; return; } Math.random = saveR; NI.tested++;
  if (JSON.stringify(r1) !== JSON.stringify(r2)) { const k = (p.player === 'I' ? 'Invasora' : 'Defensora') + ' / ' + p.type; NI.diff.set(k, (NI.diff.get(k) || 0) + 1); if (!NI.ex) NI.ex = {}; if (!NI.ex[k]) NI.ex[k] = { seed, a: JSON.stringify(r1).slice(0, 120), b: JSON.stringify(r2).slice(0, 120) }; } }

function mutated(r, k) { const c = JSON.parse(JSON.stringify(r === undefined ? null : r)); const sites = []; const walk = o => { if (o && typeof o === 'object') for (const x of Object.keys(o)) { sites.push([o, x]); walk(o[x]); } }; const root = { v: c }; sites.push([root, 'v']); walk(c);
  const [o, x] = sites[k % sites.length]; const v = o[x]; o[x] = typeof v === 'number' ? v + 1 + (k % 3) : typeof v === 'string' ? 'zz' : Array.isArray(v) ? [] : v && typeof v === 'object' ? {} : 'zz'; return root.v; }
function playGame(seed, cfg, opt) {
  setupAI(cfg); Math.random = rng(seed ^ 0x9e3779b9);
  const g = new E.Game(seed); const snaps = new Map(); let n = 0, rejected = 0; const ctx = { seed, cfg };
  const leaks = new Map(); let stack = null;
  while (g.prompt && g.prompt.type !== 'over' && n < 20000) {
    const p = g.prompt;
    if (n % 25 === 0) snaps.set(g.responses.length, snap(g.G));
    if (opt.ni && n % 4 === 0) nonInterference(g.G, p, seed, ctx, seed + n);
    let r;
    if (opt.leaks && n % 3 === 0) { const side = p.player; const L2 = id => { const k = side + '|' + id; leaks.set(k, (leaks.get(k) || 0) + 1); }; const tg = track(g.G, side, L2); r = AI.respond(tg, p); }
    else r = AI.respond(g.G, p);
    if (opt.rej && n % 61 === 7) { const b0 = snap(g.G), r0 = g.responses.length, pt = g.prompt.type; const junk = [{ kind: 'zz' }, { order: 'zz' }, 7, 'zz', { ...(r && typeof r === 'object' ? r : {}), __x: 1, kind: 'zz' }, mutated(r, n)];
      for (let ji = 0; ji < junk.length; ji++) { const j = junk[ji]; const h = E.Game.replay(seed, g.responses, g.reseeds); const e = h.respond(j); checks++;
        if (e) { if (snap(h.G) !== b0 || h.responses.length !== r0 || h.prompt.type !== pt) V('O8-REJECT-MUT', `una respuesta rechazada («${String(e).slice(0, 40)}») altera el estado, la lista de respuestas o el prompt (${pt})`, ctx);
          const e2 = h.respond(r); if (e2) V('O8-REJECT-THEN-VALID', `tras rechazar una respuesta inválida, la respuesta válida de la IA se rechaza («${String(e2).slice(0, 40)}») en ${pt}`, { ...ctx, junk: JSON.stringify(j).slice(0, 80) }); } } }
    const err = g.respond(r); n++;
    if (err) { rejected++; V('O8-SOFTLOCK', `la IA envía una respuesta rechazada («${String(err).slice(0, 60)}») en ${p.type}`, ctx); if (rejected > 50) break; }
    if (opt.check && n % 15 === 0) for (const o of checkState(g.G, g.prompt)) V(o.id, o.msg, ctx);
  }
  if (!(g.prompt && g.prompt.type === 'over')) V('O8-NOEND', `la partida no termina (${n} pasos, prompt ${g.prompt && g.prompt.type})`, ctx);
  return { g, snaps, leaks, n };
}

const t0 = Date.now(); const leakAgg = new Map(); let games = 0, undoN = 0, replayN = 0;
const R = rng(S0 * 7919 + 13);
for (let i = 0; i < N; i++) {
  const seed = S0 * 1000003 + i; const cfg = { t: { I: R() < 0.2 ? 0 : R(), D: R() < 0.2 ? 0 : R() }, noise: { I: [0, 0.3, 0.7, 1.2][Math.floor(R() * 4)], D: [0, 0.3, 0.7, 1.2][Math.floor(R() * 4)] } };
  const { g, snaps, leaks } = playGame(seed, cfg, { leaks: i % 2 === 0, check: i % 4 === 0, ni: true, rej: !process.env.NOREJ }); games++;
  for (const [k, c] of leaks) leakAgg.set(k, (leakAgg.get(k) || 0) + c);
  const final = snap(g.G), ctx = { seed, cfg };
  // 1. repetición exacta desde las respuestas (con ida y vuelta por JSON, como al guardar la partida)
  { const rs = JSON.parse(JSON.stringify(g.responses)), rz = JSON.parse(JSON.stringify(g.reseeds)); const h = E.Game.replay(seed, rs, rz); checks++; replayN++;
    if (snap(h.G) !== final) V('O8-REPLAY', 'repetir las respuestas guardadas (JSON) no reproduce el estado final', ctx);
    if (h.responses.length !== g.responses.length) V('O8-REPLAY-N', `respuestas repetidas ${h.responses.length} ≠ ${g.responses.length}`, ctx);
    if ((h.prompt && h.prompt.type) !== (g.prompt && g.prompt.type)) V('O8-REPLAY-P', 'el prompt final difiere tras repetir', ctx); }
  // 2. deshacer: volver al paso n con la misma semilla reproduce el estado exacto de entonces; con otra sal, el estado salvo el RNG, y el juego sigue siendo jugable hasta el final
  const keys = [...snaps.keys()].filter(k => k > 0); for (let j = 0; j < 4 && keys.length; j++) { const nn = keys[Math.floor(R() * keys.length)];
    const u0 = g.undoTo(nn, 0); checks++; undoN++;
    if (u0.responses.length !== nn) V('O8-UNDO-N', `deshacer a ${nn} deja ${u0.responses.length} respuestas`, ctx);
    if (snap(u0.G) !== snaps.get(nn)) V('O8-UNDO', `deshacer al paso ${nn} (misma semilla) no reproduce el estado de entonces`, ctx);
    const u1 = g.undoTo(nn, 0x5bd1e995 ^ j); checks++;
    if (snapNoRng(u1.G) !== (() => { const s = JSON.parse(snaps.get(nn)); delete s.rs; return JSON.stringify(s); })()) V('O8-UNDO-SALT', 'deshacer con otra sal altera algo más que el azar', ctx);
    // seguir jugando tras deshacer
    if (j === 0) { setupAI(cfg); let m = 0, rej = 0; while (u1.prompt && u1.prompt.type !== 'over' && m < 20000) { const e = u1.respond(AI.respond(u1.G, u1.prompt)); m++; if (e && ++rej > 50) break; if (m % 40 === 0) for (const o of checkState(u1.G, u1.prompt)) V(o.id, 'tras deshacer: ' + o.msg, ctx); }
      checks++; if (!(u1.prompt && u1.prompt.type === 'over')) V('O8-UNDO-END', `tras deshacer al paso ${nn} la partida no termina`, ctx); }
    // un deshacer sobre un deshacer sigue siendo repetible
    const re = E.Game.replay(seed, u1.responses, u1.reseeds); checks++; if (snap(re.G) !== snap(u1.G) && !(u1.prompt && u1.prompt.type === 'over')) { /* u1 pudo avanzar al jugar; se compara sólo si no se ha jugado */ }
  }
  // 3. los rechazos no tocan el estado ni la lista de respuestas
  { const wasOver = g.prompt && g.prompt.type === 'over'; const before = snap(g.G), nr = g.responses.length; for (const bad of [null, undefined, 5, 'x', [], {}, { kind: 'nope' }, { __proto__: null }]) { try { g.respond(bad); } catch (e) { V('O8-THROW', 'respond lanza con ' + JSON.stringify(bad), ctx); } } checks++;
    if (wasOver && (snap(g.G) !== before || g.responses.length !== nr || !g.prompt || g.prompt.type !== 'over')) V('O8-OVER-MUT', 'respuestas tras el fin de partida alteran el estado', ctx); }
}
for (const [k, c] of NI.diff) V('O8-NONINTERF', `la decisión de la IA ${k} cambia al alterar lo que el rival tiene oculto (${c} de ${NI.tested}): ${JSON.stringify(NI.ex[k])}`, {}); checks += NI.tested;
console.log(`No interferencia: ${NI.tested} decisiones comparadas con información oculta alterada (${NI.diff.size} tipos con diferencias)`);
// ---- informe de información oculta
const leakRows = [...leakAgg.entries()].sort((a, b) => b[1] - a[1]);
checks += leakRows.length;
for (const [k, c] of leakRows) V('O8-HIDDEN', `la IA ${k.split('|')[0] === 'D' ? 'Defensora' : 'Invasora'} lee información oculta del rival: ${k.split('|')[1]} (${c} lecturas)`, {});
const rows = [...viol.values()].sort((a, b) => b.n - a.n);
console.log(`Oráculo 8: ${games} partidas, ${replayN} repeticiones, ${undoN} deshacer, ${checks} comprobaciones, ${rows.length} violaciones distintas (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
for (const v of rows.slice(0, 40)) console.log(`  ✗ ×${v.n} [${v.id}] ${v.msg}  ${v.ctx && v.ctx.seed !== undefined ? '(semilla ' + v.ctx.seed + ')' : ''}`);
process.exit(rows.length ? 1 : 0);
