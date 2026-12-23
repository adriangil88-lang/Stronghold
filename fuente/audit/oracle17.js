// ORÁCULO 17 — MUTACIÓN AUTOMÁTICA DEL MOTOR («¿quién vigila a los vigilantes?»).
// Genera mutantes del código de reglas de engine.js (un cambio mínimo cada vez: <↔<=, >↔>=, ===↔!==, &&↔||, ±1 en una cifra, Math.min↔Math.max,
// quitar una negación) fuera de textos y comentarios, y ejecuta contra cada uno la batería completa (escenarios + oráculos 8-16 + autojuego auditado).
// Un mutante es «MATADO» si algún verificador falla/lanza; «SUPERVIVIENTE» si todos pasan: ese cambio de reglas no lo vigila nadie.
// Cada superviviente se clasifica a mano: EQUIVALENTE (sin efecto observable: texto, orden irrelevante, código muerto…) o HUECO (hay que añadir comprobación).
// Uso: node oracle17.js [mutantes=60] [semilla=1] [desde_linea=1] [hasta_linea=99999]     (escribe oracle17_resultado.json)
const fs = require('fs'), path = require('path'), cp = require('child_process');
const N = +process.argv[2] || 60, S0 = +process.argv[3] || 1, L0 = +process.argv[4] || 1, L1 = +process.argv[5] || 99999;
const DIR = __dirname, ENG = path.join(DIR, 'engine.js'), ORIG = fs.readFileSync(ENG, 'utf8'), LINES = ORIG.split('\n');
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R = rng(S0 * 104729 + 3);
// batería: [orden de ejecución barato → caro, comando, patrón de éxito]
const BAT = [
  ['scenarios.js', 'node scenarios.js', /(\d+)\/\1 escenarios correctos/],
  ['scenarios10', 'node scenarios10.js', /escenarios 10: todos correctos/], ['oráculo 7', 'node oracle7.js 800 1', /, 0 violaciones, /],
  ['scenarios4', 'node scenarios4.js', /, 0 fallos/], ['scenarios5', 'node scenarios5.js', /, 0 fallos/], ['scenarios6', 'node scenarios6.js', / 0 fallos/],
  ['scenarios7', 'node scenarios7.js', / 0 fallos/], ['scenarios8', 'node scenarios8.js', / 0 fallos/], ['scenarios9', 'node scenarios9.js', / 0 fallos/],
  ['oráculo 9', 'node oracle9.js 6000 1', /, 0 violaciones distintas/], ['oráculo 10', 'node oracle10.js 5000 1', /, 0 violaciones distintas/],
  ['oráculo 12', 'node oracle12.js 2 12', / 0 fallos/], ['oráculo 13', 'node oracle13.js 2 12', / 0 fallos/], ['oráculo 16', 'node oracle16.js 40 1', /, 0 violaciones distintas/],
  ['oráculo 11', 'node oracle11.js 600 1', /, 0 violaciones distintas/], ['oráculo 8', 'node oracle8.js 8 1', /, 0 violaciones distintas/], ['oráculo 14', 'node oracle14.js 1 3', / 0 fallos/],
  ['autojuego', 'node run.js 60 0.03 5', /violaciones distintas: 0\b/],
  ['autojuego forzado', 'BRIEF=1 FORCE=0.6 FORCED=0.3 node run.js 60 0.02 77', /violaciones distintas: 0\b/],
];
// ---- generación de mutantes: sólo fuera de cadenas/plantillas/comentarios
function codeMask(line) { // true = carácter de código real
  const m = new Array(line.length).fill(true); let q = null;
  for (let i = 0; i < line.length; i++) { const c = line[i];
    if (q) { m[i] = false; if (c === '\\') { m[i + 1] = false; i++; continue; } if (c === q) q = null; continue; }
    if (c === '/' && line[i + 1] === '/') { for (let j = i; j < line.length; j++) m[j] = false; break; }
    if (c === "'" || c === '"' || c === '`') { q = c; m[i] = false; } }
  return m; }
const OPS = [[/<=/g, '<'], [/>=/g, '>'], [/(?<![<>=!])<(?![<=])/g, '<='], [/(?<![<>=!-])>(?![>=])/g, '>='], [/===/g, '!=='], [/!==/g, '==='], [/&&/g, '||'], [/\|\|/g, '&&'],
  [/Math\.min/g, 'Math.max'], [/Math\.max/g, 'Math.min'], [/(?<![\w.])!(?=[\w(G])/g, ''], [/(?<![\w.$])(\d+)(?![\w.])/g, null]];
const cands = [];
for (let i = L0 - 1; i < Math.min(LINES.length, L1); i++) { const ln = LINES[i]; if ((process.env.GREP && !new RegExp(process.env.GREP).test(ln)) || /^\s*(\/\/|\*)/.test(ln) || !/[<>=!&|]|\d|Math/.test(ln)) continue; if (/^\s*(const|let|var)?\s*[A-Z_]+\s*=\s*[\[{]/.test(ln) && ln.length > 200) continue;
  const mask = codeMask(ln);
  for (const [re, rep] of OPS) { re.lastIndex = 0; let mm; while ((mm = re.exec(ln))) { if (!mask[mm.index]) continue;
      let to = rep; if (rep === null) { const n = +mm[1]; if (n > 99) continue; to = String(n === 0 ? 1 : (R() < 0.5 ? n + 1 : n - 1)); }
      cands.push({ line: i + 1, idx: mm.index, len: mm[0].length, to, from: mm[0] }); } } }
// Rueda de muestreo: el reparto por línea evita que las líneas con muchos operadores acaparen la muestra
const byLine = new Map(); for (const c of cands) { if (!byLine.has(c.line)) byLine.set(c.line, []); byLine.get(c.line).push(c); }
const lineIds = [...byLine.keys()]; const picked = []; const seen = new Set();
while (picked.length < Math.min(N, cands.length) && seen.size < lineIds.length * 4) { const L = lineIds[Math.floor(R() * lineIds.length)], arr = byLine.get(L), c = arr[Math.floor(R() * arr.length)]; const key = L + ':' + c.idx; seen.add(key + Math.random()); if (picked.some(p => p.line === c.line && p.idx === c.idx)) continue; picked.push(c); }
picked.sort((a, b) => a.line - b.line);
if (process.env.SURV) { const prev = JSON.parse(fs.readFileSync(process.env.SURV, 'utf8')); const keep = picked.filter(c => prev.some(r => r.line === c.line && r.from === c.from && r.to === c.to && r.status === 'SUPERVIVIENTE')); picked.length = 0; picked.push(...keep); console.log('Re-ejecución sólo de los ' + keep.length + ' supervivientes de la pasada anterior'); }
function mutate(c) { const ln = LINES[c.line - 1]; const nl = ln.slice(0, c.idx) + c.to + ln.slice(c.idx + c.len); const out = LINES.slice(); out[c.line - 1] = nl; return out.join('\n'); }
function run(cmd) { const r = cp.spawnSync('bash', ['-c', cmd], { cwd: DIR, encoding: 'utf8', timeout: 240000, maxBuffer: 1 << 26 }); return { out: (r.stdout || '') + (r.stderr || ''), rc: r.status, to: r.error && r.error.code === 'ETIMEDOUT' }; }
if (process.env.TRIAGE) {   // triaje automático de supervivientes: ¿cambia el comportamiento observable del autojuego? NO → equivalente (o inalcanzable por la IA); SÍ → hueco de verificación
  const prev = JSON.parse(fs.readFileSync(path.join(DIR, 'oracle17_resultado.json'), 'utf8')); const sig = () => cp.spawnSync('node', ['sig17.js', process.env.TRIAGE === '1' ? '24' : process.env.TRIAGE], { cwd: DIR, encoding: 'utf8', timeout: 400000 }).stdout.trim();
  fs.writeFileSync(ENG, ORIG); const base = sig(); const out = [];
  try { for (const c of picked) { const p = prev.find(r => r.line === c.line && r.from === c.from && r.to === c.to && r.status === 'SUPERVIVIENTE'); if (!p) continue;
      fs.writeFileSync(ENG, mutate(c)); const s2 = sig(); const [b1, b2] = base.split(' '), [m1, m2] = s2.split(' '); const cls = m1 !== b1 ? 'CAMBIA EL JUEGO (hueco)' : m2 !== b2 ? 'SOLO CAMBIA EL TEXTO DEL REGISTRO' : 'SIN EFECTO en autojuego'; out.push({ ...p, idx: c.idx, len: c.len, triaje: cls });
      console.log(`${cls.startsWith('CAMBIA') ? '‼' : '≈'} L${c.line} «${c.from}»→«${c.to}» ${cls} | ${p.ctx.slice(0, 100)}`); } } finally { fs.writeFileSync(ENG, ORIG); }
  fs.writeFileSync(path.join(DIR, 'oracle17_triaje.json'), JSON.stringify(out, null, 1)); process.exit(0); }
for (const sg of ['SIGINT', 'SIGTERM']) process.on(sg, () => { fs.writeFileSync(ENG, ORIG); process.exit(130); });
const res = []; const t0 = Date.now(); let killed = 0, invalid = 0;
try {
  for (const c of picked) {
    const src = mutate(c); fs.writeFileSync(ENG, src);
    const chk = cp.spawnSync('node', ['--check', ENG], { encoding: 'utf8' }); if (chk.status !== 0) { invalid++; res.push({ ...c, ctx: LINES[c.line - 1].trim().slice(0, 140), status: 'INVÁLIDO' }); continue; }
    let by = null;
    for (const [name, cmd, ok] of BAT) { const o = run(cmd); if (o.to) { by = name + ' (tiempo agotado: bucle infinito)'; break; } if (!ok.test(o.out)) { by = name; break; } }
    const rec = { line: c.line, idx: c.idx, len: c.len, from: c.from, to: c.to, ctx: LINES[c.line - 1].trim().slice(0, 140), status: by ? 'MATADO' : 'SUPERVIVIENTE', by };
    if (by) killed++; res.push(rec);
    console.log(`${by ? '✓' : '✗'} L${c.line} «${c.from}»→«${c.to}» ${by ? 'detectado por ' + by : 'SUPERVIVIENTE'} | ${rec.ctx.slice(0, 90)}`);
  }
} finally { fs.writeFileSync(ENG, ORIG); }
let EQ = []; try { EQ = JSON.parse(fs.readFileSync(path.join(DIR, 'oracle17_equivalentes.json'), 'utf8')); } catch (e) { }
for (const r of res) { if (r.status !== 'SUPERVIVIENTE') continue; const q = EQ.find(x => x.ctx === r.ctx.slice(0, 70) && x.from === r.from && x.to === r.to); if (q) { r.status = 'EQUIVALENTE/LÍMITE'; r.razon = q.razon; } }
const surv = res.filter(r => r.status === 'SUPERVIVIENTE'); const eqv = res.filter(r => r.status === 'EQUIVALENTE/LÍMITE'); const valid = res.length - invalid;
fs.writeFileSync(path.join(DIR, 'oracle17_resultado.json'), JSON.stringify(res, null, 1));
console.log(`Oráculo 17: ${valid} mutantes válidos (${invalid} inválidos), ${killed} detectados, ${eqv.length} equivalentes/límites documentados (oracle17_equivalentes.json), ${surv.length} supervivientes sin clasificar · puntuación de mutación ${(100 * killed / Math.max(1, valid)).toFixed(1)}% · ${((Date.now() - t0) / 60000).toFixed(1)} min`);
process.exit(surv.length ? 1 : 0);
