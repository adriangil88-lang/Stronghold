// Oráculo 5 (quinta ronda, independiente): ÁRBITRO BILATERAL DE LEGALIDAD DEL DEFENSOR (movimiento, canje, héroes y Órdenes Heroicas).
// Redactado desde el reglamento p.10-11 (Mover unidades y héroes / Canje / Héroes / Órdenes Heroicas) sin llamar a ninguna función del motor:
// dado el estado ANTES de la respuesta, decide si la respuesta es legal (true), ilegal (false) o no concluyente (null). El motor debe aceptar
// exactamente las legales y rechazar exactamente las ilegales  →  O-DLEGAL-ACC (acepta una ilegal) / O-DLEGAL-REJ (rechaza una legal).
const D = require('./data.js');
const sum = o => Object.values(o || {}).reduce((a, b) => a + (b || 0), 0);
const KIND = ['M', 'S', 'V'];
const isWall = x => typeof x === 'string' && Object.prototype.hasOwnProperty.call(D.WALLS, x);
const isTower = x => typeof x === 'string' && Object.prototype.hasOwnProperty.call(D.TOWERS, x);
const NOUNIT = new Set(['forge', 'workshop', 'scouts', 'cathedral', 'hospital']);          // «The Defender cannot move Units to the Forge, the Workshop, the Scouts, the Hospital or the Cathedral»
const BUILD = x => typeof x === 'string' && (x === 'courtyard' || x === 'barracks' || x === 'guards' || NOUNIT.has(x));
const CAP = { barracks: { M: D.BUILDINGS.barracks.slots.M.length, S: D.BUILDINGS.barracks.slots.S.length, V: D.BUILDINGS.barracks.slots.V.length }, guards: D.BUILDINGS.guards.slots.M.length };
function present(G, loc, u) { // ¿hay una unidad de tipo u en loc?
  if (!KIND.includes(u)) return false;
  if (isWall(loc)) return (G.walls[loc].du[u] || 0) > 0;
  if (isTower(loc)) return u === 'M' && G.towers[loc].m > 0;
  if (loc === 'courtyard') return (G.courtyard[u] || 0) > 0;
  if (loc === 'barracks') return (G.barracks[u] || 0) > 0;
  if (loc === 'guards') return u === 'M' && (G.guards.M || 0) > 0;
  if (NOUNIT.has(loc)) return !!(G.bunits && G.bunits[loc] && G.bunits[loc][u] > 0);
  return false; }
function room(G, loc, u) {
  if (isWall(loc)) return sum(G.walls[loc].du) < D.WALLS[loc].def.length + (G.walls[loc].dladder ? 1 : 0);   // espacios de unidad + extra de la Escalera
  if (isTower(loc)) return u === 'M' && G.towers[loc].m < 2;                                                   // solo Arqueros en Torres (2 espacios)
  if (loc === 'courtyard') return true;                                                                       // «The Courtyard may hold an unlimited number of Units»
  if (loc === 'barracks') return (G.barracks[u] || 0) < CAP.barracks[u];
  if (loc === 'guards') return u === 'M' && sum(G.guards) < CAP.guards;
  return false; }
function linked(a, b) { // conexiones del reglamento
  if (a === b) return false;
  const bld = x => BUILD(x);
  if (bld(a)) return isWall(b) || isTower(b) || bld(b);                       // «from a Building or the Courtyard to any spot on the board»
  if (isWall(a) || isTower(a)) {
    if (bld(b)) return true;                                                  // «from a Wall section or Tower to any Building or the Courtyard»
    if (isWall(a) && isWall(b)) return D.WALLS[a].adj.includes(b);
    if (isWall(a) && isTower(b)) return D.TOWERS[b].walls.includes(a);
    if (isTower(a) && isWall(b)) return D.TOWERS[a].walls.includes(b); }
  return false; }
function galeCost(G, a, b) { let c = 1; for (const l of [a, b]) if (isWall(l)) for (const x of G.rituals || []) if (x.type === 'gale' && x.loc === l && x.revealed && x.target) { c++; break; } return c; }
function heroAt(G, h) { if (!h || !D.HEROES[h]) return undefined; if (G.heroCourt.includes(h)) return 'courtyard'; for (const w of Object.keys(D.WALLS)) if (G.walls[w].heroes.includes(h)) return w; return undefined; }
function legalMoveUnit(G, from, to, u) {
  if (!linked(from, to)) return false;
  if (!present(G, from, u)) return false;
  if (u !== 'M' && isTower(to)) return false;                                   // «Only Marksmen may move into the Towers»
  if (NOUNIT.has(to)) return false;
  if (!room(G, to, u)) return false;
  return G.hg >= galeCost(G, from, to); }
function legal(G, r, ptype) {
  if (ptype !== 'defTurn' || !r || typeof r !== 'object') return null;
  if (r.kind === 'move' && r.hero) {
    const h = r.hero, from = heroAt(G, h), to = r.to; if (!from) return false;
    if (!(to === 'courtyard' || isWall(to))) return false; if (to === from) return false;
    if (isWall(to) && G.walls[to].heroes.length > 0) return false;               // un solo Héroe por muralla (un espacio de Héroe)
    if (from === 'courtyard') return G.hg >= galeCost(G, from, to);
    if (to === 'courtyard') return G.hg >= galeCost(G, from, to);
    return D.WALLS[from].adj.includes(to) && G.hg >= galeCost(G, from, to); }
  if (r.kind === 'move') { if (!(typeof r.from === 'string' && typeof r.to === 'string')) return false; return legalMoveUnit(G, r.from, r.to, r.unit); }
  if (r.kind === 'swap' && r.hero) {
    const a = heroAt(G, r.hero), b = heroAt(G, r.hero2); if (!a || !b || r.hero === r.hero2) return false;
    if (!isWall(a) || !isWall(b)) return false; return D.WALLS[a].adj.includes(b) && G.hg >= galeCost(G, a, b); }
  if (r.kind === 'swap') {
    const { from, to, unit: u, unit2: v } = r; if (typeof from !== 'string' || typeof to !== 'string') return false;
    if (!linked(from, to)) return false;
    if (NOUNIT.has(from) || NOUNIT.has(to)) return false;                          // sin espacios de unidades en esos edificios
    if (!present(G, from, u) || !present(G, to, v)) return false;
    if ((isTower(to) || to === 'guards') && u !== 'M') return false; if ((isTower(from) || from === 'guards') && v !== 'M') return false;
    if (u === v) return G.hg >= galeCost(G, from, to);                             // «swap places with another Unit»: también vale con piezas iguales; mismo coste
    if (from === 'barracks' && (G.barracks[v] || 0) >= CAP.barracks[v]) return false; if (to === 'barracks' && (G.barracks[u] || 0) >= CAP.barracks[u]) return false;
    return G.hg >= galeCost(G, from, to); }
  if (r.kind === 'hero') {
    const { hero, order } = r; if (!D.HEROES[hero] || !D.HERO_ORDERS[order]) return false;
    if (G.heroGone && G.heroGone[hero]) return false; if (G.heroUsed[hero]) return false;                  // una Orden Heroica por Héroe y turno
    if (G.orderUsed[order] || G.ordersRemoved[order]) return false;                                          // cada Orden Heroica solo una vez por turno
    const hl = heroAt(G, hero);
    if (order === 'h1') { if (!isWall(hl)) return false; if (!KIND.includes(r.unit) || !(G.courtyard[r.unit] > 0)) return false; return room(G, hl, r.unit); }
    if (order === 'h3') { if (!isWall(hl) || !isWall(r.from)) return false; if (D.WALLS[r.from].side !== D.WALLS[hl].side) return false; return KIND.includes(r.unit) && present(G, r.from, r.unit); }
    if (order === 'h2') { const A = D.DACTIONS[r.action]; if (!A || A.b === 'guards' || A.b === 'barracks') return false; if (typeof r.from !== 'string' || !present(G, r.from, r.unit)) return false;
      if (G.blockedB && G.blockedB[A.b]) return false; if (G.done[r.action] && !A.repeat) return false;      // acción ya realizada: no admite más relojes
      const cost = A.cost + ((G.sab && G.sab[A.b]) || 0); if ((G.progress[r.action] || 0) + 1 >= cost) return null; // completa la acción: depende del objetivo elegido
      return true; }
    return null; }
  return null; }

// Barrido exhaustivo: enumera TODAS las respuestas de movimiento/canje/héroe/Orden Heroica plausibles y compara el veredicto del motor con el del árbitro.

// ---- Efectos de mover/canjear (coste, Céfiro oculto, cancelación) ----
function cnt(G, loc, u) { if (isWall(loc)) return G.walls[loc].du[u] || 0; if (isTower(loc)) return u === 'M' ? G.towers[loc].m : 0; if (loc === 'courtyard') return G.courtyard[u] || 0; if (loc === 'barracks') return G.barracks[u] || 0; if (loc === 'guards') return u === 'M' ? (G.guards.M || 0) : 0; return 0; }
function pre5(G, r) {
  if (!r || (r.kind !== 'move' && r.kind !== 'swap')) return null;
  let a, b; if (r.hero) { a = heroAt(G, r.hero); b = r.kind === 'move' ? r.to : heroAt(G, r.hero2); } else { a = r.from; b = r.to; }
  const tg = l => isWall(l) && (G.rituals || []).some(x => x.type === 'gale' && x.loc === l && x.target);   // objetivo real, revelado o no
  const c = {}; for (const l of [a, b]) if (!r.hero) for (const u of KIND) c[l + ':' + u] = cnt(G, l, u);
  return { hg: G.hg, a, b, cost: 1 + (tg(a) ? 1 : 0) + (tg(b) ? 1 : 0), c, hid: [a, b].filter(l => isWall(l) && (G.rituals || []).some(x => x.type === 'gale' && x.loc === l && !x.revealed)) }; }
function post5(pre, G, r, out) {
  const bad = (id, m) => out.push({ id, msg: m + ' ' + JSON.stringify(r).slice(0, 140) });
  const cancel = pre.hg < pre.cost;
  const eh = cancel ? Math.max(0, pre.hg - 1) : pre.hg - pre.cost;
  if (G.hg !== eh) bad('O-GALE-COST', `coste de ${r.kind}: relojes ${pre.hg}→${G.hg}, reglamento/FAQ ${eh} (coste ${pre.cost}${cancel ? ', cancelado: se pierde 1' : ''})`);
  for (const l of pre.hid) { const x = (G.rituals || []).find(y => y.type === 'gale' && y.loc === l); if (x && !x.revealed) bad('O-GALE-REV', `Vendaval en ${l} debía revelarse al usar el espacio`); }
  if (!r.hero) {
    const exp = {}; for (const k of Object.keys(pre.c)) exp[k] = pre.c[k];
    if (!cancel) { if (r.kind === 'move') { exp[r.from + ':' + r.unit]--; exp[r.to + ':' + r.unit]++; } else { exp[r.from + ':' + r.unit]--; exp[r.to + ':' + r.unit2]--; exp[r.from + ':' + r.unit2]++; exp[r.to + ':' + r.unit]++; } }
    for (const k of Object.keys(exp)) { const [l, u] = k.split(':'); if (cnt(G, l, u) !== exp[k]) bad('O-MOVE-EFF', `${k}: ${cnt(G, l, u)} ≠ esperado ${exp[k]}`); } }
  else { const h = r.hero, h2 = r.hero2; if (!cancel) { if (r.kind === 'move' && heroAt(G, h) !== r.to) bad('O-MOVE-EFF', `héroe ${h} no está en ${r.to}`); if (r.kind === 'swap' && (heroAt(G, h) !== pre.b || heroAt(G, h2) !== pre.a)) bad('O-MOVE-EFF', 'héroes no intercambiados'); } else if (heroAt(G, h) !== pre.a) bad('O-MOVE-EFF', 'movimiento cancelado pero el héroe se movió'); }
}
function sweep(G, validate, out, tag) {
  const locs = [...Object.keys(D.WALLS), ...Object.keys(D.TOWERS), 'courtyard', 'barracks', 'guards', 'forge', 'workshop', 'scouts', 'cathedral', 'hospital'];
  const cmp = (r, what) => { let v; try { v = legal(G, r, 'defTurn'); } catch (e) { return; } if (v === null) return; const err = validate(G, r); out.cnt = (out.cnt || 0) + 1;
    if (v && err) out.push({ id: 'O-DLEGAL-REJ', msg: `${tag}: legal para el reglamento pero el motor dice «${err}»: ${JSON.stringify(r)}` });
    if (!v && !err) out.push({ id: 'O-DLEGAL-ACC', msg: `${tag}: ilegal para el reglamento pero el motor la acepta: ${JSON.stringify(r)}` }); };
  for (const from of locs) for (const to of locs) { if (from === to) continue; for (const unit of KIND) { if (!present(G, from, unit) && Math.random() > 0.02) continue; cmp({ kind: 'move', from, to, unit }); for (const unit2 of KIND) { const pr = present(G, to, unit2); if (pr || Math.random() < 0.01) cmp({ kind: 'swap', from, to, unit, unit2 }); } } }
  for (const h of Object.keys(D.HEROES)) { for (const to of [...Object.keys(D.WALLS), 'courtyard', 'forge', 'barracks']) cmp({ kind: 'move', hero: h, to }); for (const h2 of Object.keys(D.HEROES)) cmp({ kind: 'swap', hero: h, hero2: h2 });
    for (const unit of KIND) { for (const action of Object.keys(D.DACTIONS)) for (const from of locs) cmp({ kind: 'hero', hero: h, order: 'h2', unit, from, action }); cmp({ kind: 'hero', hero: h, order: 'h1', unit }); for (const from of Object.keys(D.WALLS)) cmp({ kind: 'hero', hero: h, order: 'h3', unit, from }); } }
}
module.exports = { legal, sweep, pre5, post5 };
