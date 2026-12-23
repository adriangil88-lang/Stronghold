// ORÁCULO 25 — DUDAS DE INTERPRETACIÓN y PARTIDAS REALES.
// (a) Cada duda de dudas_interpretacion.json debe: citar una frase que EXISTE en el reglamento, tener pregunta para una persona, y todas sus pruebas existen y PASAN.
// (b) Registros de partidas reales: si hay ficheros en registros_reales/*.json ({seed,responses,reseeds,winner,turn}) se reproducen y se comparan; si no, lo declara (no se inventa nada).
const fs = require('fs'), path = require('path'), cp = require('child_process');
const H = __dirname; process.chdir(H);
const norm = s => s.replace(/[\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();
const rules = norm(fs.readFileSync('reglamento_v1_3.txt', 'utf8').replace(/-\n(?=[a-z])/g, ''));
const dudas = JSON.parse(fs.readFileSync('dudas_interpretacion.json', 'utf8'));
const ok = new Set(), bad = new Set(); const allIds = new Set();
for (const f of fs.readdirSync('.').filter(f => /^scenarios\d*\.js$/.test(f))) { const src = fs.readFileSync(f, 'utf8'); for (const m of src.matchAll(/check\(\s*'([A-Za-z0-9\-]+)'/g)) allIds.add(m[1]);
  const r = cp.spawnSync('node', [f], { encoding: 'utf8', timeout: 900000 }); for (const l of (r.stdout || '').split('\n')) { const m = l.match(/^(OK|FALLO)\s+(\S+)/); if (m) (m[1] === 'OK' ? ok : bad).add(m[2]); } }
function evaluar(d, ids) { const pr = []; for (const x of d) { if (!x.pregunta || x.pregunta.length < 20) pr.push(`${x.id}: falta la pregunta para una persona`); if (!x.alternativa || !x.motor) pr.push(`${x.id}: falta motor/alternativa`);
    if (!rules.includes(norm(x.frase).replace(/\.$/, ''))) pr.push(`${x.id}: la frase citada no está en el reglamento («${x.frase.slice(0, 50)}»)`);
    if (!x.estado || !/^(RESUELTA POR EL TEXTO|SIN EFECTO EN EL JUEGO|DEPENDE DEL TABLERO|ABIERTA)/.test(x.estado)) pr.push(`${x.id}: falta el estado`); if (!x.lectura_del_texto || x.lectura_del_texto.length < 40) pr.push(`${x.id}: falta la lectura del texto`);
    if (!x.pruebas || !x.pruebas.length) pr.push(`${x.id}: sin prueba`);
    for (const t of x.pruebas || []) { if (!allIds.has(t) && !ok.has(t) && !bad.has(t)) pr.push(`${x.id}: la prueba ${t} no existe`); else if (bad.has(t)) pr.push(`${x.id}: la prueba ${t} FALLA`); else if (!ok.has(t)) pr.push(`${x.id}: la prueba ${t} no se ejecutó`); } } return pr; }
let problems = evaluar(dudas, allIds);
// autoprueba: corromper y exigir detección
const mut = [['frase inexistente', d => d[0].frase = 'Esto no está en el libro de reglas.'], ['prueba inexistente', d => d[1].pruebas = ['S13-NOEXISTE']], ['sin pregunta', d => d[2].pregunta = ''], ['sin pruebas', d => d[3].pruebas = []]];
const mres = mut.map(([n, f]) => { const c = JSON.parse(JSON.stringify(dudas)); f(c); return [n, evaluar(c, allIds).length > 0]; });
const bad2 = new Set(bad); bad2.add(dudas[0].pruebas[0]); const save = new Set(bad); bad.add(dudas[0].pruebas[0]); mres.push(['prueba que falla', evaluar(dudas, allIds).length > 0]); bad.delete(dudas[0].pruebas[0]);
// partidas reales
let reales = 'NO HAY REGISTROS DE PARTIDAS REALES (carpeta registros_reales/ ausente o vacía): ninguna partida real se ha reproducido ni comparado; no se inventa ninguna.';
const dir = path.join(H, 'registros_reales'); let rp = [];
if (fs.existsSync(dir) && fs.readdirSync(dir).some(f => f.endsWith('.json'))) { const A = require('./audit.js'); const { E } = A; const fl = fs.readdirSync(dir).filter(f => f.endsWith('.json')); let okc = 0;
  for (const f of fl) { const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); try { const g = E.Game.replay(j.seed, j.responses, j.reseeds || []); const w = g.G.winner, t = g.G.turn; if ((j.winner === undefined || j.winner === w) && (j.turn === undefined || j.turn === t) && !(g.prompt && g.prompt.type === 'rejected')) okc++; else rp.push(`${f}: ganador ${w} turno ${t} ≠ registro ${j.winner}/${j.turn}`); } catch (e) { rp.push(`${f}: ${e.message}`); } }
  reales = `${okc}/${fl.length} registros reales reproducidos y coincidentes`; }
console.log(`ORÁCULO 25 — ${dudas.length} dudas de interpretación registradas; pruebas verificadas: ${[...new Set(dudas.flatMap(d => d.pruebas))].length}`);
for (const d of dudas) console.log(`  ${d.id} [${d.estado}] (p.${d.pagina}) ${d.pruebas.join(',')} — ${d.pregunta}`);
const cnt = {}; for (const d of dudas) cnt[d.estado.split(' (')[0]] = (cnt[d.estado.split(' (')[0]] || 0) + 1; console.log('  Resumen por estado:', JSON.stringify(cnt));
console.log('Autoprueba:', mres.map(([n, d]) => `${n}: ${d ? 'detectado' : 'NO DETECTADO'}`).join(', '));
console.log('Partidas reales:', reales); for (const p of rp) problems.push(p);
for (const p of problems) console.log('  ✗', p);
console.log('LÍMITES: (1) tras releer el texto, las dudas marcadas ABIERTAS (texto silencioso) y DEPENDE DEL TABLERO siguen resueltas por la filosofía de diseño o por consenso de foros, NO por el diseñador: solo las contesta una persona con el tablero o el diseñador; las RESUELTAS POR EL TEXTO se derivan de frases literales (campo lectura_del_texto); (2) cada prueba solo fija el comportamiento actual del motor, no demuestra que sea el correcto; (3) puede haber ambigüedades que no se han detectado (el oráculo solo conoce las registradas); (4) sin registros reales no hay validación contra partidas de verdad.');
const fail = problems.length || mres.some(([, d]) => !d);
console.log('RESULTADO:', fail ? 'FALLO' : 'CORRECTO'); process.exit(fail ? 1 : 0);
