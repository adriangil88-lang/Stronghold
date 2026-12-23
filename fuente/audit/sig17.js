// Firma de comportamiento del motor (para triar mutantes supervivientes): juega K partidas IA vs IA con semillas fijas y devuelve un hash de los estados/registros finales.
const crypto = require('crypto'); const A = require('./audit.js'); const { E, AI } = A;
function rngS(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const K = +process.argv[2] || 24; const h = crypto.createHash('sha1'), hl = crypto.createHash('sha1');
AI.setWeights('I', AI.BASE.I); AI.setWeights('D', AI.BASE.D); AI.setOpp(null);
for (let i = 0; i < K; i++) { AI.noise = { I: [0, 0.3, 1.2][i % 3], D: [0.3, 1.2, 0][i % 3] }; Math.random = rngS(777 + i); const g = new E.Game(9000 + i * 13); let k = 0, err = 0;
  try { while (g.prompt && g.prompt.type !== 'over' && k < 30000) { const e = g.respond(AI.respond(g.G, g.prompt)); k++; if (e && ++err > 200) break; } } catch (e) { h.update('EXC' + e.message); }
  h.update(JSON.stringify(g.G, (kk, v) => (kk === 'prompt' || kk === 'log' || kk === 'lastError') ? undefined : v)); hl.update(JSON.stringify(g.G.log)); }
console.log(h.digest('hex') + ' ' + hl.digest('hex'));
