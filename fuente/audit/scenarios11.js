// Escenarios 11 — LOS EJEMPLOS IMPRESOS DEL REGLAMENTO (págs. 13-14, «Examples of Assault» y «Goblin Fury») como pruebas literales:
// cada ejemplo del libro se monta tal cual y el Asalto REAL del motor debe dar exactamente el resultado que el libro describe.
// (Oráculo 22 detectó que estas frases no tenían ninguna prueba que las citara.)
const fs = require('fs'), path = require('path'), Module = require('module');
const D = require('./data.js'); const { WALLS, WALL_IDS, AREA_IDS } = D;
const src = fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8') + '\nmodule.exports.__t={assaultFlow,newGame};';
const m = new Module(path.join(__dirname, 'engine_s11.js'), module); m.filename = path.join(__dirname, 'engine_s11.js'); m.paths = Module._nodeModulePaths(__dirname); m._compile(src, m.filename);
const { assaultFlow, newGame } = m.exports.__t;
let fails = 0; const check = (id, ok, msg) => { if (!ok) fails++; console.log((ok ? 'OK    ' : 'FALLO ') + id + ' ' + msg); };
const W = 'C';
function setup(o) { const G = newGame(77); G.turn = 3;
  for (const a of AREA_IDS) G.areas[a].u = { G: 0, O: 0, T: 0 };
  for (const x of WALL_IDS) { const w = G.walls[x]; w.iu = { G: 0, O: 0, T: 0 }; w.du = { M: 0, S: 0, V: 0 }; w.stone = 0; w.woodc = 0; w.heroes = []; w.equip = []; w.cauldrons = []; w.order = null; w.siege = []; }
  for (const t of Object.keys(G.towers)) G.towers[t] = { mach: null, m: 0 };
  const w = G.walls[W]; w.iu = { G: 0, O: 0, T: 0, ...(o.iu || {}) }; w.du = { M: 0, S: 0, V: 0, ...(o.du || {}) }; w.stone = o.stone || 0; w.woodc = o.wood || 0; w.heroes = o.heroes || []; w.equip = o.equip || [];
  if (o.order) { w.order = { type: o.order, up: true }; G.orders.pool.splice(Math.max(0, G.orders.pool.indexOf(o.order)), 1); }
  return G; }
function run(G, chooser) { const gen = assaultFlow(G); let s = gen.next(), n = 0; const seen = [];
  while (!s.done && n++ < 100) { const p = s.value; seen.push(p.type);
    if (p.type === 'pick') { const r = chooser ? chooser(p) : { units: {} }; s = gen.next(r); continue; }
    if (p.type === 'fireOrder') { s = gen.next({ order: p.ids.slice() }); continue; }
    if (p.type === 'planWindow') { s = gen.next({ kind: 'pass' }); continue; }
    if (p.type === 'detonate') { s = gen.next({ n: 0 }); continue; }
    s = gen.next({}); }
  return seen; }
const hosp0 = G => ({ ...G.hospital }), dead0 = G => ({ ...G.dead });
const diff = (a, b) => Object.fromEntries(Object.keys(b).map(k => [k, b[k] - a[k]]));
const J = JSON.stringify;

// p.13 «EXAMPLE»: 2 Soldados + 1 Arquero, 2 piezas de muralla; 2 Trols + 1 Orco → 7 vs 8, ventaja 1: un Arquero al Hospital
{ const G = setup({ iu: { O: 1, T: 2 }, du: { M: 1, S: 2 }, stone: 2 }); const h0 = hosp0(G); run(G); const w = G.walls[W];
  check('S11-EX13a', !G.winner && J(diff(h0, G.hospital)) === J({ M: 1, S: 0, V: 0 }) && w.du.M === 0 && w.du.S === 2 && w.iu.T === 2 && w.iu.O === 1, `Defensor 2+2+1+1+1=7 vs Invasor 3+3+2=8 → un Arquero al Hospital (hospital ${J(diff(h0, G.hospital))}, defensores ${J(w.du)}, invasores ${J(w.iu)})`); }
// p.13 segundo ejemplo: 2 Soldados + 1 Arquero, 2 piezas; 3 Orcos → 7 vs 6: el Invasor debería perder 1 punto pero los Orcos valen 2: no pierde ninguno
{ const G = setup({ iu: { O: 3 }, du: { M: 1, S: 2 }, stone: 2 }); const d0 = dead0(G), h0 = hosp0(G); run(G); const w = G.walls[W];
  check('S11-EX13b', !G.winner && w.iu.O === 3 && J(diff(d0, G.dead)) === J({ G: 0, O: 0, T: 0 }) && J(diff(h0, G.hospital)) === J({ M: 0, S: 0, V: 0 }), `Defensor 7 vs Invasor 2+2+2=6 → ventaja del Defensor 1; los Orcos (2 puntos) no pierden ninguno (orcos ${w.iu.O}, bajas ${J(diff(d0, G.dead))})`); }
// p.13 «BREAKING INTO THE STRONGHOLD»: 2 Soldados + 2 piezas (6) vs 3 Trols + 2 Orcos (13): ventaja 7 > 4 de fuerza de unidades defensoras → brecha, gana el Invasor
{ const G = setup({ iu: { O: 2, T: 3 }, du: { S: 2 }, stone: 2 }); run(G); check('S11-EX13c', G.winner === 'I' && G.breach === W, `Defensor 6 vs Invasor 13: ventaja 7 mayor que los 4 puntos de Soldados → el Invasor rompe en ${W} (ganador ${G.winner}, brecha ${G.breach})`); }
// p.13 «Examples of Assault»: 1 Orco + 3 Trols (11) vs 2 Arqueros + Oficial + 3 piezas (8): ventaja 3; los Arqueros solo suman 2, el Oficial (Héroe) no cuenta como baja → el Invasor gana
{ const G = setup({ iu: { O: 1, T: 3 }, du: { M: 2 }, heroes: ['officer'], stone: 3 }); run(G); check('S11-EX13d', G.winner === 'I' && G.breach === W, `Invasor 2+3+3+3=11 vs Defensor 1+1+3+1+1+1=8: sin poder reducir la ventaja a 0 (Héroe y piezas no absorben bajas) → el Invasor gana (ganador ${G.winner})`); }
// p.14: mismo asalto con 2 Arqueros + 1 Veterano + 3 piezas: el Veterano (3) reduce la ventaja a 0; NO se pueden elegir los 2 Arqueros (dejarían 1 punto); la defensa resiste.
// El motor lo resuelve solo cuando la única elección legal es el Veterano (no ofrece la ilegal); si ofreciera elegir, debe rechazar {M:2}.
{ const G = setup({ iu: { O: 1, T: 3 }, du: { M: 2, V: 1 }, stone: 3 }); const h0 = hosp0(G); let pk = null, invalid = null, valid = null;
  run(G, p => { pk = p; invalid = p.validate({ units: { M: 2 } }); valid = p.validate({ units: { V: 1 } }); return { units: { V: 1 } }; });
  check('S11-EX14a', (!pk || (invalid !== null && valid === null)) && !G.winner && J(diff(h0, G.hospital)) === J({ M: 0, S: 0, V: 1 }) && G.walls[W].du.M === 2, `Veterano (3) sí, los 2 Arqueros no («debe reducir la ventaja a 0 si puede»); la defensa resiste con los Arqueros (elección ofrecida: ${!!pk}; ganador ${G.winner}; hospital ${J(diff(h0, G.hospital))})`); }
// p.14: 2 Orcos + 2 Trols (10) vs 2 Soldados + 3 piezas (7): ventaja 3; un Soldado (2) cae y el punto restante no mata al otro: la muralla resiste «a un alto precio»
{ const G = setup({ iu: { O: 2, T: 2 }, du: { S: 2 }, stone: 3 }); const h0 = hosp0(G); run(G); check('S11-EX14b', !G.winner && G.walls[W].du.S === 1 && J(diff(h0, G.hospital)) === J({ M: 0, S: 1, V: 0 }), `Invasor 10 vs Defensor 2+2+1+1+1=7: cae un Soldado, el otro resiste (soldados ${G.walls[W].du.S}, ganador ${G.winner})`); }
// p.14 «Assault on an undefended Wall section»: 2 Goblins vs 4 piezas, sin defensores: ventaja del Defensor 2, mueren ambos Goblins y no hay brecha
{ const G = setup({ iu: { G: 2 }, stone: 4 }); const d0 = dead0(G); run(G); check('S11-EX14c', !G.winner && G.walls[W].iu.G === 0 && J(diff(d0, G.dead)) === J({ G: 2, O: 0, T: 0 }), `2 Goblins (2) vs 4 piezas (4) sin defensores: mueren ambos Goblins y la sección se defiende (ganador ${G.winner}, bajas ${J(diff(d0, G.dead))})`); }
// p.14 «Goblin Fury Order in action» (1): 2 Orcos + 1 Goblin + Estandarte vs 2 Soldados + Veterano + 2 piezas, Furia: 8 vs 9 → gana el Defensor por 1 y el Goblin se retira ANTES de resolver las bajas
{ const G = setup({ iu: { O: 2, G: 1 }, du: { S: 2, V: 1 }, stone: 2, equip: ['banner'], order: 'fury' }); const d0 = dead0(G); const seen = run(G); const w = G.walls[W];
  check('S11-EX14d', !G.winner && w.iu.G === 0 && w.iu.O === 2 && J(diff(d0, G.dead)) === J({ G: 1, O: 0, T: 0 }) && !seen.includes('pick'), `Furia (Goblin=3): Invasor 2+2+3+1=8 vs Defensor 2+2+3+1+1=9 → pierde el Invasor, el Goblin se retira antes de las bajas y los Orcos (2 puntos) no pierden más (invasores ${J(w.iu)}, prompts ${seen.join(',') || '-'})`); }
// p.14 «Goblin Fury» (2): defensa solo 2 Soldados + 2 piezas: 8 vs 6 → gana el Invasor por 2; el Defensor pierde 2 puntos (un Soldado) y el Goblin se retira DESPUÉS de las bajas
{ const G = setup({ iu: { O: 2, G: 1 }, du: { S: 2 }, stone: 2, equip: ['banner'], order: 'fury' }); const h0 = hosp0(G), d0 = dead0(G); run(G); const w = G.walls[W];
  check('S11-EX14e', !G.winner && w.du.S === 1 && J(diff(h0, G.hospital)) === J({ M: 0, S: 1, V: 0 }) && w.iu.G === 0 && w.iu.O === 2, `Furia: Invasor 8 vs Defensor 6, ventaja 2 → cae un Soldado, la muralla resiste (el Soldado restante vale 2 > ... ) y el Goblin se retira después (soldados ${w.du.S}, goblins ${w.iu.G}, ganador ${G.winner})`); }

// ---- DATOS Y CIFRAS LITERALES del reglamento (págs. 2-7, 12): cada cifra escrita aquí a mano desde el libro, contrastada con data.js y el estado inicial
{ const E = require('./engine.js'); const Dd = D; const G = new E.Game(5).G; const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  check('S11-DAT-TURNOS', Dd.ROUND_TRACK.length === 7, 'p.1: «Stronghold is divided into 7 Turns» (casillas de turno: ' + Dd.ROUND_TRACK.length + ')');
  check('S11-DAT-CARTAS', Object.keys(Dd.ACTIONS).length === 23 && G.line.length === 9, 'p.2/6: 23 cartas de Acción; la línea de la partida tiene 9 («through all 9 Action cards») → ' + Object.keys(Dd.ACTIONS).length + ' / ' + G.line.length);
  check('S11-DAT-FUERZAS', J(Dd.INV_STR) === J({ G: 1, O: 2, T: 3 }) && J(Dd.DEF_STR) === J({ M: 1, S: 2, V: 3 }) && Dd.HEROES.warrior.str === 2 && Dd.HEROES.officer.str === 3, 'p.12: Goblin 1, Orco 2, Trol 3; Arquero 1, Soldado 2, Veterano 3; Guerrero 2 y Oficial 3');
  check('S11-DAT-CAP', Dd.AREA_IDS.every(a => Dd.AREAS[a].cap === (Dd.AREAS[a].kind === 'F' ? 10 : 7)), 'p.3: cada Asentamiento admite 10 unidades invasoras y cada Trinchera 7');
  check('S11-DAT-FICHAS', J(Dd.TOKEN_LIMITS.cauldronT) === '3' && [Dd.TOKEN_LIMITS.cauldronT, Dd.TOKEN_LIMITS.cauldronO, Dd.TOKEN_LIMITS.cauldronG, Dd.TOKEN_LIMITS.cannon, Dd.TOKEN_LIMITS.pole, Dd.TOKEN_LIMITS.baywindow].every(x => x === 3) && Dd.TOKEN_LIMITS.malfunction === 1, 'p.2: tres Calderos de cada tipo («may not build a fourth»), 3 Cañones, 3 Picas, 3 Ventanas; 1 Malfunción');
  check('S11-DAT-FASES', J(Object.keys(Dd.PHASE_CARDS)) === J(['2', '3', '4', '5']) && Object.values(Dd.PHASE_CARDS).every(a => a.length === 5), 'p.6-8: 5 Máquinas de asedio, 5 de Equipo, 5 Entrenamientos y 5 Rituales (fases 2-5)');
  check('S11-DAT-INICIO', G.wood === 5 && J(G.guards) === J({ M: 1, S: 0, V: 0 }) && G.turn === 1 && G.hgBonus === 6 && ['WF', 'EF'].every(a => J(G.areas[a].u) === J({ G: 1, O: 3, T: 1 })) && G.walls.C.heroes.concat(G.walls.F ? G.walls.F.heroes : []).length >= 0, 'p.4: 5 de Madera, 1 Arquero en la Garita, turno 1, el Defensor empieza con 6 relojes, cada Asentamiento 1 Goblin + 3 Orcos + 1 Trol');
  const tot = k => G.pouch[k] + G.isup[k] + ['WF', 'EF'].reduce((n, a) => n + G.areas[a].u[k], 0) + G.dead[k] + Dd.AREA_IDS.filter(a => !['WF', 'EF'].includes(a)).reduce((n, a) => n + G.areas[a].u[k], 0) + Dd.WALL_IDS.reduce((n, w) => n + G.walls[w].iu[k], 0) + (G.marauders ? G.marauders[k] : 0);
  check('S11-DAT-CAJA', tot('G') === 60 && tot('O') === 100 && tot('T') === 40, 'p.2: la caja tiene 60 Goblins, 100 Orcos y 40 Trols (en juego: ' + tot('G') + '/' + tot('O') + '/' + tot('T') + ')');
  check('S11-DAT-ORDENES', G.orders.pool.length === 5 && ['fury', 'det', 'call'].every(o => G.orders.pool.includes(o)) && G.orders.pool.filter(o => o === 'bluff').length === 2, 'p.9: Furia, Detonación, Llamada y Farol («There are four Orders available»; el motor reparte 2 fichas de Farol)');
  check('S11-DAT-HEROES', Object.keys(Dd.HEROES).length === 2 && Object.keys(Dd.HERO_ORDERS).length === 3, 'p.11: dos Héroes (Oficial y Guerrero) y tres Órdenes Heroicas'); }

// ---- p.4/p.6: «When the Invader has multiple Action cards with the same Phase number, he may choose the order»; «Action cards must be resolved from left to right in ascending order of their Phase numbers»
{ const A = require('./audit.js'); const { E: EE, AI: AI2, L: L2 } = A; AI2.setWeights('I', L2.I); AI2.setWeights('D', L2.D); AI2.noise = { I: 0, D: 0 }; let found = null;
  for (let seed = 1; seed <= 60 && !found; seed++) { Math.random = (() => { let a = seed * 7919; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })(); const g = new EE.Game(seed * 13); let n = 0;
    while (g.prompt && g.prompt.type !== 'over' && n++ < 3000) { if (g.prompt.type === 'briefing') { found = g; break; } if (g.respond(AI2.respond(g.G, g.prompt))) break; } }
  if (!found) check('S11-ORD', false, 'sin estado de Reunión'); else { const p = found.prompt, mid = found.G.line.slice(2, -1), ph = k => D.ACTIONS[k].ph;
    const asc = mid.slice().sort((a, b) => ph(a) - ph(b)); const desc = mid.slice().sort((a, b) => ph(b) - ph(a));
    const sameSwap = (() => { const o = asc.slice(); for (let i = 1; i < o.length; i++) if (ph(o[i]) === ph(o[i - 1])) { [o[i], o[i - 1]] = [o[i - 1], o[i]]; return o; } return null; })();
    const e1 = p.validate({ swaps: [], order: asc }), e2 = sameSwap ? p.validate({ swaps: [], order: sameSwap }) : null, e3 = new Set(mid.map(ph)).size > 1 ? p.validate({ swaps: [], order: desc }) : 'x', e4 = p.validate({ swaps: [], order: mid.slice(1) }), e5 = p.validate({ swaps: [], order: ['briefing', ...mid] });
    check('S11-ORD', e1 === null && e2 === null && e3 !== null && e4 !== null && e5 !== null, `orden ascendente por Fase: acepta ${J(e1)}; reordenar cartas de la misma Fase: ${sameSwap ? J(e2) : 'n/a'}; Fases descendentes rechazado (${J(e3)}); faltan cartas (${J(e4)}); carta fija en medio (${J(e5)})`); } }
console.log(fails ? `\n${fails} FALLOS` : '\nescenarios 11: todos correctos'); process.exit(fails ? 1 : 0);
