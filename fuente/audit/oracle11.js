// Oráculo 11 — ÁRBITRO EXHAUSTIVO DE LA MANIOBRA DEL INVASOR (págs. 8-9 y 13-15 del reglamento v1.3).
// Ejecuta el generador REAL `doManeuver` (expuesto con Module._compile) y, en cada petición de movimiento, comprueba que el validador del motor
// acepta/rechaza exactamente los mismos movimientos que un modelo escrito desde el texto del reglamento (todas las combinaciones origen/destino/unidades).
// Después aplica un movimiento legal al azar y compara TODO el estado con el del modelo (unidades, murallas, suministro, máquinas, trampas reveladas, bajas, Merodeadores).
// Reglas modeladas: orden Túnel→Murallas→Trincheras→Asentamientos→Suministro; solo se avanza por los Caminos; tope 5 (Menor) / 7 (Mayor) por origen; aforo Asentamiento 10 / Trinchera 7 / muralla;
// «Units may only move to a location if there is a space available»; una unidad no se mueve dos veces en la misma Maniobra; Túnel (1 Goblin u Orco por muralla con Zapa);
// Intendente (1 unidad por Trinchera ignora esa Trinchera); Torre de asedio (se mueve como una unidad, 2 espacios de máquina, la Trampa de Torre la deja quieta);
// Trampas (Goblin: mueren todos; Trol: 1 por Maniobra y camino; Torre; se revelan al pasar; FAQ v2.0: las unidades caídas no ocupan sitio); Merodeadores al entrar en la Trinchera 7.
// Uso: node oracle11.js [casos=3000] [semilla=1]
const fs = require('fs'), path = require('path'), Module = require('module');
const N = +process.argv[2] || 3000, S0 = +process.argv[3] || 1;
const src = fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8') + '\nmodule.exports.__t={doManeuver,newGame};';
const m = new Module(path.join(__dirname, 'engine_t11.js'), module); m.filename = path.join(__dirname, 'engine_t11.js'); m.paths = Module._nodeModulePaths(__dirname); m._compile(src, m.filename);
const { doManeuver, newGame } = m.exports.__t; const D = require('./data.js'); const { WALLS, WALL_IDS, AREAS, RAMPART_IDS, PATHS } = D;
const viol = new Map(); let checks = 0, prompts = 0, moves = 0; const COV = {};
const cv = k => { COV[k] = (COV[k] || 0) + 1; };
const V = (id, msg, ctx) => { const k = id + '|' + String(msg).replace(/\d+/g, '#').slice(0, 140); const e = viol.get(k) || { id, msg, n: 0, ctx }; e.n++; viol.set(k, e); };
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const T3 = ['G', 'O', 'T'], FG = ['WF', 'EF'], LOCS = ['supply', ...FG, ...RAMPART_IDS, ...WALL_IDS];
const sum = u => u.G + u.O + u.T, cp = u => ({ G: u.G, O: u.O, T: u.T });
const succ = l => PATHS.filter(p => p.from === l).map(p => p.to), pth = (a, b) => PATHS.find(p => p.from === a && p.to === b);
const isR = l => /^R\d$/.test(l), isF = l => l === 'WF' || l === 'EF', isW = l => !!WALLS[l];

function setup(seed, R) {
  const pick = a => a[Math.floor(R() * a.length)]; const G = newGame(seed); G.step = 'man';
  const cap = { WF: 10, EF: 10 }; for (const r of RAMPART_IDS) cap[r] = 7;
  const rnd = (hi, p0) => R() < (p0 || 0.25) ? 0 : Math.floor(R() * (hi + 1));
  for (const a of FG) G.areas[a].u = { G: rnd(4), O: rnd(5), T: rnd(2) };
  for (const r of RAMPART_IDS) { G.areas[r].u = { G: rnd(3), O: rnd(3), T: rnd(2) }; if (sum(G.areas[r].u) > 7) G.areas[r].u = { G: 1, O: 1, T: 0 }; G.areas[r].mach = []; G.areas[r].train = []; if (R() < 0.18) G.areas[r].train = ['quartermaster']; }
  for (const a of FG) G.areas[a].mach = [];
  let sapN = 0, ladN = 0; for (const w of WALL_IDS) { const W = G.walls[w]; W.iu = { G: rnd(2, 0.5), O: rnd(2, 0.5), T: rnd(1, 0.6) }; W.siege = []; W.equip = []; if (R() < 0.15 && sapN < 3) { W.equip.push('sap'); sapN++; } if (R() < 0.15 && ladN < 3) { W.equip.push('ladder'); ladN++; } const c = WALLS[w].inv.length + (W.equip.includes('ladder') ? 1 : 0); while (sum(W.iu) > c) { const k = pick(T3.filter(x => W.iu[x] > 0)); W.iu[k]--; } }
  G.isup = { G: 3 + Math.floor(R() * 20), O: 3 + Math.floor(R() * 20), T: Math.floor(R() * 6) }; if (R() < 0.15) G.isup = { G: 0, O: 0, T: 0 };
  G.marauders = R() < 0.5 ? { G: 1, O: 1 } : { G: 0, O: 0 }; G.pouch = { G: R() < 0.1 ? 0 : 20, O: R() < 0.1 ? 0 : 20, T: 10 };
  for (const p of PATHS) G.paths[p.id] = { trap: R() < 0.22 ? { type: pick(['G', 'T', 'S']), rev: false } : null, bridge: false };
  G.machines = {}; let mi = 0; const nt = Math.floor(R() * 4);
  for (let i = 0; i < nt; i++) { const loc = pick([...FG, ...RAMPART_IDS]); if (G.areas[loc].mach.length >= 2) continue; const id = 'm' + (mi++); G.machines[id] = { id, type: 'siege', loc }; G.areas[loc].mach.push(id); }
  return G;
}
// ---- modelo independiente del estado ----
function snap(G) {
  const S = { u: {}, sup: cp(G.isup), mach: {}, wsiege: {}, trap: {}, dead: cp(G.dead), mar: { G: G.marauders.G, O: G.marauders.O }, pch: cp(G.pouch), stopped: {} };
  for (const a of [...FG, ...RAMPART_IDS]) { S.u[a] = cp(G.areas[a].u); S.mach[a] = G.areas[a].mach.slice(); }
  for (const w of WALL_IDS) { S.u[w] = cp(G.walls[w].iu); S.wsiege[w] = G.walls[w].siege.slice(); }
  for (const p of PATHS) { const t = G.paths[p.id].trap; S.trap[p.id] = t ? { type: t.type, rev: false } : null; }
  return S;
}
const wallCap = (G, w) => WALLS[w].inv.length + (G.walls[w].equip.includes('ladder') ? 1 : 0);
const capOf = (G, l) => isW(l) ? wallCap(G, l) : isF(l) ? 10 : 7;
function newMan(k) { return { k, step: -1, moved: {}, fresh: {}, sapUsed: {}, qmUsed: {}, trolled: {}, marauders: false, stopped: {} }; }
// vías posibles de un movimiento (destino conectado): [rutas], cada ruta = lista de ids de Camino, y via (Trinchera del Intendente) o null
function routes(G, S, M, step, from, to) {
  const out = [];
  if (step === 1 || step === 2) {
    const d = pth(from, to); if (d && ((step === 1 && isR(from) && (isW(to) || isR(to))) || (step === 2 && isF(from) && isR(to)))) out.push({ via: null, ids: [d.id] });
    for (const rp of succ(from)) if (isR(rp) && G.areas[rp].train.includes('quartermaster') && !M.qmUsed[rp] && isW(to) && pth(rp, to)) out.push({ via: rp, ids: [pth(from, rp).id, pth(rp, to).id] });
    if (step === 1 && !isR(from)) return [];
    if (step === 2 && !isF(from)) return [];
  }
  return out;
}
function trapSim(S, M, ids, u) { let g = u.G, t = u.T, s = u.siege, lostG = 0, lostT = 0, stop = false; const trolled = {}; for (const id of ids) { const tr = S.trap[id]; if (!tr) continue; if (tr.type === 'G' && g > 0) { lostG += g; g = 0; } else if (tr.type === 'T' && t > 0 && !M.trolled[id] && !trolled[id]) { lostT++; t--; trolled[id] = 1; } else if (tr.type === 'S' && s > 0) { stop = true; s = 0; } } return { lostG, lostT, stop, lost: lostG + lostT, towerStays: stop }; }
function movable(G, S, M, loc) { const r = { G: 0, O: 0, T: 0, siege: 0 }; if (loc === 'supply') { for (const t of T3) r[t] = S.sup[t]; return r; } if (!S.u[loc]) return r; for (const t of T3) r[t] = S.u[loc][t] - ((M.fresh[loc] && M.fresh[loc][t]) || 0); if (!isW(loc)) r.siege = S.mach[loc].filter(id => !(M.fresh[loc] && M.fresh[loc]['s' + id]) && !M.stopped[id]).length; return r; }
// Legalidad según el reglamento. Devuelve true/false
function legal(G, S, M, step, from, to, u0) {
  const u = { G: 0, O: 0, T: 0, siege: 0, ...u0 }; const n = u.G + u.O + u.T, ns = u.siege; if (n + ns <= 0) return false;
  const srcOK = step === 0 ? from === 'supply' : step === 1 ? isR(from) : step === 2 ? isF(from) : from === 'supply'; if (!srcOK) return false;
  const mv = movable(G, S, M, from); for (const t of [...T3, 'siege']) if (u[t] < 0 || u[t] > mv[t]) return false;
  let rts = null;
  if (step === 0) { if (!(isW(to) && G.walls[to].equip.includes('sap') && !M.sapUsed[to])) return false; if (n !== 1 || u.T || ns) return false; }
  else if (step === 3) { if (!isF(to)) return false; }
  else { rts = routes(G, S, M, step, from, to); if (!rts.length) return false; }
  if (step !== 0) { const key = step === 3 ? 'sup>' + to : from; if ((M.moved[key] || 0) + n + ns > M.k) return false; }
  if (ns && !(isF(from) || isR(from))) return false;
  // sitio: las unidades caídas en una Trampa no ocupan sitio (FAQ v2.0). Con varias vías posibles basta con que alguna sea válida.
  // «The Siege Tower moves like any other Unit»: en una muralla (sin espacios de máquina) ocupa un espacio de unidad; si una Trampa la deja quieta no necesita sitio en el destino
  const roomOK = (lost, stays) => (n - lost + (isW(to) && !stays ? ns : 0)) <= capOf(G, to) - sum(S.u[to]) - (isW(to) ? S.wsiege[to].length : 0);
  const machOK = (stays) => !ns || isW(to) || stays || (S.mach[to].length + ns <= 2);
  if (step === 0 || step === 3) return roomOK(0, false) && machOK(false);
  return rts.some(r => { if (r.via && n + ns !== 1) return false; const t = trapSim(S, M, r.ids, u); return roomOK(t.lost, t.towerStays) && machOK(t.towerStays); });
}
function applyModel(G, S, M, step, from, to, u0, viaUsed) {
  const u = { G: 0, O: 0, T: 0, siege: 0, ...u0 }; const n = u.G + u.O + u.T;
  const key = step === 0 ? 'supply' : step === 3 ? 'sup>' + to : from; M.moved[key] = (M.moved[key] || 0) + n + u.siege;
  if (step === 0) M.sapUsed[to] = true;
  let ids = []; if (step === 1 || step === 2) { const rt = routes(G, S, M, step, from, to).find(r => r.via === viaUsed) || routes(G, S, M, step, from, to)[0]; ids = rt.ids; if (rt.via) M.qmUsed[rt.via] = true; }
  const grp = { G: u.G, O: u.O, T: u.T }; let sg = u.siege;
  for (const t of T3) { if (from === 'supply') S.sup[t] -= grp[t]; else S.u[from][t] -= grp[t]; }
  const sieges = sg ? S.mach[from].filter(id => !(M.fresh[from] && M.fresh[from]['s' + id]) && !M.stopped[id]).slice(0, sg) : [];
  let moving = sieges.slice();
  for (const id of ids) { const tr = S.trap[id]; if (!tr) continue; let hit = false;
    if (tr.type === 'G' && grp.G > 0) { S.dead.G += grp.G; grp.G = 0; hit = true; }
    else if (tr.type === 'T' && grp.T > 0 && !M.trolled[id]) { S.dead.T++; grp.T--; M.trolled[id] = true; hit = true; }
    else if (tr.type === 'S' && moving.length) { for (const s of moving) M.stopped[s] = true; moving = []; hit = true; }
    tr.rev = true; } // «When the Invader moves over a trap reveal it»
  for (const t of T3) S.u[to][t] += grp[t];
  M.fresh[to] = M.fresh[to] || {}; for (const t of T3) M.fresh[to][t] = (M.fresh[to][t] || 0) + grp[t];
  for (const id of moving) { S.mach[from] = S.mach[from].filter(x => x !== id); if (isW(to)) S.wsiege[to].push(id); else S.mach[to].push(id); M.fresh[to]['s' + id] = true; }
  // Merodeadores: solo si alguna unidad LLEGA a la Trinchera 7; primero del espacio de Merodeadores, después se roban de la bolsa en ese momento; solo los que caben
  if (to === 'R7' && !M.marauders && (sum(grp) + moving.length) > 0) { M.marauders = true; let room = 7 - sum(S.u.R7) + sum(grp); room = 7 - sum(S.u.R7); let j = 0; for (const t of ['O', 'G']) { if (room <= 0) break; if (S.mar[t] > 0) S.mar[t]--; else if (S.pch[t] > 0) S.pch[t]--; else continue; S.u.R7[t]++; M.fresh.R7[t] = (M.fresh.R7[t] || 0) + 1; room--; } cv('merodeadores'); } else if (to === 'R7' && !M.marauders) cv('R7 sin llegada (trampa)');
}
function cmpState(G, S, tag, seed) {
  const d = (id, a, b, txt) => { checks++; if (JSON.stringify(a) !== JSON.stringify(b)) V(id, `${tag} ${txt}: motor ${JSON.stringify(a)} ≠ reglamento ${JSON.stringify(b)}`, { seed }); };
  for (const a of [...FG, ...RAMPART_IDS]) { d('O11-UNITS', G.areas[a].u, S.u[a], 'unidades en ' + a); d('O11-MACH', G.areas[a].mach.slice().sort(), S.mach[a].slice().sort(), 'torres de asedio en ' + a); }
  for (const w of WALL_IDS) { d('O11-UNITS', G.walls[w].iu, S.u[w], 'invasores en ' + w); d('O11-MACH', G.walls[w].siege.slice().sort(), S.wsiege[w].slice().sort(), 'torres en la muralla ' + w); }
  d('O11-SUPPLY', G.isup, S.sup, 'suministro'); d('O11-MARAUD', { ...G.marauders }, { G: S.mar.G, O: S.mar.O }, 'espacio de Merodeadores'); d('O11-POUCH', { G: G.pouch.G, O: G.pouch.O }, { G: S.pch.G, O: S.pch.O }, 'bolsa'); d('O11-DEAD', cp(G.dead), S.dead, 'bajas'); for (const p of PATHS) d('O11-TRAP', !!(G.paths[p.id].trap && G.paths[p.id].trap.rev), !!(S.trap[p.id] && S.trap[p.id].rev), 'trampa revelada en ' + p.id);
}
function cands(G, S, M, step, R) {
  const out = []; const srcs = step === 0 || step === 3 ? ['supply'] : step === 1 ? RAMPART_IDS : FG; const pickU = (mv, maxN) => { const us = []; for (let g = 0; g <= Math.min(mv.G, 2); g++) for (let o = 0; o <= Math.min(mv.O, 2); o++) for (let t = 0; t <= Math.min(mv.T, 2); t++) for (let s = 0; s <= Math.min(mv.siege, 1); s++) if (g + o + t + s > 0) us.push({ G: g, O: o, T: t, siege: s }); const all = { G: mv.G, O: mv.O, T: mv.T, siege: Math.min(mv.siege, 2) }; if (all.G + all.O + all.T + all.siege > 0) us.push(all); const h = { G: Math.ceil(mv.G / 2), O: Math.ceil(mv.O / 2), T: mv.T, siege: 0 }; if (h.G + h.O + h.T > 0) us.push(h); us.push({ G: mv.G + 1, O: 0, T: 0, siege: 0 }); return us; };
  // todos los orígenes y destinos posibles (también los no conectados: deben rechazarse)
  for (const from of (R() < 0.5 ? LOCS : srcs)) for (const to of LOCS) { if (from === to) continue; const mv = movable(G, S, M, from); const near = srcs.includes(from) && (step === 0 || step === 3 ? true : routes(G, S, M, step, from, to).length > 0 || (step === 1 || step === 2) && R() < 0.2);
    const us = near ? pickU(mv) : [{ G: 1, O: 0, T: 0, siege: 0 }, { G: 0, O: 1, T: 0, siege: 0 }]; for (const u of us) out.push({ from, to, u }); }
  return out;
}
function runCase(seed, R) {
  let stoppedAtEnd = [];
  const G = setup(seed, R); const S = snap(G); let step = -1; const tag0 = `[semilla ${seed}]`;
  const ks = R() < 0.5 ? [7, 5] : R() < 0.5 ? [5, 7] : [R() < 0.5 ? 5 : 7];
  for (const k of ks) {
    const gen = doManeuver(G, k); const M = newMan(k); let s = gen.next(); for (const id in G.machines) { checks++; if (G.machines[id].stopped) V('O11-STOPPED', 'una Torre atascada por una Trampa sigue parada en la Maniobra siguiente («does not move during this maneuver»)', { seed }); } let lastStep = -1; let guard = 0;
    // marcadores de ruta para el MODELO: se reinician los parados al comenzar la Maniobra
    while (!s.done && guard++ < 120) { const p = s.value; prompts++;
      if (p.type !== 'maneuverMove') { V('O11-PROMPT', 'prompt inesperado ' + p.type, { seed }); break; }
      const sapAvail = WALL_IDS.some(w => G.walls[w].equip.includes('sap') && !M.sapUsed[w]);
      checks++; if (p.step < lastStep || (p.step === 0 && lastStep === -1 && !sapAvail)) V('O11-ORDER', `paso ${p.step} tras el ${lastStep} (Zapa disponible: ${sapAvail}): el reglamento ordena Túnel→Murallas→Asentamiento→Trincheras→Suministro`, { seed });
      if (p.step !== lastStep) { M.step = p.step; lastStep = p.step; }
      const step = p.step;
      const cs = cands(G, S, M, step, R); const legalList = [];
      for (const c of cs) { const want = legal(G, S, M, step, c.from, c.to, c.u); const err = p.validate({ kind: 'move', from: c.from, to: c.to, units: { ...c.u } }); checks++; const got = err === null;
        if (want !== got) { V('O11-LEGAL', `paso ${step} ${c.from}→${c.to} ${JSON.stringify(c.u)} (tope ${k}, aforo destino ${capOf(G, c.to)}-${sum(S.u[c.to] || { G: 0, O: 0, T: 0 })}): el motor ${got ? 'acepta' : 'rechaza («' + err + '»)'} y el reglamento ${want ? 'permite' : 'prohíbe'}`, { seed }); }
        if (c.u.siege > 0 && isW(c.to) && c.from !== c.to && (step === 1 || step === 2)) cv('torre→muralla' + (want ? ' legal' : ' ilegal')); if (want && c.u.siege > 0 && !isW(c.to) && S.mach[c.to] && S.mach[c.to].length + c.u.siege > 2) cv('torre atascada admitida con destino lleno');
        if (want) legalList.push(c); }
      checks++; if (p.validate({ kind: 'next' }) !== null) V('O11-NEXT', 'no se puede terminar el paso sin Orden de bonus', { seed });
      cv('paso' + step); if (!legalList.length) cv('sin movimientos legales');
      if (!legalList.length || R() < 0.22) { s = gen.next({ kind: 'next' }); continue; }
      const c = legalList[Math.floor(R() * legalList.length)];
      // vía del Intendente: la elige el motor (no hay decisión del jugador en el reglamento); se lee tras aplicar y se valida
      const qmBefore = { ...G.man.qmUsed }; const rts0 = (step === 1 || step === 2) ? routes(G, S, M, step, c.from, c.to).filter(r => { const t = trapSim(S, M, r.ids, { ...c.u }); return (c.u.G + c.u.O + c.u.T - t.lost + (isW(c.to) && !t.towerStays ? c.u.siege : 0)) <= capOf(G, c.to) - sum(S.u[c.to]) - (isW(c.to) ? S.wsiege[c.to].length : 0) && (!r.via || c.u.G + c.u.O + c.u.T + c.u.siege === 1); }) : [];
      const viaPick = rts0.length && R() < 0.7 ? rts0[Math.floor(R() * rts0.length)].via : undefined; if (rts0.length > 1) cv('vías alternativas');
      const mvR = { kind: 'move', from: c.from, to: c.to, units: { ...c.u } }; if (viaPick) mvR.via = viaPick;
      if (viaPick) { checks++; if (p.validate(mvR) !== null) V('O11-VIA', `vía ${viaPick} elegida por el jugador y rechazada para ${c.from}→${c.to}`, { seed }); }
      s = gen.next(mvR); moves++;
      const viaE = Object.keys(G.man ? G.man.qmUsed : {}).find(r => G.man.qmUsed[r] && !qmBefore[r]) || null; if (viaE) cv('intendente'); if (viaPick) { checks++; if (viaE !== viaPick) V('O11-VIA', `el jugador elige ignorar ${viaPick} y el motor usa ${viaE}`, { seed }); }
      const rts = (step === 1 || step === 2) ? routes(G, S, M, step, c.from, c.to) : []; checks++; if (viaE && !rts.some(r => r.via === viaE)) V('O11-QM', `Intendente: vía ${viaE} no válida para ${c.from}→${c.to}`, { seed });
      applyModel(G, S, M, step, c.from, c.to, c.u, viaE);
      if (c.u.siege) cv('torre'); if (['G', 'T', 'S'].some(t => PATHS.some(pp => S.trap[pp.id] && S.trap[pp.id].rev && S.trap[pp.id].type === t))) cv('trampa revelada');
      // los Merodeadores del motor se reponen desde la bolsa (sin texto): el modelo toma el valor del motor tras el movimiento
      cmpState(G, S, tag0 + ' tras ' + c.from + '→' + c.to, seed);
    }
    checks++; if (!s.done) V('O11-LOOP', 'la Maniobra no termina', { seed });
    cmpState(G, S, tag0 + ' fin de Maniobra', seed); cv('maniobras');
    // la Torre parada solo falla en esa Maniobra
    stoppedAtEnd = Object.keys(G.machines).filter(id => G.machines[id].stopped);
  }
}
const t0 = Date.now(); const R = rng(S0 * 104729 + 7);
for (let i = 0; i < N; i++) { try { runCase(S0 * 7000003 + i, R); } catch (e) { V('O11-CRASH', e.stack.split('\n').slice(0, 3).join(' | '), { seed: S0 * 7000003 + i }); } }
const rows = [...viol.values()].sort((a, b) => b.n - a.n);
console.log(`Oráculo 11: ${N} situaciones de Maniobra, ${moves} movimientos aplicados, ${prompts} peticiones, ${checks} comprobaciones, ${rows.length} violaciones distintas (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
for (const v of rows.slice(0, 30)) console.log(`  ✗ ×${v.n} [${v.id}] ${v.msg}  (semilla ${v.ctx && v.ctx.seed})`);
console.log('cobertura', JSON.stringify(COV)); process.exit(rows.length ? 1 : 0);
