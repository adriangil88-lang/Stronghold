// Oráculo 3 (tercera ronda, independiente de los anteriores): ÁRBITRO DE BAJAS DEL CUERPO A CUERPO.
// No reutiliza ninguna función del motor: parte de lo que el motor imprime (Invasor I vs Defensor D) y del estado de la muralla en ese instante,
// y deduce del reglamento p.12-14 qué bajas son posibles:
//   «The player who lost the Combat must lose Units (counted in Strength points) equal to the Advantage»; «must always reduce the Advantage to 0 if possible»;
//   ejemplos p.14: con Ventaja 3 y 2 Soldados solo cae 1 Soldado (el punto sobrante no mata al segundo); con Ventaja 3 no se pueden quitar 2 Arqueros en lugar del Veterano.
//   Regla: la fuerza perdida = la mayor suma de fuerzas de un subconjunto de unidades que no supere la Ventaja.
//   «If the Advantage is higher than the Strength of Defender Units → breach» (héroes y muros no absorben bajas).
//   Furia Goblin: «If the Defender has the Advantage, the Goblins are removed BEFORE Invader's losses are calculated»; si pierde el Defensor, DESPUÉS; en empate también mueren («After the Assault all goblins here are killed»).
//   O-LOSS-D / O-LOSS-I / O-BRE2 / O-FURY2
const tot = u => Object.values(u).reduce((a, b) => a + (b || 0), 0);
const clone = o => JSON.parse(JSON.stringify(o));
// mayor suma de fuerzas ≤ adv usando unidades {tipo:n} con fuerzas str (programación dinámica; sin lossOptions del motor)
function maxSub(units, str, adv) { let reach = new Set([0]); for (const k in units) for (let i = 0; i < units[k]; i++) { const nx = new Set(reach); for (const s of reach) if (s + str[k] <= adv) nx.add(s + str[k]); reach = nx; } return Math.max(...reach); }
const SD = { M: 1, S: 2, V: 3 }, SI = { G: 1, O: 2, T: 3 };
const strOf = (u, s) => Object.keys(u).reduce((a, k) => a + (u[k] || 0) * s[k], 0);

function hook(game, out) {
  const G = game.G; const st = { pend: [], fury: {}, turn: 0, golpe: false };
  const arr = G.log;
  G.log = new Proxy(arr, { get(t, p) { if (p === 'push') return (...a) => { for (const e of a) seen(e); return t.push(...a); }; const v = t[p]; return typeof v === 'function' ? v.bind(t) : v; }, set(t, p, v) { t[p] = v; return true; } });
  function seen(e) {
    const tx = (e && e.txt) || '';
    if (G.turn !== st.turn) { evalPending(true); st.turn = G.turn; st.fury = {}; st.golpe = false; }
    let m;
    if ((m = /^¡Furia Goblin en ([A-I])!/.exec(tx))) st.fury[m[1]] = true;
    if (/^Golpe preciso/.test(tx)) { st.golpe = true; for (const p of st.pend) p.golpe = true; }
    if ((m = /^Muralla ([A-I]): Invasor (\d+) vs Defensor (\d+)\./.exec(tx))) {
      evalPending(false);
      const W = G.walls[m[1]];
      st.pend.push({ w: m[1], I: +m[2], D: +m[3], iu: clone(W.iu), du: clone(W.du), fury: !!st.fury[m[1]], agaria: G.fx && G.fx.agaria === m[1], turn: G.turn });
    }
  }
  function evalPending(final) {
    for (const p of st.pend.splice(0)) {
      const W = G.walls[p.w]; if (p.agaria || p.golpe) continue;
      const defU = strOf(p.du, SD);
      if (p.I > p.D) {
        const adv = p.I - p.D;
        if (adv > defU) { if (!(G.winner === 'I' && G.breach === p.w)) out.push({ id: 'O-BRE2', msg: `muralla ${p.w}: ventaja ${adv} > fuerza de defensores ${defU}: debía haber brecha` }); continue; }
        const exp = maxSub(p.du, SD, adv), lost = defU - strOf(W.du, SD);
        if (G.winner === 'I' && G.breach === p.w) { out.push({ id: 'O-BRE2', msg: `muralla ${p.w}: brecha con ventaja ${adv} ≤ fuerza de defensores ${defU}` }); continue; }
        if (lost !== exp) out.push({ id: 'O-LOSS-D', msg: `muralla ${p.w}: el Defensor perdió fuerza ${lost}, esperado ${exp} (ventaja ${adv}, defensores ${JSON.stringify(p.du)})` });
        if (p.fury && W.iu.G > 0) out.push({ id: 'O-FURY2', msg: `muralla ${p.w}: Furia con victoria del Invasor y quedan ${W.iu.G} Goblins` });
        for (const k of ['G', 'O', 'T']) if (!p.fury && W.iu[k] !== p.iu[k]) out.push({ id: 'O-LOSS-I', msg: `muralla ${p.w}: el Invasor ganó y cambió su tropa ${k}: ${p.iu[k]} → ${W.iu[k]}` });
      } else {
        const adv = p.D - p.I; const base = clone(p.iu); if (p.fury) base.G = 0; // los Goblins con Furia mueren antes de las bajas
        let exp = p.I === p.D ? 0 : maxSub(base, SI, adv);
        const left = strOf(W.iu, SI) - (p.fury ? 0 : 0), had = strOf(base, SI), lost = had - (strOf(W.iu, SI) - (p.fury ? W.iu.G : 0));
        if (p.fury && W.iu.G > 0) out.push({ id: 'O-FURY2', msg: `muralla ${p.w}: Furia con derrota/empate y quedan ${W.iu.G} Goblins` });
        if (lost !== exp) out.push({ id: 'O-LOSS-I', msg: `[${G.log.slice(-6).map(e=>e.txt).join(' / ')}] muralla ${p.w}: el Invasor perdió fuerza ${lost}, esperado ${exp} (${p.I === p.D ? 'empate' : 'ventaja ' + adv}, invasores ${JSON.stringify(base)})` });
        if (strOf(W.du, SD) !== defU) out.push({ id: 'O-LOSS-D', msg: `muralla ${p.w}: el Defensor ganó o empató y perdió fuerza ${defU - strOf(W.du, SD)}` });
      }
    }
  }
  game.__o3 = { check() { if (G.astage !== 'melee' || G.winner) evalPending(true); } };
}
module.exports = { hook, maxSub };
