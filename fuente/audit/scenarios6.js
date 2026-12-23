// Fuzzer de ESTADOS para el oráculo 5: desde posiciones reales de la partida, reordena al azar héroes, unidades, Torres, Cuarteles, Garita, Patio,
// Escaleras, Vendavales revelados, relojes y marcas de Órdenes Heroicas usadas, y barre todas las respuestas del Defensor comparando motor y árbitro.
const A = require('./audit.js'); const { E, D, AI, L } = A; const O5 = require('./oracle5.js');
AI.setWeights('I', L.I); AI.setWeights('D', L.D); AI.noise = { I: 0, D: 0 };
let R = 7; const rnd = () => { R = (R * 1664525 + 1013904223) >>> 0; return R / 4294967296; }; const pick = a => a[Math.floor(rnd() * a.length)];
const WIDS = Object.keys(D.WALLS), TIDS = Object.keys(D.TOWERS); let G_; let states = 0, checks = 0, bad = 0, effN = 0;
function scramble(G) {
  for (const w of WIDS) { G.walls[w].heroes = []; G.walls[w].dladder = rnd() < 0.3; const cap = D.WALLS[w].def.length + (G.walls[w].dladder ? 1 : 0); G.walls[w].du = { M: 0, S: 0, V: 0 }; for (let i = 0; i < cap; i++) if (rnd() < 0.55) G.walls[w].du[pick(['M', 'S', 'V'])]++; }
  G.heroCourt = []; for (const h of Object.keys(D.HEROES)) { if (rnd() < 0.3) G.heroCourt.push(h); else { const free = WIDS.filter(w => !G.walls[w].heroes.length); G.walls[pick(free)].heroes.push(h); } }
  for (const t of TIDS) G.towers[t].m = pick([0, 1, 2]);
  G.courtyard = { M: Math.floor(rnd() * 3), S: Math.floor(rnd() * 3), V: Math.floor(rnd() * 3) };
  G.barracks = { M: Math.floor(rnd() * 4), S: Math.floor(rnd() * 3), V: Math.floor(rnd() * 3) }; G.guards = { M: pick([0, 1]), S: 0, V: 0 };
  G.hg = pick([0, 1, 1, 2, 3]); G.heroUsed = {}; G.orderUsed = {}; G.ordersRemoved = {}; G.heroGone = {};
  for (const h of Object.keys(D.HEROES)) if (rnd() < 0.3) G.heroUsed[h] = true; for (const o of Object.keys(D.HERO_ORDERS)) { if (rnd() < 0.25) G.orderUsed[o] = true; if (rnd() < 0.1) G.ordersRemoved[o] = true; }
  G.rituals = G.rituals.filter(x => x.type !== 'gale'); for (const w of WIDS) if (rnd() < 0.2) G.rituals.push({ type: 'gale', loc: w, target: rnd() < 0.7, revealed: rnd() < 0.8 });
  G.bunits = G.bunits || {}; for (const b of ['forge', 'workshop', 'scouts', 'cathedral']) G.bunits[b] = { M: rnd() < 0.2 ? 1 : 0, S: rnd() < 0.2 ? 1 : 0, V: 0 };
}
for (let seed = 1; seed <= 60; seed++) {
  Math.random = (() => { let a = seed * 104729; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
  const g = new E.Game(seed * 13); let n = 0, k = 0;
  while (g.prompt && g.prompt.type !== 'over' && n++ < 3000 && k < 12) {
    if (g.prompt.type === 'defTurn' && rnd() < 0.25) { const G0 = JSON.parse(JSON.stringify(g.G)); scramble(g.G); const out = []; O5.sweep(g.G, E.defenderValidate, out, `estado ${seed}.${k}`); states++; checks += out.cnt || 0; for (const o of out.slice(0, 3)) { bad++; console.log(`FALLO [${o.id}] ${o.msg}`); } k++; Object.assign(g.G, G0); }
    if (g.prompt.type === 'defTurn' && rnd() < 0.35) { // efectos reales de mover/canjear con Vendaval oculto/revelado
      scramble(g.G); const locs = [...WIDS, ...TIDS, 'courtyard', 'barracks', 'guards']; let tries = 0;
      const gw = pick(WIDS); if (rnd() < 0.7) { G_ = g.G; G_.rituals = G_.rituals.filter(x => !(x.type === 'gale' && x.loc === gw)); G_.rituals.push({ type: 'gale', loc: gw, target: rnd() < 0.8, revealed: false }); G_.hg = pick([1, 1, 2]); }
      while (tries++ < 40) { const f0 = rnd() < 0.5 ? gw : pick(locs), t0 = f0 === gw ? pick(locs) : (rnd() < 0.5 ? gw : pick(locs)); const r = rnd() < 0.5 ? { kind: 'move', from: f0, to: t0, unit: pick(['M', 'S', 'V']) } : { kind: 'swap', from: f0, to: t0, unit: pick(['M', 'S', 'V']), unit2: pick(['M', 'S', 'V']) };
        let v = null; try { v = O5.legal(g.G, r, 'defTurn'); } catch (e) {} if (v !== true) continue;
        const pre = O5.pre5(g.G, r); const err = g.respond(r); effN++; if (err) { bad++; console.log('FALLO rechaza legal', JSON.stringify(r), err); break; }
        const o = []; O5.post5(pre, g.G, r, o); for (const x of o) { bad++; if (bad < 8) console.log('FALLO', x.id, x.msg); } break; } }
    if (g.respond(AI.respond(g.G, g.prompt))) break;
  }
}
console.log(`${effN} efectos reales comprobados; ${states} estados aleatorios, ${checks} respuestas comparadas, ${bad} fallos`); process.exit(bad ? 1 : 0);
