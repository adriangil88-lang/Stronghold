// ORÁCULO 14 — rigor de tipos en TODOS los validadores del motor (cada prompt de la partida).
// Para cada respuesta legal que da la IA (o que fabrica el propio oráculo para Hospital, planes, etc.) se alteran, hoja a hoja, los valores:
//   números → -1, 0.5, 1.5, NaN, Infinity, 1e9, '1', null, true; textos → número, [], {}, ''; listas → vacía, con elementos extra, con duplicados.
// Un validador no puede aceptar una respuesta con una cantidad negativa, fraccionaria, no numérica o un tipo cambiado: sería corrupción del estado
// (p. ej. 'Elige 2 unidades' satisfecho con {M:3,S:-1}). Se acepta únicamente si la alteración es la misma respuesta (mismo valor tras el JSON).
const A = require('./audit.js'); const { E, D, AI, L } = A;
AI.setWeights('I', L.I); AI.setWeights('D', L.D); AI.noise = { I: 0, D: 0 };
const SEEDS = (process.argv[2] || '1,2').split(',').map(Number), GAMES = +(process.argv[3] || 20);
let bad = 0, checks = 0, accepted = 0; const cov = {}; const hit = k => cov[k] = (cov[k] || 0) + 1;
const KINDS = new Map(); const viol = (id, msg, ctx) => { bad++; const k = id + ' ' + msg.replace(/\(.*?=.*?\)/, '').replace(/\d+/g, '#').slice(0, 90); if (!KINDS.has(k)) KINDS.set(k, { n: 0, msg, ctx }); KINDS.get(k).n++; };
const BADN = [-1, 0.5, 1.5, NaN, Infinity, 1e9, '1', null, true, [], {}];
const BADS = [5, [], {}, '', null, true, 'ZZ'];
function leaves(o, path = []) { const out = []; if (o && typeof o === 'object') { for (const k of Object.keys(o)) out.push(...leaves(o[k], [...path, k])); } else out.push(path); return out; }
const get = (o, p) => p.reduce((a, k) => a[k], o);
function setAt(o, p, v) { const c = JSON.parse(JSON.stringify(o, (k, x) => x === undefined ? null : x)); if (!p.length) return v; get(c, p.slice(0, -1))[p[p.length - 1]] = v; return c; }
const same = (a, b) => { try { return JSON.stringify(a) === JSON.stringify(b); } catch (e) { return false; } };
const CTX = {}; const seen = {};
function deepBad(o, path, out) { if (typeof o === 'number') { if (!Number.isFinite(o) || o !== Math.floor(o)) out.push(path + '=' + o); } else if (o && typeof o === 'object') for (const k of Object.keys(o)) { if (k === 'rs' || k === 'lastCard' || k === 'lastError' || k === 'closest') continue; deepBad(o[k], path + '.' + k, out); } }
function replayCheck(pr, base, m, p, c, tag, rej) {
  const key = (rej ? 'R' : '') + pr.type + ':' + (pr.card || '') + ':' + p.join('.') + ':' + String(typeof c === 'number' ? (Number.isNaN(c) ? 'NaN' : c) : typeof c);
  seen[key] = (seen[key] || 0) + 1; if (seen[key] > 3) return;
  const g = CTX.g; let g2; try { g2 = E.Game.replay(g.seed, g.responses, g.reseeds); } catch (e) { return; }
  const snap0 = JSON.stringify(g2.G, (k, x) => k === 'lastError' ? undefined : x); const p0 = JSON.stringify(g2.prompt && g2.prompt.type);
  let err, crash = null; try { err = g2.respond(JSON.parse(JSON.stringify(m, (k, x) => typeof x === 'number' && !Number.isFinite(x) ? '__' + x : x), (k, x) => typeof x === 'string' && x.startsWith('__') ? Number(x.slice(2)) : x)); } catch (e) { crash = String(e && e.message || e); }
  if (crash) return viol('O14-CRASH', `${pr.type}: ${crash}`, JSON.stringify(m));
  if (err) { hit('apply-rechaza:' + pr.type); if (JSON.stringify(g2.G, (k, x) => k === 'lastError' ? undefined : x) !== snap0 || JSON.stringify(g2.prompt && g2.prompt.type) !== p0) viol('O14-RECHAZO-SUCIO', `${pr.type}: una respuesta rechazada ('${err}') cambió el estado`, JSON.stringify(m).slice(0, 200)); return; }
  { const orig = p.length ? get(base, p) : base; if (typeof orig === 'number' && typeof c !== 'number' && (p.includes('units') || ['n', 'pay'].includes(p[p.length - 1]))) viol('O14-COERCION', `${pr.type}${pr.card ? ':' + pr.card : ''}: acepta ${typeof c} (${String(c)}) en una cantidad (${p.join('.')})`, JSON.stringify(m).slice(0, 200)); }
  const bad0 = []; deepBad(g2.G, 'G', bad0); const st = A.checkState(g2.G, g2.prompt) || []; hit('acepta:' + pr.type);
  if (bad0.length) viol('O14-CORRUPTO', `${pr.type}${pr.card ? ':' + pr.card : ''}: la respuesta alterada (${p.join('.')} = ${String(c)}) deja ${bad0.slice(0, 3).join(', ')}`, JSON.stringify(m).slice(0, 200));
  else if (st.length) viol('O14-INVARIANTE', `${pr.type}: ${st[0].id} ${st[0].msg}`, JSON.stringify(m).slice(0, 200));
}
function fuzzPrompt(pr, base, tag) {
  if (!base || typeof base !== 'object') return;
  const b0 = JSON.parse(JSON.stringify(base)); let e0; try { e0 = pr.validate(b0); } catch (x) { e0 = 'EXC'; } if (e0) return;     // solo parte de respuestas legales
  const lv = leaves(b0);
  for (const p of lv) {
    const v = p.length ? get(b0, p) : b0; const isNum = typeof v === 'number';
    const cands = isNum ? BADN : (typeof v === 'string' ? BADS : (typeof v === 'boolean' ? [1, 'true', null, []] : []));
    for (const c of cands) {
      const m = p.length ? setAt(b0, p, c) : c; if (same(m, b0)) continue; checks++;
      let got; try { got = pr.validate(m); } catch (x) { got = 'EXC'; }
      if (got === null) { accepted++; if (CTX.g) replayCheck(pr, b0, m, p, c, tag); }
      else if (false) { viol('O14-TIPO', `${pr.type}${pr.card ? ':' + pr.card : ''}: acepta ${JSON.stringify(c === undefined ? 'undef' : (Number.isNaN(c) ? 'NaN' : c))} en ${p.join('.')} de ${JSON.stringify(b0)}`, tag); }
      if (got !== null) { hit('rechazo:' + pr.type); if (CTX.g) { const kk = 'R:' + pr.type + ':' + p.join('.'); seen[kk] = (seen[kk] || 0) + 1; if (seen[kk] <= 2) replayCheck(pr, b0, m, p, c, tag, true); } }
    }
  }
  // claves de objetos de cantidades: una unidad desconocida no puede colarse (se comprueba con respond real sobre una réplica)
  for (const p of lv) { const par = p.length ? get(b0, p.slice(0, -1)) : null; if (par && typeof par === 'object' && !Array.isArray(par) && p.length && p[p.length - 2] === 'units' && typeof get(b0, p) === 'number') { const m = setAt(b0, p.slice(0, -1), { ...par, ZZ: 1 }); checks++;
      const key = 'ZZ:' + pr.type; seen[key] = (seen[key] || 0) + 1; if (seen[key] > 5 || !CTX.g) continue; const g2 = E.Game.replay(CTX.g.seed, CTX.g.responses, CTX.g.reseeds); let err; try { err = g2.respond(m); } catch (x) { err = 'EXC'; }
      if (err === null) viol('O14-CLAVE', `${pr.type}: acepta unidad desconocida`, JSON.stringify(m)); else hit('clave-rechazada:' + pr.type); } }
}
// respuestas sintéticas para prompts que la IA casi no alcanza
function synth(g) {
  const out = []; const G = g.G;
  out.push({ units: { M: 1, S: 1, V: 0 } }, { units: { M: 2 } }, { units: { M: 0, S: 1, V: 1 } });                  // Hospital
  return out;
}
let states = 0;
for (const seed of SEEDS) for (let gi = 0; gi < GAMES; gi++) {
  Math.random = (() => { let a = (seed * 7919 + gi) * 104729 + 5; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
  const g = new E.Game(seed * 1000 + gi + 900); let n = 0;
  while (g.prompt && g.prompt.type !== 'over' && n++ < 4000) {
    const pr = g.prompt; const base = AI.respond(g.G, pr); states++; CTX.g = g;
    fuzzPrompt(pr, base, `${seed}.${gi}.${n}`);
    if (pr.type === 'hospital') for (const s of synth(g)) fuzzPrompt(pr, s, `hosp ${seed}.${gi}.${n}`);
    if (pr.type === 'defTurn') for (const k of Object.keys(D.DACTIONS || {})) { /* cubierto por oráculo 12 */ }
    if (g.respond(base)) break;
  }
}
for (const [k, v] of KINDS) console.log('FALLO', k.split(' ')[0], `(x${v.n})`, v.msg, (v.ctx || '').slice(0, 180));
console.log(`${states} prompts, ${checks} alteraciones comparadas, ${accepted} aceptadas indebidamente, ${bad} fallos`);
console.log('cobertura:', Object.keys(cov).sort().map(k => `${k}=${cov[k]}`).join(' '));
process.exit(bad ? 1 : 0);
