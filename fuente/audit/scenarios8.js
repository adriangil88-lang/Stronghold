// Escenarios dirigidos del oráculo 6: los 8 Objetivos de efecto inmediato/estado y los 9 Planes de Defensa comprobables en un turno de Defensor.
const A = require('./audit.js'); const { E, D, AI, L } = A; const O6 = require('./oracle6.js');
AI.setWeights('I', L.I); AI.setWeights('D', L.D); AI.noise = { I: 0, D: 0 };
const sum = o => Object.values(o).reduce((a, b) => a + b, 0); let tests = 0, bad = 0, cov = {};
const F = (n, m) => { bad++; console.log(`FALLO ${n}: ${m}`); };
function reach(seed, type, setup) { Math.random = (() => { let a = seed * 7919; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
  const g = new E.Game(seed * 31); let n = 0; while (g.prompt && g.prompt.type !== 'over' && n++ < 6000) { if (g.prompt.type === type && (type !== 'defTurn' || g.G.hg > 0) && (type !== 'card' || g.G.cardIdx >= 2)) { setup(g.G); return g; } if (g.respond(AI.respond(g.G, g.prompt))) break; } return null; }
function play(g, name, k = 6) { const out = []; let n = 0; while (g.prompt && g.prompt.type !== 'over' && n++ < k) { const p = g.prompt, pre = O6.pre6(g.G), r = AI.respond(g.G, p); if (g.respond(r)) { F(name, 'respuesta rechazada ' + JSON.stringify(r).slice(0, 80)); break; } O6.step6(pre, p, r, g.G, out); O6.checkpoint(g.G, g.prompt, out); } for (const o of out) F(name, o.id + ' ' + o.msg); return out; }
// ---- Objetivos: se fuerza la meta y se exige que el motor conceda el objetivo en el siguiente punto de control
const goalSetup = {
  horda: G => { for (const a of D.AREA_IDS) if (!G.areas[a].u.O) { const k = ['G', 'T'].find(x => G.areas[a].u[x] > 0); if (k) { G.areas[a].u[k]--; G.pouch[k]++; } if (G.pouch.O > 0) { G.pouch.O--; G.areas[a].u.O++; } } },
  trolls: G => { const w = D.WALL_IDS[0]; for (const k of ['G', 'O', 'T']) { G.pouch[k] += G.walls[w].iu[k]; G.walls[w].iu[k] = 0; } const n = Math.min(4, G.pouch.T, D.WALLS[w].inv.length); G.pouch.T -= n; G.walls[w].iu.T = n; return n === 4; },
  epico: G => { let c = 0; for (const w of D.WALL_IDS) { if (sum(G.walls[w].iu) === 0 && G.pouch.G > 0 && c < 6) { G.pouch.G--; G.walls[w].iu.G = 1; } c += sum(G.walls[w].iu) > 0 ? 1 : 0; } return c >= 6; },
  orco: G => { let c = 0; for (const w of D.WALL_IDS) { if (c >= 2) break; for (const k of ['G', 'O', 'T']) { G.pouch[k] += G.walls[w].iu[k]; G.walls[w].iu[k] = 0; } const cap = D.WALLS[w].inv.length + (G.walls[w].equip.includes('ladder') ? 1 : 0); if (G.pouch.O >= cap) { G.pouch.O -= cap; G.walls[w].iu.O = cap; c++; } } return c >= 2; },
  brujos: G => { G.ritualsDone = { bloodstones: true, demon: true, gale: true }; return true; },
  sangre: G => { G.goblinsRitual = 5; return true; },
};
for (const id of Object.keys(goalSetup)) for (let v = 1; v <= 6; v++) { let ready = true;
  const g = reach(v * 3 + 100, 'card', G => { G.objs = [{ id, state: 'open' }]; ready = goalSetup[id](G) !== false; }); tests++;
  if (!g) { console.log('NO ALCANZADO obj ' + id); continue; } if (!ready) continue;
  const out = play(g, `objetivo ${id}`, 3); const o = g.G.objs[0]; cov['obj:' + id] = (cov['obj:' + id] || 0) + (o.state !== 'open' ? 1 : 0);
  if (o.state === 'open') F(`objetivo ${id}`, 'meta cumplida y el objetivo sigue abierto tras 3 pasos'); }
// ---- Planes
const planSetup = { marmol: G => { const w = D.WALL_IDS.find(x => G.walls[x].stone + G.walls[x].woodc < 2) || D.WALL_IDS[0]; G.walls[w].stone = 0; G.walls[w].woodc = 0; G.comps = Math.max(G.comps, 3); return { id: 'marmol', target: w }; },
  muebles: G => ({ id: 'muebles' }), prisioneros: G => { G.dsup.V = Math.max(1, G.dsup.V); G.dsup.S = Math.max(1, G.dsup.S); return { id: 'prisioneros' }; }, negociaciones: G => ({ id: 'negociaciones' }),
  reasignaciones: G => { const ks = Object.keys(G.progress).filter(k => !G.done[k]); const k = (ks[0]) || 'cannon'; G.progress[k] = 2; G.done[k] = false; return { id: 'reasignaciones', actions: [k] }; },
  agaria: G => ({ id: 'agaria', target: D.WALL_IDS[0] }), flechas: G => ({ id: 'flechas' }), disparad: G => ({ id: 'disparad' }),
  sudor: G => { const w = D.WALL_IDS.find(x => G.walls[x].heroes.length); return w ? { id: 'sudor', target: w } : null; } };
for (const id of Object.keys(planSetup)) for (let v = 1; v <= 5; v++) { let resp = null;
  const g = reach(v * 5 + 200, 'defTurn', G => { G.plans = [{ id, used: false }, { id: 'farlorn', used: false }]; G.blockedB.cathedral = false; resp = planSetup[id](G); }); tests++;
  if (!g || !resp) { console.log('NO ALCANZADO plan ' + id); continue; } const p = g.prompt, pre = O6.pre6(g.G), out = []; const r = { kind: 'plan', ...resp };
  const err = g.respond(r); if (err) { F(`plan ${id}`, 'rechazado: ' + err); continue; } O6.step6(pre, p, r, g.G, out); cov['plan:' + id] = (cov['plan:' + id] || 0) + 1; for (const o of out) F(`plan ${id}`, o.id + ' ' + o.msg); }
console.log(JSON.stringify(cov)); console.log(`${tests} escenarios, ${bad} fallos`); process.exit(bad ? 1 : 0);
