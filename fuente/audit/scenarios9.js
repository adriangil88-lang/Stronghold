// Escenarios dirigidos del oráculo 6 (parte de Asalto): Golpe preciso, ¡Esto es Agaria!, La esperanza de Farlorn y Asalto planificado.
const A = require('./audit.js'); const { E, D, AI, L } = A; const O6 = require('./oracle6.js'); const O3 = require('./oracle3.js');
AI.setWeights('I', L.I); AI.setWeights('D', L.D); AI.noise = { I: 0, D: 0 };
const sum = o => Object.values(o).reduce((a, b) => a + b, 0); let tests = 0, bad = 0, COV_REJ = 0;
const F = (n, m) => { bad++; if (bad < 15) console.log(`FALLO ${n}: ${m}`); };
function run(seed, name, trigger, setup, maxSteps = 4000) { Math.random = (() => { let a = seed * 7919; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
  const g = new E.Game(seed * 31), out = []; O3.hook(g, out); O6.hook(g, out); let n = 0, armed = false, fin = 0;
  while (g.prompt && g.prompt.type !== 'over' && n++ < maxSteps) { const p = g.prompt, G = g.G;
    if (!armed && trigger(G, p)) { armed = true; setup(G, p, g); }
    const pre = O6.pre6(G); let r = AI.respond(G, p); if (armed && p.__r) r = p.__r;
    if (g.respond(r)) { F(name, 'respuesta rechazada ' + JSON.stringify(r).slice(0, 90)); break; } tests++;
    O6.step6(pre, p, r, G, out); O6.checkpoint(G, g.prompt, out); if (g.__o3) g.__o3.check(); if (g.__o6) g.__o6.check(); if (armed && (G.step === 'end' || G.turn > (g.__t0 || 99))) { if (++fin > 40) break; } }
  for (const o of out) F(name, o.id + ' ' + o.msg); return armed; }
const assaultStart = (G, p) => p.type === 'planWindow' && p.stage === 'preRanged';
const firstDef = (G, p) => p.type === 'defTurn' && G.hg > 0;
// --- Golpe preciso: tres Órdenes en tres murallas, con y sin Trol que pueda ser llamado
for (let v = 1; v <= 25; v++) { run(v, 'golpe', (G, p) => G.step === 'assault' || assaultStart(G, p) || (p.type === 'planWindow'), (G, p) => {
  G.objs = [{ id: 'golpe', state: 'open' }]; const ws = D.WALL_IDS.filter(w => D.WALLS[w].side === D.WALLS[D.WALL_IDS[0]].side).slice(0, 3);
  const types = ['fury', 'det', 'call'], units = [{ G: 3 }, { O: 2 }, { T: 1 }]; ws.forEach((w, i) => { const W = G.walls[w]; for (const k of ['G', 'O', 'T']) { G.pouch[k] += W.iu[k]; W.iu[k] = 0; } for (const k in units[i]) { const nn = Math.min(units[i][k], G.pouch[k], D.WALLS[w].inv.length); G.pouch[k] -= nn; W.iu[k] = nn; } W.order = { type: types[i], up: v % 3 === 0 }; });
  if (v % 2) { const a = D.AREA_IDS.find(x => D.AREAS[x].kind === 'R' && D.AREAS[x].side === D.WALLS[ws[2]].side); if (a && G.pouch.T) { G.pouch.T--; G.areas[a].u.T++; } } }); }
// --- Agaria: murallas con bajas defensoras (se fuerza que el Plan esté jugado en la muralla elegida antes del cuerpo a cuerpo)
for (let v = 1; v <= 40; v++) run(v + 100, 'agaria', (G, p) => p.type === 'planWindow' && p.stage === 'preMelee', (G, p) => {
  const w = D.WALL_IDS[v % D.WALL_IDS.length], W = G.walls[w]; for (const k of ['G', 'O', 'T']) { G.pouch[k] += W.iu[k]; W.iu[k] = 0; } const cap = D.WALLS[w].inv.length; const T = Math.min(cap, 1 + v % 3, G.pouch.T); G.pouch.T -= T; W.iu.T = T; const O = Math.min(cap - T, 1 + (v >> 1) % 2, G.pouch.O); G.pouch.O -= O; W.iu.O = O;
  G.plans = [{ id: 'agaria', used: false }, { id: 'flechas', used: false }]; p.__r = undefined; G.fx = G.fx || {}; G.fx.agaria = w; G.fx.noHospital = true; });
// --- Farlorn
for (let v = 1; v <= 30; v++) run(v + 200, 'farlorn', (G, p) => p.type === 'planWindow' && p.stage === 'preMelee', (G, p) => {
  const f = v % 2 ? 'WF' : 'EF'; const a = G.areas[f].u; const k = ['G', 'O', 'T'][v % 3]; const take = Math.min(2 + v % 2, G.pouch[k], D.AREAS[f].cap - sum(a)); G.pouch[k] -= take; a[k] += take; { const g3 = Math.min(3, G.pouch.G, D.AREAS[f].cap - sum(a)); G.pouch.G -= g3; a.G += g3; } G.courtyard.S += 2; G.courtyard.V += v % 2; G.plans = [{ id: 'farlorn', used: false }];
  p.__r = { kind: 'plan', id: 'farlorn', target: f, units: { S: 1 + (v % 2), V: v % 2 } }; });

// --- Asalto planificado: al empezar el turno 2-6 se fuerza la meta (2 murallas adyacentes llenas) y el Invasor intenta terminar pronto el movimiento extra
for (let v = 1; v <= 30; v++) { Math.random = (() => { let a = (v + 300) * 7919; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
  const g = new E.Game((v + 300) * 31), out = [], G = g.G; O3.hook(g, out); O6.hook(g, out); let tv = G.turn, armed = false, early = 0, n = 0;
  Object.defineProperty(G, 'turn', { enumerable: true, configurable: true, get: () => tv, set: val => { if (g.__o3) g.__o3.check(); if (g.__o6) g.__o6.check(); tv = val; if (val >= 2 && val <= 6 && !armed) { armed = true;
    G.objs = [{ id: 'asalto', state: 'open' }]; const ws = D.WALL_IDS.filter(w => D.WALLS[w].adj.length).slice(); const w0 = ws[v % ws.length], w1 = D.WALLS[w0].adj[0];
    for (const w of [w0, w1]) { const W = G.walls[w]; for (const k of ['G', 'O', 'T']) { G.pouch[k] += W.iu[k]; W.iu[k] = 0; } const cap = D.WALLS[w].inv.length + (W.equip.includes('ladder') ? 1 : 0); const nn = Math.min(cap, G.pouch.G); G.pouch.G -= nn; W.iu.G = nn; }
    for (const f of ['WF', 'EF']) { const a = G.areas[f].u; for (const k of ['G', 'O', 'T']) { G.pouch[k] += a[k]; a[k] = 0; } const k = v % 2 ? 'O' : 'G'; const nn = Math.min(1 + v % 4, G.pouch[k]); G.pouch[k] -= nn; a[k] = nn; } } } });
  while (g.prompt && g.prompt.type !== 'over' && n++ < 4000 && !(armed && G.turn > tv)) { const p = g.prompt, pre = O6.pre6(G); let r = AI.respond(G, p);
    if (armed && p.type === 'maneuverMove' && p.bonus && early < 2 && v % 3 !== 0) { early++; const e = g.respond({ kind: 'next' }); if (!e) { O6.step6(pre, p, { kind: 'next' }, G, out); O6.checkpoint(G, g.prompt, out); if (g.__o6) g.__o6.check(); continue; } COV_REJ = (COV_REJ || 0) + 1; }
    if (g.respond(r)) { F('asalto', 'respuesta rechazada ' + JSON.stringify(r).slice(0, 80)); break; } tests++; O6.step6(pre, p, r, G, out); O6.checkpoint(G, g.prompt, out); if (g.__o3) g.__o3.check(); if (g.__o6) g.__o6.check(); if (armed && G.turn >= 7) break; }
  for (const o of out) F('asalto', o.id + ' ' + o.msg); }
console.log(JSON.stringify(O6.COV), 'cierres anticipados rechazados:', COV_REJ); console.log(`${tests} pasos comprobados, ${bad} fallos`); process.exit(bad ? 1 : 0);
