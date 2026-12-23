// Escenarios dirigidos: situaciones construidas a mano cuyo resultado esperado sale del TEXTO del reglamento (no del motor).
// node audit/scenarios.js   → imprime OK/FALLO por regla
const A = require('./audit.js'); const { E, D, AI, L, tot } = A;
AI.setWeights('I', L.I); AI.setWeights('D', L.D); AI.noise = { I: 0.3, D: 0.3 };
let fails = 0; const res = [];
const check = (id, ok, msg) => { res.push({ id, ok, msg }); if (!ok) fails++; console.log((ok ? 'OK    ' : 'FALLO ') + id + ' ' + msg); };
// Avanza partidas con la IA hasta que pred(game) sea cierto; devuelve la partida o null
function drive(pred, maxSeeds = 80) {
  for (let seed = 1; seed <= maxSeeds; seed++) {
    Math.random = (() => { let a = seed * 7919; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
    const g = new E.Game(seed * 31); let n = 0;
    while (g.prompt && g.prompt.type !== 'over' && n++ < 6000) { if (pred(g)) return g; if (g.respond(AI.respond(g.G, g.prompt))) break; }
  }
  return null;
}
const clone = o => JSON.parse(JSON.stringify(o));

// ---- R-MAN-FG: «Units may only move to a location if there is a space available»; las máquinas tienen sus propios espacios (p.3)
{ const g = drive(x => x.prompt.type === 'maneuverMove' && x.prompt.step === 2);
  if (!g) check('R-MAN-FG', false, 'no se alcanzó el paso');
  else { const G = g.G; for (const id of ['t1', 't2']) G.machines[id] = { type: 'trebuchet', loc: 'WF', deck: ['H', 'M', 'M', 'M', 'M', 'M'] };
    G.areas.WF.mach = ['t1', 't2']; G.areas.WF.u.G = Math.max(G.areas.WF.u.G, 1);
    check('R-MAN-FG', !g.respond({ kind: 'move', from: 'WF', to: 'R1', units: { G: 1 } }), 'un Asentamiento con sus 2 espacios de máquina llenos puede enviar unidades'); } }

// ---- R-VOLLEY: «The total Strength of the Volley … determines the total Strength of the Invader Units killed» (hay que quitar toda la Fuerza posible)
{ let ok = null, msg = '';
  const g = drive(x => { const p = x.prompt; return p.type === 'volley' && p.sources.some(s => s.n >= 2); });
  if (!g) check('R-VOLLEY', false, 'no se alcanzó una descarga de 2 Arqueros');
  else { const p = g.prompt, s = p.sources.find(q => q.n >= 2), rp = s.opts[0]; const G = g.G;
    if (G.areas[rp].mach.some(id => G.machines[id].type === 'mantelet')) G.areas[rp].mach = [];
    G.areas[rp].u = { G: 2, O: 1, T: 0 }; // 2 Goblins u 1 Orco = Fuerza 2; no se puede dejar Fuerza sin quitar
    const assign = {}; for (const q of p.sources) assign[q.id] = null; assign[s.id] = { [rp]: 2 };
    const e1 = g.respond({ assign }); ok = !e1 && g.prompt.type === 'pick' && g.prompt.rule.must;
    if (ok) { const bad = g.respond({ units: { G: 1 } }); const bad0 = g.respond({ units: {} }); const good = g.respond({ units: { O: 1 } });
      check('R-VOLLEY', !!bad && !!bad0 && !good, `descarga Fuerza 2 contra 2 Goblins + 1 Orco: rechaza quitar 1 Goblin («${bad}») y 0 unidades; acepta 1 Orco`); }
    else check('R-VOLLEY', false, 'no apareció la elección de bajas (' + (e1 || g.prompt.type) + ')'); } }

// ---- R-H2: Orden Heroica «Mueve cualquier Unidad a cualquier Edificio (excepto Garita y Cuarteles) y gana 1 Reloj para ese Edificio»
{ const g = drive(x => x.prompt.type === 'defTurn' && x.G.hg >= 1 && !x.G.heroUsed.officer && !x.G.ordersRemoved.h2 && !x.G.orderUsed.h2 && (tot(x.G.courtyard) > 0));
  if (!g) check('R-H2', false, 'no se alcanzó una fase del Defensor adecuada');
  else { const G = g.G; const u = ['V', 'S', 'M'].find(k => G.courtyard[k] > 0); const before = clone(G);
    const act = 'wall'; const e = g.respond({ kind: 'hero', hero: 'officer', order: 'h2', from: 'courtyard', unit: u, action: act, target: 'A', unit2: u });
    const prog = (G.progress.wall || 0);
    check('R-H2', !e && G.bunits.workshop[u] === (before.bunits.workshop[u] || 0) + 1 && G.courtyard[u] === before.courtyard[u] - 1 && prog === (before.progress.wall || 0) + 1 || (!e && G.done.wall),
      `la unidad va al Edificio (Taller) y no al Patio, y el Taller recibe 1 reloj (${e || 'sin error'})`);
    // y desde el edificio puede salir a cualquier espacio por 1 reloj
    G.hg = Math.max(G.hg, 1); const to = 'courtyard'; const e2 = g.respond({ kind: 'move', from: 'workshop', to, unit: u });
    check('R-H2-OUT', !e2, 'una unidad de un Edificio puede salir a cualquier espacio (' + (e2 || 'ok') + ')'); } }

// ---- R-NOMOVE-IN: «The Defender cannot move Units to the Forge, the Workshop, the Scouts, the Hospital or the Cathedral»
{ const g = drive(x => x.prompt.type === 'defTurn' && x.G.hg >= 1 && tot(x.G.courtyard) > 0);
  if (!g) check('R-NOMOVE-IN', false, 'sin estado');
  else { const G = g.G, u = ['V', 'S', 'M'].find(k => G.courtyard[k] > 0); let all = true;
    for (const b of ['forge', 'workshop', 'scouts', 'hospital', 'cathedral']) all = all && !!g.respond({ kind: 'move', from: 'courtyard', to: b, unit: u });
    check('R-NOMOVE-IN', all, 'movimientos al Taller/Forja/Exploradores/Hospital/Catedral rechazados'); } }

// ---- R-TRAP: «Goblin – Kill all goblins; Troll – Kill 1 troll» (p.11) y FAQ: las unidades que caerán en la trampa no necesitan sitio en el destino
for (const [type, units, deadG, deadT, arriveG, arriveT] of [['G', { G: 3, T: 1 }, 3, 0, 0, 1], ['T', { G: 2, T: 2 }, 0, 1, 2, 1]]) {
  const g = drive(x => x.prompt.type === 'maneuverMove' && x.prompt.step === 2);
  if (!g) { check('R-TRAP-' + type, false, 'sin estado'); continue; }
  const G = g.G; G.areas.WF.u = { G: 3, O: 0, T: 2 }; G.areas.R1.u = { G: 0, O: 0, T: 0 }; G.paths.P1.trap = { type, rev: false }; G.areas.R1.mach = [];
  const d0 = { ...G.dead }; const kk = Math.max(G.man.moved.WF || 0, 0); G.man.moved = {}; G.man.fresh = {};
  const e = g.respond({ kind: 'move', from: 'WF', to: 'R1', units });
  check('R-TRAP-' + type, !e && G.dead.G - d0.G === deadG && G.dead.T - d0.T === deadT && G.areas.R1.u.G === arriveG && G.areas.R1.u.T === arriveT, `trampa de ${type === 'G' ? 'Goblins' : 'Trols'} con ${JSON.stringify(units)}: mueren G${G.dead.G - d0.G}/T${G.dead.T - d0.T}, llegan G${G.areas.R1.u.G}/T${G.areas.R1.u.T} (${e || 'ok'})`); }

// ---- R-QM: «During Maneuvers one Unit may ignore this Rampart and proceed directly to the Walls» (también desde la Trinchera anterior)
{ const g = drive(x => x.prompt.type === 'maneuverMove' && x.prompt.step === 1);
  if (!g) check('R-QM', false, 'sin estado');
  else { const G = g.G; G.man.moved = {}; G.man.fresh = {}; G.man.qmUsed = {}; G.areas.R6.u = { G: 0, O: 4, T: 0 }; G.areas.R7.u = { G: 0, O: 7, T: 0 }; G.areas.R7.train = ['quartermaster']; G.walls.H.iu = { G: 0, O: 0, T: 0 }; G.walls.I.iu = { G: 0, O: 0, T: 0 };
    const two = g.respond({ kind: 'move', from: 'R6', to: 'H', units: { O: 2 } }); const one = g.respond({ kind: 'move', from: 'R6', to: 'H', units: { O: 1 } }); const again = g.respond({ kind: 'move', from: 'R6', to: 'I', units: { O: 1 } });
    check('R-QM', !!two && !one && !!again && G.walls.H.iu.O === 1 && G.areas.R7.u.O === 7, `un Intendente en la Trinchera 7: 2 unidades rechazadas («${two}»), 1 unidad pasa de la Trinchera 6 a la muralla H sin ocupar sitio, la segunda se rechaza («${again}»)`); } }

// ---- R-AGARIA: «Mata un número de unidades invasoras igual a 3x la fuerza total de tus unidades muertas allí»
{ let used = 0, okAll = true, seeds = 0;
  for (let seed = 1; seed <= 150 && used < 3; seed++) { Math.random = (() => { let a = seed * 104729; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
    const g = new E.Game(seed * 17); const out = []; require('./oracle2.js').hookAssault(g, out); let n = 0, set = false;
    while (g.prompt && g.prompt.type !== 'over' && n++ < 6000) { const G = g.G; if (!set && G.plans && G.plans.length) { G.plans = [{ id: 'agaria', used: false }, { id: 'flechas', used: false }]; set = true; }
      // el Defensor juega Agaria sobre la muralla con más invasores en cuanto haya ventana previa al cuerpo a cuerpo
      if (g.prompt.type === 'planWindow' && g.prompt.stage === 'preMelee' && G.plans.some(q => q.id === 'agaria' && !q.used)) { const w = 'C'; const cfg = [{ iu: { G: 4, O: 2, T: 0 }, du: { M: 1, S: 0, V: 2 } }, { iu: { G: 3, O: 3, T: 1 }, du: { M: 0, S: 0, V: 3 } }][used % 2]; // 1) pierde 1 Arquero (fuerza 1) → mata 3 de 6; 2) pierde 1 Veterano (3) → mata 9 ≥ 7: todos
        const W = G.walls[w]; W.iu = { ...cfg.iu }; W.du = { ...cfg.du }; W.stone = 0; W.woodc = 0; W.heroes = []; W.equip = []; W.cauldrons = []; W.siege = []; G.glare = null; G.towers.T2.mach = null; G.towers.T3.mach = null; G.towers.T2.m = 0; G.towers.T3.m = 0; G.order = null; W.order = null;
        for (const o of D.WALL_IDS) if (o !== w) { G.walls[o].iu = { G: 0, O: 0, T: 0 }; }
        if (!g.respond({ kind: 'plan', id: 'agaria', target: w })) { used++; } continue; }
      if (g.respond(AI.respond(G, g.prompt))) break; }
    const ag = g.G.log.filter(e => /Esto es Agaria! Los defensores/.test(e.txt || '')).length; if (out.some(o => o.id === 'O-AGARIA')) okAll = false; seeds += ag; }
  check('R-AGARIA', used > 1 && okAll && seeds > 0, `Agaria jugado ${used} veces (${seeds} con bajas defensoras): mata exactamente min(3×fuerza caída, unidades presentes) unidades`); }

// ---- R-MANTELET: «Marksmen attacks have no effect at this Rampart»
{ const g = drive(x => x.prompt.type === 'volley');
  if (!g) check('R-MANTELET', false, 'sin estado');
  else { const G = g.G, p = g.prompt, s = p.sources[0], rp = s.opts[0]; G.machines.mz = { type: 'mantelet', loc: rp }; G.areas[rp].mach = ['mz']; G.areas[rp].u = { G: 3, O: 1, T: 0 }; const before = clone(G.areas[rp].u);
    const assign = {}; for (const q of p.sources) assign[q.id] = null; assign[s.id] = rp; const e = g.respond({ assign });
    check('R-MANTELET', !e && JSON.stringify(G.areas[rp].u) === JSON.stringify(before) && !(g.prompt && g.prompt.type === 'pick'), 'la descarga contra una Trinchera con Cobertura no mata a nadie'); } }

// ---- fórmulas de Fuerza y bajas según los ejemplos del reglamento (p.13-14)
{ const mk = (iu, du, stone, heroes = [], equip = []) => { const G = E.newGame(1); const W = G.walls.A; W.iu = { G: 0, O: 0, T: 0, ...iu }; W.du = { M: 0, S: 0, V: 0, ...du }; W.stone = stone; W.woodc = 0; W.heroes = heroes; W.equip = equip; W.siege = []; return G; };
  let G = mk({ T: 2, O: 1 }, { S: 2, M: 1 }, 2); check('EJ-1', E.invMeleeStr(G, 'A', false) === 8 && E.defMeleeStr(G, 'A') === 7, 'ejemplo p.13: Invasor 8, Defensor 7');
  G = mk({ O: 2, T: 2 }, { S: 2 }, 3); const lo = E.lossOptions({ M: 0, S: 2, V: 0 }, D.DEF_STR, 3);
  check('EJ-2', E.invMeleeStr(G, 'A', false) === 10 && E.defMeleeStr(G, 'A') === 7 && lo.best === 1 && lo.opts.length === 1 && lo.opts[0].S === 1, 'ejemplo p.14: 10 vs 7, ventaja 3, cae 1 Soldado (queda 1 de ventaja)');
  G = mk({ G: 2 }, {}, 4); check('EJ-3', E.invMeleeStr(G, 'A', false) === 2 && E.defMeleeStr(G, 'A') === 4, 'muro sin defensores: 2 vs 4');
  G = mk({ O: 2, G: 1 }, { S: 2, V: 1 }, 2, [], ['banner']); check('EJ-4', E.invMeleeStr(G, 'A', true) === 8 && E.defMeleeStr(G, 'A') === 9, 'Furia + Estandarte: 8 vs 9');
  G = mk({ O: 2, G: 1 }, { S: 2 }, 2, [], ['banner']); check('EJ-5', E.invMeleeStr(G, 'A', true) === 8 && E.defMeleeStr(G, 'A') === 6, 'Furia + Estandarte: 8 vs 6'); }

// ---- Resultados COMPLETOS de ejemplos del reglamento (p.12-14): quién gana, quién cae, quién queda en el muro
function meleeCase(id, cfg, expect, text) {
  let done = false;
  for (let seed = 1; seed <= 200 && !done; seed++) {
    Math.random = (() => { let a = seed * 130363; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
    const g = new E.Game(seed * 13); let n = 0, set = false;
    while (g.prompt && g.prompt.type !== 'over' && n++ < 6000) { const G = g.G;
      if (!set && G.plans && G.plans.length) { G.plans = [{ id: 'agaria', used: false }, { id: 'flechas', used: false }]; set = true; }
      if (g.prompt.type === 'planWindow' && g.prompt.stage === 'preMelee') {
        const w = 'C', W = G.walls[w];
        for (const o of D.WALL_IDS) G.walls[o].iu = { G: 0, O: 0, T: 0 };
        W.iu = { G: 0, O: 0, T: 0, ...cfg.iu }; W.du = { M: 0, S: 0, V: 0, ...cfg.du }; W.stone = cfg.stone || 0; W.woodc = 0; W.heroes = cfg.heroes || []; W.equip = cfg.equip || []; W.cauldrons = []; W.siege = []; W.order = cfg.order ? { type: cfg.order, up: false } : null;
        G.glare = null; for (const t of ['T2', 'T3']) { G.towers[t].mach = null; } G.fx = G.fx || {};
        const d0 = { ...G.dead }; const e = g.respond({ kind: 'pass' }); let m = 0;
        while (!e && g.prompt && g.prompt.type !== 'over' && G.winner == null && G.astage && m++ < 50) { if (g.respond(AI.respond(G, g.prompt))) break; }
        const out = { winner: G.winner, iu: { ...G.walls[w].iu }, du: { ...G.walls[w].du }, deadG: G.dead.G - d0.G, deadO: G.dead.O - d0.O, deadT: G.dead.T - d0.T };
        const ok = expect(out); check(id, ok, text + (ok ? '' : ' → obtenido ' + JSON.stringify(out))); done = true; break; }
      if (g.respond(AI.respond(G, g.prompt))) break; } }
  if (!done) check(id, false, 'sin estado');
}
meleeCase('RES-1', { iu: { O: 1, T: 3 }, du: { M: 2 }, stone: 3, heroes: ['officer'] }, o => o.winner === 'I', 'p.13: 2 Arqueros + Oficial + 3 piezas contra 1 Orco + 3 Trols → el Invasor irrumpe (el Oficial no absorbe bajas)');
meleeCase('RES-2', { iu: { O: 1, T: 3 }, du: { M: 2, V: 1 }, stone: 3 }, o => o.winner == null && o.du.V === 0 && o.du.M === 2 && o.iu.T === 3 && o.iu.O === 1, 'p.14: 2 Arqueros + Veterano + 3 piezas: cae el Veterano, los Arqueros resisten, no hay brecha');
meleeCase('RES-3', { iu: { O: 2, T: 2 }, du: { S: 2 }, stone: 3 }, o => o.winner == null && o.du.S === 1, 'p.14: 2 Soldados + 3 piezas contra 2 Orcos + 2 Trols: cae 1 Soldado, el otro resiste');
meleeCase('RES-4', { iu: { G: 2 }, du: {}, stone: 4 }, o => o.winner == null && o.iu.G === 0 && o.deadG === 2, 'p.14: muro sin defensores con 4 piezas contra 2 Goblins: mueren los 2 Goblins, no hay brecha');
meleeCase('RES-5', { iu: { O: 2, G: 1 }, du: { S: 2, V: 1 }, stone: 2, equip: ['banner'], order: 'fury' }, o => o.winner == null && o.iu.G === 0 && o.iu.O === 2 && o.deadO === 0, 'p.14 Furia (gana el Defensor 9 vs 8): el Goblin se retira ANTES de las bajas y los 2 Orcos no mueren');
meleeCase('RES-6', { iu: { O: 2, G: 1 }, du: { S: 2 }, stone: 2, equip: ['banner'], order: 'fury' }, o => o.winner == null && o.du.S === 1 && o.iu.G === 0 && o.iu.O === 2, 'p.14 Furia (gana el Invasor 8 vs 6): cae 1 Soldado y el Goblin se retira DESPUÉS');
meleeCase('RES-7', { iu: { G: 2 }, du: { M: 1 }, stone: 0, order: 'fury' }, o => o.winner === 'I', 'Nota Furia: 2 Goblins de Fuerza 3 (6) contra 1 Arquero: irrumpen aunque no haya más unidades');
meleeCase('RES-8', { iu: { O: 2 }, du: { S: 2 }, stone: 0 }, o => o.winner == null && o.du.S === 2 && o.iu.O === 2, 'Empate 4 vs 4: sin bajas para nadie');
meleeCase('RES-9', { iu: { T: 3 }, du: { S: 2 }, stone: 1 }, o => o.winner == null && o.du.S === 0 && o.iu.T === 3, 'Ventaja 4 = Fuerza de los defensores 4: «higher than» → no hay brecha; caen los 2 Soldados');
meleeCase('RES-10', { iu: { T: 2 }, du: { S: 1 }, stone: 0 }, o => o.winner === 'I', 'Ventaja 4 > Fuerza de los defensores 2: brecha');

// ---- FAQ Portal «Not a Single Stone»: una sección destruida sigue contando aunque el Defensor reconstruya; los calderos no cuentan
{ const G = E.newGame(2); const W = G.walls; W.A.stone = 0; W.A.woodc = 0; E.markDestroyed(G, 'A'); W.A.woodc = 2; // reconstruida
  W.B.stone = 1; W.B.woodc = 0; W.B.cauldrons = ['G']; E.markDestroyed(G, 'B'); // aún con 1 pieza: no destruida
  W.C.stone = 0; W.C.woodc = 0; W.C.cauldrons = ['T']; E.markDestroyed(G, 'C'); // sin piezas pero con caldero: destruida (los calderos no cuentan)
  check('FAQ-DESTR', E.wallsDestroyed(G) === 2 && G.destroyedW.A && !G.destroyedW.B && G.destroyedW.C, 'sección reconstruida sigue contando (A), con 1 pieza no cuenta (B), sin piezas pero con caldero sí cuenta (C): ' + E.wallsDestroyed(G)); }

// ---- Puente y Trampa (reglamento Fase 3 «Path with no Traps present» + diseñador en BGG: un espacio, una pieza): no se puede tender sobre una Trampa oculta
{ const g = drive(x => x.prompt.type === 'card' && x.prompt.card === 'bridge' && x.prompt.payOpts.length > 0 && x.prompt.targets.length > 1, 400);
  if (!g) check('R-BRIDGE-TRAP', false, 'sin estado');
  else { const G = g.G, p = g.prompt, t1 = p.targets[0], t2 = p.targets[1]; G.paths[t1].trap = { type: 'T', rev: false }; const w0 = G.wood, i0 = tot(G.isup);
    const e = g.respond({ use: true, pay: 0, target: t1 }); const same = g.prompt.type === 'card' && g.prompt.card === 'bridge';
    const noPay = G.wood === w0 && tot(G.isup) === i0 && !G.paths[t1].bridge && G.paths[t1].trap && !G.paths[t1].trap.rev, excl = !g.prompt.targets.includes(t1) && g.prompt.targets.includes(t2);
    const e2 = g.respond({ use: true, pay: 0, target: t2 });
    check('R-BRIDGE-TRAP', !e && same && noPay && excl && !e2 && G.paths[t2].bridge === true, 'Puente sobre Trampa oculta: se avisa sin cobrar ni colocar, el camino queda descartado y se puede tender en otro'); } }

// ---- FAQ/foros: una máquina de asedio debe disparar (la Ballesta puede abstenerse si no hay defensores)
{ const g = drive(x => x.prompt.type === 'machineTarget' && x.G.machines[x.prompt.machine].type !== 'ballista' && x.prompt.opts.length > 0, 400);
  if (!g) check('R-MACH-FIRE', false, 'sin estado');
  else { const e = g.respond({ target: null }); check('R-MACH-FIRE', !!e, 'Catapulta/Trabuquete con objetivos posibles: no puede abstenerse («' + e + '»)'); } }

// ---- FAQ (foros BGG, citando el reglamento): la Trampa de Trols mata 1 Trol por acción de Maniobra, sin importar cuántos grupos crucen
{ const g = drive(x => x.prompt.type === 'maneuverMove' && x.prompt.step === 2);
  if (!g) check('R-TRAP-ONCE', false, 'sin estado');
  else { const G = g.G; G.areas.WF.u = { G: 0, O: 0, T: 3 }; G.areas.R1.u = { G: 0, O: 0, T: 0 }; G.areas.R1.mach = []; G.paths.P1.trap = { type: 'T', rev: false }; G.man.moved = {}; G.man.fresh = {}; const d0 = G.dead.T;
    const e1 = g.respond({ kind: 'move', from: 'WF', to: 'R1', units: { T: 1 } }); const e2 = g.respond({ kind: 'move', from: 'WF', to: 'R1', units: { T: 2 } });
    check('R-TRAP-ONCE', !e1 && !e2 && G.dead.T - d0 === 1 && G.areas.R1.u.T === 2, `3 Trols en dos grupos por una Trampa de Trols en la misma Maniobra: muere 1 (${G.dead.T - d0}), llegan ${G.areas.R1.u.T}`); } }

console.log(`\n${res.length - fails}/${res.length} escenarios correctos`); process.exitCode = fails ? 1 : 0;
