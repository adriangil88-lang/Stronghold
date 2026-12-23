// Oráculo 4 (cuarta ronda, independiente): EFECTOS DE CARTAS Y ACCIONES con axioma de marco («no cambia nada más»).
// Para cada carta de Invasión de las Fases 2-5 y cada acción del Defensor completada, se calcula el diff completo del estado (hoja a hoja)
// y se compara con una TABLA DE EFECTOS escrita a partir del texto de las cartas/losetas (data.js desc + imágenes), no del motor:
//   O-FX-I (Invasor)  O-FX-D (Defensor)  → cada cambio debe estar en la lista permitida de esa carta y los valores concretos deben cuadrar.
//   O-FRAME: cualquier otro cambio de estado = efecto lateral no previsto por el reglamento.
const clone = o => JSON.parse(JSON.stringify(o));
const SKIP = new Set(['__o4demon', 'log', 'lastError', 'prompt', '__invSeen', '__zeroSeen', '__trolled', '__agaria', '__pre', 'rng', 'seed', 'rs']);
function flat(o, p, out) { if (o === null || typeof o !== 'object') { out[p] = o; return out; } if (Array.isArray(o)) { out[p + '#len'] = o.length; o.forEach((v, i) => flat(v, p + '.' + i, out)); return out; } for (const k of Object.keys(o)) { if (!p && SKIP.has(k)) continue; flat(o[k], p ? p + '.' + k : k, out); } return out; }
function snap(G) { return flat(G, '', {}); }
function diff(a, b) { const d = []; const ks = new Set([...Object.keys(a), ...Object.keys(b)]); for (const k of ks) if (a[k] !== b[k]) d.push(k); return d; }
const sum = o => Object.values(o).reduce((x, y) => x + (y || 0), 0);
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// permitidos comunes a TODA carta de Invasión usada
const COMMON = k => [/^isup\.[GOT]$/, /^wood$/, /^woodSpent$/, new RegExp('^used\\.' + k + '(\\.|$)'), /^hg$/, /^hgTotal$/, /^firstActionDone$/, /^goblinsRitual$/, new RegExp('^ritualsDone\\.' + k + '$'), /^rng/, /^seed/, /^cur/, /^step$/, /^hgSpent/, /^dhg/, /^stats/, /^sap/];
function allowedI(k, t, G0) {
  const A = [];
  const add = (...r) => A.push(...r);
  switch (k) {
    case 'ballista': case 'catapult': case 'trebuchet': case 'mantelet': case 'siegetower': add(/^machines\.m\d+(\.|$)/, /^mid$/, /^hitSup\.[HM]$/, new RegExp('^areas\\.' + t + '\\.mach(\\.|#|$)')); break;
    case 'banner': case 'ladder': case 'sap': case 'poison': add(new RegExp('^walls\\.' + t + '\\.equip(\\.|#|$)')); break;
    case 'bridge': add(new RegExp('^paths\\.' + esc(t) + '\\.bridge$')); break;
    case 'artilleryman': add(new RegExp('^machines\\.' + t + '\\.deck(\\.|#|$)'), /^hitSup\.M$/); break;
    case 'quartermaster': case 'trenchmaster': add(new RegExp('^areas\\.' + t + '\\.train(\\.|#|$)')); break;
    case 'saboteur': add(new RegExp('^sab\\.' + t + '$')); break;
    case 'trainer': add(/^pouch\.T$/, /^areas\.[EW]F\.u\.T$/); break;
    default: add(/^rituals(\.|#|$)/, /^objs\.\d+\.state$/, /^line(\.|#|$)/, /^csup(\.|#|$)/); }   // un Ritual puede completar «Brujos devotos» (los 5 Rituales a la línea) u otro objetivo
  return [...COMMON(k), ...A];
}
const COVER = {};
function stepOracle4(pre, p, r, G, out) {
  if (!pre) return;
  // ---- Invasor
  if (p && p.type === 'card' && r && r.use && !(G.prompt && G.prompt.type === 'card' && G.prompt.card === p.card)) {
    const k = p.card; COVER[k] = (COVER[k] || 0) + 1; const now = snap(G), d = diff(pre.s, now); const t = r.target;
    const ok = allowedI(k, Array.isArray(t) ? '' : t, pre.G);
    for (const path of d) if (!ok.some(re => re.test(path))) out.push({ id: 'O-FRAME', msg: `${k}: cambio no previsto en ${path} (${JSON.stringify(pre.s[path])} → ${JSON.stringify(now[path])})` });
    // valores concretos
    const A = require('./data.js').ACTIONS[k]; const pay = { G: 0, O: 0, T: 0, ...p.payOpts[r.pay] }; if (pre.spies && pre.spies[k] && r.spyUnit) pay[r.spyUnit]++;
    for (const u of ['G', 'O', 'T']) { const dv = (pre.s['isup.' + u] || 0) - (now['isup.' + u] || 0); if (dv !== pay[u]) out.push({ id: 'O-FX-I', msg: `${k}: unidades ${u} pagadas ${dv}, esperado ${pay[u]}` }); }
    const ct = (re) => Object.keys(now).filter(x => re.test(x)).length - Object.keys(pre.s).filter(x => re.test(x)).length;
    if (['ballista', 'catapult', 'trebuchet'].includes(k)) { const m = Object.values(G.machines).filter(m => m.type === k && m.loc === t); const before = Object.values(pre.G.machines).filter(m => m.type === k && m.loc === t).length; if (m.length !== before + 1) out.push({ id: 'O-FX-I', msg: `${k}: máquinas en ${t}: ${before} → ${m.length}` }); if ((pre.s['hitSup.H'] - now['hitSup.H']) !== 2 || (pre.s['hitSup.M'] - now['hitSup.M']) !== 4) out.push({ id: 'O-FX-I', msg: `${k}: la baraja de la máquina debe sacar 2 aciertos y 4 fallos del suministro` }); const nm = m[m.length - 1]; if (nm && (nm.deck.filter(x => x === 'H').length !== 2 || nm.deck.length !== 6)) out.push({ id: 'O-FX-I', msg: `${k}: baraja inicial ${nm.deck.join('')} ≠ 2 aciertos y 4 fallos` }); }
    if (['mantelet', 'siegetower'].includes(k)) { const ty = k === 'siegetower' ? 'siege' : k; const n = Object.values(G.machines).filter(m => m.type === ty && m.loc === t).length - Object.values(pre.G.machines).filter(m => m.type === ty && m.loc === t).length; if (n !== 1) out.push({ id: 'O-FX-I', msg: `${k}: ${n} fichas nuevas en ${t}` }); }
    if (['banner', 'ladder', 'sap', 'poison'].includes(k)) { const a = G.walls[t].equip, b = pre.G.walls[t].equip; if (a.length !== b.length + 1 || a[a.length - 1] !== k) out.push({ id: 'O-FX-I', msg: `${k}: equipo de ${t} ${b} → ${a}` }); }
    if (k === 'bridge') { if (!G.paths[t].bridge || pre.G.paths[t].bridge) out.push({ id: 'O-FX-I', msg: `Puente en ${t}: ${pre.G.paths[t].bridge} → ${G.paths[t].bridge}` }); }
    if (k === 'artilleryman') { const a = G.machines[t].deck, b = pre.G.machines[t].deck; const h = x => x.filter(c => c === 'H').length; if (h(a) !== h(b) || a.length !== b.length - 1 || pre.s['hitSup.M'] + 1 !== now['hitSup.M']) out.push({ id: 'O-FX-I', msg: `Artilleros: baraja ${b.join('')} → ${a.join('')}` }); }
    if (k === 'quartermaster' || k === 'trenchmaster') { const a = G.areas[t].train, b = pre.G.areas[t].train; if (a.length !== b.length + 1 || a[a.length - 1] !== k) out.push({ id: 'O-FX-I', msg: `${k}: entrenamientos de ${t} ${b} → ${a}` }); }
    if (k === 'saboteur') { if ((G.sab[t] || 0) !== (pre.G.sab[t] || 0) + 1) out.push({ id: 'O-FX-I', msg: `Saboteador en ${t}: ${pre.G.sab[t] || 0} → ${G.sab[t]}` }); }
    if (k === 'trainer') { const moved = pre.G.pouch.T - G.pouch.T; const gain = ['WF', 'EF'].reduce((a, f) => a + G.areas[f].u.T - pre.G.areas[f].u.T, 0); if (moved !== gain || moved > 2) out.push({ id: 'O-FX-I', msg: `Instructor: bolsa −${moved}, asentamientos +${gain}` }); const room = f => 10 - sum(pre.G.areas[f].u); const tg = r.target; const need = Math.min(2, pre.G.pouch.T); if (moved < need && tg.every(f => room(f) > 0) && tg.length === 2 && tg[0] !== tg[1]) out.push({ id: 'O-FX-I', msg: `Instructor: movió ${moved} Trols pudiendo ${need}` }); }
    if (A.ritual) { const n = G.rituals.length - pre.G.rituals.length; if (n !== 1 + (r.bluffs || []).length) out.push({ id: 'O-FX-I', msg: `${k}: ${n} fichas de ritual, esperado ${1 + (r.bluffs || []).length}` }); const tg = G.rituals.slice(pre.G.rituals.length).filter(x => x.target); if (tg.length !== 1 || tg[0].loc !== t || tg.some(x => x.type !== k)) out.push({ id: 'O-FX-I', msg: `${k}: ficha objetivo mal colocada` }); }
  }
}

// ---- Defensor: acción de edificio («invest»): coste con Saboteadores, relojes, finalización y efectos (incl. Tirador de primera y Demonio)
const locU = (G, t) => G.walls[t] ? G.walls[t].iu : G.areas[t].u;
function demonCheck(st, G, out) { // se resuelve cuando ya no hay una elección pendiente del Demonio
  if (G.prompt && (G.prompt.type === 'pick' || G.prompt.type === 'sabComplete')) return false; // el Demonio se resuelve tras las finalizaciones liberadas por Buscar saboteadores
  const c = sum(G.courtyard), h0 = st.hosp, h1 = sum(G.hospital);
  if (st.target) { const exp = st.court > 0 ? 1 : 0; if (st.court - c !== exp || h1 - h0 !== exp) out.push({ id: 'O-FX-D', msg: `Demonio (objetivo) en ${st.b}: patio ${st.court}→${c}, hospital ${h0}→${h1}; esperado −${exp}/+${exp}` }); if (!(G.rituals.find(x => x.type === 'demon' && x.loc === st.b) || {}).revealed) out.push({ id: 'O-FX-D', msg: 'Demonio objetivo: la ficha debe quedar boca arriba' }); }
  else { if (st.court !== c || h0 !== h1) out.push({ id: 'O-FX-D', msg: `Demonio (farol) en ${st.b}: no debe matar a nadie (patio ${st.court}→${c})` }); if (G.rituals.filter(x => x.type === 'demon' && x.loc === st.b).length !== st.nSame - 1) out.push({ id: 'O-FX-D', msg: 'Demonio farol: la ficha se descarta' }); }
  return true;
}
function afterStep4(G, out) { if (G.__o4demon && demonCheck(G.__o4demon, G, out)) G.__o4demon = null; }
function stepOracle4D(pre, p, r, G, out) {
  if (!(p && p.type === 'defTurn' && r && r.kind === 'invest')) return;
  const a = r.action, t = r.target, D = require('./data.js').DACTIONS[a]; if (!D) return;
  const P0 = pre.G, have = P0.progress[a] || 0, sabN = P0.sab[D.b] || 0, cost = D.cost + sabN;
  const pool = P0.hg + (D.b === 'workshop' ? P0.hgW : 0), n = Math.max(1, Math.min(r.n || 1, pool, cost - have)), completes = have + n >= cost;
  // O-INV: coste (con Saboteadores), relojes gastados, progreso y finalización
  const spent = (P0.hg + P0.hgW) - (G.hg + G.hgW), w = D.b === 'workshop' ? Math.min(P0.hgW, n) : 0;
  const doneNow = !!(G.done[a] && !P0.done[a]) || (D.repeat && completes);
  if (spent !== n) out.push({ id: 'O-INV', msg: `${a}: relojes gastados ${spent}, esperado ${n} (reserva ${P0.hg}+${P0.hgW}, coste ${cost}${sabN ? ' con ' + sabN + ' Saboteador(es)' : ''})` });
  if (D.b === 'workshop' && P0.hgW - G.hgW !== w) out.push({ id: 'O-INV', msg: `${a}: relojes de muebles usados ${P0.hgW - G.hgW}, esperado ${w}` });
  if (completes) { if ((G.progress[a] || 0) !== 0 || (!D.repeat && !G.done[a])) out.push({ id: 'O-INV', msg: `${a}: con ${have}+${n} ≥ ${cost} debía completarse (progreso ${G.progress[a]}, hecha ${G.done[a]})` }); }
  else { if ((G.progress[a] || 0) !== have + n || G.done[a] !== P0.done[a]) out.push({ id: 'O-INV', msg: `${a}: con ${have}+${n} < ${cost} no debía completarse (progreso ${G.progress[a]}, hecha ${G.done[a]})` }); }
  const now = snap(G), d = diff(pre.s, now);
  if (!completes) { const okp = [new RegExp('^progress\\.' + a + '$'), /^hg$/, /^hgW$/, /^rng/, /^seed/];
    for (const path of d) if (!okp.some(re => re.test(path))) out.push({ id: 'O-FRAME-D', msg: `invest ${a} sin completar: cambio no previsto en ${path}` });
    return; }
  COV[a] = (COV[a] || 0) + 1; if (sabN) COV[a + '+sab'] = (COV[a + '+sab'] || 0) + 1;
  const demR = P0.rituals.find(x => x.type === 'demon' && x.loc === D.b);
  const P = [new RegExp('^progress\\.' + a + '$'), new RegExp('^done\\.' + a + '$'), /^hg$/, /^hgW$/, /^rng/, /^seed/, /^dhg/];
  if (demR) { P.push(/^rituals(\.|#|$)/, /^courtyard\./, /^hospital\./); COV.demon = (COV.demon || 0) + 1;
    G.__o4demon = { b: D.b, target: !!demR.target, court: sum(P0.courtyard), hosp: sum(P0.hospital), nSame: P0.rituals.filter(x => x.type === 'demon' && x.loc === D.b).length };
    if (demonCheck(G.__o4demon, G, out)) G.__o4demon = null; }
  const add = (...x) => P.push(...x);
  switch (a) {
    case 'cannon': case 'pole': case 'baywindow': add(new RegExp('^towers\\.' + t + '\\.mach$')); if (G.towers[t].mach !== a) out.push({ id: 'O-FX-D', msg: `${a}: torre ${t} = ${G.towers[t].mach}` }); break;
    case 'cauldronT': case 'cauldronO': case 'cauldronG': add(new RegExp('^walls\\.' + t + '\\.cauldrons')); { const c = G.walls[t].cauldrons, b = P0.walls[t].cauldrons; if (c.length !== b.length + 1 || c[c.length - 1] !== a.slice(-1)) out.push({ id: 'O-FX-D', msg: `${a}: calderos ${b} → ${c}` }); } break;
    case 'dladder': add(new RegExp('^walls\\.' + t + '\\.dladder$')); if (!G.walls[t].dladder || P0.walls[t].dladder) out.push({ id: 'O-FX-D', msg: `Escalera: ${t}` }); break;
    case 'wall': add(new RegExp('^walls\\.' + t + '\\.woodc$'), /^comps$/); if (G.walls[t].woodc !== P0.walls[t].woodc + 1 || G.comps !== P0.comps - 1) out.push({ id: 'O-FX-D', msg: `Muro en ${t}: madera ${P0.walls[t].woodc}→${G.walls[t].woodc}, componentes ${P0.comps}→${G.comps}` }); break;
    case 'trap': case 'trap2': add(new RegExp('^paths\\.' + esc(t) + '\\.trap'), /^traps\.[GTS]$/); if (!G.paths[t].trap || G.paths[t].trap.type !== r.trapType || G.paths[t].trap.rev !== false || G.traps[r.trapType] !== P0.traps[r.trapType] - 1) out.push({ id: 'O-FX-D', msg: `Trampa ${r.trapType} en ${t}: ${JSON.stringify(G.paths[t].trap)}, reserva ${P0.traps[r.trapType]}→${G.traps[r.trapType]}` }); break;
    case 'malfunction': add(/^malf$/); if (G.malf !== t) out.push({ id: 'O-FX-D', msg: `Malfunción sobre ${t}: ${G.malf}` }); break;
    case 'spy': add(new RegExp('^spies\\.' + t + '$')); if (!G.spies[t]) out.push({ id: 'O-FX-D', msg: `Espía sobre ${t}` }); break;
    case 'blessing': add(/^blessing$/); if (G.blessing !== t) out.push({ id: 'O-FX-D', msg: `Bendición ${t}: ${G.blessing}` }); break;
    case 'glare': add(/^glare$/); if (G.glare !== t) out.push({ id: 'O-FX-D', msg: `Resplandor ${t}: ${G.glare}` }); break;
    case 'trainMS': add(/^barracks\.[MS]$/, /^dsup\.[MS]$/); if (G.barracks.M !== P0.barracks.M - 1 || G.barracks.S !== P0.barracks.S + 1 || G.dsup.M !== P0.dsup.M + 1 || G.dsup.S !== P0.dsup.S - 1) out.push({ id: 'O-FX-D', msg: 'Entrenamiento Arquero→Soldado mal contabilizado' }); break;
    case 'trainSV': add(/^barracks\.[SV]$/, /^dsup\.[SV]$/); if (G.barracks.S !== P0.barracks.S - 1 || G.barracks.V !== P0.barracks.V + 1 || G.dsup.S !== P0.dsup.S + 1 || G.dsup.V !== P0.dsup.V - 1) out.push({ id: 'O-FX-D', msg: 'Entrenamiento Soldado→Veterano mal contabilizado' }); break;
    case 'mixup': add(new RegExp('^walls\\.' + t + '\\.order'), /^orders\./); if (G.walls[t].order) out.push({ id: 'O-FX-D', msg: `Confusión: la orden de ${t} sigue` }); break;
    case 'findsab': add(/^guards\.M$/, /^dgone/, /^sab/, /^progress\./, /^done\./, /^dsup/, /^towers/, /^walls/, /^paths/, /^traps/, /^spies/, /^malf$/, /^blessing$/, /^glare$/, /^comps$/, /^barracks/); if (G.guards.M !== P0.guards.M - 1 || Object.values(G.sab).some(x => x > 0)) out.push({ id: 'O-FX-D', msg: 'Buscar Saboteadores: Arquero de Guardias −1 y sin saboteadores' }); if ((G.dgone || { M: 0 }).M !== ((P0.dgone || { M: 0 }).M || 0) + 1) out.push({ id: 'O-FX-D', msg: 'Buscar Saboteadores: el Arquero debe salir del juego (FAQ)' }); return;
    case 'sharpshooter': { const u = r.unit; add(new RegExp('^(walls|areas)\\.' + t + '\\.(iu|u)\\.' + u + '$'), new RegExp('^dead\\.' + u + '$'));
      const b0 = (P0.walls[t] ? P0.walls[t].iu : P0.areas[t].u)[u], b1 = locU(G, t)[u];
      if (b1 !== b0 - 1 || G.dead[u] !== P0.dead[u] + 1) out.push({ id: 'O-FX-D', msg: `Tirador de primera sobre ${u} en ${t}: ${b0}→${b1}, bajas ${P0.dead[u]}→${G.dead[u]}; esperado −1/+1` }); break; }
    default: return; }
  for (const path of d) if (!P.some(re => re.test(path))) out.push({ id: 'O-FRAME-D', msg: `${a}: cambio no previsto en ${path} (${JSON.stringify(pre.s[path])} → ${JSON.stringify(now[path])})` });
}
const COV = {};

function pre4(G) { return { s: snap(G), G: clone(Object.fromEntries(Object.entries(G).filter(([k]) => !SKIP.has(k)))), spies: clone(G.spies || {}) }; }
process.on('exit', () => { if (process.env.O4COV) console.error('O4COV', JSON.stringify(COVER)); });
module.exports = { afterStep4, COV, stepOracle4D, COVER, stepOracle4, pre4, snap, diff };
