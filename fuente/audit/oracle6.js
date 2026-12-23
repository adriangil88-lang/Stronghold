// Oráculo 6 (sexta ronda, independiente): ÁRBITRO DE OBJETIVOS DEL INVASOR Y PLANES DE DEFENSA.
// Redactado desde el TEXTO de las cartas (Objetivos del Invasor y Planes de Defensa) sin llamar a ninguna función del motor.
//   O-OBJ-MISS   un objetivo abierto cuya meta se cumple en un punto de control (inicio de turno / tras cada carta / antes del asalto) y el motor no lo concede
//   O-OBJ-EARLY  el motor concede un objetivo cuya meta no se ha cumplido nunca en un punto de control
//   O-OBJ-FX     recompensa inmediata con efecto distinto al de la carta (La horda, Asedio épico, Asedio orco, El momento de los Trolls, Brujos devotos)
//   O-PLAN       efecto bueno/malo de un Plan de Defensa distinto al de la carta (Mármol, Muebles, Prisioneros, Negociaciones, Reasignaciones, Agaria, Sudor, Flechas, Disparad)
const D = require('./data.js');
const sum = o => Object.values(o || {}).reduce((a, b) => a + (b || 0), 0);
const WID = D.WALL_IDS, AID = D.AREA_IDS;
const seen = new WeakMap();                                         // memoria propia por partida: secciones vistas sin piezas y metas vistas
function mem(G) { let m = seen.get(G); if (!m) { m = { zero: {}, met: {}, objs: {} }; seen.set(G, m); } return m; }
const comps = (G, w) => (G.walls[w].stone || 0) + (G.walls[w].woodc || 0);
const invCap = (G, w) => D.WALLS[w].inv.length + ((G.walls[w].equip || []).includes('ladder') ? 1 : 0);
const full = (G, w) => sum(G.walls[w].iu) >= invCap(G, w);
const goal = {                                                       // metas leídas de las cartas
  artilleros: (G, m) => WID.filter(w => m.zero[w]).length >= 2,         // «Destruye 2 secciones de muralla cualesquiera (déjalas sin piezas)» (FAQ: una reconstruida sigue contando)
  piedra: (G, m) => WID.filter(w => m.zero[w]).length >= 2,
  horda: G => AID.every(a => (G.areas[a].u.O || 0) > 0),               // «al menos 1 Orco en cada Trinchera y Asentamiento»
  trolls: G => WID.some(w => (G.walls[w].iu.T || 0) >= 4),             // «4 Trols en una única sección de muralla»
  epico: G => WID.filter(w => sum(G.walls[w].iu) > 0).length >= 6,     // «unidades en al menos 6 secciones de muralla»
  orco: G => WID.filter(w => full(G, w) && G.walls[w].iu.O === sum(G.walls[w].iu)).length >= 2,   // «Llena 2 secciones de muralla solo con Orcos»
  brujos: G => Object.keys(G.ritualsDone || {}).length >= 3,           // «Ejecuta 3 Rituales diferentes durante la partida»
  sangre: G => (G.goblinsRitual || 0) >= 5,                            // «Sacrifica al menos 5 Goblins en los Rituales»
};
const COV = {};
const doneState = s => s === 'done' || s === 'armed' || s === 'active';
// punto de control: el estado visible entre acciones, cuando el motor ya ha pasado por sus comprobaciones
function observe(G) { const m = mem(G); for (const w of WID) if (comps(G, w) === 0) m.zero[w] = true; return m; }
function checkpoint(G, p, out) {
  if (!G || !G.objs || !p) return; const m = observe(G);
  const atTurnStart = p.type === 'briefing';
  const ok = p.type === 'card' || p.type === 'briefing' || p.type === 'defTurn';
  for (const o of G.objs) {
    const g = goal[o.id]; if (!g) continue; const met = g(G, m); if (met) (m.met[o.id] = true);
    if (!ok) continue;
    if (o.state === 'open' && met && !(p.type === 'card' && G.cardIdx === undefined)) { m.pend = m.pend || {}; m.pend[o.id] = (m.pend[o.id] || 0) + 1; if (m.pend[o.id] >= 2) { out.push({ id: 'O-OBJ-MISS', msg: `${o.id}: la meta se cumple (${p.type}) y el objetivo sigue abierto` }); m.pend[o.id] = -1e9; } }
    else if (m.pend) m.pend[o.id] = 0;
    if (doneState(o.state) && !m.met[o.id] && !m.objs[o.id + '!']) { m.objs[o.id + '!'] = true; out.push({ id: 'O-OBJ-EARLY', msg: `${o.id}: concedido (${o.state}) sin que la meta se haya cumplido en ningún punto de control` }); }
  }
  void atTurnStart;
}
// ---------------- recompensas inmediatas: se comparan el estado antes y después de una respuesta
function pre6(G) { return { objs: G.objs.map(o => ({ id: o.id, state: o.state })), pouch: { ...G.pouch }, isup: { ...G.isup }, areas: Object.fromEntries(AID.map(a => [a, { ...G.areas[a].u }])), tw: Object.fromEntries(AID.map(a => [a, G.areas[a].mach.filter(id => G.machines[id] && G.machines[id].type === 'siege')])), line: G.line.slice(), hg: G.hg, hgW: G.hgW, hgMalus: G.hgMalus, progress: { ...G.progress }, done: { ...G.done },
  courtyard: { ...G.courtyard }, dsup: { ...G.dsup }, ordersRemoved: { ...G.ordersRemoved }, comps: G.comps, walls: Object.fromEntries(WID.map(w => [w, { stone: G.walls[w].stone, woodc: G.walls[w].woodc }])), plans: G.plans.map(x => ({ id: x.id, used: x.used })), turn: G.turn, hospital: { ...G.hospital }, dgone: { ...(G.dgone || { M: 0, S: 0, V: 0 }) } }; }
function step6(pre, p, r, G, out) {
  const bad = (id, msg) => out.push({ id, msg });
  // --- recompensas
  const newly = G.objs.filter((o, i) => pre.objs[i] && pre.objs[i].state === 'open' && doneState(o.state)).map(o => o.id);
  for (const id of newly) COV['obj:' + id] = (COV['obj:' + id] || 0) + 1;
  if (r && r.kind === 'plan' && pre.plans.some(x => x.id === r.id && !x.used)) COV['plan:' + r.id] = (COV['plan:' + r.id] || 0) + 1;
  if (newly.length === 1 && (p.type === 'card' || p.type === 'briefing' || p.type === 'resources')) {
    const id = newly[0], dp = sum(pre.pouch) - sum(G.pouch), briefing = p.type === 'briefing' ? (G.drewBriefing || 14) : 0;
    const placed = a => sum(G.areas[a].u) - sum(pre.areas[a]);
    if (id === 'orco') { const extra = (p.card === 'trainer' && r && r.use ? 2 : 0) + (p.type === 'briefing' ? Math.min(14, sum(pre.pouch)) : 0); if (sum(pre.pouch) >= 3 + extra && dp !== 3 + extra) bad('O-OBJ-FX', `Asedio orco: la bolsa baja ${dp}, esperado ${3 + extra} (roba 3 unidades al Suministro)`); }
    if (id === 'horda') { for (const a of AID) { const room = D.AREAS[a].cap - sum(pre.areas[a]); const exp = room > 0 && sum(pre.pouch) > 0 ? 1 : 0; if (placed(a) < exp && p.type === 'card' && !r.use) bad('O-OBJ-FX', `La horda: ${a} +${placed(a)}, esperado +${exp}`); } }
    if (id === 'epico') { for (const f of ['WF', 'EF']) { const room = D.AREAS[f].cap - sum(pre.areas[f]), exp = sum(pre.pouch) >= 6 ? Math.min(3, room) : 0; if (placed(f) < exp) bad('O-OBJ-FX', `Asedio épico: ${f} +${placed(f)}, esperado +${exp}`); } }
    if (id === 'trolls' && p.type === 'card' && !r.use) { const dG = AID.reduce((a, x) => a + (G.areas[x].u.G - pre.areas[x].G), 0), dT = AID.reduce((a, x) => a + (G.areas[x].u.T - pre.areas[x].T), 0); if (!(dT === 2 && dG === -2) && !(dT >= 0 && dT === -dG)) bad('O-OBJ-FX', `Momento de los Trolls: Goblins ${dG}, Trols +${dT} (esperado 2 por 2 o los disponibles)`); }
    if (id === 'brujos') { for (const k of D.PHASE_CARDS[5]) if (!G.line.includes(k)) bad('O-OBJ-FX', `Brujos devotos: falta el Ritual ${k} entre las cartas`); }
  }
  // --- Asalto planificado: «Mueve 2 de tus unidades de cada Asentamiento» (se comprueba al terminar el movimiento extra)
  { const m = mem(G);
    if (p && p.type === 'maneuverMove' && p.bonus) { if (!m.asalto) m.asalto = { areas: JSON.parse(JSON.stringify(pre.areas)), tw: JSON.parse(JSON.stringify(pre.tw)), turn: G.turn }; }
    if (m.asalto && !(G.prompt && G.prompt.type === 'maneuverMove' && G.prompt.bonus)) { const a = m.asalto; m.asalto = null; COV.asalto = (COV.asalto || 0) + 1;
      for (const f of ['WF', 'EF']) { const have = sum(a.areas[f]), left = sum(G.areas[f].u), moved = have - left; const nxt = D.nextSteps(f).filter(x => D.AREAS[x]);
        if (nxt.some(x => (G.areas[x].train || []).includes('quartermaster'))) continue;                 // el salto del Intendente cambia el reparto: no concluyente
        const room = nxt.reduce((t, x) => t + Math.max(0, D.AREAS[x].cap - sum(a.areas[x])), 0), exp = Math.min(2, have, room);
        const twAt = a.tw[f] || [], twLeft = twAt.filter(id => !G.areas[f].mach.includes(id)).length;
        if (twAt.length) { COV.asaltoTorre = (COV.asaltoTorre || 0) + 1; if (moved + twLeft > 2 || moved + twLeft < exp) bad('O-OBJ-ASALTO', `Asalto planificado (con Torre de asedio, que cuenta como unidad): de ${f} se movieron ${moved} unidades + ${twLeft} torres, esperado entre ${exp} y 2`); continue; }
        if (moved !== exp) bad('O-OBJ-ASALTO', `Asalto planificado: del Asentamiento ${f} se movieron ${moved}, la carta dice «Mueve 2» (esperado ${exp}: ${have} presentes, ${room} huecos en las Trincheras conectadas) [${G.log.slice(-7).map(e => e.txt).join(' / ').slice(0, 400)}]`); } } }
  // --- La esperanza de Farlorn: «Mata unidades tuyas del Patio para matar unidades enemigas de igual fuerza en 1 Asentamiento» / «Esas unidades se descartan; no van al Hospital»
  { const m = mem(G);
    if (r && r.kind === 'plan' && r.id === 'farlorn' && pre.plans.some(x => x.id === 'farlorn' && !x.used)) { const u = { M: 0, S: 0, V: 0, ...r.units }; let V = 0; for (const k of ['M', 'S', 'V']) V += u[k] * D.DEF_STR[k];
      const still = G.turn === pre.turn && G.step !== 'end', atPick = G.prompt && G.prompt.type === 'pick' && /Farlorn/.test(G.prompt.title || '');
      if (still) for (const k of ['M', 'S', 'V']) { if (pre.courtyard[k] - G.courtyard[k] !== u[k]) bad('O-PLAN', `Farlorn: Patio ${k} ${pre.courtyard[k]}→${G.courtyard[k]}, esperado -${u[k]}`); if (((G.dgone || {})[k] || 0) - pre.dgone[k] < u[k]) bad('O-PLAN', `Farlorn: las unidades sacrificadas (${k}) deben descartarse (fuera del juego), no ir al Hospital`); if (atPick && G.hospital[k] !== pre.hospital[k]) bad('O-PLAN', `Farlorn: el Hospital cambió (${k}) por el sacrificio`); }
      m.farlorn = { target: r.target, V, area: { ...pre.areas[r.target] } }; COV.farlorn = (COV.farlorn || 0) + 1; }
    else if (m.farlorn && !(r && r.kind === 'plan')) { /* se resuelve abajo */ }
    if (m.farlorn && !(G.prompt && G.prompt.type === 'pick' && /Farlorn/.test(G.prompt.title || ''))) { const f = m.farlorn; m.farlorn = null; const now = G.areas[f.target].u; const strI = u => (u.G || 0) + 2 * (u.O || 0) + 3 * (u.T || 0);
      const exp = require('./oracle3.js').maxSub(f.area, { G: 1, O: 2, T: 3 }, f.V), got = strI(f.area) - strI(now); if (process.env.DBG6) console.log('FARLORN', JSON.stringify(f), JSON.stringify(now), exp, got);
      if (got < exp && sum(G.pouch) >= 0) bad('O-PLAN', `Farlorn: se mató fuerza invasora ${got}, esperado ${exp} (fuerza sacrificada ${f.V} sobre ${JSON.stringify(f.area)})`); if (got > f.V) bad('O-PLAN', `Farlorn: se mató fuerza ${got} > ${f.V}`); } }
  // --- planes de defensa (respuesta kind 'plan')
  if (r && r.kind === 'plan' && pre.plans.some(x => x.id === r.id && !x.used)) {
    const used = G.plans.find(x => x.id === r.id); if (!used || !used.used) bad('O-PLAN', `${r.id}: el plan no queda marcado como usado`);
    switch (r.id) {
      case 'marmol': { const w = r.target, b = pre.walls[w].stone + pre.walls[w].woodc, exp = Math.min(2, b + pre.comps) < b ? b : Math.min(Math.max(2, b), b + pre.comps); if (comps(G, w) !== exp) bad('O-PLAN', `Mármol en ${w}: ${comps(G, w)} piezas, esperado ${exp}`); if (pre.comps - G.comps !== exp - b) bad('O-PLAN', `Mármol: reserva de piezas ${pre.comps}→${G.comps}, esperado -${exp - b}`); break; }
      case 'muebles': if (G.hgW - pre.hgW !== 3) bad('O-PLAN', `Muebles: relojes del Taller +${G.hgW - pre.hgW}, esperado +3`); break;
      case 'prisioneros': { const dv = G.courtyard.V - pre.courtyard.V, ds = G.courtyard.S - pre.courtyard.S, ev = pre.dsup.V > 0 ? 1 : 0, es = pre.dsup.S > 0 ? 1 : 0; if (dv !== ev || ds !== es) bad('O-PLAN', `Prisioneros: Patio V+${dv} S+${ds}, esperado V+${ev} S+${es}`); for (const o of Object.keys(D.HERO_ORDERS)) if (!G.ordersRemoved[o]) bad('O-PLAN', `Prisioneros: la Orden de Héroe ${o} no se retiró`); break; }
      case 'negociaciones': { if (G.hg - pre.hg !== 2) bad('O-PLAN', `Negociaciones: relojes +${G.hg - pre.hg}, esperado +2`); break; }
      case 'reasignaciones': { const acts = (r.actions && r.actions.length) ? r.actions : Object.keys(pre.progress); let n = 0; for (const k of acts) { if (pre.done[k] && !D.DACTIONS[k].repeat) continue; if ((pre.progress[k] || 0) > 0) n += pre.progress[k]; }
        if (G.hg - pre.hg !== n) bad('O-PLAN', `Reasignaciones: relojes +${G.hg - pre.hg}, esperado +${n}`); if (G.hgMalus - pre.hgMalus !== 1) bad('O-PLAN', `Reasignaciones: «1 reloj menos al comienzo de todos los turnos restantes» (malus +${G.hgMalus - pre.hgMalus}, esperado +1)`);
        for (const k of acts) if (!(pre.done[k] && !D.DACTIONS[k].repeat) && (G.progress[k] || 0) !== 0) bad('O-PLAN', `Reasignaciones: ${k} conserva ${G.progress[k]} relojes`); break; }
      case 'agaria': if (p.type !== 'defTurn') break; if (!G.fx || G.fx.agaria !== r.target) bad('O-PLAN', 'Agaria: muralla elegida no registrada'); if (!G.fx || !G.fx.noHospital) bad('O-PLAN', 'Agaria: el Hospital debía quedar no disponible este turno'); break;
      case 'flechas': if (p.type !== 'defTurn') break; if (!G.fx || !G.fx.flechas) bad('O-PLAN', 'Flechas: segunda descarga no registrada'); break;
      case 'disparad': if (p.type !== 'defTurn') break; if (!G.fx || !G.fx.disparad) bad('O-PLAN', 'Disparad: segunda descarga de cañones no registrada'); break;
      case 'sudor': if (p.type !== 'defTurn') break; if (!G.fx || !G.fx.sudor || G.fx.sudor.wall !== r.target) bad('O-PLAN', 'Sudor: +2 de fuerza no registrado en la muralla elegida'); break;
    }
  }
}

// ---------------- Asalto: ¡Esto es Agaria! y Golpe preciso (el oráculo 3 omite esas murallas)
const DS = { Arquero: 1, Arqueros: 1, Soldado: 2, Soldados: 2, Veterano: 3, Veteranos: 3 };
function hook(game, out) {
  const G = game.G, st = { turn: G.turn, dead: {}, exec: { f: false, d: false, c: false }, held: false, pend: null, agKills: 0, golpeLine: false };
  const arr = G.log;
  G.log = new Proxy(arr, { get(t, p) { if (p === 'push') return (...a) => { for (const e of a) seen(e); return t.push(...a); }; const v = t[p]; return typeof v === 'function' ? v.bind(t) : v; }, set(t, p, v) { t[p] = v; return true; } });
  function reset() { st.dead = {}; st.exec = { f: false, d: false, c: false }; st.held = false; st.pend = null; st.agKills = 0; st.golpeLine = false; st.turn = G.turn; }
  function seen(e) {
    const tx = (e && e.txt) || ''; let m;
    if (G.turn !== st.turn) { resolve(); reset(); }
    const gol = (G.objs || []).find(o => o.id === 'golpe'); if (gol && gol.state === 'open') st.held = true;
    if ((m = /^(\d+) (Arqueros?|Soldados?|Veteranos?) de la muralla ([A-I]) (al Hospital|caen)/.exec(tx))) st.dead[m[3]] = (st.dead[m[3]] || 0) + (+m[1]) * DS[m[2]];
    if (/^¡Furia Goblin en/.test(tx)) st.exec.f = true; if (/^¡Detonación Orca en/.test(tx)) st.exec.d = true; if (/^Llamada de los Trols: un Trol avanza|^¡El Trol llamado cae en una trampa!/.test(tx)) st.exec.c = true;
    if (/^Golpe preciso/.test(tx) && st.pend) st.pend.golpeLine = true;
    if ((m = /^Mueren (\d+) .*\(¡Esto es Agaria!\)/.exec(tx)) && st.pend) st.pend.agKills += +m[1];
    if ((m = /^Muralla ([A-I]): Invasor (\d+) vs Defensor (\d+)\./.exec(tx))) { resolve(); const W = G.walls[m[1]];
      st.pend = { w: m[1], I: +m[2], D: +m[3], iu: JSON.parse(JSON.stringify(W.iu)), agaria: !!(G.fx && G.fx.agaria === m[1]), golpeExp: st.held && st.exec.f && st.exec.d && st.exec.c, fury: st.exec.f && (e.txt, false), golpeLine: false, agKills: 0, furyW: !!(G._o6fury && G._o6fury[m[1]]) }; }
    if ((m = /^¡Furia Goblin en ([A-I])!/.exec(tx))) { G._o6fury = G._o6fury || {}; G._o6fury[m[1]] = true; }
  }
  function resolve() {
    const p = st.pend; if (!p) return; st.pend = null; if (G.winner) return; const W = G.walls[p.w];
    if (p.agaria) { const dead = st.dead[p.w] || 0, remaining = sum(W.iu) + p.agKills, exp = dead > 0 ? Math.min(3 * dead, remaining) : 0; COV.agaria = (COV.agaria || 0) + 1;
      if (p.agKills !== exp) out.push({ id: 'O-AGARIA', msg: `muralla ${p.w}: Agaria mató ${p.agKills} unidades invasoras, esperado ${exp} (3 × fuerza caída ${dead}, quedaban ${remaining})` }); }
    if (p.D > p.I && !p.agaria) { const fury = !!(G._o6fury && G._o6fury[p.w]); if (p.golpeExp !== p.golpeLine) out.push({ id: 'O-GOLPE', msg: `muralla ${p.w}: Golpe preciso ${p.golpeExp ? 'debía aplicarse (los tres tipos de Orden ejecutados)' : 'no debía aplicarse (faltan tipos de Orden)'}` });
      if (p.golpeExp) { COV.golpe = (COV.golpe || 0) + 1; for (const k of ['G', 'O', 'T']) { const exp = fury && k === 'G' ? 0 : p.iu[k]; if (W.iu[k] !== exp) out.push({ id: 'O-GOLPE', msg: `muralla ${p.w}: con Golpe preciso las unidades invasoras ${k} no mueren en el cuerpo a cuerpo (${p.iu[k]}→${W.iu[k]})` }); } } }
  }
  game.__o6 = { check() { if (G.winner || (G.astage !== 'melee' && !(G.prompt && G.prompt.type === 'pick'))) { resolve(); if (G.astage == null) { G._o6fury = {}; } } } };
}
module.exports = { hook, COV, checkpoint, pre6, step6, observe, goal };
