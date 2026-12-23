// Espectro (reglamento p.7): «Defender Units killed at the Target Wall section are placed on the Foregrounds as Invader Units of equal strength.»
// y «Those Units are killed and removed from the game (in case of the Invader)»: las bajas invasoras NUNCA vuelven; el cubo del Espectro sale de la bolsa.
const A = require('./audit.js'); const { E, D, AI, L } = A; AI.setWeights('I', L.I); AI.setWeights('D', L.D); AI.noise = { I: 0, D: 0 };
let tests = 0, bad = 0, spectres = 0;
for (let seed = 1; seed <= 150; seed++) {
  Math.random = (() => { let a = seed * 7919; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
  const g = new E.Game(seed * 31); let n = 0, armed = false, steps = 0;
  while (g.prompt && g.prompt.type !== 'over' && n++ < 6000) {
    if (!armed && g.prompt.type === 'defTurn' && g.G.hg > 0) { armed = true; const G = g.G;
      for (const k of ['G', 'O', 'T']) { const m = Math.min(8, G.pouch[k]); G.pouch[k] -= m; G.dead[k] += m; }
      G.rituals = G.rituals.filter(x => x.type !== 'specter');
      const w = D.WALL_IDS.find(x => G.walls[x].heroes.length === 0) || D.WALL_IDS[0];
      for (const k of ['M', 'S', 'V']) { G.courtyard[k] += G.walls[w].du[k]; G.walls[w].du[k] = 0; }
      const un = G.courtyard.S > 0 ? 'S' : 'M'; G.courtyard[un]--; G.walls[w].du[un]++;
      for (const k of ['G', 'O', 'T']) { G.pouch[k] += G.walls[w].iu[k]; G.walls[w].iu[k] = 0; } G.pouch[un === 'S' ? 'T' : 'O']--; G.walls[w].iu[un === 'S' ? 'T' : 'O']++;
      G.rituals.push({ type: 'specter', loc: w, target: true, revealed: false }); }
    const dead0 = armed ? { ...g.G.dead } : null, pouch0 = armed ? { ...g.G.pouch } : null, logN = g.G.log.length;
    if (g.respond(AI.respond(g.G, g.prompt))) break; steps++;
    if (armed) { for (const l of g.G.log.slice(logN)) if (/espectro/i.test(JSON.stringify(l))) spectres++;
      for (const k of ['G', 'O', 'T']) { tests++; if (g.G.dead[k] < dead0[k]) { bad++; console.log(`FALLO semilla ${seed}: bajas ${k} ${dead0[k]} → ${g.G.dead[k]} (vuelven al juego)`); } }
      for (const o of A.checkState(g.G, g.prompt)) { bad++; if (bad < 8) console.log('FALLO', o.id, o.msg); } }
  }
}
console.log(`${tests} comprobaciones, ${spectres} espectros colocados, ${bad} fallos`); process.exit(bad ? 1 : 0);
