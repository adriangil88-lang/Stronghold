// Escenarios dirigidos para el oráculo 4: fuerza CADA carta de Invasión (Fases 2-5) en la 1.ª posición de la línea y la juega con todos los pagos y objetivos posibles.
const A = require('./audit.js'); const { E, D, AI, L } = A; const O4 = require('./oracle4.js');
AI.setWeights('I', L.I); AI.setWeights('D', L.D); AI.noise = { I: 0, D: 0 };
let tests = 0, bad = 0;
for (const key of Object.keys(D.ACTIONS).filter(k => D.ACTIONS[k].ph >= 2 && D.ACTIONS[k].ph <= 5)) {
  for (const variant of [0, 1, 2]) {
    Math.random = (() => { let a = 12345 + variant; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
    const g = new E.Game(1000 + variant); let n = 0, done = false;
    const prep = () => { const G = g.G; const i = G.line.findIndex(k => D.ACTIONS[k].ph >= 2 && D.ACTIONS[k].ph <= 5); if (i >= 0 && G.line[i] !== key) { const j = G.line.indexOf(key); if (j >= 0) [G.line[i], G.line[j]] = [G.line[j], G.line[i]]; else G.line[i] = key; } G.isup = { G: 30, O: 30, T: 30 }; G.wood = 20; if (key === 'artilleryman' || key === 'bloodstones') { if (!Object.keys(G.machines).length) { G.machines.mx = { id: 'mx', type: 'ballista', loc: 'R1', deck: ['H', 'H', 'M', 'M', 'M', 'M'] }; G.areas.R1.mach.push('mx'); } } };
    while (g.prompt && g.prompt.type !== 'over' && n++ < 4000 && !done) {
      const p = g.prompt;
      if (p.type === 'resources' || p.type === 'briefing') prep();
      if (p.type === 'card' && p.card === key) {
        const targets = Array.isArray(p.targets) ? p.targets : [];
        if (!targets.length) { console.log(`SIN OBJETIVO ${key} (variante ${variant})`); done = true; break; }
        const t = targets[(variant * 3) % targets.length]; const pay = Math.min(variant, p.payOpts.length - 1);
        const r = { use: true, pay, target: key === 'trainer' ? [t] : t }; if (D.ACTIONS[key].ritual) r.bluffs = variant === 2 ? targets.filter(x => x !== t).slice(0, 2) : [];
        const pre = O4.pre4(g.G); const out = []; const err = g.respond(r); tests++;
        if (err) { console.log(`RECHAZADO ${key}: ${err}`); bad++; } else { O4.stepOracle4(pre, p, r, g.G, out); for (const o of out) { bad++; console.log(`FALLO ${key} v${variant} [${o.id}] ${o.msg}`); } }
        done = true; break; }
      if (g.respond(AI.respond(g.G, g.prompt))) break;
    }
    if (!done) console.log(`NO ALCANZADO ${key} v${variant}`);
  }
}
console.log(`${tests} cartas jugadas, ${bad} fallos`);
process.exit(bad ? 1 : 0);
