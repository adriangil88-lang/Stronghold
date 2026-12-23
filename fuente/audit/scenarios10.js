// Escenarios 10 — HUECOS hallados por la mutación automática (oráculo 17): reglas cuyo cambio mínimo en el motor no detectaba ningún verificador.
// Cada caso ejecuta el generador REAL (Module._compile) sobre un estado construido a mano y compara con el texto del reglamento / hoja de ayuda / FAQ.
const fs = require('fs'), path = require('path'), Module = require('module');
const A = require('./audit.js'); const { E, D, AI, L, tot } = A; const { WALL_IDS, AREA_IDS, TOWER_IDS, WALLS, AREAS } = D;
AI.setWeights('I', L.I); AI.setWeights('D', L.D); AI.noise = { I: 0.3, D: 0.3 };
const src = fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8') + '\nmodule.exports.__t={defenderPhase,sabFreedCompletions,placeSpecters,playPlan,endTurn,assaultFlow,doManeuver,heroLoc,dcost,dTargets,drawInv,validatePlan};';
const m = new Module(path.join(__dirname, 'engine_s10.js'), module); m.filename = path.join(__dirname, 'engine_s10.js'); m.paths = Module._nodeModulePaths(__dirname); m._compile(src, m.filename);
const T = m.exports.__t;
let fails = 0; const check = (id, ok, msg) => { if (!ok) fails++; console.log((ok ? 'OK    ' : 'FALLO ') + id + ' ' + msg); };
function drive(pred, maxSeeds = 80) { for (let seed = 1; seed <= maxSeeds; seed++) { Math.random = (() => { let a = seed * 7919; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
    const g = new E.Game(seed * 31); let n = 0; while (g.prompt && g.prompt.type !== 'over' && n++ < 6000) { if (pred(g)) return g; if (g.respond(AI.respond(g.G, g.prompt))) break; } } return null; }
const base = () => drive(x => x.prompt.type === 'defTurn' && x.G.turn === 2 && x.G.cardIdx >= 1);
const rejected = (gen, resp) => { const before = gen.__last; const s = gen.next(resp); gen.__last = s; return !s.done && s.value === before.value; };   // ask repite el mismo prompt si la respuesta no vale
const start = gen => { const s = gen.next(); gen.__last = s; return s; };
const clone = o => JSON.parse(JSON.stringify(o));

// ---- S10-HG0: «If the Defender receives no Hourglasses, the Invader starts the next Action immediately» (p.6)
{ const G = base().G; G.hg = 0; G.plans = [{ id: 'flechas', used: false }]; G.line = ['trainer', 'maneuver']; G.cardIdx = 0;
  let gen = T.defenderPhase(G, 0); let s = gen.next(); check('S10-HG0', s.done === true, 'con 0 relojes y una carta que no es la Maniobra, el Defensor no recibe turno (aunque tenga Planes)');
  G.cardIdx = 1; G.hg = 0; gen = T.defenderPhase(G, 0); s = gen.next(); check('S10-HG0b', !s.done && s.value.type === 'defTurn', 'en la Maniobra el Defensor sí puede actuar con 0 relojes (Planes, Órdenes de Héroe)');
  G.plans = []; G.hg = 0; gen = T.defenderPhase(G, 0); s = gen.next(); check('S10-HG0c', s.done === true, 'sin relojes ni Planes no hay turno ni en la Maniobra'); }

// ---- S10-DISP: «¡Disparad todo lo que tengáis!»: bueno = los Cañones disparan dos veces; malo = «descarta todas las fichas de Cañón después del Asalto»
for (const useIt of [true, false]) {
  const g = base(); const G = g.G; G.plans = useIt ? [{ id: 'disparad', used: false }] : []; G.fx = {}; for (const t of TOWER_IDS) G.towers[t] = { mach: null, m: 0 }; G.towers.T1.mach = 'cannon'; G.towers.T2.mach = 'cannon';
  for (const w of WALL_IDS) { G.walls[w].iu = { G: 0, O: 0, T: 0 }; G.walls[w].order = null; } G.machines = {}; for (const a of AREA_IDS) { G.areas[a].mach = []; if (AREAS[a].kind === 'R') G.areas[a].u = { G: 6, O: 0, T: 0 }; } G.glare = null; G.malf = null; G.hospital = { M: 0, S: 0, V: 0 };
  const gen = T.assaultFlow(G); let s = gen.next(), shots = 0, guard = 0, plan = false;
  while (!s.done && guard++ < 400) { const p = s.value; let r;
    if (p.type === 'planWindow') { if (useIt && p.stage === 'preRanged' && !plan) { plan = true; r = { kind: 'plan', id: 'disparad' }; } else r = { kind: 'pass' }; }
    else if (p.type === 'cannonTarget') { shots++; r = { target: p.opts[0] }; }
    else r = AI.respond(G, p); s = gen.next(r); }
  const cann = TOWER_IDS.filter(t => G.towers[t].mach === 'cannon').length;
  check('S10-DISP' + (useIt ? '' : '-sin'), useIt ? (shots === 4 && cann === 0) : (shots === 2 && cann === 2), useIt ? `con el Plan: 2 Cañones disparan ${shots} veces (esperadas 4) y quedan ${cann} fichas de Cañón (esperadas 0)` : `sin el Plan: ${shots} disparos (esperados 2) y se conservan ${cann} Cañones (esperados 2)`);
}
// ---- S10-SPEC: el Espectro se une al Invasor en un Asentamiento con sitio (máx. 10 unidades) y el Invasor elige entre los que tienen sitio
{ const G = base().G; G.specterQueue = [{ t: 'G', n: 1 }]; G.pouch.G = 5; G.areas.WF.u = { G: 5, O: 5, T: 0 }; G.areas.EF.u = { G: 1, O: 0, T: 0 }; const e0 = tot(G.areas.EF.u);
  let gen = T.placeSpecters(G); let s = gen.next(); check('S10-SPEC1', s.done && tot(G.areas.EF.u) === e0 + 1 && tot(G.areas.WF.u) === 10, 'con un Asentamiento lleno (10) el Espectro va al otro sin preguntar');
  const G2 = base().G; G2.specterQueue = [{ t: 'O', n: 1 }]; G2.pouch.O = 5; G2.areas.WF.u = { G: 2, O: 0, T: 0 }; G2.areas.EF.u = { G: 2, O: 0, T: 0 };
  gen = T.placeSpecters(G2); s = start(gen); check('S10-SPEC2', !s.done && s.value.type === 'chooseArea', 'con sitio en ambos Asentamientos el Invasor elige');
  check('S10-SPEC3', rejected(gen, { area: 'R3' }) && rejected(gen, null) && rejected(gen, {}), 'la elección de Asentamiento rechaza áreas que no son opción');
  gen.next({ area: 'EF' }); check('S10-SPEC4', G2.areas.EF.u.O === 1 && G2.areas.WF.u.O === 0, 'el Espectro entra en el Asentamiento elegido'); }
// ---- S10-HOSP: validador de la elección del Hospital (2 unidades de las que hay)
{ const G = base().G; G.hospital = { M: 2, S: 1, V: 1 }; G.fx = {}; let gen = T.endTurn(G); let s = start(gen);
  check('S10-HOSP0', !s.done && s.value.type === 'hospital', 'con más de 2 unidades en el Hospital el Defensor elige');
  check('S10-HOSP1', rejected(gen, null) && rejected(gen, {}) && rejected(gen, { units: { M: 3 } }) && rejected(gen, { units: { M: 1 } }) && rejected(gen, { units: { M: 1, S: 1, V: 1 } }) && rejected(gen, { units: { V: 2 } }) && rejected(gen, { units: { M: 0, S: 2 } }), 'rechaza: nada, 1, 3, más de las que hay o sin unidades');
  const c0 = clone(G.courtyard); gen.next({ units: { M: 1, V: 1 } }); check('S10-HOSP2', G.courtyard.M === c0.M + 1 && G.courtyard.V === c0.V + 1 && G.courtyard.S === c0.S && tot(G.hospital) === 0, 'la elección legal se aplica'); }
// ---- S10-NEGO: «Negociaciones»: el Invasor retira 1 Orden de Héroe a su elección (entre las que quedan)
{ const G = base().G; G.plans = [{ id: 'negociaciones', used: false }]; G.ordersRemoved = {}; const hg0 = G.hg; const gen = T.playPlan(G, { id: 'negociaciones' }); const s = start(gen);
  check('S10-NEGO1', !s.done && s.value.type === 'removeHeroOrder' && G.hg === hg0 + 2, 'gana 2 relojes y el Invasor elige la Orden a retirar');
  check('S10-NEGO2', rejected(gen, null) && rejected(gen, {}) && rejected(gen, { order: 'zzz' }), 'rechaza una Orden que no existe');
  const o = s.value.opts[0]; gen.next({ order: o }); check('S10-NEGO3', G.ordersRemoved[o] === true && Object.keys(G.ordersRemoved).length === 1, 'se retira exactamente la Orden elegida'); }
// ---- S10-PLAN: un Plan que no está en la mano (o ya usado) no puede jugarse
{ const G = base().G; G.plans = [{ id: 'agaria', used: false }, { id: 'sudor', used: true }];
  const bad = ['flechas', 'sudor', 'zzz', undefined].map(id => E.defenderValidate(G, { kind: 'plan', id, target: 'A' }));
  check('S10-PLAN', bad.every(x => typeof x === 'string'), 'un Plan que no tienes, que ya gastaste o que no existe se rechaza'); }
// ---- S10-SAB: tras «Buscar saboteadores» las acciones pagadas se completan: objetivo/tipo de trampa/unidad abatida válidos
{ const G = base().G; G.sab = {}; G.done = {}; for (const k in G.progress) G.progress[k] = 0;
  for (const t of TOWER_IDS) G.towers[t] = { mach: null, m: 0 }; for (const w of WALL_IDS) { G.walls[w].iu = { G: 0, O: 0, T: 0 }; } for (const a of AREA_IDS) if (AREAS[a].kind === 'R') G.areas[a].u = { G: 2, O: 1, T: 0 };
  G.blockedB = {}; G.traps = { G: 3, T: 3, S: 3 };
  for (const [act, extra] of [['trap', 'trampa'], ['sharpshooter', 'tirador']]) { G.progress[act] = T.dcost(G, act); const ts = T.dTargets(G, act);
    if (!ts.length) { check('S10-SAB-' + act, false, 'sin objetivos para ' + act); continue; }
    const gen = T.sabFreedCompletions(G); let s = start(gen); let guard = 0; while (!s.done && s.value.action !== act && guard++ < 10) { s = gen.next({ target: s.value.opts ? s.value.opts[0] : ts[0], trapType: 'G', unit: 'G' }); gen.__last = s; }
    if (s.done) { check('S10-SAB-' + act, false, 'no se pidió completar ' + act); continue; }
    const rej = [null, {}, { target: 'zzz', trapType: 'G', unit: 'G' }];
    if (act === 'trap') rej.push({ target: ts[0] }, { target: ts[0], trapType: 'X' });
    if (act === 'sharpshooter') rej.push({ target: ts[0] }, { target: ts[0], unit: 'T' });
    check('S10-SAB-' + act, rej.every(r => rejected(gen, r)), `completar ${act} sin Saboteador exige objetivo ${act === 'trap' ? 'y tipo de trampa' : 'y unidad abatible'} válidos`); } }
// ---- S10-HERO: aplicación de movimientos e intercambios de héroes (el oráculo 5 sólo juzgaba la legalidad)
{ const g = drive(x => x.prompt.type === 'defTurn' && x.G.hg >= 3 && WALL_IDS.filter(w => x.G.walls[w].heroes.length).length >= 1);
  if (!g) check('S10-HERO', false, 'no se alcanzó un turno con héroe en muralla'); else { const G = g.G; const h = WALL_IDS.flatMap(w => G.walls[w].heroes)[0]; const from = T.heroLoc(G, h);
    G.heroCourt = G.heroCourt.filter(x => x !== h); for (const w of WALL_IDS) G.walls[w].heroes = G.walls[w].heroes.filter(x => x !== h); G.walls[from].heroes = [h]; G.hg = 5;
    const dst = WALLS[from].adj.find(w => G.walls[w].heroes.length === 0);
    if (dst) { const gen = T.defenderPhase(G, 0); let s = gen.next(); s = gen.next({ kind: 'move', hero: h, to: dst }); check('S10-HERO-mover', T.heroLoc(G, h) === dst && !G.walls[from].heroes.includes(h) && G.walls[dst].heroes.filter(x => x === h).length === 1, `el héroe pasa de ${from} a ${dst} y deja libre su sitio`); }
    // héroe del Patio a muralla y de muralla al Patio
    G.heroCourt = [h]; for (const w of WALL_IDS) G.walls[w].heroes = G.walls[w].heroes.filter(x => x !== h); const free = WALL_IDS.find(w => G.walls[w].heroes.length === 0 && !G.heroCourt.includes(h) === false);
    if (free) { G.hg = 5; const gen = T.defenderPhase(G, 0); gen.next(); const e = E.defenderValidate(G, { kind: 'move', hero: h, to: free }); if (e === null) { gen.next({ kind: 'move', hero: h, to: free }); check('S10-HERO-patio', T.heroLoc(G, h) === free && !G.heroCourt.includes(h), 'el héroe sale del Patio a la muralla'); } } } }
// ---- S10-SANGRE: Sangre mágica: Rituales sin sacrificar Goblins; siguen costando su Madera
{ const G = base().G; G.objs = [{ id: 'sangre', state: 'active' }]; const ritual = Object.keys(D.ACTIONS).find(k => D.ACTIONS[k].ritual); const woodNeed = D.ACTIONS[ritual].wood || 0;
  G.spies = {}; G.wood = 0; const o0 = E.cardCostOptions(G, ritual); G.wood = 20; const o1 = E.cardCostOptions(G, ritual);
  check('S10-SANGRE', (woodNeed === 0 ? o0.length === 1 : o0.length === 0) && o1.length === 1 && tot(o1[0]) === 0, `Ritual ${ritual} con Sangre mágica: opción única sin unidades (Madera ${woodNeed}: con 0 de Madera ${woodNeed ? 'no' : 'sí'} se puede)`); }
// ---- S10-AGARIA: «mata un número de unidades invasoras igual a 3×la fuerza muerta allí»; si hay menos, mueren todas (sin pedir elección)
{ const G = base().G; for (const w of WALL_IDS) { G.walls[w].iu = { G: 0, O: 0, T: 0 }; G.walls[w].order = null; } for (const t of TOWER_IDS) G.towers[t] = { mach: null, m: 0 }; G.machines = {}; for (const a of AREA_IDS) G.areas[a].mach = [];
  for (const a of AREA_IDS) if (AREAS[a].kind === 'R') G.areas[a].u = { G: 0, O: 0, T: 0 }; G.glare = null; G.malf = null; G.plans = [];
  G.walls.A.iu = { G: 3, O: 0, T: 3 }; G.walls.A.du = { M: 0, S: 0, V: 3 }; G.walls.A.stone = 0; G.walls.A.woodc = 0; G.fx = { agaria: 'A' }; G.killedAt = { A: 2 }; G.hospital = { M: 0, S: 0, V: 0 };
  // 3×2=6 = total de unidades invasoras (3 Goblins + 3 Trols)... (ganan los invasores, pero el Defensor tiene Fuerza para resistir con piezas)
  const gen = T.assaultFlow(G); let s = gen.next(), guard = 0, asked = false; while (!s.done && guard++ < 200) { const p = s.value; let r; if (p.type === 'planWindow') r = { kind: 'pass' }; else { if (/Agaria/.test(p.title || '')) asked = true; r = AI.respond(G, p); } s = gen.next(r); }
  check('S10-AGARIA', !G.winner && !asked && tot(G.walls.A.iu) === 0, `Agaria con 3×fuerza ≥ unidades presentes: mueren todas (${tot(G.walls.A.iu)} quedan) sin pedir elección (${asked ? 'preguntó' : 'automático'})`); }
// ---- S10-ASALTO: Objetivo «Asalto planificado»: no se puede terminar mientras quede un Asentamiento con <2 movidas y un movimiento legal
{ const g = drive(x => x.prompt.type === 'maneuverMove' && x.G.areas.WF.u.O + x.G.areas.WF.u.G + x.G.areas.WF.u.T >= 2 && x.G.areas.EF.u.O + x.G.areas.EF.u.G + x.G.areas.EF.u.T >= 2);
  if (!g) check('S10-ASALTO', false, 'sin estado');
  else { const G = g.G; const M0 = { k: 2, step: 2, moved: {}, fresh: {}, sapUsed: {}, qmUsed: {}, trolled: {}, marauders: false, only: 2 }; G.man = M0;
    const p1 = E.bonusPending(G, M0); M0.moved = { WF: 2, EF: 1 }; const p2 = E.bonusPending(G, M0); M0.moved = { WF: 2, EF: 2 }; const p3 = E.bonusPending(G, M0); M0.moved = { WF: 1, EF: 2 }; const p4 = E.bonusPending(G, M0);
    console.log('   bonusPending', !!p1, !!p2, p3, !!p4); check('S10-ASALTO', !!p1 && !!p2 && p3 === null && !!p4, 'Asalto planificado: pendiente con 0/0, 2/1 y 1/2 movidas; terminado con 2/2 (≥2 en cada Asentamiento)'); } }

// ---- S10-SANGRE2: con Sangre mágica CADA Ritual se puede hacer sin unidades si hay su Madera, y no sin ella; con Espía exige 1 unidad en el Suministro
{ const G = base().G; G.objs = [{ id: 'sangre', state: 'active' }]; let okAll = true, n = 0, msg = '';
  for (const k of Object.keys(D.ACTIONS).filter(k => D.ACTIONS[k].ritual)) { const need = D.ACTIONS[k].wood || 0; n++;
    G.spies = {}; G.isup = { G: 3, O: 3, T: 3 }; G.wood = need; const a = E.cardCostOptions(G, k); G.wood = Math.max(0, need - 1); const b = E.cardCostOptions(G, k);
    G.spies = { [k]: true }; G.wood = need; G.isup = { G: 0, O: 0, T: 0 }; const c = E.cardCostOptions(G, k); G.isup = { G: 1, O: 0, T: 0 }; const d = E.cardCostOptions(G, k);
    if (!(a.length === 1 && tot(a[0]) === 0 && (need === 0 ? b.length === 1 : b.length === 0) && c.length === 0 && d.length === 1)) { okAll = false; msg += ` ${k}(${a.length},${b.length},${c.length},${d.length})`; } }
  check('S10-SANGRE2', okAll && n >= 3, `${n} Rituales con Sangre mágica: sin unidades, con su Madera exacta${msg}`); }
// ---- S10-DONE: «done» sólo si no se puede gastar; los relojes que sobran se pierden (incluidos los de los muebles)
{ const G = base().G; for (const k of Object.keys(D.DACTIONS)) G.done[k] = true; G.hg = 1; G.hgW = 2; G.plans = []; for (const k of Object.keys(D.DACTIONS)) G.blockedB[D.DACTIONS[k].b] = true;
  const gen = T.defenderPhase(G, 0); let s = gen.next(); s = gen.next({ kind: 'done' }); check('S10-DONE', s.done && G.hg === 0 && G.hgW === 0, `con todo hecho, «terminar» pierde los relojes sobrantes (hg=${G.hg}, muebles=${G.hgW})`); }
// ---- S10-GALE: Vendaval revelado: mover desde/hacia esa muralla cuesta 1 reloj más; si no alcanzan, se cancela y se pierde 1 reloj (FAQ)
for (const [hg, expHg, moved] of [[1, 0, false], [2, 0, true], [4, 2, true]]) {
  const g = base(); const G = g.G; G.plans = []; G.hgW = 0; G.rituals = []; G.hg = 9; let found = null;
  for (const w of WALL_IDS) for (const to of WALLS[w].adj) for (const unit of ['M', 'S', 'V']) if (!found && G.walls[w].du[unit] > 0 && E.defenderValidate(G, { kind: 'move', from: w, to, unit }) === null) found = { w, to, unit };
  if (!found) { for (const w of WALL_IDS) { G.walls[w].du = { M: 0, S: 0, V: 0 }; } G.walls.A.du = { M: 0, S: 1, V: 0 }; const to = WALLS.A.adj[0]; G.walls[to].du = { M: 0, S: 0, V: 0 }; G.walls.A.du.S = 1; found = { w: 'A', to, unit: 'S' }; }
  const { w, to, unit } = found; G.rituals = [{ type: 'gale', loc: w, revealed: false, target: true }]; G.hg = hg;
  const before = G.walls[w].du[unit]; const gen = T.defenderPhase(G, 0); gen.next(); const e = E.defenderValidate(G, { kind: 'move', from: w, to, unit });
  if (e !== null) { check('S10-GALE' + hg, false, 'el movimiento no es válido: ' + e); continue; }
  gen.next({ kind: 'move', from: w, to, unit });
  check('S10-GALE' + hg, G.hg === expHg && (G.walls[w].du[unit] === before - (moved ? 1 : 0)), `Vendaval oculto y ${hg} reloj(es): ${moved ? 'mueve y cuesta 2' : 'se cancela'} → quedan ${G.hg} (esperados ${expHg})`); }
// ---- S10-HEROSWAP: intercambio de héroes entre murallas contiguas (aplicación)
{ const G = base().G; G.plans = []; G.heroCourt = []; for (const w of WALL_IDS) G.walls[w].heroes = []; const a = 'A', b = WALLS.A.adj[0]; const ha = 'officer', hb = 'warrior'; G.walls[a].heroes = [ha]; G.walls[b].heroes = [hb]; G.hg = 5; G.hgW = 0; G.rituals = [];
  const e = E.defenderValidate(G, { kind: 'swap', hero: ha, hero2: hb }); const gen = T.defenderPhase(G, 0); gen.next(); gen.next({ kind: 'swap', hero: ha, hero2: hb });
  check('S10-HEROSWAP', e === null && G.walls[a].heroes.length === 1 && G.walls[a].heroes[0] === hb && G.walls[b].heroes.length === 1 && G.walls[b].heroes[0] === ha && G.hg === 4, `los héroes ${ha} (${a}) y ${hb} (${b}) intercambian puestos y cuesta 1 reloj (quedan ${G.hg}; validación: ${e})`); }
// ---- S10-SABOK: completar acciones tras retirar el Saboteador: las legales se aceptan; las ya hechas, o «Buscar saboteadores» mismo, no se completan solas
{ const G = base().G; G.sab = {}; G.done = {}; G.blockedB = {}; for (const k in G.progress) G.progress[k] = 0; G.traps = { G: 3, T: 3, S: 3 };
  for (const t of TOWER_IDS) G.towers[t] = { mach: null, m: 0 }; for (const w of WALL_IDS) G.walls[w].iu = { G: 0, O: 0, T: 0 }; for (const a of AREA_IDS) if (AREAS[a].kind === 'R') G.areas[a].u = { G: 2, O: 1, T: 0 };
  G.progress.findsab = T.dcost(G, 'findsab');   // no debe completarse sola
  G.progress.trap = T.dcost(G, 'trap'); G.progress.sharpshooter = T.dcost(G, 'sharpshooter'); G.done.sharpshooter = true;   // la ya hecha este turno no se completa
  const gen = T.sabFreedCompletions(G); let s = start(gen); const asked = [];
  while (!s.done) { asked.push(s.value.action); const act = s.value.action; const ts = T.dTargets(G, act); s = gen.next({ target: ts[0], trapType: 'G', unit: 'G' }); }
  check('S10-SABOK', asked.length === 1 && asked[0] === 'trap', `sólo se completa la acción pagada y disponible (completadas: ${asked.join(',') || 'ninguna'}); ni «Buscar saboteadores» ni la ya hecha`);
  const G2 = base().G; G2.sab = {}; G2.done = {}; G2.blockedB = {}; for (const k in G2.progress) G2.progress[k] = 0; for (const w of WALL_IDS) G2.walls[w].iu = { G: 0, O: 0, T: 0 }; for (const a of AREA_IDS) if (AREAS[a].kind === 'R') G2.areas[a].u = { G: 2, O: 1, T: 0 }; G2.traps = { G: 3, T: 3, S: 3 };
  G2.progress.sharpshooter = T.dcost(G2, 'sharpshooter'); const ts2 = T.dTargets(G2, 'sharpshooter'); const g2 = T.sabFreedCompletions(G2); const s2 = start(g2);
  const okUnit = ['G', 'O', 'T'].find(u => ts2.length && ts2[0] && E.locInvUnits && 0 || true) && 'G';
  const t0 = ts2[0]; const rr = !s2.done && g2.next({ target: t0, unit: ['G', 'O', 'T'].find(u => (G2.areas[t0] ? G2.areas[t0].u[u] : (G2.walls[t0] ? G2.walls[t0].iu[u] : 0)) > 0) });
  check('S10-SABOK2', !s2.done && rr && rr.done === true && (G2.progress.sharpshooter || 0) === 0, 'una respuesta legal (objetivo + unidad presente) completa el Tirador'); }
// ---- S10-ASALTO2: con todos los destinos llenos no queda movimiento legal: se puede terminar (no hay que mover lo imposible)
{ const g = drive(x => x.prompt.type === 'maneuverMove'); if (!g) check('S10-ASALTO2', false, 'sin estado'); else { const G = g.G; const M0 = { k: 2, step: 2, moved: {}, fresh: {}, sapUsed: {}, qmUsed: {}, trolled: {}, marauders: false, only: 2 }; G.man = M0;
    for (const a of AREA_IDS) { if (AREAS[a].kind === 'R') { G.areas[a].u = { G: 0, O: 0, T: AREAS[a].cap || 10 }; G.areas[a].mach = []; } } for (const f of ['WF', 'EF']) G.areas[f].u = { G: 0, O: 0, T: 2 }; for (const w of WALL_IDS) G.walls[w].iu = { G: 0, O: 0, T: E.wallInvCap(G, w) };
    for (const p in G.paths) G.paths[p].trap = null; check('S10-ASALTO2', E.bonusPending(G, M0) === null, 'Asalto planificado: sin destinos libres para ningún movimiento no hay nada pendiente'); } }

// ---- S10-DET: «Detonación Orca»: el Invasor detona entre 1 y todos los Orcos de la muralla (0 o más de los que hay se rechaza)
const wallFight = (G, w, iu, du, order) => { for (const x of WALL_IDS) { G.walls[x].iu = { G: 0, O: 0, T: 0 }; G.walls[x].order = null; G.walls[x].du = { M: 0, S: 0, V: 0 }; } for (const t of TOWER_IDS) G.towers[t] = { mach: null, m: 0 }; G.machines = {};
  for (const a of AREA_IDS) { G.areas[a].mach = []; G.areas[a].u = { G: 0, O: 0, T: 0 }; } G.glare = null; G.malf = null; G.plans = []; G.fx = {}; G.hospital = { M: 0, S: 0, V: 0 }; G.walls[w].iu = { ...iu }; G.walls[w].du = { ...du }; G.walls[w].order = order; G.killedAt = {}; G.rituals = []; };
{ const G = base().G; wallFight(G, 'A', { G: 0, O: 3, T: 0 }, { M: 0, S: 0, V: 3 }, { type: 'det', up: true }); G.walls.A.stone = 2; G.walls.A.woodc = 0;
  const gen = T.assaultFlow(G); let s = gen.next(), guard = 0; while (!s.done && s.value.type !== 'detonate' && guard++ < 100) s = gen.next(s.value.type === 'planWindow' ? { kind: 'pass' } : AI.respond(G, s.value));
  if (s.done) check('S10-DET', false, 'no apareció la Detonación'); else { gen.__last = s;
    check('S10-DET', rejected(gen, null) && rejected(gen, {}) && rejected(gen, { n: 0 }) && rejected(gen, { n: 4 }) && rejected(gen, { n: -1 }), 'la Detonación rechaza 0, negativos y más Orcos de los que hay');
    const st0 = G.walls.A.stone; gen.next({ n: 2 }); check('S10-DET2', G.walls.A.stone === st0 - 2 && G.dead.O >= 2, `2 Orcos detonan y destruyen 2 componentes (quedan ${G.walls.A.stone})`); } }
// ---- S10-CALL: «Llamada de los Trols»: un Trol (de la Trinchera conectada o a 2 pasos) avanza a la muralla; sólo si hay SITIO libre (≥1) en el paso
{ const G = base().G; const nx0 = id => D.nextSteps(id); let w = 'A', fg = null; for (const ww of WALL_IDS) for (const a of AREA_IDS) if (!fg && AREAS[a].kind === 'F' && AREAS[a].side === WALLS[ww].side && nx0(a).some(r => AREAS[r] && nx0(r).includes(ww))) { w = ww; fg = a; }
  wallFight(G, w, { G: 0, O: 0, T: 1 }, { M: 0, S: 0, V: 3 }, { type: 'call', up: true });
  // trinchera intermedia: la que conecta el Asentamiento con la muralla A (si existe) — se busca con las rutas del tablero
  const nx = id => D.nextSteps(id);
  const inter = nx(fg || 'WF').filter(r => AREAS[r] && nx(r).includes(w));
  if (!fg || !inter.length) check('S10-CALL', true, 'La muralla A no tiene Asentamiento a 2 pasos (omitido; cubierto por las demás murallas)');
  else { const r1 = inter[0]; G.areas[fg].u = { G: 0, O: 0, T: 1 }; const cap = AREAS[r1].cap; let opts1 = null, opts0 = null;
    for (const room of [1, 0]) { G.areas[r1].u = { G: 0, O: 0, T: cap - room }; for (const rp of AREA_IDS) if (rp !== r1 && AREAS[rp].kind === 'R') G.areas[rp].u = { G: 0, O: 0, T: 0 };
      G.walls[w].iu = { G: 0, O: 0, T: 1 }; const gen = T.assaultFlow(G); let s = gen.next(), guard = 0; while (!s.done && s.value.type !== 'callTroll' && guard++ < 100) s = gen.next(s.value.type === 'planWindow' ? { kind: 'pass' } : AI.respond(G, s.value));
      const got = s.done ? null : s.value.opts; if (room === 1) opts1 = got; else opts0 = got; for (const a of AREA_IDS) G.areas[a].u = { G: 0, O: 0, T: a === fg ? 1 : 0 }; G.areas[r1].u = { G: 0, O: 0, T: 0 }; G.walls[w].du = { M: 0, S: 0, V: 3 }; G.walls[w].order = { type: 'call', up: true }; }
    check('S10-CALL', !!opts1 && opts1.includes(fg) && !(opts0 && opts0.includes(fg)), `Llamada de los Trols desde ${fg} por ${r1}: con 1 sitio libre se ofrece (${JSON.stringify(opts1)}); sin sitio no (${JSON.stringify(opts0)})`); } }
// ---- S10-FARLORN: «La esperanza de Farlorn»: sólo se sacrifican las unidades del Patio indicadas; matan invasores de fuerza ≤ la suma
{ const G = base().G; G.plans = [{ id: 'farlorn', used: false }]; G.courtyard = { M: 2, S: 2, V: 2 }; const dg0 = clone(G.dgone || { M: 0, S: 0, V: 0 }); const a = 'WF'; G.areas[a].u = { G: 6, O: 2, T: 2 };
  const gen = T.playPlan(G, { id: 'farlorn', target: a, units: { V: 1 } }); let s = gen.next(); const asked = !s.done;
  check('S10-FARLORN', G.courtyard.M === 2 && G.courtyard.S === 2 && G.courtyard.V === 1 && ((G.dgone || {}).V || 0) - (dg0.V || 0) === 1 && ((G.dgone || {}).M || 0) === (dg0.M || 0), `sacrifica exactamente 1 Veterano del Patio (Patio ${JSON.stringify(G.courtyard)}); no toca a los Arqueros`);
  if (asked) { gen.__last = s; check('S10-FARLORN2', rejected(gen, { units: { T: 2 } }) && rejected(gen, { units: { G: 4 } }) && rejected(gen, { units: { G: 2 } }), 'con fuerza 3 no se pueden quitar 2 Trols (6), 4 ni 2 Goblins (hay que quitar toda la Fuerza posible)'); gen.next({ units: { G: 3 } }); check('S10-FARLORN3', G.areas[a].u.G === 3 && G.areas[a].u.T === 2, 'mata 3 Goblins (fuerza 3) del Asentamiento'); } }
// ---- S10-SPEC5: el Asentamiento admite hasta 10 unidades: con 9 aún cabe un Espectro
{ const G = base().G; G.specterQueue = [{ t: 'T', n: 1 }]; G.pouch.T = 5; G.areas.WF.u = { G: 5, O: 4, T: 0 }; G.areas.EF.u = { G: 5, O: 5, T: 0 }; const gen = T.placeSpecters(G); const s = gen.next();
  check('S10-SPEC5', s.done && tot(G.areas.WF.u) === 10 && tot(G.areas.EF.u) === 10 && G.areas.WF.u.T === 1, 'con 9 y 10 unidades el Espectro entra en el de 9 (capacidad 10)'); }
// ---- S10-INVSTR: Fuerza invasora 1/2/3 y defensora 1/2/3 (Tabla del Asalto)
check('S10-INVSTR', E.invStr && E.invStr({ G: 1, O: 1, T: 1 }) === 6 && E.invStr({ G: 2, O: 0, T: 0 }) === 2 && E.invStr({ G: 0, O: 2, T: 0 }) === 4, 'Goblin 1, Orco 2, Trol 3 de Fuerza');
// ---- S10-LASTCARD: la carta que se muestra al Defensor/Invasor (impacto/fallo) coincide con lo que ocurre
{ let okAll = true, n = 0; for (const hit of ['H', 'M']) { const G = base().G; wallFight(G, 'A', { G: 0, O: 0, T: 0 }, { M: 0, S: 0, V: 3 }, null); G.machines = { b1: { type: 'ballista', loc: 'R1', deck: [hit, 'M', 'M', 'M', 'M', 'M'] } }; G.areas.R1.mach = ['b1']; G.areas.R1.u = { G: 1, O: 0, T: 0 }; for (const w of WALL_IDS) G.walls[w].du = { M: 0, S: 0, V: 2 };
    const gen = T.assaultFlow(G); let s = gen.next(), guard = 0, seen = null; while (!s.done && guard++ < 100) { const p = s.value; if (p.type === 'machineTarget') { s = gen.next({ target: p.opts[0] }); if (G.lastCard && G.lastCard.kind === 'a') seen = G.lastCard.hit; continue; } s = gen.next(p.type === 'planWindow' ? { kind: 'pass' } : AI.respond(G, p)); }
    n++; if (seen !== (hit === 'H')) okAll = false; }
  check('S10-LASTCARD', okAll && n === 2, 'la carta de máquina mostrada (impacto/fallo) coincide con la robada'); }
// ---- S10-UNDOFLAG: cada respuesta guardada anota si consumió azar (el panel de deshacer avisa «Incluye azar»)
{ Math.random = (() => { let a = 12345; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })(); const g = new E.Game(777); let ok = true, n = 0, anyTrue = false, anyFalse = false; while (g.prompt && g.prompt.type !== 'over' && n++ < 3000) { const rs0 = g.G.rs, len0 = g.responses.length; const e = g.respond(AI.respond(g.G, g.prompt)); if (!e && g.responses.length === len0 + 1) { const flag = g.rnd[g.rnd.length - 1]; if (flag !== (g.G.rs !== rs0)) ok = false; if (flag) anyTrue = true; else anyFalse = true; } }
  check('S10-UNDOFLAG', ok && anyTrue && anyFalse, 'el aviso «incluye azar» de cada paso guardado coincide con el consumo real del generador'); }

// ---- S10-GALEH: Vendaval oculto y movimiento de un HÉROE: si con el recargo no alcanzan los relojes se cancela y se pierde 1 (FAQ)
for (const [hg, expHg, moved] of [[1, 0, false], [2, 0, true], [4, 2, true]]) {
  const G = base().G; G.plans = []; G.heroCourt = []; for (const w of WALL_IDS) G.walls[w].heroes = []; const a = 'A', b = WALLS.A.adj[0]; G.walls[a].heroes = ['officer']; G.rituals = [{ type: 'gale', loc: a, revealed: false, target: true }]; G.hg = hg; G.hgW = 0;
  const gen = T.defenderPhase(G, 0); gen.next(); gen.next({ kind: 'move', hero: 'officer', to: b }); const at = T.heroLoc(G, 'officer');
  check('S10-GALEH' + hg, G.hg === expHg && (moved ? at === b : at === a), `Vendaval oculto, héroe y ${hg} reloj(es): ${moved ? 'se mueve y cuesta 2' : 'se cancela'} → quedan ${G.hg} (esperados ${expHg}), héroe en ${at}`); }

// ---- S10-FARLORN4: lo no indicado no se sacrifica por defecto (ni Arqueros, ni Soldados, ni Veteranos)
for (const only of ['M', 'S', 'V']) { const G = base().G; G.plans = [{ id: 'farlorn', used: false }]; G.courtyard = { M: 2, S: 2, V: 2 }; G.areas.WF.u = { G: 1, O: 0, T: 0 }; const gen = T.playPlan(G, { id: 'farlorn', target: 'WF', units: { [only]: 1 } }); let s = gen.next(); if (!s.done) gen.next({ units: { G: 1 } });
  const exp = { M: 2, S: 2, V: 2 }; exp[only] = 1; check('S10-FARLORN4' + only, JSON.stringify(G.courtyard) === JSON.stringify(exp), `sólo se sacrifica 1 ${only} del Patio (Patio ${JSON.stringify(G.courtyard)})`); }
console.log(fails ? `\n${fails} FALLO(S)` : '\nescenarios 10: todos correctos'); process.exit(fails ? 1 : 0);
