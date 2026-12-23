// Auditor de reglas de Stronghold 2ª ed.: se engancha a partidas jugadas por la IA (autojuego) y, en cada paso,
// comprueba el estado del motor contra el reglamento v1.3, la hoja de acciones y las FAQ v2.0.
// Tres tipos de comprobación:
//   INV  invariantes del estado (límites de componentes, espacios, conservación de piezas, relojes...)
//   ORA  oráculos independientes (Fuerza, brecha, costes) recalculados a partir del texto del reglamento, no del motor
//   FUZZ respuestas inválidas o alteradas: el motor debe rechazarlas sin tocar el estado, y si acepta alguna, el estado resultante debe seguir cumpliendo INV
const path = require('path');
const E = require('./engine.js');
const D = require('./data.js');
const AI = require('./ai.js');
const L = require('./ai_learned.js');
const { WALLS, WALL_IDS, AREAS, AREA_IDS, RAMPART_IDS, TOWERS, TOWER_IDS, PATHS, HEROES, ACTIONS, DACTIONS, BARRACKS_CAP, TOKEN_LIMITS, PHASE_CARDS, OBJECTIVES, PLANS, INV_STR, DEF_STR, HERO_ORDERS } = D;
const tot = u => Object.values(u).reduce((a, b) => a + (b || 0), 0);

// ---------------------------------------------------------------- registro de reglas
// Cada comprobación lleva el id de la regla y su fuente. RULES[id] = {src, text}
const RULES = {};
function rule(id, src, text) { RULES[id] = { src, text }; return id; }

// ---------------------------------------------------------------- invariantes de estado
function checkState(G, prompt) {
  const v = [];
  const bad = (id, msg) => v.push({ id, msg });
  const nonneg = (o, name, id) => { for (const k in o) if (!(o[k] >= 0) || o[k] !== Math.floor(o[k])) bad(id, `${name}.${k}=${o[k]}`); };

  // -- FAQ (Portal Games): «Para destruir una sección de muro hay que retirar todas sus piezas… si el Defensor reconstruye, la sección sigue contando»
  { const R_DEST = rule('R-DESTR', 'FAQ Portal: Not a Single Stone / Experienced Gunners', 'Una sección sin piezas queda destruida para siempre a efectos de objetivos.');
    G.__zeroSeen = G.__zeroSeen || {};
    for (const w of WALL_IDS) if (G.walls[w].stone + G.walls[w].woodc === 0) G.__zeroSeen[w] = true;
    for (const w of WALL_IDS) { if (G.__zeroSeen[w] && !(G.destroyedW && G.destroyedW[w])) bad(R_DEST, `muralla ${w} se quedó sin piezas y no consta como destruida`); } }
  // -- piezas: reglamento p.2 «all components are limited to those provided»
  const R_COMP = rule('R-COMP', 'Reglamento p.2', 'Todos los componentes están limitados a los de la caja (excepto los relojes).');
  for (const k of ['G', 'O', 'T']) {
    const board = AREA_IDS.reduce((a, x) => a + G.areas[x].u[k], 0) + WALL_IDS.reduce((a, w) => a + G.walls[w].iu[k], 0);
    const all = G.pouch[k] + G.isup[k] + G.dead[k] + board + G.marauders[k];
    const max = { G: 60, O: 100, T: 40 }[k];
    if (all > max) bad(R_COMP, `unidades invasoras ${k}: ${all} > ${max}`);
    G.__invSeen = G.__invSeen || {}; // las unidades solo pueden salir del juego, nunca aparecer
    if (G.__invSeen[k] !== undefined && all > G.__invSeen[k]) bad(R_COMP, `aparecen unidades invasoras ${k}: ${G.__invSeen[k]} → ${all}`);
    G.__invSeen[k] = all;
    G.__deadSeen = G.__deadSeen || {}; if (G.__deadSeen[k] !== undefined && G.dead[k] < G.__deadSeen[k]) bad(R_COMP, `las bajas invasoras ${k} vuelven al juego (${G.__deadSeen[k]} → ${G.dead[k]}): «killed and removed from the game»`); G.__deadSeen[k] = G.dead[k];
  }
  nonneg(G.pouch, 'bolsa', R_COMP); nonneg(G.isup, 'suministro', R_COMP); nonneg(G.dead, 'muertos', R_COMP); nonneg(G.marauders, 'merodeadores', R_COMP);
  const dg = G.dgone || { M: 0, S: 0, V: 0 };
  for (const k of ['M', 'S', 'V']) {
    const on = WALL_IDS.reduce((a, w) => a + G.walls[w].du[k], 0) + (k === 'M' ? TOWER_IDS.reduce((a, t) => a + G.towers[t].m, 0) : 0);
    const inB = Object.values(G.bunits || {}).reduce((x, u) => x + (u[k] || 0), 0); // unidades alojadas en edificios por la Orden Heroica «Al edificio»
    const all = G.dsup[k] + G.courtyard[k] + G.barracks[k] + G.guards[k] + G.hospital[k] + on + inB + (dg[k] || 0);
    const max = { M: 17, S: 20, V: 4 }[k];
    if (all !== max) bad(R_COMP, `unidades defensoras ${k}: ${all} ≠ ${max}`);
  }
  for (const [n, o] of [['dsup', G.dsup], ['patio', G.courtyard], ['cuarteles', G.barracks], ['garita', G.guards], ['hospital', G.hospital]]) nonneg(o, n, R_COMP);
  // 20 madera
  { const woodTot = G.wood + G.woodPool + G.woodSpent; if (woodTot !== 20) bad(R_COMP, `madera ${woodTot} ≠ 20`); if (G.wood < 0 || G.woodPool < 0) bad(R_COMP, 'madera negativa'); }
  // 23 componentes de muro
  { const c = G.comps + WALL_IDS.reduce((a, w) => a + G.walls[w].stone + G.walls[w].woodc, 0); if (c !== 23) bad(R_COMP, `componentes de muro ${c} ≠ 23`);
    for (const w of WALL_IDS) if (G.walls[w].stone < 0 || G.walls[w].woodc < 0) bad(R_COMP, `componentes negativos en ${w}`); }
  // 36 cartas de máquina (10 impactos, 26 fallos)
  { let H = G.hitSup.H, M = G.hitSup.M; for (const id in G.machines) { const m = G.machines[id]; if (m.deck) for (const c of m.deck) c === 'H' ? H++ : M++; }
    if (H !== 10 || M !== 26) bad(R_COMP, `cartas de máquina H${H}/M${M} ≠ 10/26`); }
  // límites por tipo
  for (const [k, lim, n] of [['cannon', 3, 'Cañones'], ['pole', 3, 'Lanzas'], ['baywindow', 3, 'Ventanas']]) { const c = TOWER_IDS.filter(t => G.towers[t].mach === k).length; if (c > lim) bad(R_COMP, `${n} ${c} > ${lim}`); }
  for (const c of ['T', 'O', 'G']) { const n = WALL_IDS.reduce((a, w) => a + G.walls[w].cauldrons.filter(x => x === c).length, 0); if (n > 3) bad(R_COMP, `Calderos ${c}: ${n} > 3`); }
  if (WALL_IDS.filter(w => G.walls[w].dladder).length > 3) bad(R_COMP, 'más de 3 Escaleras del Defensor');
  { const ts = { G: 0, T: 0, S: 0 }; for (const p of PATHS) { const t = G.paths[p.id].trap; if (t) ts[t.type]++; } for (const k in ts) if (ts[k] + G.traps[k] !== 3) bad(R_COMP, `Trampas ${k}: ${ts[k]} colocadas + ${G.traps[k]} ≠ 3`); }
  if (Object.keys(G.spies).length > 3) bad(R_COMP, 'más de 3 Espías');
  { const sab = Object.values(G.sab).reduce((a, b) => a + b, 0); if (sab > 3) bad(R_COMP, `Saboteadores ${sab} > 3`); }
  for (const e of ['banner', 'ladder', 'sap', 'poison']) if (WALL_IDS.filter(w => G.walls[w].equip.includes(e)).length > 3) bad(R_COMP, `más de 3 fichas de ${e}`);
  if (PATHS.filter(p => G.paths[p.id].bridge).length > 3) bad(R_COMP, 'más de 3 Puentes');
  for (const t of ['quartermaster', 'trenchmaster']) if (RAMPART_IDS.filter(r => G.areas[r].train.includes(t)).length > 3) bad(R_COMP, `más de 3 ${t}`);
  { const ms = Object.values(G.machines); const bar = ms.filter(m => ['ballista', 'catapult', 'trebuchet'].includes(m.type)).length;
    if (bar > 4) bad(rule('R-MACH4', 'Reglamento p.7 Fase 2', 'El máximo de armas de asedio (Ballesta, Catapulta, Trabuquete) en el tablero es 4.'), `armas ${bar}`);
    const lim = { ballista: 3, catapult: 3, trebuchet: 2, mantelet: 3, siege: 3 };
    for (const t in lim) if (ms.filter(m => m.type === t).length > lim[t]) bad(R_COMP, `${t} > ${lim[t]}`); }

  // -- espacios del tablero: reglamento p.3
  const R_CAP = rule('R-CAP', 'Reglamento p.3', 'Cada Asentamiento admite 10 unidades invasoras y cada Trinchera 7; las muralla, las plazas de su tablero. Solo una pieza por espacio.');
  for (const a of AREA_IDS) { if (tot(G.areas[a].u) > AREAS[a].cap) bad(R_CAP, `${a}: ${tot(G.areas[a].u)} > ${AREAS[a].cap}`); nonneg(G.areas[a].u, a, R_CAP);
    if (G.areas[a].mach.length > 2) bad(R_CAP, `${a}: ${G.areas[a].mach.length} fichas de máquina (2 espacios)`);
    if (AREAS[a].kind === 'R') { const tr = G.areas[a].train; if (tr.length > 2 || new Set(tr).size !== tr.length) bad(rule('R-TRAIN', 'Reglamento p.7 Fase 4', 'Pueden coexistir hasta 2 fichas de Entrenamiento distintas en cada Trinchera.'), `${a}: ${tr}`); } }
  for (const w of WALL_IDS) { const W = G.walls[w];
    const ic = WALLS[w].inv.length + (W.equip.includes('ladder') ? 1 : 0); if (tot(W.iu) > ic) bad(R_CAP, `muralla ${w}: ${tot(W.iu)} invasores > ${ic}`);
    const dc = WALLS[w].def.length + (W.dladder ? 1 : 0); if (tot(W.du) > dc) bad(R_CAP, `muralla ${w}: ${tot(W.du)} defensores > ${dc}`);
    nonneg(W.iu, 'iu' + w, R_CAP); nonneg(W.du, 'du' + w, R_CAP);
    if (W.equip.length > 2 || new Set(W.equip).size !== W.equip.length) bad(rule('R-EQUIP2', 'Reglamento p.7 Fase 3', 'Cada muralla admite como máximo 2 fichas de equipo distintas.'), `${w}: ${W.equip}`);
    if (W.cauldrons.length > WALLS[w].cauldrons.length) bad(rule('R-CAUL', 'Tablero 2ª ed.', 'Solo hay tantos Calderos por muralla como espacios de Caldero impresos.'), `${w}: ${W.cauldrons.length} > ${WALLS[w].cauldrons.length}`);
    if (W.heroes.length > 1) bad(rule('R-HERO1', 'Reglamento p.3', 'Solo una pieza por espacio: un único espacio de Héroe por muralla.'), `${w}: ${W.heroes}`);
    if (W.siege.length > 0 && tot(W.iu) === 0) {/* torre de asedio sin infantería: legal */}
    if (W.order && (!W.order.type)) bad('R-ORD', `orden vacía en ${w}`);
  }
  for (const t of TOWER_IDS) { const T = G.towers[t]; if (T.m > 2) bad(rule('R-TOWER', 'Reglamento p.3', 'Cada Torre admite una máquina del Defensor y hasta 2 Arqueros.'), `torre ${t}: ${T.m} arqueros`); if (T.m < 0) bad('R-TOWER', `${t} m<0`);
    if (T.mach && !['cannon', 'pole', 'baywindow'].includes(T.mach)) bad('R-TOWER', `${t}: ${T.mach}`); }
  if (G.barracks.M > BARRACKS_CAP.M || G.barracks.S > BARRACKS_CAP.S || G.barracks.V > BARRACKS_CAP.V) bad(rule('R-BARR', 'Tablero/hoja', 'Cuarteles: 3 Arqueros, 2 Soldados y 2 Veteranos como máximo.'), JSON.stringify(G.barracks));
  if (G.guards.M > 1 || G.guards.S || G.guards.V) bad(rule('R-GUARD', 'Tablero/hoja', 'La Garita tiene un único espacio de Arquero.'), JSON.stringify(G.guards));
  // héroes: cada héroe en un solo sitio, solo murallas y Patio
  for (const h of ['officer', 'warrior']) { const where = []; if (G.heroCourt.includes(h)) where.push('courtyard'); for (const w of WALL_IDS) if (G.walls[w].heroes.includes(h)) where.push(w);
    if (where.length > 1) bad('R-HERO1', `${h} en varios sitios ${where}`); if (where.length === 0 && !G.heroGone[h]) bad('R-HERO1', `${h} desaparecido`); if (where.length && G.heroGone[h]) bad('R-HERO1', `${h} retirado pero presente`); }

  // -- relojes: «After each Invader Action, the Defender must spend all the Hourglasses»
  const R_HG = rule('R-HG', 'Reglamento p.6', 'Tras cada acción del Invasor el Defensor debe gastar todos los relojes que tenga; solo entonces sigue el Invasor.');
  if (G.hg < 0 || G.hgW < 0) bad(R_HG, `relojes negativos ${G.hg}/${G.hgW}`);
  if (prompt && prompt.player === 'I' && prompt.type === 'card' && (G.hg !== 0 || G.hgW !== 0)) bad(R_HG, `el Invasor actúa con ${G.hg} relojes sin gastar (Taller ${G.hgW})`);
  // Taller: reloj por acción ≤ coste
  for (const k in DACTIONS) { const c = DACTIONS[k].cost + (G.sab[DACTIONS[k].b] || 0); if ((G.progress[k] || 0) > c && !(!(G.sab[DACTIONS[k].b] || 0) && !G.done[k])) bad(rule('R-DCOST', 'Hoja de acciones', 'Cada acción del Defensor cuesta su número de relojes; al reunirlos se completa. (Excepción: acción ya pagada tras retirar un Saboteador (sin o con objetivo válido en ese momento): queda pendiente, con relojes de sobra, hasta que el Defensor la complete sin gastar más relojes.)'), `${k}: ${G.progress[k]} > ${c}`); if ((G.progress[k] || 0) < 0) bad('R-DCOST', `${k} progreso negativo`); }

  // -- cartas de acción: p.4 y p.6
  const R_LINE = rule('R-LINE', 'Reglamento p.4', 'Las cartas forman una línea en orden ascendente de fase; las de fase 1 y 6 son fijas; no se retiran/cambian.');
  if (G.line.length) { const ph = G.line.map(k => ACTIONS[k].ph); for (let i = 1; i < ph.length; i++) if (ph[i] < ph[i - 1]) bad(R_LINE, `línea desordenada ${G.line}`);
    if (G.line[0] !== 'briefing' || G.line[1] !== 'resources' || G.line[G.line.length - 1] !== 'maneuver') bad(R_LINE, `fijas movidas ${G.line}`);
    const all = [...G.line, ...G.csup]; if (new Set(all).size !== all.length) bad(R_LINE, 'carta repetida');
    for (const k of G.line.slice(2, -1)) if (G.csup.includes(k)) bad(R_LINE, `${k} en línea y reserva`);
    if (G.step !== 'setup' && all.length !== 2 + 3 * 4 + 1 && all.length !== 3 + 12 && all.length !== 15 && !(G.objs.some(o => o.id === 'brujos' && o.state === 'active') && all.length === 17)) bad(R_LINE, `cartas ${all.length} ≠ 15`); }
  // espías: solo en cartas de fases 2–5
  for (const k in G.spies) if (ACTIONS[k].ph < 2 || ACTIONS[k].ph > 5) bad(rule('R-SPY', 'Hoja de acciones', 'El Espía va sobre una carta de acción de Invasión (fases 2–5).'), k);
  // rituales: máx. 1 objetivo y 2 faroles por Ritual jugado
  { const by = {}; for (const r of G.rituals) { by[r.type] = by[r.type] || { t: 0, b: 0, locs: new Set() }; r.target ? by[r.type].t++ : by[r.type].b++; by[r.type].locs.add(r.loc); }
    for (const t in by) { const x = by[t]; if (x.t > 1 || x.b > 2 || x.locs.size !== x.t + x.b) bad(rule('R-RIT', 'Reglamento p.8', 'Cada Ritual: 1 ficha de Objetivo y 2 de Farol, en espacios distintos.'), `${t}: ${x.t}/${x.b}/${x.locs.size}`); } }
  // órdenes: pool + puestas = 5 (1 furia, 1 det, 1 call, 2 bluff) menos las retiradas
  { const on = WALL_IDS.filter(w => G.walls[w].order).map(w => G.walls[w].order.type); const n = on.length + G.orders.pool.length + G.orders.removed.length; if (n !== 5) bad(rule('R-ORD5', 'Reglamento p.2', '5 losetas de Orden del Invasor.'), `órdenes ${n} ≠ 5`);
    for (const t of ['fury', 'det', 'call', 'bluff']) { const lim = t === 'bluff' ? 2 : 1; const c = on.filter(x => x === t).length + G.orders.pool.filter(x => x === t).length + G.orders.removed.filter(x => x === t).length; if (c !== lim) bad('R-ORD5', `orden ${t}: ${c} ≠ ${lim}`); } }
  // turno y victoria
  if (G.turn > 8 || G.turn < 1) bad(rule('R-TURN', 'Reglamento p.1', 'La partida dura 7 turnos.'), `turno ${G.turn}`);
  if (G.winner === 'I' && !G.breach) bad(rule('R-WIN', 'Reglamento p.1/12', 'El Invasor solo gana abriendo brecha en una muralla.'), 'victoria invasora sin brecha');
  if (G.winner === 'D' && G.turn < 8) bad(rule('R-WIN', 'Reglamento p.1', 'El Defensor gana si la fortaleza resiste los 7 turnos.'), `victoria defensora en el turno ${G.turn}`);
  // maniobra: máx. por origen (5 / 7)
  if (G.man && G.man.moved) for (const k in G.man.moved) { /* validado en oráculo de movimiento */ }
  return v;
}

// ---------------------------------------------------------------- oráculos (a partir del texto del reglamento)
// Fuerza del Invasor en una muralla: Goblin 1 (3 con Furia), Orco 2, Trol 3, Estandarte +1
function oracleInv(G, w, fury) { const W = G.walls[w]; return W.iu.G * (fury ? 3 : 1) + W.iu.O * 2 + W.iu.T * 3 + (W.equip.includes('banner') && tot(W.iu) > 0 ? 1 : 0); }
// Fuerza del Defensor: Arquero 1, Soldado 2, Veterano 3, componentes 1 (no con Torre de asedio), Ventana voladiza con Arquero +1, Oficial 3, Guerrero 2, Sangre y sudor +2
function oracleDef(G, w) { const W = G.walls[w]; let s = W.du.M + 2 * W.du.S + 3 * W.du.V;
  if (!W.siege.length) s += W.stone + W.woodc;
  for (const t of TOWER_IDS) if (TOWERS[t].walls.includes(w) && G.towers[t].mach === 'baywindow' && G.towers[t].m > 0) s += 1;
  for (const h of W.heroes) s += h === 'officer' ? 3 : 2;
  if (G.fx.sudor && G.fx.sudor.wall === w && W.heroes.includes(G.fx.sudor.hero)) s += 2;
  return s; }
const oracleDefUnits = (G, w) => { const W = G.walls[w]; return W.du.M + 2 * W.du.S + 3 * W.du.V; };

const RO_STR = rule('O-STR', 'Reglamento p.12 «Resolving Strength»', 'Fuerza invasora: Goblin 1 (3 con Furia), Orco 2, Trol 3, Estandarte 1. Fuerza defensora: Arquero 1, Soldado 2, Veterano 3, componente 1, Ventana con Arquero 1, Oficial 3, Guerrero 2.');
const RO_BREACH = rule('O-BREACH', 'Reglamento p.12 «Breaching the Stronghold» + FAQ', 'Si tras resolver la Fuerza la ventaja supera la Fuerza de las unidades defensoras, el Invasor abre brecha y gana de inmediato (los Héroes no son unidades).');
const RO_ADV = rule('O-ADV', 'Reglamento p.12 «Strength Advantage»', 'Gana el combate quien tiene más Fuerza; el perdedor pierde unidades por la diferencia (ventaja), nunca más que ella y la reduce a 0 si puede.');

// Engancha un oráculo a las entradas del registro de la partida (el estado es el del momento exacto del mensaje)
function hookLog(game, out, cov) {
  const G = game.G;
  const origPush = G.log.push.bind(G.log); let furyKilled = 0;
  G.log.push = function (e) {
    const r = origPush(e); const t = e.txt;
    let m;
    if ((m = /^Mueren (\d+) .*\(Furia: antes de las bajas\)/.exec(t))) furyKilled = +m[1];
    if ((m = /^Muralla ([A-I]): Invasor (\d+) vs Defensor (\d+)\./.exec(t))) {
      const w = m[1]; const W = G.walls[w];
      // La Furia mata a los Goblins antes del mensaje: se usan las unidades invasoras de antes de responder
      const curIu = W.iu; W.iu = { ...curIu, G: curIu.G + (/El Defensor gana/.test(t) ? furyKilled : 0) }; furyKilled = 0;
      const fury = W.order && W.order.type === 'fury' && W.iu.G > 0 && W.order.up;
      let I, Dd; try { I = oracleInv(G, w, fury); Dd = oracleDef(G, w); } finally { W.iu = curIu; }
      if (I !== +m[2] || Dd !== +m[3]) out.push({ id: RO_STR, msg: `muralla ${w}: motor ${m[2]}-${m[3]} / oráculo ${I}-${Dd} (${JSON.stringify({ iu: W.iu, du: W.du, st: W.stone, wc: W.woodc, h: W.heroes, eq: W.equip, sg: W.siege.length })})` });
      cov.str = (cov.str || 0) + 1;
      if (/LA FORTALEZA HA CAÍDO/.test(t)) { const adv = I - Dd; if (!(adv > oracleDefUnits(G, w))) out.push({ id: RO_BREACH, msg: `brecha en ${w} con ventaja ${adv} ≤ ${oracleDefUnits(G, w)}` }); cov.breach = (cov.breach || 0) + 1; }
      else if (I > Dd && I - Dd > oracleDefUnits(G, w)) out.push({ id: RO_BREACH, msg: `muralla ${w}: ventaja ${I - Dd} > unidades ${oracleDefUnits(G, w)} y no hubo brecha` });
    }
    return r;
  };
}

// Oráculo de bajas: cuando el motor pide elegir bajas por ventaja, las opciones válidas deben cumplir «pierde la ventaja, nunca más, y si puede la reduce a 0»
function checkPickPrompt(G, p) {
  const v = [];
  if (p.type === 'pick' && p.rule && p.rule.adv !== undefined && p.rule.str && p.pool) {
    const pool = p.pool, str = p.rule.str, adv = p.rule.adv;
    // mejor resto alcanzable, calculado por fuerza bruta independiente
    const ks = Object.keys(pool); let best = adv;
    const rec = (i, sum) => { if (sum > adv) return; if (i === ks.length) { best = Math.min(best, adv - sum); return; } for (let n = 0; n <= pool[ks[i]]; n++) { rec(i + 1, sum + n * str[ks[i]]); if (sum + n * str[ks[i]] > adv) break; } };
    rec(0, 0);
    if (p.rule.best !== undefined && p.rule.best !== best) v.push({ id: RO_ADV, msg: `mejor resto motor ${p.rule.best} ≠ oráculo ${best} (adv ${adv}, pool ${JSON.stringify(pool)})` });
  }
  return v;
}

module.exports = { E, D, AI, L, RULES, rule, checkState, hookLog, checkPickPrompt, oracleInv, oracleDef, tot };
