// Autojuego: estrategias evolutivas (CEM) sobre los pesos de la IA de cada bando.
// node train.js <generaciones> <juegos_por_eval>   -> escribe src/ai_learned.js
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const path = require('path');

function playGames(wI, wD, seeds){
  const E = require('./src/engine.js'); const AI = require('./src/ai.js');
  AI.setWeights('I', wI); AI.setWeights('D', wD); AI.setOpp(null);
  let inv = 0, score = 0;
  for (const seed of seeds){
    const g = new E.Game(seed); let n = 0;
    while (g.prompt && g.prompt.type !== 'over' && n < 20000){ const r = AI.respond(g.G, g.prompt); if (g.respond(r)) break; n++; }
    const G = g.G; const iw = G.winner === 'I';
    inv += iw ? 1 : 0;
    // puntuación suavizada: victoria invasora temprana vale más; si resiste, cuenta lo cerca que estuvo
    let close = 0; for (const w of Object.keys(G.walls)) close = Math.max(close, (G.closest && G.closest[w]) || 0);
    score += iw ? 1 + (8 - Math.min(G.turn, 7)) * 0.05 : Math.min(0.6, close * 0.6);
  }
  return { inv: inv / seeds.length, score: score / seeds.length };
}

if (!isMainThread){
  parentPort.on('message', m => { parentPort.postMessage({ id: m.id, ...playGames(m.wI, m.wD, m.seeds) }); });
  return;
}

const AI = require('./src/ai.js'); const BASE = AI.BASE;
const GENS = +process.argv[2] || 20, NG = +process.argv[3] || 40, POP = 14, ELITE = 4;
const signed = new Set(['preset', 'skipNeed']);              // pueden ser negativos: perturbación aditiva
const workers = [0, 1].map(() => new Worker(__filename));
let qid = 0; const pend = new Map();
workers.forEach(w => w.on('message', m => { pend.get(m.id)(m); pend.delete(m.id); }));
function run(wI, wD, seeds){ return new Promise(res => { const id = qid++; pend.set(id, res); workers[id % 2].postMessage({ id, wI, wD, seeds }); }); }
async function evalPair(wI, wD, seeds){ const h = Math.ceil(seeds.length / 2); const [a, b] = await Promise.all([run(wI, wD, seeds.slice(0, h)), run(wI, wD, seeds.slice(h))]); return { inv: (a.inv + b.inv) / 2, score: (a.score + b.score) / 2 }; }
function randn(){ let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

(async () => {
  let cur = AI.getWeights();
  const sigma = { I: {}, D: {} }; for (const s of ['I', 'D']) for (const k in BASE[s]) sigma[s][k] = 0.25;
  const hist = [];
  for (let gen = 0; gen < GENS; gen++){
    for (const side of ['I', 'D']){
      const seeds = Array.from({ length: NG }, () => (Math.random() * 1e9) | 0);
      const cands = [cur[side]];
      for (let i = 1; i < POP; i++){ const w = {}; for (const k in cur[side]){ const e = randn() * sigma[side][k]; w[k] = signed.has(k) ? cur[side][k] + e * 3 : cur[side][k] * Math.exp(e); } cands.push(w); }
      const res = [];
      for (const w of cands){
        const r = side === 'I' ? await evalPair(w, cur.D, seeds) : await evalPair(cur.I, w, seeds);
        res.push({ w, f: side === 'I' ? r.score : -r.score, inv: r.inv });
      }
      res.sort((a, b) => b.f - a.f);
      const el = res.slice(0, ELITE);
      // nueva media = media de la élite (si mejora a la actual en la evaluación común)
      const mean = {}; for (const k in cur[side]){ mean[k] = signed.has(k) ? el.reduce((a, x) => a + x.w[k], 0) / ELITE : Math.exp(el.reduce((a, x) => a + Math.log(Math.max(1e-6, x.w[k])), 0) / ELITE);
        const spread = signed.has(k) ? 0.25 : Math.sqrt(el.reduce((a, x) => a + Math.pow(Math.log(Math.max(1e-6, x.w[k])) - Math.log(Math.max(1e-6, mean[k])), 2), 0) / ELITE);
        sigma[side][k] = Math.min(0.35, Math.max(0.05, 0.7 * sigma[side][k] + 0.3 * spread)); }
      // verificación con semillas nuevas: solo se acepta si no empeora
      const vs = Array.from({ length: NG * 2 }, () => (Math.random() * 1e9) | 0);
      const a = side === 'I' ? await evalPair(cur.I, cur.D, vs) : await evalPair(cur.I, cur.D, vs);
      const b = side === 'I' ? await evalPair(mean, cur.D, vs) : await evalPair(cur.I, mean, vs);
      const better = side === 'I' ? b.score >= a.score : b.score <= a.score;
      if (better) cur[side] = mean;
      hist.push({ gen, side, best: res[0].f.toFixed(3), base: a.inv.toFixed(3), cand: b.inv.toFixed(3), accepted: better });
      console.log(JSON.stringify(hist[hist.length - 1]));
    }
    require('fs').writeFileSync(path.join(__dirname, 'src/ai_learned.js'), '// Pesos aprendidos por autojuego (train.js)\nconst AIW_LEARNED = ' + JSON.stringify(cur) + ';\nif (typeof module!==\'undefined\') module.exports = AIW_LEARNED;\n');
  }
  // informe final contra la IA base
  const fs = Array.from({ length: 200 }, () => (Math.random() * 1e9) | 0);
  const r1 = await evalPair(cur.I, BASE.D, fs), r2 = await evalPair(BASE.I, cur.D, fs), r3 = await evalPair(cur.I, cur.D, fs), r0 = await evalPair(BASE.I, BASE.D, fs);
  console.log('FINAL base-vs-base inv', r0.inv, '| learnedI-vs-baseD', r1.inv, '| baseI-vs-learnedD', r2.inv, '| learned-vs-learned', r3.inv);
  process.exit(0);
})();
