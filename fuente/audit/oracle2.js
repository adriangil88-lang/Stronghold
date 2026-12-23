// Oráculos de transición (segunda ronda de la auditoría): comparan el estado anterior y posterior a una respuesta con lo que dice el reglamento.
//   O-HOSP  Hospital: «At the end of each Turn two of these Units (Defender's choice) recover → Courtyard. The rest go back to Supply» (Agaria: el Hospital no está disponible → salen del juego, FAQ)
//   O-HG    Relojes: «The Defender receives 1 Hourglass for every Unit the Invader spends» (+1 cambio de cartas, +2 al empezar el turno, 4 más el turno 1)
//   O-WOOD  La madera pagada sale del Suministro y vuelve a la reserva al final del turno
const { tot } = require('./audit.js');
const clone = o => JSON.parse(JSON.stringify(o));
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);

function hookEnd(game, out) {
  const G = game.G; let snap = null; let stepV = G.step, hospV = G.hospital;
  Object.defineProperty(G, 'step', { enumerable: true, configurable: true, get: () => stepV, set: v => { if (v === 'end' && stepV !== 'end') snap = { court: clone(G.courtyard), dsup: clone(G.dsup), hosp: clone(G.hospital), gone: clone(G.dgone || { M: 0, S: 0, V: 0 }), noH: !!(G.fx && G.fx.noHospital), woodSpent: G.woodSpent, woodPool: G.woodPool, wood: G.wood }; stepV = v; } });
  Object.defineProperty(G, 'hospital', { enumerable: true, configurable: true, get: () => hospV, set: v => {
    const old = hospV; hospV = v;
    if (snap && tot(v) === 0 && tot(old) > 0) { const h = tot(snap.hosp), rec = tot(G.courtyard) - tot(snap.court), back = tot(G.dsup) - tot(snap.dsup), gone = tot(G.dgone || { M: 0, S: 0, V: 0 }) - tot(snap.gone);
      const expRec = snap.noH ? 0 : Math.min(2, h), expBack = snap.noH ? 0 : h - expRec, expGone = snap.noH ? h : 0;
      if (rec !== expRec || back !== expBack || gone !== expGone) out.push({ id: 'O-HOSP', msg: `hospital con ${h} unidades${snap.noH ? ' (sin servicio)' : ''}: patio +${rec} (esperado ${expRec}), suministro +${back} (esperado ${expBack}), fuera del juego +${gone} (esperado ${expGone})` });
      snap = null; } } });
}

// Se llama antes y después de cada respuesta del autojuego
function stepOracle(pre, p, r, G, out) {
  if (!p || !['card', 'resources', 'briefing'].includes(p.type) || p.player !== 'I') return;
  let spent = sum(pre.isup) - sum(G.isup) + (p.type === 'briefing' ? (G.drewBriefing || 0) : 0);
  // Objetivo «Sangre mágica»: «Haces Rituales sin sacrificar Goblins; el Defensor sigue ganando sus relojes» → cuentan las unidades nominales de la carta (la 1.ª alternativa)
  if (p.type === 'card' && pre.sangre && r && r.use && ['bloodstones', 'possession', 'demon', 'specter', 'gale'].includes(p.card)) spent += sum(require('./data.js').ACTIONS[p.card].pay[0]);
  if (p.type === 'briefing') { // «draws 14 Units … receives 5 Wood» + «Exchange phase cards: cost 1 Hourglass» + «2 Hourglasses to use after the first Invader Action» (6 en el turno 1)
    const drew = sum(G.isup) - sum(pre.isup), wood = G.wood - pre.wood; // la compra de unidades y madera ocurre al empezar la carta, antes de la respuesta: se compara con la bolsa
    const bonus0 = Math.max(0, (pre.turn === 1 ? 6 : 2) - (pre.hgMalus || 0)); const swapped = (r.swaps && r.swaps.length > 0) || (G.line.slice(2, -1).join() !== pre.line);
    if (G.step === 'def' && G.hg !== bonus0 + (swapped ? 1 : 0)) out.push({ id: 'O-HG', msg: `Instrucciones: ${G.hg} relojes, esperado ${bonus0 + (swapped ? 1 : 0)} (cambio de cartas: ${swapped})` });
    if ((r.swaps && r.swaps.length) && !swapped) out.push({ id: 'O-HG', msg: 'cambio de cartas sin efecto' }); return; }
  if (p.type === 'resources' && r && r.unit) { const gain = G.wood - pre.wood, tbl = { G: 1, O: 2, T: 3 }[r.unit]; if (gain !== Math.min(tbl, pre.woodPool)) out.push({ id: 'O-RES', msg: `Recursos con ${r.unit}: madera +${gain}, esperado ${Math.min(tbl, pre.woodPool)}` }); }
  const first = !pre.firstActionDone; const bonus = first ? Math.max(0, (pre.turn === 1 ? 6 : 2) - (pre.hgMalus || 0)) : 0;
  const exp = spent + bonus; const defPrompt = game_prompt_is_def(G);
  if (defPrompt && G.hg !== exp) out.push({ id: 'O-HG', msg: `${p.type}${p.card ? ' ' + p.card : ''}: el Defensor tiene ${G.hg} relojes y debería tener ${exp} (unidades gastadas ${spent}, bonus ${bonus})` });
  if (!defPrompt && G.hg !== 0 && exp > 0) out.push({ id: 'O-HG', msg: `${p.type}: se esperaban ${exp} relojes pero no hay fase de Defensor` });
  if (p.type === 'card' && r && r.use && !(G.prompt && G.prompt.type === 'card' && G.prompt.card === p.card)) { const A = require('./data.js').ACTIONS[p.card]; const dw = pre.wood - G.wood; if (dw !== (A.wood || 0)) out.push({ id: 'O-WOOD', msg: `${p.card}: madera gastada ${dw} ≠ ${A.wood || 0}` }); }
}
function game_prompt_is_def(G) { return G.step === 'def'; }
const preSnap = G => ({ sangre: (G.objs || []).some(o => o.id === 'sangre' && o.state === 'active'), isup: clone(G.isup), wood: G.wood, firstActionDone: G.firstActionDone, turn: G.turn, hgMalus: G.hgMalus, pouchN: sum(G.pouch), woodPool: G.woodPool, hg: G.hg, line: G.line.slice(2, -1).join() });

// ---------------------------------------------------------------- Asalto: veneno, calderos, lanzas, detonación (a partir del estado al empezar el cuerpo a cuerpo)
//   O-POISON  «1 Marksman dies at this Wall section before Melee combat if the Invader has at least 1 Unit present» (no hay asalto en la muralla con Resplandor)
//   O-CAUL    «kill one unit of the corresponding type. Goblin Cauldron kills all Goblins» (no se resuelven con Torre de asedio)
//   O-POLE    «Kill the weakest of the indicated Invader Units on the Wall section»
//   O-DET     «Each Orc removed destroys one Wall component»
function hookAssault(game, out) {
  const G = game.G; let s0 = null, astage = G.astage;
  const WI = ['A','B','C','D','E','F','G','H','I'];
  Object.defineProperty(G, 'astage', { enumerable: true, configurable: true, get: () => astage, set: v => {
    if (v === 'melee' && astage !== 'melee') { s0 = { glare: G.glare, w: {}, log: G.log.length }; for (const w of WI) { const W = G.walls[w]; s0.w[w] = { iu: clone(W.iu), du: clone(W.du), poison: W.equip.includes('poison'), cauldrons: W.cauldrons.slice(), siege: W.siege.length > 0, comps: W.stone + W.woodc }; } }
    if ((v === null || v === 'over') && s0) { // fin del asalto: contrastar los registros del cuerpo a cuerpo con lo esperado
      const lines = G.log.slice(s0.log).map(e => e.txt || '');
      for (const w of WI) { const x = s0.w[w]; const fights = sum(x.iu) > 0 && s0.glare !== w;
        const pk = lines.filter(t => t.includes(`de la muralla ${w} al Hospital (Veneno)`) || t.includes(`de la muralla ${w} caen (Veneno)`)).length;
        const expP = fights && x.poison && x.du.M > 0 ? 1 : 0; if (pk !== expP) out.push({ id: 'O-POISON', msg: `muralla ${w}: veneno mató ${pk} arquero(s), esperado ${expP} (invasores ${sum(x.iu)}, arqueros ${x.du.M}, resplandor ${s0.glare === w})` });
        if (fights && !x.siege && x.cauldrons.length) { const u = { ...x.iu }; for (const c of x.cauldrons) { if (c === 'G') u.G = 0; else u[c] = Math.max(0, u[c] - 1); }
          const expK = sum(x.iu) - sum(u); const ck = lines.filter(t => t.endsWith(`en muralla ${w} (Caldero).`)).reduce((a, t) => a + (+/^Mueren (\d+)/.exec(t)[1]), 0);
          if (ck !== expK) out.push({ id: 'O-CAUL', msg: `muralla ${w}: los calderos ${x.cauldrons} mataron ${ck}, esperado ${expK} (invasores ${JSON.stringify(x.iu)})` }); }
        else if (fights && x.siege && x.cauldrons.length) { if (lines.some(t => t.endsWith(`en muralla ${w} (Caldero).`))) out.push({ id: 'O-CAUL', msg: `muralla ${w}: calderos resueltos con Torre de asedio` }); } }
      if (G.__agaria) { const A = G.__agaria; out.push({ id: 'O-AGARIA', msg: `Agaria en ${A.w}: murieron ${A.killed} unidades invasoras, esperado ${Math.min(A.V, A.before)} (V=${A.V}, había ${A.before})` }); G.__agaria = null; }
      s0 = null; }
    astage = v; } });
  const push0 = G.log.push.bind(G.log);
  G.log.push = function (e) { const r = push0(e); const t = e.txt || ''; let m;
    if ((m = /^Mueren (\d+) (Goblins?|Orcos?|Trol(?:s)?) en muralla ([A-I]) \(Lanza\)/.exec(t))) { const k = { Goblin: 'G', Goblins: 'G', Orco: 'O', Orcos: 'O', Trol: 'T', Trols: 'T' }[m[2]]; const c = G.lastCard && G.lastCard.card && G.lastCard.card.pole; const u = G.walls[m[3]].iu;
      if (!c || !c.includes(k)) out.push({ id: 'O-POLE', msg: `lanza mató ${k} pero la carta indica ${c}` });
      else for (const x of ['G', 'O', 'T']) if (D().INV_STR[x] < D().INV_STR[k] && c.includes(x) && u[x] > 0) out.push({ id: 'O-POLE', msg: `lanza mató ${k} habiendo ${x} más débil indicado` }); }
    if ((m = /^La Lanza de la torre \d+ no alcanza a nadie/.exec(t))) { const c = G.lastCard && G.lastCard.card && G.lastCard.card.pole; const tw = G.lastCard.who.replace('Lanza torre ', 'T'); const ws = require('./data.js').TOWERS[tw].walls; const present = ws.some(w => c && c.some(x => G.walls[w].iu[x] > 0) && false);
      void present; }
    if ((m = /^¡Esto es Agaria! Los defensores caídos en ([A-I]) \(fuerza (\d+)\) se cobran (\d+) unidades invasoras/.exec(t))) { G.__agaria = { w: m[1], V: +m[3], S: +m[2], before: sum(G.walls[m[1]].iu), killed: 0 }; if (+m[3] !== 3 * +m[2]) out.push({ id: 'O-AGARIA', msg: `Agaria: ${m[3]} ≠ 3×${m[2]}` }); }
    if ((m = /^Mueren (\d+) .* en muralla ([A-I]) \(¡Esto es Agaria!\)/.exec(t)) && G.__agaria) { G.__agaria.killed += +m[1]; const A = G.__agaria; if (A.killed > A.V) out.push({ id: 'O-AGARIA', msg: `Agaria mató ${A.killed} > ${A.V}` }); if (A.killed === Math.min(A.V, A.before)) G.__agaria = null; }
    if ((m = /^¡Detonación Orca en ([A-I])! (\d+) Orcos estallan y destruyen (\d+) componente/.exec(t))) { const W = G.walls[m[1]]; const n = +m[2], d = +m[3]; if (d !== n && (W.stone + W.woodc) !== 0) out.push({ id: 'O-DET', msg: `detonación ${m[1]}: ${n} orcos destruyen ${d} y quedan ${W.stone + W.woodc} componentes` }); if (d > n) out.push({ id: 'O-DET', msg: `destruye ${d} > ${n} orcos` }); }
    return r; };
}
const D = () => require('./data.js');

// ---------------------------------------------------------------- Maniobras
//   O-MOVE  Rutas, límites por origen (7 mayor / 5 menor), unidades recién llegadas que no pueden volver a moverse, conservación, Merodeadores
function manState() { return { turn: -1, k: -1, step: 99, moved: {}, fresh: {}, sap: {}, qm: 0 }; }
function moveOracle(M, pre, p, r, G, out) {
  if (!p || p.type !== 'maneuverMove') return;
  const Dd = D(); const fresh = (loc, t) => (M.fresh[loc] && M.fresh[loc][t]) || 0;
  if (p.step < M.step || p.k !== M.k || G.turn !== M.turn) { M.moved = {}; M.fresh = {}; M.sap = {}; M.k = p.k; M.turn = G.turn; M.qm = {}; M.mar = false; }
  M.step = p.step;
  const K = p.bonus ? 2 : (M.choice === 'major' ? 7 : 5); // Mayor: hasta 7; Menor: hasta 5 (reglamento p.8); el Objetivo «Asalto planificado» mueve 2
  if (p.k !== K) out.push({ id: 'O-MOVE', msg: `límite por origen ${p.k} ≠ ${K} (${M.choice})` });
  if (!r || r.kind !== 'move') return;
  const u = { G: 0, O: 0, T: 0, ...r.units }; const n = u.G + u.O + u.T + (u.siege || 0); const { from, to } = r; const bad = m => out.push({ id: 'O-MOVE', msg: `paso ${p.step} ${from}→${to} ${JSON.stringify(r.units)}: ${m}` });
  // 1) ruta permitida
  const edge = (a, b) => Dd.PATHS.some(q => q.from === a && q.to === b);
  if (p.step === 0) { if (from !== 'supply' || !Dd.WALLS[to] || n !== 1 || u.T) bad('el Túnel envía 1 Goblin u Orco del Suministro a una muralla'); }
  else if (p.step === 1) { const via = Dd.WALLS[to] && !edge(from, to) && Dd.RAMPART_IDS.some(v => edge(from, v) && edge(v, to) && pre.qm[v]); if (!Dd.RAMPART_IDS.includes(from) || !(edge(from, to) || via)) bad('de Trinchera solo por un Camino hacia delante (o saltando una Trinchera con Intendente)'); if (via && n !== 1) bad('el Intendente deja pasar 1 unidad'); }
  else if (p.step === 2) { const jump = Dd.WALLS[to] && !edge(from, to) && Dd.RAMPART_IDS.some(v => edge(from, v) && edge(v, to) && pre.qm[v]); if (!(edge(from, to) || jump)) bad('del Asentamiento solo por un Camino (o salto del Intendente)'); if (jump && n !== 1) bad('el Intendente deja pasar 1 unidad'); }
  else if (p.step === 3) { if (from !== 'supply' || !['WF', 'EF'].includes(to)) bad('del Suministro solo a un Asentamiento'); }
  // 2) no se mueven las unidades recién llegadas, y el límite por origen
  for (const t of ['G', 'O', 'T']) { const have = from === 'supply' ? pre.isup[t] : (Dd.AREAS[from] ? pre.areas[from][t] : pre.walls[from][t]); if (u[t] > have - fresh(from, t)) bad(`mueve ${u[t]} ${t} pero solo ${have - fresh(from, t)} no son recién llegados`); }
  const key = p.step === 3 ? 'sup>' + to : from; M.moved[key] = (M.moved[key] || 0) + n;
  if (M.moved[key] > K) bad(`${M.moved[key]} unidades desde ${key} > ${K}`);
  // 3) conservación: origen − unidades = destino + muertos en trampa + merodeadores
  const cnt = (S, loc, t) => loc === 'supply' ? S.isup[t] : Dd.AREAS[loc] ? S.areas[loc][t] : S.walls[loc][t];
  const curAt = (loc, t) => loc === 'supply' ? G.isup[t] : Dd.AREAS[loc] ? G.areas[loc].u[t] : G.walls[loc].iu[t];
  const deadNow = { G: G.dead.G - pre.dead.G, O: G.dead.O - pre.dead.O, T: G.dead.T - pre.dead.T };
  for (const t of ['G', 'O', 'T']) { const out_ = cnt(pre, from, t) - curAt(from, t); if (out_ !== u[t]) bad(`el origen pierde ${out_} ${t}, no ${u[t]}`);
    const inn = curAt(to, t) - cnt(pre, to, t); const mar = to === 'R7' ? (pre.marauders[t] - G.marauders[t] + (pre.pouch[t] - G.pouch[t])) : 0; // los Merodeadores salen de su espacio y se reponen de la bolsa
    const marIn = to === 'R7' ? (pre.marauders[t] - G.marauders[t]) + (pre.pouch[t] - G.pouch[t]) : 0; void mar;
    const exp = u[t] - deadNow[t] + (to === 'R7' ? (pre.marauders[t] - G.marauders[t] + (G.marauders[t] - pre.marauders[t] - (pre.pouch[t] - G.pouch[t]) + (pre.pouch[t] - G.pouch[t]))) : 0);
    void exp; void marIn;
    // llegada = enviadas − muertas en trampa + merodeadores que se unen (solo Trinchera 7, una vez por Maniobra)
    const joined = inn - (u[t] - deadNow[t]); if (joined < 0) bad(`al destino llegan ${inn} ${t} (enviadas ${u[t]}, muertas ${deadNow[t]})`);
    if (joined > 0) { if (to !== 'R7' || t === 'T') bad(`llegan ${joined} ${t} de más`); else { if (M.mar) bad('los Merodeadores se unen más de una vez en la Maniobra'); } }
    M['j' + t] = joined; }
  const jn = (M.jG || 0) + (M.jO || 0);
  if (jn > 0) { M.mar = true; if (jn > 2) bad(`se unen ${jn} Merodeadores (son 2)`); if (to === 'R7' && jn > 0) { for (const t of ['G', 'O']) { const j = M['j' + t] || 0; const fromSpace = pre.marauders[t] - G.marauders[t], fromPouch = pre.pouch[t] - G.pouch[t]; if (j !== fromSpace + fromPouch) bad(`Merodeadores ${t}: llegan ${j} y salen ${fromSpace} del espacio + ${fromPouch} de la bolsa`); if (fromPouch > 0 && pre.marauders[t] > 0) bad(`Merodeadores ${t} robados de la bolsa teniendo unidad en el espacio`); } } }
  // fresh
  M.fresh[to] = M.fresh[to] || {}; for (const t of ['G', 'O', 'T']) M.fresh[to][t] = (M.fresh[to][t] || 0) + (curAt(to, t) - cnt(pre, to, t));
}
const fullSnap = G => ({ qm: Object.fromEntries(Object.keys(G.areas).map(a => [a, G.areas[a].train.includes('quartermaster')])), isup: clone(G.isup), dead: clone(G.dead), pouch: clone(G.pouch), marauders: clone(G.marauders), areas: Object.fromEntries(Object.keys(G.areas).map(a => [a, clone(G.areas[a].u)])), walls: Object.fromEntries(Object.keys(G.walls).map(w => [w, clone(G.walls[w].iu)])), traps: Object.fromEntries(Object.keys(G.paths).map(id => [id, G.paths[id].trap ? G.paths[id].trap.type : null])) });

// ---------------------------------------------------------------- Oráculos sobre las preguntas del motor
//   O-VOLLEY  «Marksmen on Walls not engaged in Melee fire at the Ramparts connected by Paths; Marksmen in a Tower at the Rampart opposite» (+ Bendición)
//   O-MACH    Ballesta/Catapulta: muralla conectada por un Camino; Trabuquete: cualquier muralla de su lado (Objetivo «Ni una sola piedra» amplía)
//   O-CANNON  Cañón: Asentamiento de su lado o Trinchera enfrente/adyacente
function promptOracle(G, p, out) {
  const Dd = D(); const A = Dd.AREAS, W = Dd.WALLS, T = Dd.TOWERS; const tt = o => Object.values(o).reduce((a, b) => a + b, 0);
  if (p.type === 'volley') {
    const exp = {}; const hasU = r => tt(G.areas[r].u) > 0;
    for (const w of Dd.WALL_IDS) { const Wl = G.walls[w]; if (Wl.du.M > 0 && tt(Wl.iu) === 0) exp[w] = { n: Wl.du.M, side: W[w].side, opts: Dd.PATHS.filter(q => q.to === w && A[q.from] && A[q.from].kind === 'R').map(q => q.from) }; }
    for (const t of Dd.TOWER_IDS) if (G.towers[t].m > 0) exp[t] = { n: G.towers[t].m, side: T[t].side, opts: T[t].opp.slice() };
    for (const id in exp) { const x = exp[id]; if (G.blessing === x.side) x.opts = Dd.RAMPART_IDS.filter(r => A[r].side === x.side); x.opts = x.opts.filter(hasU).sort(); if (!x.opts.length) delete exp[id]; }
    const got = {}; for (const x of p.sources) got[x.id] = { n: x.n, opts: x.opts.slice().sort() };
    const a = JSON.stringify(Object.keys(exp).sort().map(k => [k, exp[k].n, exp[k].opts])), b = JSON.stringify(Object.keys(got).sort().map(k => [k, got[k].n, got[k].opts]));
    if (a !== b) out.push({ id: 'O-VOLLEY', msg: `fuentes de la descarga: motor ${b} / reglamento ${a}` }); }
  if (p.type === 'machineTarget') { const m = G.machines[p.machine]; const pied = G.objs.some(o => o.id === 'piedra' && o.state === 'active'); const side = A[m.loc].side; let e;
    if (m.type === 'trebuchet') e = pied ? Dd.WALL_IDS : Dd.WALL_IDS.filter(w => W[w].side === side);
    else if (m.type === 'catapult' && pied) e = Dd.WALL_IDS.filter(w => W[w].side === side);
    else e = Dd.PATHS.filter(q => q.from === m.loc && W[q.to]).map(q => q.to);
    e = e.filter(w => w !== G.glare).sort(); const g2 = p.opts.slice().sort(); if (JSON.stringify(e) !== JSON.stringify(g2)) out.push({ id: 'O-MACH', msg: `${m.type} en ${m.loc}: objetivos motor ${g2} / reglamento ${e}` }); }
  if (p.type === 'cannonTarget') { const t = p.tower; const e = [T[t].side === 'W' ? 'WF' : 'EF', ...T[t].adj, ...T[t].opp].filter((x, i, a) => a.indexOf(x) === i && tt(G.areas[x].u) > 0).sort(); const g2 = p.opts.slice().sort();
    if (JSON.stringify(e) !== JSON.stringify(g2)) out.push({ id: 'O-CANNON', msg: `cañón ${t}: objetivos motor ${g2} / reglamento ${e}` }); }
}
// Trampas: «Troll – Kill 1 troll; Goblin – Kill all goblins» al cruzar el Camino
function trapOracle(pre, G, p, r, out) {
  const Dd = D(); if (!r || r.kind !== 'move' || p.step === 0 || p.step === 3) return;
  if (p.step === 0 || p.step === 3) return; const u = { G: 0, T: 0, ...r.units }; const edges = (a, b) => Dd.PATHS.filter(q => q.from === a && q.to === b);
  const routes = []; if (Dd.WALLS[r.to] && !edges(r.from, r.to).length) { for (const via of Dd.RAMPART_IDS) if (edges(r.from, via).length && edges(via, r.to).length) routes.push([edges(r.from, via)[0], edges(via, r.to)[0]]); } else routes.push([edges(r.from, r.to)[0]]);
  const dead = { G: G.dead.G - pre.dead.G, T: G.dead.T - pre.dead.T }; G.__trolled = G.__trolled || {}; const mk = G.turn + '|' + p.k + '|'; // Troll: 1 por acción de Maniobra y Camino (FAQ de BGG)
  let used = null; const okAny = routes.some(rt => { let g = u.G, t = u.T, dg = 0, dt = 0; const hits = []; for (const q of rt) { const tr = pre.traps[q.id]; if (!tr) continue; if (tr === 'G' && g > 0) { dg += g; g = 0; } else if (tr === 'T' && t > 0 && !G.__trolled[mk + q.id]) { dt++; t--; hits.push(mk + q.id); } } if (dg === dead.G && dt === dead.T) { used = hits; return true; } return false; });
  if (okAny) for (const h of used) G.__trolled[h] = true;
  if (!okAny) out.push({ id: 'O-TRAP', msg: `${r.from}→${r.to} ${JSON.stringify(r.units)}: muertos por trampa G${dead.G}/T${dead.T} no concuerdan con las trampas ${JSON.stringify(routes.map(rt => rt.map(q => pre.traps[q.id] || '-')))}` });
}
module.exports = { hookEnd, hookAssault, stepOracle, preSnap, moveOracle, manState, fullSnap, promptOracle, trapOracle };
