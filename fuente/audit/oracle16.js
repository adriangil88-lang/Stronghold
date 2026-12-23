// ORÁCULO 16 — árbitro independiente del FINAL DE TURNO, del reparto de Relojes del turno y del FIN DE PARTIDA (pág. 4, 12-13 y Hospital/Héroes/Taller).
// Reglamento (END OF THE TURN): «Remove all Tokens which expire with the end of the Turn. The Invader removes all Units and Wood from the Action cards
// (Units removed from the game, Wood returns to the Wood supply). The Defender removes all Hourglasses from the completed Actions. Hourglasses marking
// incomplete Actions remain on the board. Move Round token by one space. Now the Defender receives 2 Hourglasses to use after the first Invader Action».
// Hospital: «At the end of each Turn two of these Units (Defender's choice) recover → Courtyard. The rest go back to Supply».
// Partida: «If the Invader breaks the defenses … the game ends immediately, the Invader wins. If by the end of the 7th Turn the Stronghold remains unconquered, the Defender wins».
// Método: el generador REAL `endTurn` se envuelve (Module._compile) para tomar una foto de G a la entrada y a la salida; antes de entrar se DESORDENA el estado
// (Hospital, fichas, Madera, relojes, héroes, efectos de Planes…) para forzar todos los casos. El modelo esperado está escrito aquí a mano (axioma de marco: lo que
// la regla no menciona no cambia). Además: Relojes del primer Defensor del turno (4 de preparación+2 en el Turno 1; después 2, menos Reasignaciones) y fin de partida.
// Uso: node oracle16.js [partidas=300] [semilla=1] [scramble=0.7]
const fs = require('fs'), path = require('path'), Module = require('module');
const A = require('./audit.js'); const { AI, L } = A;
const N = +process.argv[2] || 300, S0 = +process.argv[3] || 1, PS = process.argv[4] !== undefined ? +process.argv[4] : 0.7;
let src = fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8');
const w1 = 'function* endTurn(G){';
const w2 = 'hg += Math.max(0,G.hgBonus-G.hgMalus);';
if (!src.includes(w1) || !src.includes(w2)) { console.error('No se encuentran los puntos de enganche en engine.js'); process.exit(2); }
src = src.replace(w1, 'function* endTurn(G){ if (globalThis.__O16) globalThis.__O16.inn(G); yield* endTurn_(G); if (globalThis.__O16) globalThis.__O16.out(G); }\nfunction* endTurn_(G){');
src = src.replace(w2, '{ const __a = Math.max(0,G.hgBonus-G.hgMalus); if (globalThis.__O16) globalThis.__O16.hg(G, __a, hg); hg += __a; }');
src = src.replace('catch(e){ // un generador que lanza', 'catch(e){ if (globalThis.__ERR16) globalThis.__ERR16(e); // un generador que lanza');
src += '\nmodule.exports.__t={Game};';
const m = new Module(path.join(__dirname, 'engine_t16.js'), module); m.filename = path.join(__dirname, 'engine_t16.js'); m.paths = Module._nodeModulePaths(__dirname); m._compile(src, m.filename);
const { Game } = m.exports.__t; const D = require('./data.js'); const { WALL_IDS, AREA_IDS } = D;
const viol = new Map(); let checks = 0; const COV = {}; const cv = k => { COV[k] = (COV[k] || 0) + 1; };
const V = (id, msg, ctx) => { const k = id + '|' + String(msg).replace(/\d+/g, '#').slice(0, 140); const e = viol.get(k) || { id, msg, n: 0, ctx }; e.n++; viol.set(k, e); };
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const SKIP = /^(log|rs|prompt|lastError|step|__.*)$/;
const clone = o => JSON.parse(JSON.stringify(o, (k, v) => (k === 'log' || k === 'prompt') ? undefined : v));
function flat(o, p, out) { if (o && typeof o === 'object') { const ks = Object.keys(o); if (!ks.length && p) out[p] = Array.isArray(o) ? '[]' : '{}'; for (const k of ks) { if (!p && SKIP.test(k)) continue; flat(o[k], p ? p + '.' + k : k, out); } } else out[p] = o; return out; }
const tot = o => Object.values(o || {}).reduce((a, b) => a + b, 0);
const HK = ['M', 'S', 'V'];
let R = null, PRE = null, CTX = null; globalThis.__ERR16 = e => { if (process.env.DBG16) console.log('EXC', CTX && CTX.seed, String(e.stack).slice(0, 700)); V('O16-EXC', 'el generador lanza: ' + String(e.message).slice(0, 80), CTX); };

// ---- desorden del estado (sólo con las formas que el motor produce)
function scramble(G, r) {
  const ri = n => Math.floor(r() * (n + 1)); let did = [];
  if (r() < 0.6) { G.hospital = { M: ri(4), S: ri(4), V: ri(4) }; did.push('hospital'); }
  if (r() < 0.15) { G.fx.noHospital = true; did.push('noHospital'); }
  if (r() < 0.2) { G.fx.sudor = { hero: r() < 0.5 ? 'officer' : 'warrior' }; did.push('sudor'); }
  if (r() < 0.25) { G.fx.flechas = true; did.push('flechas'); }
  if (r() < 0.15) { G.fx.archersBanned = true; }
  if (r() < 0.15) { G.fxNextArchers = true; }
  if (r() < 0.3) { G.fx.glareX = 1; G.fx.other = { a: 1 }; }
  if (r() < 0.5) { G.blockNext = {}; for (const b of ['workshop', 'guards', 'barracks', 'hospital']) if (r() < 0.4) G.blockNext[b] = true; }
  if (r() < 0.4) { G.woodSpent = ri(8); }
  if (r() < 0.4) { G.woodPool = ri(20); }
  if (r() < 0.5) { for (const k of Object.keys(G.progress)) { G.progress[k] = ri(4); if (r() < 0.5) G.done[k] = true; } }
  if (r() < 0.4) { G.heroUsed = { officer: r() < 0.5, warrior: r() < 0.5 }; }
  if (r() < 0.4) { G.orderUsed = { h1: r() < 0.5, h2: r() < 0.5, h3: r() < 0.5 }; }
  if (r() < 0.3) { G.used = { a: 1, b: 2 }; }
  if (r() < 0.4) { if (!Object.keys(G.machines).length) G.machines.x16 = { type: 'siege', stopped: false }; for (const id in G.machines) if (r() < 0.7) G.machines[id].stopped = true; }
  if (r() < 0.3) { G.rituals = G.rituals || []; G.glare = { x: 1 }; G.blessing = r() < 0.5 ? 'L' : 'R'; }
  if (r() < 0.2 && G.heroGone) { G.heroGone = { ...G.heroGone }; }
  return did;
}

globalThis.__O16 = {
  inn(G) { if (!CTX) return; const did = (R() < PS) ? scramble(G, R) : []; PRE = clone(G); PRE.__did = did; PRE.__turn = G.turn; },
  out(G) { if (!CTX || !PRE) return; checkEnd(PRE, G); PRE = null; },
  hg(G, a, hg0) { if (!CTX) return; checkHg(G, a); }
};

// ---- modelo esperado del final de turno (escrito a mano desde el reglamento)
function checkEnd(pre, G) {
  checks++; const E = clone(pre); delete E.__did; delete E.__turn;
  const pf = flat(E, '', {});
  // 1. Hospital
  const h = tot(pre.hospital); let back = { M: 0, S: 0, V: 0 };
  if (h > 0 && pre.fx.noHospital) { cv('hospital cerrado'); E.dgone = E.dgone || { M: 0, S: 0, V: 0 }; for (const k of HK) E.dgone[k] += pre.hospital[k]; }
  else if (h > 0) {
    // elección del Defensor (se deduce del Patio) — debe ser legal: 2 unidades de las que hay (todas si hay ≤2)
    for (const k of HK) back[k] = G.courtyard[k] - pre.courtyard[k];
    const want = Math.min(2, h);
    if (tot(back) !== want) V('O16-HOSP', `se recuperan ${tot(back)} unidades y deberían ser ${want} (Hospital ${JSON.stringify(pre.hospital)})`, CTX);
    for (const k of HK) { if (back[k] < 0 || back[k] > pre.hospital[k]) V('O16-HOSP', `recupera ${back[k]} de ${k} habiendo ${pre.hospital[k]}`, CTX); }
    if (h <= 2) for (const k of HK) if (back[k] !== pre.hospital[k]) V('O16-HOSP', `con ≤2 en el Hospital deben volver todas: ${JSON.stringify(back)} vs ${JSON.stringify(pre.hospital)}`, CTX);
    cv(h > 2 ? 'hospital elige 2' : 'hospital ≤2');
    for (const k of HK) { E.courtyard[k] += back[k]; E.dsup[k] += pre.hospital[k] - back[k]; }
  }
  E.hospital = { M: 0, S: 0, V: 0 };
  // 2. fichas que caducan con el turno
  E.rituals = []; E.glare = null; E.blessing = null;
  // 3. Sangre y sudor: el héroe sale del juego
  if (pre.fx.sudor) { cv('sangre y sudor'); const hr = pre.fx.sudor.hero; for (const w of WALL_IDS) E.walls[w].heroes = E.walls[w].heroes.filter(x => x !== hr); E.heroCourt = E.heroCourt.filter(x => x !== hr); E.heroGone[hr] = true; }
  // 4. ¡Lanzad las flechas!: los Arqueros no podrán disparar tras ese turno (se mantiene el veto)
  if (pre.fx.flechas) { cv('flechas'); E.fxNextArchers = true; }
  E.fx = (pre.fx.archersBanned || pre.fx.flechas || pre.fxNextArchers) ? { archersBanned: true } : {};
  // 5. cierre de edificios anunciado
  for (const b in pre.blockNext) { E.blockedB[b] = true; cv('cierre de edificio'); } E.blockNext = {};
  // 6. Relojes: sólo se retiran los de las acciones COMPLETADAS; los de acciones incompletas permanecen
  for (const k of Object.keys(pre.done)) { delete E.done[k]; E.progress[k] = 0; cv('acción completada: relojes fuera'); }
  for (const k of Object.keys(pre.progress)) if (!pre.done[k] && pre.progress[k] > 0) cv('acción incompleta: relojes permanecen');
  // 7. héroes/órdenes/máquinas/Madera
  E.heroUsed = { officer: false, warrior: false }; E.orderUsed = {}; E.used = {};
  E.woodPool = pre.woodPool + pre.woodSpent; E.woodSpent = 0; if (pre.woodSpent) cv('madera vuelve a la reserva');
  for (const id in E.machines) E.machines[id].stopped = false;
  // 8. ronda +1; el Defensor recibirá 2 relojes tras la primera acción
  E.turn = pre.turn + 1; E.hgBonus = 2;
  // comparar hoja a hoja
  const ef = flat(E, '', {}), gf = flat(clone(G), '', {});
  for (const k of new Set([...Object.keys(ef), ...Object.keys(gf)])) { if (ef[k] !== gf[k]) V('O16-TURNO', `${k.replace(/\.\d+/g, '.#')}: esperado ${ef[k]} y el motor deja ${gf[k]}`, { ...CTX, did: pre.__did }); }
  // 9. el contador de turnos nunca sobrepasa 8 y la ronda sólo avanza una vez
  if (G.turn !== pre.turn + 1) V('O16-TURNO', `el turno pasa de ${pre.turn} a ${G.turn}`, CTX);
  if (G.winner) V('O16-FIN', 'una partida con ganador no debe llegar al final de turno', CTX);
}

// ---- Relojes del Defensor tras la primera acción del Invasor del turno
function checkHg(G, a) {
  checks++; cv('relojes de turno');
  const want = Math.max(0, (G.turn === 1 ? 6 : 2) - G.hgMalus);
  if (a !== want) V('O16-RELOJES', `turno ${G.turn}: el Defensor recibe ${a} reloj(es) tras la 1ª acción y deben ser ${want} (Reasignaciones: ${G.hgMalus})`, CTX);
  if (G.turn === 1 && G.hgBonus !== 6) V('O16-RELOJES', `hgBonus del Turno 1 = ${G.hgBonus} (4 de preparación + 2)`, CTX);
  if (G.turn > 1 && G.hgBonus !== 2) V('O16-RELOJES', `hgBonus del Turno ${G.turn} = ${G.hgBonus}`, CTX);
  // Reasignaciones: el malus es 1 por uso del Plan, contado en el registro
  const uses = G.log.filter(l => /Recibirá 1 reloj menos/.test(typeof l === 'string' ? l : (l.txt || ''))).length;
  if (G.log.length < 600 && uses !== G.hgMalus) V('O16-RELOJES', `Reasignaciones usada ${uses} veces y hgMalus=${G.hgMalus}`, CTX);
}

function setupAI(cfg) { const base = AI.BASE; const mix = (a, b, t) => { const o = {}; for (const k in a) o[k] = (a[k] > 0 && b[k] > 0) ? Math.exp(Math.log(a[k]) * (1 - t) + Math.log(b[k]) * t) : a[k]; return o; };
  for (const s of ['I', 'D']) AI.setWeights(s, mix(base[s], L[s], cfg.t[s])); AI.setOpp(null); AI.noise = { I: cfg.noise.I, D: cfg.noise.D }; }

// ---- partidas completas (control del fin de partida)
const rr = rng(S0 * 7919 + 17); R = rr; let turnsSeen = {};
for (let i = 0; i < N; i++) {
  const seed = S0 * 100000 + i * 37 + 5, rc = rng(seed ^ 0x5bd1e995);
  const cfg = { t: { I: rc(), D: rc() }, noise: { I: [0, 0.3, 1.2][Math.floor(rc() * 3)], D: [0, 0.3, 1.2][Math.floor(rc() * 3)] } };
  setupAI(cfg); CTX = { seed, cfg }; R = rng(seed ^ 0x9e3779b9);
  const g = new Game(seed); let k = 0, lastTurn = 1;
  while (g.prompt && g.prompt.type !== 'over' && k < 30000) {
    const e = g.respond(AI.respond(g.G, g.prompt)); k++; if (e && k > 29000) break;
    const G = g.G;
    if (G.turn < lastTurn || G.turn > lastTurn + 1) V('O16-FIN', `el turno salta de ${lastTurn} a ${G.turn}`, CTX); lastTurn = G.turn;
    if (G.turn > 8) V('O16-FIN', 'turno > 8', CTX);
    // una vez hay ganador sólo se admite el aviso de fin
    if (G.winner && g.prompt && g.prompt.type !== 'over') V('O16-FIN', `con ganador ${G.winner} sigue el prompt ${g.prompt.type}`, CTX);
  }
  const G = g.G; checks++;
  if (!G.winner) { V('O16-FIN', 'la partida acaba sin ganador', CTX); continue; }
  turnsSeen[G.turn] = (turnsSeen[G.turn] || 0) + 1;
  if (G.winner === 'D') { cv('gana Defensor'); if (G.turn !== 8) V('O16-FIN', `gana el Defensor en el turno ${G.turn}: sólo al terminar el 7º (turno 8 de contador)`, CTX); if (G.breach) V('O16-FIN', 'gana el Defensor habiendo brecha', CTX); }
  else if (G.winner === 'I') { cv('gana Invasor'); if (G.turn > 7) V('O16-FIN', `gana el Invasor con el contador en ${G.turn}`, CTX); if (!G.breach && !(G.log.some(l => /HA CAÍDO|ha caído|Gana el Invasor/i.test(typeof l === 'string' ? l : (l.txt || ''))))) V('O16-FIN', 'gana el Invasor sin brecha registrada', CTX); }
  else V('O16-FIN', `ganador desconocido ${G.winner}`, CTX);
}
globalThis.__O16 = null;
console.log(`Oráculo 16: ${N} partidas, ${checks} comprobaciones, ${viol.size} violaciones distintas`);
console.log('cobertura ' + JSON.stringify(COV) + ' · fin de partida por turno ' + JSON.stringify(turnsSeen));
for (const e of viol.values()) console.log(` ×${e.n} [${e.id}] ${e.msg}  ${JSON.stringify(e.ctx).slice(0, 220)}`);
const need = ['hospital cerrado', 'hospital elige 2', 'hospital ≤2', 'sangre y sudor', 'flechas', 'cierre de edificio', 'acción completada: relojes fuera', 'acción incompleta: relojes permanecen', 'madera vuelve a la reserva', 'relojes de turno', 'gana Defensor', 'gana Invasor'];
const miss = need.filter(k => !COV[k]); if (miss.length) { console.log('SIN COBERTURA: ' + miss.join(', ')); process.exit(1); }
process.exit(viol.size ? 1 : 0);
