// ORÁCULO 18 — MECÁNICAS FORZADAS: ¿funcionan TODAS las reglas aunque la IA aprendida no las elija nunca?
// (a) cobertura forzada: partidas con pesos base y decisiones legales aleatorias (cambios de cartas del Suministro, uso de cualquier carta, recursos, acciones raras del Defensor):
//     CADA mecánica del reglamento debe llegar a jugarse (sin lista de límites);
// (b) autojuego auditado en régimen forzado (BRIEF/FORCE/FORCED de run.js): oráculos 2-6, estado e invariantes sobre esas partidas: 0 violaciones.
// Uso: node oracle18.js [partidas_cobertura=300] [partidas_auditadas=300] [semilla=1]
const cp = require('child_process'); const N1 = process.argv[2] || 300, N2 = process.argv[3] || 300, S = process.argv[4] || 1; let bad = 0;
const run = (cmd, ok, name) => { const r = cp.spawnSync('bash', ['-c', cmd], { cwd: __dirname, encoding: 'utf8', maxBuffer: 1 << 26 }); const o = r.stdout + r.stderr; const good = ok.test(o) && r.status === 0; console.log((good ? 'OK    ' : 'FALLO ') + name + ' · ' + (o.split('\n').filter(l => /Oráculo 15|violaciones distintas|SIN USO/.test(l)).join(' | ') || o.slice(-200))); if (!good) bad++; };
run(`BASEW=1 FORCED=1 node oracle15.js ${N1} ${S}`, /mecánicas distintas ejercidas, 0 caídas/, 'cobertura forzada (todas las mecánicas se juegan)');
for (const sd of [S * 1000 + 1, S * 1000 + 2]) run(`BRIEF=1 FORCE=0.6 FORCED=0.3 node run.js ${N2} 0.03 ${sd}`, /violaciones distintas: 0\b/, `autojuego auditado forzado (semilla ${sd})`);
process.exit(bad ? 1 : 0);
