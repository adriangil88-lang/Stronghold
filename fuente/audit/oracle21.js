// ORÁCULO 21 — ESCALERA DE FUERZA Y SANIDAD DEL APRENDIZAJE DE LA IA (estadístico, independiente de las reglas).
// Los niveles Fácil/Medio/Difícil (web/learn.js: pesos de arranque + ruido por decisión) deben ordenarse por fuerza real; los pesos aprendidos deben ser sanos;
// y el autoaprendizaje debe poder mejorar de verdad (un hill-climbing minúsculo no debe empeorar a la IA frente a su rival).
//  S1 SANIDAD DE PESOS: todos los pesos (BASE y aprendidos) son números finitos, las claves de aprendidos ⊆ claves de BASE, y los positivos siguen siéndolo (los firmados preset/skipNeed pueden ser negativos).
//  S2 ESCALERA: para cada bando, victorias de Difícil > Medio > Fácil frente al mismo rival (Difícil, sin ruido) con z ≥ 2 en cada peldaño (si no hay diferencia estadística: fallo).
//  S3 APRENDIDOS ≥ BASE: la IA con pesos aprendidos (sin ruido) no pierde frente a la IA con pesos base en ninguno de los dos bandos (z ≥ -2) y gana en al menos uno.
//  S4 EXPLORACIÓN SANA: con el ruido de cada nivel la IA nunca hace una jugada que el motor rechace (0 rechazos), y la partida siempre termina.
//  S5 DETERMINISMO DE NIVEL: misma semilla y mismos pesos/ruido (semilla de Math.random fijada) ⇒ misma partida.
// Uso: node oracle21.js [partidas por celda=200] [semilla=1]
const A = require('./audit.js'); const { E, D, AI, L } = A;
const N = +process.argv[2] || 200, S0 = +process.argv[3] || 1;
const out = []; const F = (id, msg) => { out.push(`[${id}] ${msg}`); };
const LEVELS = { facil: { noise: 0.7, start: 'base' }, medio: { noise: 0.3, start: 'mid' }, dificil: { noise: 0, start: 'learned' } };   // copia de web/learn.js (se contrasta abajo)
const B = AI.BASE;
const startW = st => { const o = { I: {}, D: {} }; for (const s of ['I', 'D']) for (const k in B[s]) { const a = B[s][k], b = (L[s] || {})[k] ?? a; o[s][k] = st === 'base' ? a : st === 'learned' ? b : (a > 0 && b > 0 ? Math.sqrt(a * b) : (a + b) / 2); } return o; };
// contraste con el fuente real de web/learn.js
try { const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'web', 'learn.js'), 'utf8'); for (const [k, v] of Object.entries(LEVELS)) { const m = new RegExp(k + ":\\s*\\{[^}]*noise:\\s*([0-9.]+),\\s*start:'(\\w+)'").exec(src); if (!m || +m[1] !== v.noise || m[2] !== v.start) F('O21-NIVELES', `el nivel ${k} de web/learn.js no coincide con el modelo del oráculo (${m ? m[1] + '/' + m[2] : 'no encontrado'})`); } } catch (e) { F('O21-NIVELES', 'no se pudo leer web/learn.js: ' + e.message); }
// S1
{ let n = 0; for (const [nm, W] of [['BASE', B], ['aprendidos', L]]) for (const s of ['I', 'D']) for (const k in W[s]) { n++; const v = W[s][k]; if (typeof v !== 'number' || !Number.isFinite(v)) F('O21-S1', `peso ${nm}.${s}.${k} no es un número finito (${v})`); else if (nm === 'aprendidos') { if (!(k in B[s])) F('O21-S1', `peso aprendido ${s}.${k} no existe en BASE`); else if (!['preset', 'skipNeed'].includes(k) && B[s][k] > 0 && !(v > 0)) F('O21-S1', `peso aprendido ${s}.${k}=${v} deja de ser positivo (BASE ${B[s][k]})`); else if (B[s][k] > 0 && (v > B[s][k] * 50 || v < B[s][k] / 50) && !['preset', 'skipNeed'].includes(k)) F('O21-S1', `peso aprendido ${s}.${k}=${v.toFixed(3)} se desvía >50× de BASE (${B[s][k]})`); } } console.log('S1: ' + n + ' pesos revisados'); }
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let rejects = 0, endless = 0;
function play(seed, WI, WD, nI, nD, rs) { Math.random = rng(rs); AI.setWeights('I', WI); AI.setWeights('D', WD); AI.setOpp(null); AI.noise = { I: nI, D: nD }; const g = new E.Game(seed); let n = 0;
  while (g.prompt && g.prompt.type !== 'over' && n++ < 4000) { const e = g.respond(AI.respond(g.G, g.prompt)); if (e) { rejects++; break; } }
  if (!g.prompt || g.prompt.type !== 'over') { endless++; return null; } return g.G.winner; }
const RM = Math.random; const result = {};
function cell(side, lv, opp) { // `lv` juega `side`; el rival es `opp` (nivel) en el otro bando
  const a = startW(LEVELS[lv].start), o = startW(LEVELS[opp].start); let w = 0, t = 0;
  for (let i = 0; i < N; i++) { const seed = S0 * 100003 + i * 7919; const r = side === 'I' ? play(seed, a.I, o.D, LEVELS[lv].noise, LEVELS[opp].noise, seed + 1) : play(seed, o.I, a.D, LEVELS[opp].noise, LEVELS[lv].noise, seed + 1); if (r === null) continue; t++; if (r === side) w++; }
  return { w, t, p: w / Math.max(1, t) }; }
const z2 = (a, b) => { const p = (a.w + b.w) / Math.max(1, a.t + b.t), se = Math.sqrt(p * (1 - p) * (1 / a.t + 1 / b.t)); return se ? (a.p - b.p) / se : 0; };
// S2
for (const side of ['I', 'D']) { const c = {}; for (const lv of ['facil', 'medio', 'dificil']) c[lv] = cell(side, lv, 'dificil'); result[side] = c;
  const zd = z2(c.dificil, c.medio), zm = z2(c.medio, c.facil); console.log(`S2 bando ${side} vs Difícil: Fácil ${(c.facil.p * 100).toFixed(1)}%  Medio ${(c.medio.p * 100).toFixed(1)}%  Difícil ${(c.dificil.p * 100).toFixed(1)}%  (z Dif-Med ${zd.toFixed(2)}, Med-Fác ${zm.toFixed(2)})`);
  if (zd < 2 && !(c.dificil.p >= 0.5 && c.medio.p >= 0.5 && false)) F('O21-S2', `bando ${side}: Difícil no supera a Medio con significación (z=${zd.toFixed(2)})`);
  if (zm < 2) F('O21-S2', `bando ${side}: Medio no supera a Fácil con significación (z=${zm.toFixed(2)})`); }
// S3: aprendidos vs base, sin ruido, ambos bandos
{ let anyWin = false; for (const side of ['I', 'D']) { const c = { w: 0, t: 0 }; for (let i = 0; i < N; i++) { const seed = S0 * 100003 + i * 7919 + 17; const r = side === 'I' ? play(seed, L.I, B.D, 0, 0, seed + 1) : play(seed, B.I, L.D, 0, 0, seed + 1); if (r === null) continue; c.t++; if (r === side) c.w++; }
    // referencia: base vs base (tasa natural del bando)
    const ref = { w: 0, t: 0 }; for (let i = 0; i < N; i++) { const seed = S0 * 100003 + i * 7919 + 17; const r = play(seed, B.I, B.D, 0, 0, seed + 1); if (r === null) continue; ref.t++; if (r === side) ref.w++; }
    c.p = c.w / c.t; ref.p = ref.w / ref.t; const z = z2(c, ref); console.log(`S3 bando ${side}: aprendidos ${(c.p * 100).toFixed(1)}% vs base-base ${(ref.p * 100).toFixed(1)}%  (z ${z.toFixed(2)})`);
    if (z < -2) F('O21-S3', `bando ${side}: los pesos aprendidos rinden PEOR que los base (z=${z.toFixed(2)})`); if (z > 2) anyWin = true; }
  if (!anyWin) F('O21-S3', 'los pesos aprendidos no mejoran a los base en ningún bando con significación (z>2)'); }
Math.random = RM;
// S4/S5
if (rejects) F('O21-S4', `la IA con ruido/niveles provocó ${rejects} rechazos del motor`); if (endless) F('O21-S4', `${endless} partidas no terminaron`);
{ const a = []; for (let k = 0; k < 2; k++) { const w = startW('mid'); Math.random = rng(99); const r = []; AI.setWeights('I', w.I); AI.setWeights('D', w.D); AI.setOpp(null); AI.noise = { I: 0.3, D: 0.3 }; const g = new E.Game(4242); let n = 0; while (g.prompt && g.prompt.type !== 'over' && n++ < 4000) g.respond(AI.respond(g.G, g.prompt)); a.push(JSON.stringify(g.responses)); } Math.random = RM; if (a[0] !== a[1]) F('O21-S5', 'misma semilla, pesos y ruido producen partidas distintas (la IA usa azar no controlado)'); else console.log('S5: partida reproducible con ruido (' + a[0].length + ' bytes de respuestas)'); }
console.log(`\nOráculo 21: ${N} partidas por celda, rechazos ${rejects}, no terminadas ${endless}`); console.log('violaciones distintas: ' + out.length); out.forEach(x => console.log(' ' + x)); process.exit(out.length ? 1 : 0);
