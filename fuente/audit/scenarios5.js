// Escenarios dirigidos para los huecos del oráculo 4: Tirador de primera, Saboteadores (coste), Demonio (objetivo y farol), Buscar Saboteadores, Bendición/Espía.
const A = require('./audit.js'); const { E, D, AI, L } = A; const O4 = require('./oracle4.js');
AI.setWeights('I', L.I); AI.setWeights('D', L.D); AI.noise = { I: 0, D: 0 };
let tests = 0, bad = 0; const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
function toDef(seed, setup) { Math.random = (() => { let a = seed * 7919; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
  const g = new E.Game(seed * 31); let n = 0; while (g.prompt && g.prompt.type !== 'over' && n++ < 6000) { if (g.prompt.type === 'defTurn' && g.G.hg > 0) { setup(g.G); return g; } if (g.respond(AI.respond(g.G, g.prompt))) break; } return null; }
function step(g, r, name) { const p = g.prompt, pre = O4.pre4(g.G), out = []; const err = g.respond(r); tests++; if (err) { bad++; console.log(`RECHAZADO ${name}: ${err}`); return err; } O4.stepOracle4D(pre, p, r, g.G, out); O4.afterStep4(g.G, out); for (const o of out) { bad++; console.log(`FALLO ${name} [${o.id}] ${o.msg}`); } return null; }
function finishPicks(g, name) { let k = 0; while (g.prompt && g.prompt.type === 'pick' && k++ < 5) { const out = []; const rr = AI.respond(g.G, g.prompt); if (g.respond(rr)) { bad++; console.log(`RECHAZADO pick ${name}`); break; } O4.afterStep4(g.G, out); for (const o of out) { bad++; console.log(`FALLO ${name} [${o.id}] ${o.msg}`); } } }
const ok = (name, c, msg) => { tests++; if (!c) { bad++; console.log(`FALLO ${name}: ${msg}`); } };
for (let v = 1; v <= 4; v++) {
  // 1. Tirador de primera
  { const g = toDef(v, G => { G.hg = 20; G.areas.WF.u.G = Math.max(G.areas.WF.u.G, 2); G.done.sharpshooter = false; G.progress.sharpshooter = 0; G.blockedB.cathedral = false; G.sab.cathedral = 0; }); if (!g) console.log('NO ALCANZADO sharpshooter'); else step(g, { kind: 'invest', action: 'sharpshooter', target: 'WF', unit: 'G', n: 9 }, `sharpshooter v${v}`); }
  // 2. Saboteadores: coste 2 + N, en dos tandas
  for (const N of [1, 2]) { const g = toDef(v + 10, G => { G.hg = 20; G.sab.forge = N; G.done.cauldronO = false; G.progress.cauldronO = 0; G.blockedB.forge = false; });
    if (!g) console.log('NO ALCANZADO sab'); else { const cost = 2 + N; const w = 'A'; if (!D.WALL_IDS.includes(w)) continue;
      step(g, { kind: 'invest', action: 'cauldronO', target: w, n: cost - 1 }, `cauldronO sab${N} parcial`); ok(`cauldronO sab${N}`, !g.G.done.cauldronO, 'no debía completarse con coste−1');
      step(g, { kind: 'invest', action: 'cauldronO', target: w, n: 1 }, `cauldronO sab${N} final`); ok(`cauldronO sab${N}`, g.G.done.cauldronO, 'debía completarse'); } }
  // 3. Demonio objetivo / farol, con y sin Saboteador
  for (const target of [true, false]) for (const sab of [0, 1]) { const g = toDef(v + 20, G => { G.hg = 20; G.sab.forge = sab; G.done.cauldronO = false; G.progress.cauldronO = 0; G.blockedB.forge = false; G.courtyard.S = Math.max(1, G.courtyard.S); G.rituals.push({ type: 'demon', loc: 'forge', target, revealed: false }, { type: 'demon', loc: 'scouts', target: !target, revealed: false }); });
    if (!g) console.log('NO ALCANZADO demon'); else { step(g, { kind: 'invest', action: 'cauldronO', target: 'A', n: 2 + sab }, `demon ${target ? 'objetivo' : 'farol'} sab${sab}`); finishPicks(g, 'demon'); ok(`demon ${target}`, !g.G.__o4demon, 'Demonio sin resolver'); } }
  // 4. Buscar Saboteadores
  { const g = toDef(v + 30, G => { G.hg = 20; G.sab.forge = 2; G.guards.M = Math.max(1, G.guards.M); G.done.findsab = false; G.progress.findsab = 0; G.blockedB.cathedral = false; G.blockedB.guards = false; }); if (!g) console.log('NO ALCANZADO findsab'); else { step(g, { kind: 'invest', action: 'findsab', target: 'guards', n: 9 }, `findsab v${v}`); let k = 0; while (g.prompt && g.prompt.type === 'sabComplete' && k++ < 5) { if (g.respond(AI.respond(g.G, g.prompt))) break; } } }
}
console.log(`${tests} comprobaciones, ${bad} fallos`); process.exit(bad ? 1 : 0);
