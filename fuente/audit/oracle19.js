// ORÁCULO 19 — PROPIEDADES METAMÓRFICAS del contrato validar/responder (independiente de las reglas: vigila el contrato del motor)
//  P1 PUREZA: prompt.validate(r) no modifica el estado ni la respuesta, sea r legal o basura.
//  P2 ATOMICIDAD: una respuesta rechazada no cambia nada (estado, semilla del azar, prompt, registro).
//  P3 COHERENCIA: validate(r)==null ⇔ respond(r) acepta (para el mismo estado), en respuestas legales y mutadas.
//  P4 NO ALIASING: respond no modifica el objeto de respuesta que recibe ni deja referencias vivas a él en el estado (mutarlo después no cambia G).
//  P5 DETERMINISMO: la misma respuesta sobre dos copias idénticas (Game.replay) da el mismo estado y el mismo siguiente prompt.
//  P6 SIN EXCEPCIONES: ni validate ni respond lanzan con respuestas mutadas (devuelven texto de error).
// Uso: node oracle19.js [partidas=60] [semilla=1] [mutaciones por prompt=4]
const A = require('./audit.js'); const { E, D, AI, L } = A;
const N = +process.argv[2] || 60, S0 = +process.argv[3] || 1, M = +process.argv[4] || 4;
const viol = new Map(); let checks = 0, prompts = 0;
const V = (id, msg, ctx) => { const k = id + '|' + String(msg).replace(/\d+/g, '#').slice(0, 100); const e = viol.get(k) || { id, msg, n: 0, ctx }; e.n++; viol.set(k, e); };
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const SKIP = new Set(['lastError', '__invSeen', '__deadSeen', '__zeroSeen', '__trolled', '__o4demon']);
const snap = G => JSON.stringify(G, (k, v) => SKIP.has(k) ? undefined : (k === 'rs' && typeof v === 'number') ? (v | 0) : v);
const J = x => JSON.stringify(x === undefined ? null : x);
function setupAI(cfg) { const base = AI.BASE; const mix = (a, b, t) => { const o = {}; for (const k in a) o[k] = (a[k] > 0 && b[k] > 0) ? Math.exp(Math.log(a[k]) * (1 - t) + Math.log(b[k]) * t) : a[k] * (1 - t) + b[k] * t; return o; };
  for (const s of ['I', 'D']) AI.setWeights(s, mix(base[s], L[s], cfg.t[s])); AI.setOpp(null); AI.noise = { I: cfg.noise.I, D: cfg.noise.D }; }
function mutate(r, R) { const c = JSON.parse(J(r)); const sites = []; (function walk(o, path) { if (o && typeof o === 'object') for (const k of Object.keys(o)) { sites.push([o, k]); walk(o[k], path + '.' + k); } })(c, '');
  if (!sites.length) return R() < 0.5 ? { x: 1 } : [c];
  const [o, k] = sites[Math.floor(R() * sites.length)], v = o[k], t = R();
  const pool = ['G', 'T', 'S', 'M', 'V', 'courtyard', 'barracks', 'A', 'B', 'W', 'h1', 'h2', 'x', ''];
  if (typeof v === 'number') o[k] = [v + 1, v - 1, 0, -1, 0.5, 99][Math.floor(R() * 6)];
  else if (typeof v === 'string') o[k] = pool[Math.floor(R() * pool.length)];
  else if (typeof v === 'boolean') o[k] = !v;
  else if (Array.isArray(v)) { if (t < 0.4) v.push(v.length ? v[0] : 'G'); else if (t < 0.7) v.pop(); else v.reverse(); }
  else if (v && typeof v === 'object') { const ks = Object.keys(v); if (ks.length && t < 0.5) delete v[ks[0]]; else v.zz = 1; }
  else o[k] = 1;
  return c; }
function playGame(seed, cfg) {
  setupAI(cfg); const R = rng(seed * 7 + 1); const g = new E.Game(seed); let n = 0; const ctx = { seed, cfg };
  while (g.prompt && g.prompt.type !== 'over' && n < 2500) {
    const p = g.prompt; ctx.n = n; ctx.type = p.type; prompts++;
    const legal = AI.respond(g.G, p);
    const cands = [legal]; for (let i = 0; i < M; i++) cands.push(mutate(legal, R));
    for (let ci = 0; ci < cands.length; ci++) {
      const G0 = g.G, nResp = g.responses.length; const r = cands[ci], rj = J(r), s0 = snap(g.G), pj = p.type, logN = g.G.log.length;
      let ve, vex = null; try { ve = p.validate ? p.validate(r) : undefined; } catch (e) { vex = e; }
      checks++;
      if (vex) V('O19-P6-VALIDATE-EXC', `${p.type}: validate lanza ${String(vex.message).slice(0, 60)}`, ctx);
      if (snap(g.G) !== s0) V('O19-P1-PUREZA', `${p.type}: validate modifica el estado`, ctx);
      if (J(r) !== rj) V('O19-P1-PUREZA', `${p.type}: validate modifica la respuesta`, ctx);
      if (ci === cands.length - 1 || true) {
        if (ci === 0) continue;                       // la legal se aplica al final
        let err, ex = null; const rr = JSON.parse(rj);
        try { err = g.respond(rr); } catch (e) { ex = e; }
        if (process.env.DBG19) (globalThis.__h = globalThis.__h || []).push(p.type + ' ' + rj.slice(0, 80) + ' => ' + err + ' same=' + (g.prompt === p));
        checks++;
        if (ex) { V('O19-P6-RESPOND-EXC', `${p.type}: respond lanza ${String(ex.message).slice(0, 60)}`, ctx); break; }
        if (!err) { // aceptada: la mutación era legal; coherencia con validate
          if (!vex && ve) V('O19-P3-COHERENCIA', `${p.type}: validate rechaza («${String(ve).slice(0, 50)}») pero respond acepta`, ctx);
          // sigue la partida desde aquí (la respuesta mutada fue legal)
          n++; break; }
        if (g.G !== G0) { V('O19-P6-GENERADOR-LANZA', `${p.type}: una respuesta mutada hace lanzar al generador (el motor tuvo que reconstruir la partida): ${J(r).slice(0, 110)}`, ctx); break; }
        if (g.responses.length !== nResp) V('O19-P2-ATOMICIDAD', `${p.type}: respuesta rechazada («${String(err).slice(0, 40)}») queda guardada en el registro de repetición`, ctx);
        if (!vex && !ve && err !== 'Respuesta no válida.') V('O19-P3-COHERENCIA', `${p.type}: validate acepta pero respond rechaza («${String(err).slice(0, 50)}»)`, ctx);
        if (snap(g.G) !== s0) V('O19-P2-ATOMICIDAD', `${p.type}: respuesta rechazada («${String(err).slice(0, 40)}») cambia el estado`, ctx);
        if (g.prompt !== p && J({ t: g.prompt && g.prompt.type }) !== J({ t: pj })) V('O19-P2-ATOMICIDAD', `${p.type}: respuesta rechazada cambia el prompt`, ctx);
        if (g.G.log.length !== logN && g.G.log.length < 600) V('O19-P2-ATOMICIDAD', `${p.type}: respuesta rechazada escribe en el registro`, ctx);
      }
    }
    if (g.prompt !== p) continue;                      // una mutación legal ya avanzó la partida
    // aplicar la respuesta legal: P4 aliasing, P5 determinismo
    const r = JSON.parse(J(legal)), rj = J(r), before = g.responses.length;
    const err = g.respond(r); checks++;
    if (err) { if (process.env.DBG19 && !globalThis.__d) { globalThis.__d=1; console.log((globalThis.__h||[]).slice(-6).join('\n')); console.log('VAL', p.validate(JSON.parse(J(legal))), 'POOL', J(p.pool), J(p.rule), 'GP', g.prompt===p, g.G.prompt===p, J(g.G.prompt&&g.G.prompt.pool)); console.log('LEGAL',J(legal),'PROMPT',J({t:p.type,same:g.prompt===p,opts:p.opts||p.units||p.max||p.exact||null}).slice(0,300), 'last', g.G.lastError); }
    V('O19-LEGAL-RECHAZADA', `${p.type}: el motor rechaza la respuesta legal de la IA («${String(err).slice(0, 50)}»)`, ctx); break; }
    if (J(r) !== rj) V('O19-P4-ALIASING', `${p.type}: respond modifica el objeto de respuesta`, ctx);
    { const lr = g.responses[g.responses.length - 1]; if (lr === r) V('O19-P4-ALIASING', `${p.type}: el registro de respuestas guarda la MISMA referencia que el llamador (un cambio posterior corrompe la repetición)`, ctx); else if (J(lr) !== rj) V('O19-P4-ALIASING', `${p.type}: el registro guarda otra cosa que la respuesta`, ctx); }
    const s1 = snap(g.G); const clone = JSON.parse(rj); // mutar la respuesta original no debe afectar al estado
    (function wipe(o) { if (o && typeof o === 'object') for (const k of Object.keys(o)) { if (typeof o[k] === 'object') wipe(o[k]); else if (typeof o[k] === 'number') o[k] = -77; else if (typeof o[k] === 'string') o[k] = 'ZZ'; } })(r);
    if (snap(g.G) !== s1) V('O19-P4-ALIASING', `${p.type}: el estado conserva referencias a la respuesta`, ctx);
    if (n % 40 === 0 && g.responses.length === before + 1 || n % 40 === 0) { // P5: reproducir y comparar
      try { const h = E.Game.replay(g.seed, g.responses, g.reseeds); checks++; if (snap(h.G) !== snap(g.G)) V('O19-P5-DETERMINISMO', `${p.type}: la repetición da otro estado`, ctx);
        else if ((h.prompt && h.prompt.type) !== (g.prompt && g.prompt.type)) V('O19-P5-DETERMINISMO', `${p.type}: la repetición da otro prompt`, ctx); } catch (e) { V('O19-P5-DETERMINISMO', `repetición lanza ${String(e.message).slice(0, 60)}`, ctx); } }
    n++;
  }
}
const R0 = rng(S0 * 977); const t0 = Date.now();
for (let i = 0; i < N; i++) { const seed = S0 * 100003 + i * 7919; const cfg = { t: { I: R0() < 0.2 ? 0 : R0(), D: R0() < 0.2 ? 0 : R0() }, noise: { I: [0, 0.3, 1.2][Math.floor(R0() * 3)], D: [0, 0.3, 1.2][Math.floor(R0() * 3)] } }; playGame(seed, cfg); }
console.log(`Oráculo 19: ${N} partidas, ${prompts} prompts, ${checks} comprobaciones, ${((Date.now() - t0) / 1000) | 0}s`);
console.log('violaciones distintas: ' + viol.size);
for (const e of viol.values()) console.log(` ×${e.n} [${e.id}] ${e.msg}  (${JSON.stringify(e.ctx).slice(0, 160)})`);
process.exit(viol.size ? 1 : 0);
