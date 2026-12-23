// ===== IA con autoaprendizaje y adaptativa =====
// 1) Parte de los pesos aprendidos por autojuego (ai_learned.js).
// 2) En cada partida contra una persona juega con una variación aleatoria de sus pesos (exploración).
// 3) Al terminar, refuerza la variación si le fue mejor de lo esperado y la debilita si le fue peor
//    (estrategia evolutiva de una muestra), y actualiza un modelo de tu forma de jugar
//    (por dónde atacas, qué caminos usas, qué murallas refuerzas), que sus decisiones tienen en cuenta.
// El perfil se guarda en tu espacio privado del artefacto (db) y, como respaldo, en este navegador.
const LEARN = { prof:null, uid:null, db:null, ready:false };
const LEARN_KEY = 'stronghold2e-ai-v1';
// Niveles: cada uno parte de unos pesos y comete errores con distinta frecuencia (ruido en cada decisión), y cada uno aprende por separado
const LEARN_LEVELS = {
  facil:  { name:'Fácil',   noise:0.7, start:'base' },
  medio:  { name:'Medio',   noise:0.3, start:'mid' },
  dificil:{ name:'Difícil', noise:0,   start:'learned' },
};
const LEARN_SIGMA = 0.12, LEARN_RATE = 0.8;
const LEARN_INITIAL = AI.getWeights();   // pesos del autojuego, punto de partida de cada perfil
function learnEmptyOpp(){ return { att:{}, path:{}, reinf:{}, games:0 }; }
function learnStartW(start){ const B=AI.BASE, L=LEARN_INITIAL, o={I:{},D:{}};
  for (const s of ['I','D']) for (const k in B[s]){ const a=B[s][k], b=L[s][k]??a;
    o[s][k] = start==='base'? a : start==='learned'? b : (a>0&&b>0? Math.sqrt(a*b) : (a+b)/2); }
  return o; }
// punto de partida que tenían los perfiles antiguos (sin 'start' guardado): pesos de la 1ª ronda de autojuego
function learnStartV1(start){ const B=AI.BASE, L=(typeof AIW_LEARNED_V1!=='undefined')?AIW_LEARNED_V1:LEARN_INITIAL, o={I:{},D:{}};
  for (const s of ['I','D']) for (const k in B[s]){ const a=B[s][k], b=L[s]?.[k]??a;
    o[s][k] = start==='base'? a : start==='learned'? b : (a>0&&b>0? Math.sqrt(a*b) : (a+b)/2); }
  return o; }
function learnDefaultLevel(lv){ const st=learnStartW(LEARN_LEVELS[lv].start); return { w:st, start:JSON.parse(JSON.stringify(st)), base:{ I:0.45, D:0.45 }, games:0, rec:{ ai:0, you:0 } }; }
function learnDefault(){ return { v:2, levels:Object.fromEntries(Object.keys(LEARN_LEVELS).map(lv=>[lv,learnDefaultLevel(lv)])), opp:{ I:learnEmptyOpp(), D:learnEmptyOpp() }, updated:0 }; }
function learnMigrate(p){
  if (!p) return null;
  if (p.v===2) return p;
  if (p.v===1){ const n=learnDefault(); n.levels.dificil={ w:p.w, base:p.base, games:p.games, rec:p.rec }; n.opp=p.opp; n.updated=p.updated; return n; }
  return null; }
function learnLevel(){ let lv=null; try { lv=localStorage.getItem('stronghold2e-level'); } catch(e){} return LEARN_LEVELS[lv]? lv : 'medio'; }
function learnSetLevel(lv){ if (!LEARN_LEVELS[lv]) return; try { localStorage.setItem('stronghold2e-level', lv); } catch(e){} }
function learnLocal(){ try { const s=localStorage.getItem(LEARN_KEY); return s?JSON.parse(s):null; } catch(e){ return null; } }
async function learnInit(db, uid){
  LEARN.db=db; LEARN.uid=uid;
  let prof=learnLocal();
  if (db && uid){
    try { const snap=await db.doc('data/users/'+uid+'/stronghold-ai').get(); if (snap.exists){ const d=snap.data(); if (!prof || (d.updated||0)>(prof.updated||0)) prof=JSON.parse(JSON.stringify(d)); } } catch(e){}
  }
  LEARN.prof = learnMigrate(prof) || learnDefault();
  // niveles o pesos nuevos que el perfil aún no tenga
  for (const lv in LEARN_LEVELS){ if (!LEARN.prof.levels[lv]) LEARN.prof.levels[lv]=learnDefaultLevel(lv);
    const P=LEARN.prof.levels[lv], st=learnStartW(LEARN_LEVELS[lv].start);
    // si el autojuego ha mejorado los pesos de partida desde que se creó el perfil, se trasladan
    // conservando lo que este nivel ha aprendido de ti (la diferencia respecto a su punto de partida)
    const old=P.start||learnStartV1(LEARN_LEVELS[lv].start);
    for (const s of ['I','D']){ const w={}; for (const k in st[s]){
      const cur=P.w[s]?.[k], o=old[s]?.[k];
      if (cur===undefined || o===undefined) w[k]=st[s][k];
      else if (LEARN_SIGNED.has(k)) w[k]=st[s][k]+(cur-o);
      else w[k]= o>0 && cur>0 ? st[s][k]*(cur/o) : st[s][k]; }
      P.w[s]=w; }
    P.start=st; }
  LEARN.ready=true; learnApply(null);
  if (typeof learnRenderInfo==='function') learnRenderInfo();
}
async function learnSave(){
  const p=LEARN.prof; p.updated=Date.now();
  try { localStorage.setItem(LEARN_KEY, JSON.stringify(p)); } catch(e){}
  if (LEARN.db && LEARN.uid){ try { await LEARN.db.doc('data/users/'+LEARN.uid+'/stronghold-ai').set(JSON.parse(JSON.stringify(p))); } catch(e){} }
}
function learnRandn(){ let u=0,v=0; while(!u) u=Math.random(); while(!v) v=Math.random(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); }
const LEARN_SIGNED = new Set(['preset','skipNeed']);
// Prepara la IA para una partida: pesos del perfil (+ exploración si juega contra ti)
function learnApply(explore){
  if (!LEARN.prof) return;
  const lv = explore ? explore.level : 'dificil';          // demostración y 2 jugadores: IA difícil, sin ruido
  const Lv = LEARN.prof.levels[lv] || LEARN.prof.levels.dificil;
  AI.noise = { I:0, D:0 }; if (explore) AI.noise[explore.side] = LEARN_LEVELS[lv].noise;
  for (const s of ['I','D']){
    const w={...Lv.w[s]};
    if (explore && explore.side===s) for (const k in w){ const e=explore.eps[k]||0; w[k] = LEARN_SIGNED.has(k)? w[k]+e*2 : w[k]*Math.exp(e); }
    AI.setWeights(s,w);
  }
  AI.setOpp(explore ? LEARN.prof.opp[explore.side] : null);
}
function learnNewExplore(aiSide, level){
  const lv=LEARN_LEVELS[level]?level:learnLevel();
  const eps={}; for (const k in LEARN.prof.levels[lv].w[aiSide]) eps[k]=learnRandn()*LEARN_SIGMA; return { side:aiSide, level:lv, eps, done:false };
}
// Observa lo que hizo la persona en una partida terminada (reproduciéndola) y actualiza el modelo del rival
function learnObserve(seed, responses, humanSide, opp){
  for (const k of ['att','path','reinf']) for (const x in opp[k]) opp[k][x]*=0.85;   // olvida poco a poco: se adapta a cambios de estilo
  const g=new Game(seed);
  for (const r of responses){
    const p=g.prompt; if (!p) break;
    if (p.player===humanSide && r){
      if (p.type==='maneuverMove' && r.kind==='move'){
        const n=(r.units.G||0)+(r.units.O||0)+(r.units.T||0)+(r.units.siege||0);
        if (WALLS[r.to]) opp.att[r.to]=(opp.att[r.to]||0)+n;
        if (r.from!=='supply'){ const pa=pathBetween(r.from,r.to); if (pa) opp.path[pa.id]=(opp.path[pa.id]||0)+n; }
      }
      if (p.type==='defTurn'){
        if ((r.kind==='move'||r.kind==='swap') && WALLS[r.to]) opp.reinf[r.to]=(opp.reinf[r.to]||0)+1;
        if (r.kind==='invest' && r.target && WALLS[r.target]) opp.reinf[r.target]=(opp.reinf[r.target]||0)+1;
      }
    }
    if (g.respond(r)) break;
  }
  opp.games++;
}
// Puntuación de la IA en la partida (1 = victoria; si pierde, cuánto se acercó)
function learnScore(G, aiSide){
  let close=0; for (const w in (G.closest||{})) close=Math.max(close,G.closest[w]);
  if (aiSide==='I') return G.winner==='I' ? 1+(8-Math.min(G.turn,7))*0.05 : Math.min(0.6, close*0.6);
  return G.winner==='D' ? 1 + Math.max(0, 0.6-close*0.6)*0.3 : Math.min(0.6, (Math.min(G.turn,7)-1)/10);
}
async function learnFinish(game, mode, explore){
  if (!LEARN.prof || !explore || explore.done) return null;
  const aiSide=explore.side, humanSide=aiSide==='I'?'D':'I', G=game.G;
  const sc=learnScore(G, aiSide); const P=LEARN.prof.levels[explore.level||'dificil'];
  const adv=sc-P.base[aiSide];
  // estrategia evolutiva: mueve los pesos hacia la variación que funcionó (o en sentido contrario)
  const BASE=AI.BASE[aiSide];
  for (const k in P.w[aiSide]){
    const e=explore.eps[k]||0; if (!e) continue;
    if (LEARN_SIGNED.has(k)) P.w[aiSide][k] += LEARN_RATE*adv*e*2;
    else { let v=P.w[aiSide][k]*Math.exp(LEARN_RATE*adv*e); const b=Math.abs(BASE[k])||1; v=Math.min(b*4,Math.max(b/4,v)); P.w[aiSide][k]=v; }
  }
  P.base[aiSide] = 0.8*P.base[aiSide] + 0.2*sc;
  learnObserve(G.seed, game.responses, humanSide, LEARN.prof.opp[aiSide]);   // tu estilo, compartido por los tres niveles
  P.games++; if (G.winner===aiSide) P.rec.ai++; else P.rec.you++;
  explore.done=true;
  await learnSave();
  return { score:sc, adv };
}
async function learnReset(){ LEARN.prof=learnDefault(); await learnSave(); learnApply(null); if (typeof learnRenderInfo==='function') learnRenderInfo(); }

