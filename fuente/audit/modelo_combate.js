// MODELO INDEPENDIENTE DEL COMBATE CUERPO A CUERPO — escrito SOLO desde el texto del reglamento v1.3 (págs. 7-13 y ejemplos 13-15). No importa nada del motor.
// Entrada (una muralla): { iu:{G,O,T}, du:{M,S,V}, stone, wood, banner:bool, heroes:['officer'|'warrior'], siegeTower:bool, poison:bool,
//   cauldrons:['G'|'O'|'T'...], poles:[ {pole:[tipos indicados por la carta]} ... ] (una carta por Lanza, en orden), bay:n (Ventanas voladizas con ≥1 Arquero en su Torre, adyacentes),
//   order: null|'fury'|'det'|'bluff', detonate:n }  y decisiones: chooseDef(opciones)→índice (el INVASOR elige las bajas del Defensor), chooseInv(opciones)→índice (el DEFENSOR elige las del Invasor).
// Salida: { iu, du, hospital:{M,S,V}, deadInv:{G,O,T}, breach:bool, compsLeft, orderRemoved:bool, optionsDef, optionsInv }
const SI = { G: 1, O: 2, T: 3 }, SD = { M: 1, S: 2, V: 3 };
const sum = (u, s) => Object.keys(s).reduce((a, k) => a + (u[k] || 0) * s[k], 0);
const cnt = u => Object.values(u).reduce((a, b) => a + b, 0);
// Todas las combinaciones de bajas cuya Fuerza total es la MÁXIMA que no supera la ventaja («must lose Units equal to the Advantage … always reduce the Advantage to 0 if possible»; no se puede sobrepasar: 3 Orcos ejemplo p.13)
function bestCombos(units, str, adv) {
  const ks = Object.keys(str); let best = -1, res = [];
  const rec = (i, cur, s) => { if (s > adv) return; if (i === ks.length) { if (s > best) { best = s; res = []; } if (s === best) res.push({ ...cur }); return; } for (let n = 0; n <= units[ks[i]]; n++) { cur[ks[i]] = n; rec(i + 1, cur, s + n * str[ks[i]]); } };
  rec(0, {}, 0); return res;
}
function combate(st, dec) {
  const iu = { G: 0, O: 0, T: 0, ...st.iu }, du = { M: 0, S: 0, V: 0, ...st.du }, hosp = { M: 0, S: 0, V: 0 }, dead = { G: 0, O: 0, T: 0 };
  let comps = (st.stone || 0) + (st.wood || 0); const out = { optionsDef: null, optionsInv: null, orderRemoved: false, breach: false };
  if (cnt(iu) === 0) return { iu, du, hospital: hosp, deadInv: dead, breach: false, compsLeft: comps, orderRemoved: false, noCombat: true };
  // Veneno (p.7): «1 Marksman dies at this Wall section before Melee combat if the Invader has at least 1 Unit present»
  if (st.poison && du.M > 0) { du.M--; hosp.M++; }
  // Etapa 1 Calderos (p.12) — «Wall Components and Cauldrons are not resolved during a combat where the Siege Tower is present»
  if (!st.siegeTower) for (const c of st.cauldrons || []) { if (c === 'G') { dead.G += iu.G; iu.G = 0; } else if (iu[c] > 0) { iu[c]--; dead[c]++; } }
  // Etapa 2 Lanzas: «Kill the weakest of the indicated Invader Units on the Wall section»
  for (const card of st.poles || []) { const k = ['G', 'O', 'T'].find(x => card.pole.includes(x) && iu[x] > 0); if (k) { iu[k]--; dead[k]++; } }
  // Etapa 3 Órdenes: «If all Units die at a Wall Section with an Order present, remove the Order … without resolving the effect»
  let fury = false;
  if (st.order && cnt(iu) === 0) out.orderRemoved = true;
  else if (st.order === 'fury' && iu.G > 0) fury = true;
  else if (st.order === 'det' && iu.O > 0) { const n = Math.min(Math.max(1, dec.detonate || 1), iu.O); iu.O -= n; dead.O += n; comps = Math.max(0, comps - n); }
  if (cnt(iu) === 0) { return { iu, du, hospital: hosp, deadInv: dead, breach: false, compsLeft: comps, orderRemoved: out.orderRemoved, noCombat: true }; }
  // Etapa 4 Fuerza
  const I = iu.G * (fury ? 3 : 1) + iu.O * 2 + iu.T * 3 + (st.banner ? 1 : 0);
  const heroStr = (st.heroes || []).reduce((a, h) => a + (h === 'officer' ? 3 : 2), 0);
  const D = sum(du, SD) + (st.siegeTower ? 0 : comps) + (st.bay || 0) + heroStr;
  if (I > D) {
    const adv = I - D;
    if (adv > sum(du, SD)) { out.breach = true; return { iu, du, hospital: hosp, deadInv: dead, ...out, compsLeft: comps }; } // «Advantage higher than the Strength of Defender Units» (piezas y Héroes no absorben)
    const opts = bestCombos(du, SD, adv); out.optionsDef = opts; const pick = opts[dec.chooseDef(opts)];
    for (const k of ['M', 'S', 'V']) { du[k] -= pick[k]; hosp[k] += pick[k]; }
    if (fury) { dead.G += iu.G; iu.G = 0; } // «After the Assault all goblins here are killed»
  } else if (D > I) {
    const adv = D - I;
    if (fury) { dead.G += iu.G; iu.G = 0; } // «the affected Goblins are removed from the board before Invader's losses are calculated»
    const opts = bestCombos(iu, SI, adv); out.optionsInv = opts; const pick = opts[dec.chooseInv(opts)];
    for (const k of ['G', 'O', 'T']) { iu[k] -= pick[k]; dead[k] += pick[k]; }
  } else if (fury) { dead.G += iu.G; iu.G = 0; } // empate: igualmente «After the Assault all goblins here are killed»
  return { iu, du, hospital: hosp, deadInv: dead, ...out, compsLeft: comps };
}
module.exports = { combate, bestCombos };
