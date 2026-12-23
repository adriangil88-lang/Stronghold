// ===== Stronghold 2nd edition rules engine =====
// The whole game is a generator that yields prompts {player:'I'|'D', type, ...}
// and receives responses. Every random draw uses the seeded RNG in G, so a game
// can be rebuilt from (seed, responses).
if (typeof module!=='undefined') { Object.assign(globalThis, require('./data.js')); }

function rnd(G){ // mulberry32
  let t = (G.rs += 0x6D2B79F5) | 0;
  t = Math.imul(t ^ t >>> 15, t | 1);
  t ^= t + Math.imul(t ^ t >>> 7, t | 61);
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
function shuffle(G,a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(rnd(G)*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
const U0 = ()=>({G:0,O:0,T:0});
const D0 = ()=>({M:0,S:0,V:0});
const tot = u=>Object.values(u).reduce((a,b)=>a+b,0);
const invStr = u=>u.G*1+u.O*2+u.T*3;
const defStr = u=>u.M*1+u.S*2+u.V*3;
function unitsList(u){ return Object.keys(u).filter(k=>u[k]>0); }
function fmtU(u,names){ return Object.keys(u).filter(k=>u[k]>0).map(k=>u[k]+' '+(u[k]>1?names.pl[k]:names.s[k])).join(', ')||'nada'; }
const fmtI = u=>fmtU(u,{s:INV_NAME,pl:INV_PL});
const fmtD = u=>fmtU(u,{s:DEF_NAME,pl:DEF_PL});
const LOCNAME = id => WALLS[id] ? 'muralla '+id : TOWERS[id] ? 'torre '+id.slice(1) : AREAS[id] ? AREAS[id].name : BUILDINGS[id] ? BUILDINGS[id].name : id==='courtyard'?'Patio':id;

function log(G, txt, cls){ G.log.push({t:G.turn, txt, cls:cls||''}); if(G.log.length>600) G.log.shift(); }

// ---------- setup ----------
function newGame(seed){
  const G = { seed, rs: seed>>>0, turn:1, log:[], winner:null, step:'setup',
    pouch:{G:60,O:100,T:40}, isup:U0(), dead:U0(), wood:5, woodPool:15, woodSpent:0,
    areas:{}, marauders:U0(), walls:{}, towers:{}, paths:{},
    machines:{}, mid:1, hitSup:{H:10,M:26},
    dsup:{M:17,S:20,V:4}, courtyard:D0(), barracks:D0(), guards:D0(), hospital:D0(), bunits:{forge:D0(),workshop:D0(),scouts:D0(),cathedral:D0()}, heroCourt:[],
    hg:0, hgBonus:6, progress:{}, done:{}, sab:{}, rituals:[], spies:{}, malf:null, glare:null, blessing:null,
    orders:{pool:['fury','det','call','bluff','bluff'], removed:[]}, line:[], csup:[], used:{}, cardIdx:0,
    dhit:[], heroUsed:{officer:false,warrior:false}, orderUsed:{}, ordersRemoved:{}, traps:{G:3,T:3,S:3},
    built:{}, comps:23, lastError:null, phaseName:'', defSeen:{},
    objs:[], plans:[], blockedB:{}, blockNext:{}, hgW:0, hgMalus:0, ritualsDone:{}, goblinsRitual:0, destroyedW:{}, bridgeProbe:{}, killedAt:{}, heroGone:{}, sapDone:{}, fx:{} };
  for (const a of AREA_IDS) G.areas[a] = { u:U0(), mach:[], train:[] };
  for (const w of WALL_IDS) G.walls[w] = { iu:U0(), siege:[], du:D0(), heroes:[], stone:0, woodc:0, cauldrons:[], equip:[], dladder:false, order:null };
  for (const t of TOWER_IDS) G.towers[t] = { mach:null, m:0 };
  for (const p of PATHS) G.paths[p.id] = { trap:null, bridge:false };
  // invader preparations
  for (const f of ['WF','EF']) for (const [k,n] of [['G',1],['O',3],['T',1]]) { G.areas[f].u[k]+=n; G.pouch[k]-=n; }
  G.marauders.G=1; G.marauders.O=1; G.pouch.G--; G.pouch.O--;
  // action cards
  G.line = ['briefing','resources'];
  for (const ph of [2,3,4,5]) {
    const pick = shuffle(G, PHASE_CARDS[ph].slice()).slice(0,3);
    if (ph<=3) G.line.push(...pick); else G.csup.push(...pick);
  }
  G.line.push('maneuver');
  G.cardDraw={line:G.line.slice(), sup:G.csup.slice()};
  // defender preparations
  for (const w of WALL_IDS) { for (const t of WALLS[w].setup) { G.walls[w].du[t]++; G.dsup[t]--; } G.walls[w].stone=2; G.comps-=2; }
  G.guards.M=1; G.dsup.M--;
  G.barracks.M=3; G.barracks.S=1; G.barracks.V=1; G.dsup.M-=3; G.dsup.S--; G.dsup.V--;
  G.walls.C.heroes.push('officer'); G.walls.F.heroes.push('warrior');
  G.dhit = shuffle(G, DHIT_DECK.map(c=>c.id));
  G.objDraw = shuffle(G, Object.keys(OBJECTIVES)).slice(0,3);
  G.planDraw = shuffle(G, Object.keys(PLANS)).slice(0,3);
  log(G,'Comienza la partida. Turno 1.','turn');
  return G;
}

// ---------- queries ----------
function wallInvCap(G,w){ return WALLS[w].inv.length + (G.walls[w].equip.includes('ladder')?1:0); }
function wallDefCap(G,w){ return WALLS[w].def.length + (G.walls[w].dladder?1:0); }
function wallComps(G,w){ return G.walls[w].stone + G.walls[w].woodc; }
function locInvUnits(G,loc){ return WALLS[loc]? G.walls[loc].iu : AREAS[loc]? G.areas[loc].u : null; }
function locCap(G,loc){ return WALLS[loc]? wallInvCap(G,loc) : AREAS[loc].cap; }
function sideOf(loc){ return WALLS[loc]?WALLS[loc].side: AREAS[loc]?AREAS[loc].side: TOWERS[loc]?TOWERS[loc].side:null; }
function barrageCount(G){ return Object.values(G.machines).filter(m=>['ballista','catapult','trebuchet'].includes(m.type)).length; }
function builtCount(G,type){ return Object.values(G.machines).filter(m=>m.type===type).length; }
function equipCount(G,eq){ return eq==='bridge'? Object.values(G.paths).filter(p=>p.bridge).length : WALL_IDS.filter(w=>G.walls[w].equip.includes(eq)).length; }
function trainCount(G,t){ return t==='saboteur'? Object.values(G.sab).reduce((a,b)=>a+b,0) : RAMPART_IDS.filter(r=>G.areas[r].train.includes(t)).length; }
function machineTargets(G,m){
  if (m.type==='trebuchet') return objActive(G,'piedra')? WALL_IDS.slice() : WALL_IDS.filter(w=>WALLS[w].side===AREAS[m.loc].side);
  if (m.type==='catapult' && objActive(G,'piedra')) return WALL_IDS.filter(w=>WALLS[w].side===AREAS[m.loc].side);
  return PATHS.filter(p=>p.from===m.loc && WALLS[p.to]).map(p=>p.to);
}
function dcost(G,key){ return DACTIONS[key].cost + (G.sab[DACTIONS[key].b]||0); }
function heroStr(G,w){ return G.walls[w].heroes.reduce((a,h)=>a+HEROES[h].str,0); }
function bayBonus(G,w){ return WALLS[w].towers.filter(t=>G.towers[t].mach==='baywindow' && G.towers[t].m>0).length; }
function siegeAt(G,w){ return G.walls[w].siege.length>0; }
function invMeleeStr(G,w,fury){ const u=G.walls[w].iu; return u.G*(fury?3:1)+u.O*2+u.T*3 + (G.walls[w].equip.includes('banner')&&tot(u)>0?1:0); }
function defMeleeStr(G,w){
  const W=G.walls[w]; let s = defStr(W.du) + heroStr(G,w) + bayBonus(G,w);
  if (!siegeAt(G,w)) s += wallComps(G,w);
  if (G.fx.sudor && G.fx.sudor.wall===w && G.walls[w].heroes.includes(G.fx.sudor.hero)) s += 2;
  return s;
}
function towerDefaultTargets(G,t){ return [ (TOWERS[t].side==='W'?'WF':'EF'), ...TOWERS[t].adj ]; }
// Best achievable remainder when removing units of total strength <= adv
function lossOptions(u, strMap, adv){
  const keys=Object.keys(u); let best=adv; const cand=[];
  const rec=(i,cur,sum)=>{ if(sum>adv) return; if(i===keys.length){ const r=adv-sum; if(r<best){best=r;} cand.push({u:{...cur},r}); return; }
    for(let n=0;n<=u[keys[i]];n++){ cur[keys[i]]=n; rec(i+1,cur,sum+n*strMap[keys[i]]); if(sum+n*strMap[keys[i]]>adv) break; } };
  rec(0,{},0);
  return {best, opts:cand.filter(c=>c.r===best).map(c=>c.u)};
}
function ritualAt(G,type,loc){ return G.rituals.find(r=>r.type===type && r.loc===loc); }
// reveal a ritual token; returns true if it is the Target
function revealRitual(G,type,loc){
  const r = ritualAt(G,type,loc); if(!r) return false;
  if (!r.revealed){ r.revealed=true; log(G,`Se revela el ritual ${ACTIONS[type].name} en ${ritualLocName(r.loc)}: ${r.target?'¡OBJETIVO!':'farol'}.`, r.target?'bad':''); }
  if (!r.target){ G.rituals = G.rituals.filter(x=>x!==r); return false; }
  return true;
}
function ritualLocName(loc){ if (HERO_ORDERS[loc]) return 'Orden "'+HERO_ORDERS[loc].name+'"'; if (loc.startsWith && loc.startsWith('m')) return 'máquina '+loc; return LOCNAME(loc); }

// Defender unit "spots"
const DSPOTS_B = ['courtyard','barracks','guards'];
// Edificios sin espacios propios: solo reciben unidades por la Orden Heroica «Al edificio» (reglamento p.11); de ahí pueden salir a cualquier espacio.
const BUILD_HOLD = ['forge','workshop','scouts','cathedral'];
function dspot(G,loc){ return WALLS[loc]?G.walls[loc].du : loc==='courtyard'?G.courtyard: loc==='barracks'?G.barracks: loc==='guards'?G.guards: BUILD_HOLD.includes(loc)?G.bunits[loc]: null; }
function spotHas(G,loc,t){ if (TOWERS[loc]) return t==='M' && G.towers[loc].m>0; const s=dspot(G,loc); return s && s[t]>0; }
function spotRoom(G,loc,t){
  if (TOWERS[loc]) return t==='M' && G.towers[loc].m<2;
  if (WALLS[loc]) return tot(G.walls[loc].du) < wallDefCap(G,loc);
  if (loc==='courtyard') return true;
  if (loc==='barracks') return G.barracks[t] < BARRACKS_CAP[t];
  if (loc==='guards') return t==='M' && tot(G.guards) < GUARDS_CAP;
  return false; // los demás edificios no admiten movimientos de unidades (p.10)
}
function spotAdd(G,loc,t,n=1){ if (TOWERS[loc]) G.towers[loc].m+=n; else dspot(G,loc)[t]+=n; }
function connected(a,b){
  if (a===b) return false;
  if (DSPOTS_B.includes(a) || BUILD_HOLD.includes(a)) return true;                 // from building/courtyard to anywhere
  if (DSPOTS_B.includes(b)) return !!(WALLS[a]||TOWERS[a]); // wall/tower to building
  if (WALLS[a]&&WALLS[b]) return WALLS[a].adj.includes(b);
  if (WALLS[a]&&TOWERS[b]) return TOWERS[b].walls.includes(a);
  if (TOWERS[a]&&WALLS[b]) return TOWERS[a].walls.includes(b);
  return false;
}
function moveCost(G,from,to){
  let c=1;
  for (const l of [from,to]) if (WALLS[l]) { const r=ritualAt(G,'gale',l); if (r && r.revealed && r.target) c++; }
  return c;
}
function hiddenGale(G,from,to){ return [from,to].filter(l=>WALLS[l] && ritualAt(G,'gale',l) && !ritualAt(G,'gale',l).revealed); }
function legalDefMove(G,from,to,t){
  if (!connected(from,to)) return 'No están conectados.';
  if (!spotHas(G,from,t)) return 'No hay esa unidad allí.';
  if (TOWERS[to] && t!=='M') return 'Solo los Arqueros pueden subir a las torres.';
  if (!spotRoom(G,to,t)) return 'No hay sitio libre.';
  return null;
}
function legalHeroMove(G,h,from,to){
  // Cada muralla tiene un único espacio de Héroe y en cada espacio solo cabe una pieza (reglamento p.3)
  if (WALLS[to] && G.walls[to].heroes.length>0) return 'El espacio de Héroe de esa muralla está ocupado (puedes intercambiarlos).';
  if (from==='courtyard') { if(!WALLS[to]) return 'El héroe solo va a murallas.'; return null; }
  if (!WALLS[from] || !G.walls[from].heroes.includes(h)) return 'El héroe no está allí.';
  if (to==='courtyard') return null;
  if (WALLS[to] && WALLS[from].adj.includes(to)) return null;
  return 'Los héroes solo se mueven entre murallas contiguas o al Patio.';
}
const CAULDRON_NAME={G:'Goblin',O:'Orco',T:'Trol'};
function heroLoc(G,h){ if (G.heroCourt.includes(h)) return 'courtyard'; return WALL_IDS.find(w=>G.walls[w].heroes.includes(h)); }

// ---------- kill helpers ----------
function killDefOnWall(G,w,t,n,cause){
  const W=G.walls[w]; n=Math.min(n,W.du[t]); if(n<=0) return 0;
  W.du[t]-=n; G.killedAt[w]=(G.killedAt[w]||0)+n*DEF_STR[t];
  if (revealRitual(G,'specter',w)) {
    G.dsup[t]+=n; G.specterQueue = (G.specterQueue||[]); G.specterQueue.push({t:{M:'G',S:'O',V:'T'}[t], n});
    log(G,`${n} ${n>1?DEF_PL[t]:DEF_NAME[t]} de la muralla ${w} caen (${cause}) y se alzan como espectros invasores.`,'bad');
  } else { G.hospital[t]+=n; log(G,`${n} ${n>1?DEF_PL[t]:DEF_NAME[t]} de la muralla ${w} al Hospital (${cause}).`,'bad'); }
  return n;
}
function killInvAt(G,loc,t,n,cause){
  const u=locInvUnits(G,loc); n=Math.min(n,u[t]); if(n<=0) return 0;
  u[t]-=n; G.dead[t]+=n; log(G,`Mueren ${n} ${n>1?INV_PL[t]:INV_NAME[t]} en ${LOCNAME(loc)} (${cause}).`,'good'); return n;
}
function drawInv(G,n){ const got=U0(); for(let i=0;i<n;i++){ const total=tot(G.pouch); if(!total) break; let r=Math.floor(rnd(G)*total); for(const k of ['G','O','T']){ if(r<G.pouch[k]){ G.pouch[k]--; got[k]++; break;} r-=G.pouch[k]; } } return got; }
function drawDHit(G){ if(!G.dhit.length) G.dhit=shuffle(G,DHIT_DECK.map(c=>c.id)); const id=G.dhit.shift(); G.dhitUsed=(G.dhitUsed||[]); G.dhitUsed.push(id); return DHIT_DECK.find(c=>c.id===id); }
function reshuffleDHit(G){ G.dhit = shuffle(G,DHIT_DECK.map(c=>c.id)); G.dhitUsed=[]; }

// ---------- prompt helpers ----------
function* ask(G, p){
  while(true){
    G.prompt = p; const r = yield p; G.lastError=null;
    const err = p.validate ? p.validate(r) : null;
    if (!err) { G.prompt=null; return r; }
    G.lastError = err;
  }
}
function vPick(pool, rule){ // returns validator for a unit pick
  return r=>{
    if(!r||!r.units) return 'Elige unidades.';
    const u=r.units; for(const k of Object.keys(u)) if(u[k]<0 || u[k]>(pool[k]||0)) return 'Selección imposible.';
    const n=tot(u), s=Object.keys(u).reduce((a,k)=>a+u[k]*rule.str[k],0);
    if (rule.exact!=null && n!==rule.exact) return `Elige exactamente ${rule.exact}.`;
    if (rule.max!=null && s>rule.max) return `La fuerza elegida (${s}) supera ${rule.max}.`;
    if (rule.max!=null && rule.must && rule.max-s!==lossOptions(pool,rule.str,rule.max).best) return `Debes eliminar la mayor fuerza posible (hasta ${rule.max}).`;
    if (rule.best!=null && rule.adv-s!==rule.best) return `Debes reducir la ventaja al mínimo posible (${rule.best}).`;
    return null;
  };
}
function* pickUnits(G, player, title, pool, rule){
  // Auto-resolve when only one option
  const keys=Object.keys(pool).filter(k=>pool[k]>0);
  if (rule.exact===1 && keys.length===1) { const u={}; u[keys[0]]=1; return u; }
  if (rule.exact===1 && keys.length===0) return {};
  if (rule.best!=null){ const lo=lossOptions(pool,rule.str,rule.adv); if (lo.opts.length===1) return lo.opts[0]; rule.opts=lo.opts; }
  if (rule.must && rule.max!=null){ const lo=lossOptions(pool,rule.str,rule.max); if (lo.opts.length===1) return lo.opts[0]; rule.opts=lo.opts; }
  const r = yield* ask(G,{player, type:'pick', title, pool, rule, validate:vPick(pool,rule)});
  return r.units;
}

// ===================== MAIN FLOW =====================
function objActive(G,id){ return G.objs.some(o=>o.id===id && o.state==='active'); }
function objPending(G,id){ return G.objs.some(o=>o.id===id && o.state==='open'); }
// Cartas predefinidas (marcadas con línea roja en las cartas, reglamento p.5)
const PRESET_CARDS={2:['ballista','catapult','mantelet'],3:['banner','bridge','ladder'],4:['artilleryman','saboteur','trainer'],5:['bloodstones','gale','possession']};
// order = cartas de fases 2-5 en la línea: misma lista que mid, en orden ascendente de fase; dentro de una fase, el Invasor elige
function lineOrderErr(mid,order){
  if (!Array.isArray(order)||order.length!==mid.length||!mid.every(k=>order.includes(k))) return 'Orden de cartas no válido.';
  for (let i=1;i<order.length;i++) if (ACTIONS[order[i]].ph<ACTIONS[order[i-1]].ph) return 'Las cartas deben ir en orden ascendente de fase.';
  return null;
}
function sortedMid(mid){ return mid.slice().sort((x,y)=>ACTIONS[x].ph-ACTIONS[y].ph); }
function* gameFlow(G){
  { const pre={line:['briefing','resources',...PRESET_CARDS[2],...PRESET_CARDS[3],'maneuver'], sup:[...PRESET_CARDS[4],...PRESET_CARDS[5]]};
    const rnd=G.cardDraw;
    const r=yield* ask(G,{player:'I',type:'setupCards',random:rnd,preset:pre,validate:r=>{ if(!r) return 'x'; const src=r.preset?pre:rnd; return r.order? lineOrderErr(src.line.slice(2,-1),r.order):null; }});
    const src=r.preset?pre:rnd;
    G.line=['briefing','resources',...(r.order||src.line.slice(2,-1)),'maneuver']; G.csup=src.sup.slice();
    log(G,`Cartas de acción ${r.preset?'predefinidas':'aleatorias'}: ${G.line.slice(2,-1).map(k=>ACTIONS[k].name).join(', ')} · Reserva: ${G.csup.map(k=>ACTIONS[k].name).join(', ')}.`,'inv');
  }
  const ro=yield* ask(G,{player:'I',type:'pickObjectives',opts:G.objDraw.slice(),validate:r=>(r&&Array.isArray(r.keep)&&r.keep.length===2&&r.keep.every(k=>G.objDraw.includes(k))&&r.keep[0]!==r.keep[1])?null:'Elige 2 Objetivos.'});
  G.objs=ro.keep.map(id=>({id,state:'open'}));
  log(G,`Objetivos del Invasor: ${ro.keep.map(k=>OBJECTIVES[k].name).join(' y ')}.`,'inv');
  const rp=yield* ask(G,{player:'D',type:'pickPlans',opts:G.planDraw.slice(),validate:r=>(r&&Array.isArray(r.keep)&&r.keep.length===2&&r.keep.every(k=>G.planDraw.includes(k))&&r.keep[0]!==r.keep[1])?null:'Elige 2 Planes de Defensa.'});
  G.plans=rp.keep.map(id=>({id,used:false}));
  log(G,'El Defensor elige 2 Planes de Defensa (ocultos).','def');
  while (!G.winner && G.turn<=7){
    yield* turnFlow(G);
    if (G.winner) break;
    yield* endTurn(G);
  }
  if (!G.winner){ G.winner='D'; log(G,'¡La fortaleza ha resistido 7 turnos! Gana el Defensor.','win'); }
  G.step='over'; G.prompt=null;
  yield {player:null, type:'over'};
}

function* turnFlow(G){
  G.firstActionDone=false; G.sapDone={}; G.killedAt={};
  yield* checkObjectives(G,'start');
  for (G.cardIdx=0; G.cardIdx<G.line.length; G.cardIdx++){
    const key=G.line[G.cardIdx]; G.step='inv'; G.phaseName = ACTIONS[key].name;
    let hg = 0;
    if (key==='maneuver') { yield* maneuverFlow(G); if (G.winner) return; G.cardIdx++; break; }
    hg = yield* invCardFlow(G,key);
    yield* checkObjectives(G,'card');
    if (!G.firstActionDone){ G.firstActionDone=true; hg += Math.max(0,G.hgBonus-G.hgMalus); }
    yield* defenderPhase(G, hg);
    if (G.winner) return;
  }
  yield* assaultFlow(G);
}

// ---------- invader card ----------
function cardCostOptions(G,key){
  const A=ACTIONS[key]; const spy=!!G.spies[key];
  if (A.ritual && objActive(G,'sangre')) return [U0()].filter(()=> G.wood >= (A.wood||0) && (!spy || tot(G.isup)>=1));
  return (A.pay||[]).map(p=>({...U0(),...p})).filter(p=>{
    for(const k in p) if (G.isup[k] < p[k]) return false;
    if (spy && tot(G.isup) < tot(p)+1) return false;
    return G.wood >= (A.wood||0);
  });
}
function cardTargets(G,key){
  const A=ACTIONS[key];
  switch(key){
    case 'ballista': case 'catapult': if (barrageCount(G)>=4) return []; // fallthrough
    case 'mantelet': if (builtCount(G,A.token)>=A.max) return []; return RAMPART_IDS.filter(r=>G.areas[r].mach.length<2);
    case 'trebuchet': if (barrageCount(G)>=4||builtCount(G,'trebuchet')>=2) return []; return ['WF','EF'].filter(a=>G.areas[a].mach.length<2);
    case 'siegetower': if (builtCount(G,'siege')>=3) return []; return ['WF','EF'].filter(a=>G.areas[a].mach.length<2);
    case 'banner': case 'ladder': case 'sap': case 'poison':
      if (equipCount(G,key)>=3) return []; return WALL_IDS.filter(w=>G.walls[w].equip.length<2 && !G.walls[w].equip.includes(key));
    case 'bridge': if (equipCount(G,'bridge')>=3) return []; return PATHS.filter(p=>!(G.paths[p.id].trap&&G.paths[p.id].trap.rev) && !G.paths[p.id].bridge && !(G.bridgeProbe&&G.bridgeProbe[p.id]&&G.paths[p.id].trap)).map(p=>p.id);
    case 'artilleryman': return Object.keys(G.machines).filter(id=>G.machines[id].deck && G.machines[id].deck.includes('M'));
    case 'quartermaster': case 'trenchmaster': if (trainCount(G,key)>=3) return []; return RAMPART_IDS.filter(r=>G.areas[r].train.length<2 && !G.areas[r].train.includes(key));
    case 'saboteur': if (trainCount(G,'saboteur')>=3) return []; return Object.keys(BUILDINGS).filter(b=>b!=='hospital');
    case 'trainer': return (G.pouch.T>0)?['WF','EF'].filter(f=>tot(G.areas[f].u)<10):[];
    case 'bloodstones': return Object.keys(G.machines).filter(id=>['ballista','catapult','trebuchet'].includes(G.machines[id].type));
    case 'possession': return Object.keys(HERO_ORDERS).filter(h=>!G.ordersRemoved[h]);
    case 'demon': return Object.keys(BUILDINGS).filter(b=>b!=='hospital');
    case 'specter': case 'gale': return WALL_IDS.slice();
  }
  return [];
}
function* invCardFlow(G,key){
  const A=ACTIONS[key];
  if (key==='briefing'){
    const got=drawInv(G,14); for(const k in got) G.isup[k]+=got[k];
    const w=Math.min(5,G.woodPool); G.wood+=w; G.woodPool-=w;
    log(G,`Instrucciones: el Invasor recibe ${fmtI(got)} y ${w} de madera.`,'inv');
    const r = yield* ask(G,{player:'I', type:'briefing', validate:r=>{
      if(!r||!Array.isArray(r.swaps)) return 'Respuesta inválida';
      const line=G.line.slice(), sup=G.csup.slice();
      for (const [a,b] of r.swaps){ const ia=line.indexOf(a), ib=sup.indexOf(b); if(ia<0||ib<0||ACTIONS[a].fixed) return 'Intercambio no válido.'; line[ia]=b; sup[ib]=a; }
      if (r.order) return lineOrderErr(line.slice(2,-1), r.order);
      return null; }});
    const before=G.line.slice(2,-1).join();
    for (const [a,b] of r.swaps){ const ia=G.line.indexOf(a), ib=G.csup.indexOf(b); G.line[ia]=b; G.csup[ib]=a; if (G.spies[a]) { delete G.spies[a]; } }
    let mid=G.line.slice(2,-1);
    // sin orden explícito: las cartas que no cambian conservan su posición relativa
    mid = r.order ? r.order.slice() : (r.swaps.length? sortedMid(mid) : mid);
    const changed = r.swaps.length>0 || mid.join()!==before;
    G.line=['briefing','resources',...mid,'maneuver'];
    if (changed){
      log(G,`El Invasor ${r.swaps.length?'intercambia cartas de acción: '+r.swaps.map(([a,b])=>ACTIONS[a].name+' → '+ACTIONS[b].name).join('; '):'reordena sus cartas de acción'} (+1 reloj).`,'inv');
      return 1;
    }
    return 0;
  }
  if (key==='resources'){
    const r = yield* ask(G,{player:'I', type:'resources', validate:r=>{ if(!r) return 'x'; if(r.unit && !G.isup[r.unit]) return 'No tienes esa unidad.'; return null; }});
    if (!r.unit) { log(G,'El Invasor no usa Recursos.','inv'); G.used[key]='skip'; return 0; }
    const gain = Math.min({G:1,O:2,T:3}[r.unit], G.woodPool);
    G.isup[r.unit]--; G.wood+=gain; G.woodPool-=gain; G.used[key]={[r.unit]:1};
    log(G,`Recursos: el Invasor descarta 1 ${INV_NAME[r.unit]} y obtiene ${gain} de madera.`,'inv');
    return 1;
  }
  // regular phase 2-5 cards
  let r, opts, targets;
  for(;;){
  opts = cardCostOptions(G,key); targets=cardTargets(G,key);
  r = yield* ask(G,{player:'I', type:'card', card:key, payOpts:opts, targets, validate:r=>{
    if(!r) return 'x'; if(!r.use) return null;
    const p=opts[r.pay]; if(!p) return 'Pago no disponible.';
    if (G.spies[key]) { if(!['G','O','T'].includes(r.spyUnit) || G.isup[r.spyUnit] < (p[r.spyUnit]||0)+1) return 'Elige la unidad extra por el Espía.'; }
    if (A.ritual){ if(!r.target || !targets.includes(r.target)) return 'Elige el objetivo.'; const b=r.bluffs||[]; if(b.length>2) return 'Máximo 2 faroles.'; if(new Set([r.target,...b]).size!==b.length+1) return 'Espacios distintos.'; if(b.some(x=>!targets.includes(x))) return 'Espacio no válido.'; return null; }
    if (key==='trainer'){ if(!Array.isArray(r.target)||r.target.length<1||r.target.length>2||r.target.some(x=>!targets.includes(x))) return 'Elige Asentamientos.'; return null; }
    if (!targets.includes(r.target)) return 'Objetivo no válido.';
    return null; }});
  // Reglamento (Fase 3) y diseñador (BGG): «Puente: camino SIN Trampa. En un espacio solo cabe una pieza; gana la que llegó antes».
  // El Defensor la tiene oculta: si el Invasor elige ese camino se le avisa (sin pagar) y debe elegir otro.
  if (key==='bridge' && r.use && G.paths[r.target] && G.paths[r.target].trap && !G.paths[r.target].trap.rev){
    G.bridgeProbe=G.bridgeProbe||{}; G.bridgeProbe[r.target]=true;
    log(G,`No puedes tender el Puente en ese Camino (${r.target}): ya hay una Trampa oculta del Defensor. Elige otro Camino; no has pagado nada.`,'aviso'); continue; }
  break; }
  if (!r.use){ G.used[key]='skip'; log(G,`El Invasor no usa ${A.name}.`,'inv'); return 0; }
  const pay={...opts[r.pay]}; if (G.spies[key]) pay[r.spyUnit]=(pay[r.spyUnit]||0)+1;
  for (const k in pay) G.isup[k]-=pay[k];
  G.wood -= (A.wood||0); G.woodSpent += (A.wood||0);
  G.used[key]=pay;
  let nUnits=tot(pay);
  if (A.ritual){ G.ritualsDone[key]=true; G.goblinsRitual+=pay.G||0; if (objActive(G,'sangre')) nUnits += tot({...U0(),...A.pay[0]}); }
  let txt = `${A.name}: el Invasor paga ${fmtI(pay)}${A.wood?` y ${A.wood} de madera`:''}${G.spies[key]?' (incluye +1 por el Espía)':''}`;
  const t=r.target;
  switch(key){
    case 'ballista': case 'catapult': case 'trebuchet': {
      const id='m'+(G.mid++); G.machines[id]={id,type:key,loc:t,deck:shuffle(G,['H','H','M','M','M','M'])}; G.hitSup.H-=2; G.hitSup.M-=4;
      if (key==='trebuchet') G.areas[t].mach.push(id); else G.areas[t].mach.push(id);
      txt+=` y construye ${A.name} en ${LOCNAME(t)}.`; break; }
    case 'mantelet': { const id='m'+(G.mid++); G.machines[id]={id,type:'mantelet',loc:t}; G.areas[t].mach.push(id); txt+=` y levanta un Cobertura en ${LOCNAME(t)}.`; break; }
    case 'siegetower': { const id='m'+(G.mid++); G.machines[id]={id,type:'siege',loc:t}; G.areas[t].mach.push(id); txt+=` y construye una Torre de asedio en ${LOCNAME(t)}.`; break; }
    case 'banner': case 'ladder': case 'sap': case 'poison': G.walls[t].equip.push(key); txt+=` y coloca ${A.name} en la muralla ${t}.`; break;
    case 'bridge': G.paths[t].bridge=true; txt+=` y tiende un Puente.`; break;
    case 'artilleryman': { const m=G.machines[t]; m.deck.splice(m.deck.indexOf('M'),1); G.hitSup.M++; shuffle(G,m.deck); txt+=` y mejora la puntería de ${ACTIONS[m.type].name} (${m.deck.filter(x=>x==='H').length} aciertos / ${m.deck.length} cartas).`; break; }
    case 'quartermaster': case 'trenchmaster': G.areas[t].train.push(key); txt+=` y entrena ${A.name} en ${LOCNAME(t)}.`; break;
    case 'saboteur': G.sab[t]=(G.sab[t]||0)+1; txt+=` e infiltra un Saboteador en ${LOCNAME(t)}.`; break;
    case 'trainer': { const fs=t; let placed=0; for (let i=0;i<2;i++){ const f=fs[Math.min(i,fs.length-1)]; if(G.pouch.T>0 && tot(G.areas[f].u)<10){ G.pouch.T--; G.areas[f].u.T++; placed++; } } txt+=` y recluta ${placed} Trols para los Asentamientos.`; break; }
    default: if (A.ritual){
      G.rituals.push({type:key, loc:t, target:true, revealed:false});
      for (const b of (r.bluffs||[])) G.rituals.push({type:key, loc:b, target:false, revealed:false});
      txt+=` y realiza el ritual ${A.name} (${1+(r.bluffs||[]).length} fichas boca abajo).`;
    }
  }
  log(G,txt,'inv');
  return nUnits + (A.hg||0);
}

// ---------- defender phase ----------
function isTrap(k){ return k==='trap'||k==='trap2'; }
function investable(G,key){
  const D=DACTIONS[key];
  if (G.blockedB[D.b]) return false;
  if (G.done[key] && !D.repeat) return false;
  return true;
}
function dTargets(G,key){
  switch(key){
    case 'cannon': case 'pole': case 'baywindow': if (towerMachCount(G,key)>=3) return []; return TOWER_IDS.filter(t=>!G.towers[t].mach);
    case 'cauldronT': case 'cauldronO': case 'cauldronG': if (WALL_IDS.reduce((a,w)=>a+G.walls[w].cauldrons.filter(c=>c===key.slice(-1)).length,0)>=3) return [];
      // solo murallas con un espacio de Caldero libre (tablero 2ª ed.: C y H tienen dos; B y F ninguno)
      return WALL_IDS.filter(w=>G.walls[w].cauldrons.length<WALLS[w].cauldrons.length);
    case 'dladder': if (WALL_IDS.filter(w=>G.walls[w].dladder).length>=3) return []; return WALL_IDS.filter(w=>!G.walls[w].dladder);
    case 'wall': return G.comps>0 ? WALL_IDS.slice() : [];
    case 'trap': case 'trap2': if (G.traps.G+G.traps.T+G.traps.S===0) return []; return PATHS.filter(p=>!G.paths[p.id].trap && !G.paths[p.id].bridge).map(p=>p.id);
    case 'malfunction': return G.malf?[]:Object.keys(G.machines).filter(id=>['ballista','catapult','trebuchet'].includes(G.machines[id].type));
    case 'spy': if (Object.keys(G.spies).length>=3) return []; return G.line.filter((k,i)=>ACTIONS[k].ph>=2&&ACTIONS[k].ph<=5 && !G.spies[k] && G.used[k]===undefined);
    case 'blessing': return G.blessing?[]:['W','E'];
    case 'glare': return G.glare?[]:WALL_IDS.slice();
    case 'sharpshooter': return [...AREA_IDS, ...WALL_IDS].filter(l=>tot(locInvUnits(G,l))>0);
    case 'mixup': return WALL_IDS.filter(w=>G.walls[w].order);
    case 'trainMS': return (G.barracks.M>0 && G.barracks.S<BARRACKS_CAP.S && G.dsup.S>0)?['barracks']:[];
    case 'trainSV': return (G.barracks.S>0 && G.barracks.V<BARRACKS_CAP.V && G.dsup.V>0)?['barracks']:[];
    case 'findsab': return (G.guards.M>0 && Object.values(G.sab).some(x=>x>0))?['guards']:[];
  }
  return [];
}
function builtCountD(G,k){ return TOWER_IDS.filter(t=>G.towers[t].mach===k).length; }
// NB: builtCount(G,'dcannon') counts machines objects (none) -> use tower count instead
function towerMachCount(G,k){ return TOWER_IDS.filter(t=>G.towers[t].mach===k).length; }

function defenderValidate(G,r){
  if(!r||!r.kind) return 'Respuesta inválida.';
  switch(r.kind){
    case 'done': if (G.hg>0 && anySpendPossible(G)) return 'Debes gastar todos los relojes de arena.'; return null;
    case 'move': {
      if (r.hero){ const from=heroLoc(G,r.hero); const e=legalHeroMove(G,r.hero,from,r.to); if(e) return e; if (G.hg<moveCost(G,from,r.to)) return 'No tienes relojes suficientes.'; return null; }
      const e=legalDefMove(G,r.from,r.to,r.unit); if (e) return e; if (G.hg<moveCost(G,r.from,r.to)) return 'No tienes relojes suficientes.'; return null; }
    case 'swap': {
      if (r.hero){ const a=heroLoc(G,r.hero), b=heroLoc(G,r.hero2); if (!r.hero2||r.hero2===r.hero||!WALLS[a]||!WALLS[b]) return 'Los dos héroes deben estar en murallas.';
        if (!WALLS[a].adj.includes(b)) return 'Los héroes solo intercambian entre murallas contiguas.'; if (G.hg<moveCost(G,a,b)) return 'No tienes relojes suficientes.'; return null; }
      if (!connected(r.from,r.to)) return 'No están conectados.';
      if (BUILD_HOLD.includes(r.from) || BUILD_HOLD.includes(r.to)) return 'No se puede intercambiar con ese edificio.';
      if (!spotHas(G,r.from,r.unit) || !spotHas(G,r.to,r.unit2)) return 'Unidades no presentes.';
      if ((r.to==='guards' && r.unit!=='M') || (r.from==='guards' && r.unit2!=='M')) return 'La Garita solo admite Arqueros.';
      if (TOWERS[r.to] && r.unit!=='M') return 'Solo Arqueros en torres.'; if (TOWERS[r.from] && r.unit2!=='M') return 'Solo Arqueros en torres.';
      if (r.from==='barracks' && G.barracks[r.unit2]>=BARRACKS_CAP[r.unit2] && r.unit!==r.unit2) return 'No cabe en el Cuarteles.';
      if (r.to==='barracks' && G.barracks[r.unit]>=BARRACKS_CAP[r.unit] && r.unit!==r.unit2) return 'No cabe en el Cuarteles.';
      if (G.hg<moveCost(G,r.from,r.to)) return 'No tienes relojes suficientes.'; return null; }
    case 'invest': {
      const D=DACTIONS[r.action]; if(!D) return 'Acción desconocida.';
      const pool=G.hg + (D.b==='workshop'?G.hgW:0);
      const have=(G.progress[r.action]||0), cost=dcost(G,r.action);
      const prepaid = have>=cost;   // Saboteador retirado con los relojes ya puestos: la acción está pagada y se completa sin gastar más
      if (pool<1 && !prepaid) return 'No te quedan relojes.';
      if (!investable(G,r.action)) return G.blockedB[D.b]?'Ese edificio ya no se puede usar.':'Esa acción ya se hizo este turno.';
      const n=prepaid?0:Math.max(1,Math.min(r.n||1, pool, cost-have));
      if (have+n>=cost){ const ts=dTargets(G,r.action); if(!ts.includes(r.target)) return ts.length?'Elige un objetivo válido.':'No hay objetivos válidos para completar esta acción.';
        if (isTrap(r.action) && !['G','T','S'].includes(r.trapType)) return 'Elige el tipo de trampa.';
        if (isTrap(r.action) && !G.traps[r.trapType]) return 'No quedan trampas de ese tipo.';
        if (r.action==='sharpshooter' && !(locInvUnits(G,r.target)[r.unit]>0)) return 'Elige la unidad a abatir.'; }
      return null; }
    case 'hero': {
      const {hero, order}=r; if (!HEROES[hero]) return 'Héroe desconocido.'; if (!HERO_ORDERS[order]) return 'Orden Heroica desconocida.'; if (G.heroGone[hero]) return 'Ese héroe ya no está en juego.'; if (G.heroUsed[hero]) return 'Ese héroe ya dio una orden este turno.';
      if (G.orderUsed[order] || G.ordersRemoved[order]) return 'Esa Orden Heroica ya no está disponible.';
      const hl=heroLoc(G,hero);
      if (order==='h1'){ if(!WALLS[hl]) return 'El héroe debe estar en una muralla.'; if(!G.courtyard[r.unit]) return 'No hay esa unidad en el Patio.'; if(!spotRoom(G,hl,r.unit)) return 'No hay sitio en la muralla.'; }
      if (order==='h2'){ if(!r.from||!spotHas(G,r.from,r.unit)) return 'Elige una unidad.'; const D=DACTIONS[r.action]; if(!D||['guards','barracks'].includes(D.b)) return 'Elige una acción (no Garita ni Cuarteles).'; if(!investable(G,r.action)) return 'Acción ya realizada.';
        const have=(G.progress[r.action]||0); if (have+1>=dcost(G,r.action)){ const ts=dTargets(G,r.action); if(!ts.includes(r.target)) return 'Elige objetivo válido.'; if (isTrap(r.action)&&!G.traps[r.trapType]) return 'Tipo de trampa.'; if (r.action==='sharpshooter' && !(locInvUnits(G,r.target)[r.unit2]>0)) return 'Elige unidad.'; } }
      if (order==='h3'){ if(!WALLS[r.from]||WALLS[r.from].side!==(WALLS[hl]?WALLS[hl].side:null)) return 'Muralla del mismo lado que el héroe.'; if(!G.walls[r.from].du[r.unit]) return 'No hay esa unidad.'; }
      return null; }
    case 'discard': if (anySpendPossible(G)) return 'Aún puedes gastar relojes.'; return null;
    case 'plan': return validatePlan(G,r);
  }
  return 'Acción desconocida.';
}
function anySpendPossible(G){ return Object.keys(DACTIONS).some(k=>investable(G,k) && ((G.progress[k]||0)+1<dcost(G,k) || dTargets(G,k).length>0)); }

function* completeDAction(G,key,r){
  const D=DACTIONS[key]; const t=r.target;
  G.progress[key]=0; if (!D.repeat) G.done[key]=true;
  let txt=`El Defensor completa ${D.name}`;
  switch(key){
    case 'cannon': case 'pole': case 'baywindow': G.towers[t].mach=key; txt+=` en la torre ${t.slice(1)}.`; break;
    case 'cauldronT': case 'cauldronO': case 'cauldronG': G.walls[t].cauldrons.push(key.slice(-1)); txt+=` en la muralla ${t}.`; break;
    case 'dladder': G.walls[t].dladder=true; txt+=` en la muralla ${t}.`; break;
    case 'wall': G.walls[t].woodc++; G.comps--; txt+=`: +1 componente en la muralla ${t}.`; break;
    case 'trap': case 'trap2': G.paths[t].trap={type:r.trapType, rev:false}; G.traps[r.trapType]--; txt+=`: coloca una trampa oculta en un camino.`; break;
    case 'malfunction': G.malf=t; txt+=` sobre ${ACTIONS[G.machines[t].type].name} (${LOCNAME(G.machines[t].loc)}).`; break;
    case 'spy': G.spies[t]=true; txt+=` sobre la carta ${ACTIONS[t].name}.`; break;
    case 'blessing': G.blessing=t; txt+=` sobre el lado ${t==='W'?'Oeste':'Este'}.`; break;
    case 'glare': G.glare=t; txt+=` sobre la muralla ${t}.`; break;
    case 'sharpshooter': txt+='.'; log(G,txt,'def'); killInvAt(G,t,r.unit,1,'Tirador de primera'); txt=null; break;
    case 'mixup': { const o=G.walls[t].order; G.walls[t].order=null; G.orders.removed.push(o.type); txt+=`: se descarta la Orden de la muralla ${t}${o.up?' ('+ORDER_NAMES[o.type]+')':''}.`; break; }
    case 'trainMS': G.barracks.M--; G.dsup.M++; G.barracks.S++; G.dsup.S--; txt+='.'; break;
    case 'trainSV': G.barracks.S--; G.dsup.S++; G.barracks.V++; G.dsup.V--; txt+='.'; break;
    case 'findsab': G.guards.M--; (G.dgone=G.dgone||D0()).M++; G.sab={};  // FAQ: el Arquero sacrificado sale del juego
      txt+=': se expulsa a todos los Saboteadores.'; break;
  }
  if (txt) log(G,txt,'def');
  if (key==='findsab') yield* sabFreedCompletions(G);
  // Demon ritual
  if (ritualAt(G,'demon',D.b) && revealRitual(G,'demon',D.b) && tot(G.courtyard)>0){
    const u = yield* pickUnits(G,'I','Demonio: elige la unidad del Patio que muere',{...G.courtyard},{exact:1,str:DEF_STR});
    for(const k in u){ G.courtyard[k]-=u[k]; G.hospital[k]+=u[k]; log(G,`El Demonio mata a 1 ${DEF_NAME[k]} en el Patio.`,'bad'); }
  }
}
// Hoja de ayuda (Buscar saboteadores): al retirar los Saboteadores, las Acciones que ya tienen relojes suficientes se completan de inmediato.
function* sabFreedCompletions(G){
  for (const k of Object.keys(DACTIONS)){
    if (k==='findsab' || !investable(G,k)) continue;
    const have=G.progress[k]||0; if (have<=0 || have<dcost(G,k)) continue;
    const ts=dTargets(G,k);
    if (!ts.length){ log(G,`${DACTIONS[k].name} ya tiene relojes suficientes, pero ahora no hay objetivo válido; queda pendiente.`,'def'); continue; }
    const r = yield* ask(G,{player:'D',type:'sabComplete',action:k,validate:r=>{
      if (!r||!ts.includes(r.target)) return 'Elige un objetivo válido.';
      if (isTrap(k) && !(['G','T','S'].includes(r.trapType) && G.traps[r.trapType])) return 'Elige el tipo de trampa.';
      if (k==='sharpshooter' && !(locInvUnits(G,r.target)[r.unit]>0)) return 'Elige la unidad a abatir.';
      return null; }});
    log(G,`Sin Saboteadores, ${DACTIONS[k].name} ya tiene relojes suficientes y se completa.`,'def');
    yield* completeDAction(G,k,r);
  }
}
function applyInvest(G,key,n){ G.progress[key]=(G.progress[key]||0)+n; if (DACTIONS[key].b==='workshop'){ const w=Math.min(G.hgW,n); G.hgW-=w; n-=w; } G.hg-=n; }

function* defenderPhase(G, gained){
  G.hg += gained;
  if (G.hg<=0 && !G.plans.some(p=>!p.used)) return;
  if (G.hg<=0 && !(G.line[G.cardIdx]==='maneuver')) return;
  G.step='def';
  if (gained>0) log(G,`El Defensor recibe ${gained} reloj${gained!==1?'es':''} de arena (total ${G.hg}).`,'def');
  while (true){
    const r = yield* ask(G,{player:'D', type:'defTurn', validate:r=>defenderValidate(G,r)});
    if (r.kind==='done'||r.kind==='discard'){ if (G.hg>0) { log(G,`El Defensor no puede gastar ${G.hg} reloj(es); se pierden.`,'def'); G.hg=0; } if (G.hgW>0){ log(G,`Se pierden ${G.hgW} reloj(es) de los muebles sin usar.`,'def'); G.hgW=0; } break; }
    if (r.kind==='plan'){ yield* playPlan(G,r); continue; }
    if (r.kind==='move'){
      if (r.hero){ const from=heroLoc(G,r.hero); const hidden=hiddenGale(G,from,r.to); for(const w of hidden) revealRitual(G,'gale',w);
        const c=moveCost(G,from,r.to); if (G.hg<c){ G.hg=Math.max(0,G.hg-1); log(G,'El Vendaval revelado encarece el movimiento y no quedan relojes suficientes: se cancela y se pierde el reloj (FAQ).','bad'); continue; }
        G.hg-=c; if (from==='courtyard') G.heroCourt=G.heroCourt.filter(x=>x!==r.hero); else G.walls[from].heroes=G.walls[from].heroes.filter(x=>x!==r.hero);
        if (r.to==='courtyard') G.heroCourt.push(r.hero); else G.walls[r.to].heroes.push(r.hero);
        log(G,`${HEROES[r.hero].name} se mueve de ${LOCNAME(from)} a ${LOCNAME(r.to)}.`,'def'); continue; }
      const hidden=hiddenGale(G,r.from,r.to); for(const w of hidden) revealRitual(G,'gale',w);
      const c=moveCost(G,r.from,r.to); if (G.hg<c){ G.hg=Math.max(0,G.hg-1); log(G,'El Vendaval revelado encarece el movimiento y no quedan relojes suficientes: se cancela y se pierde el reloj (FAQ).','bad'); continue; }
      G.hg-=c; spotAdd(G,r.from,r.unit,-1); spotAdd(G,r.to,r.unit,1);
      log(G,`${DEF_NAME[r.unit]}: ${LOCNAME(r.from)} → ${LOCNAME(r.to)}.`,'def'); continue;
    }
    if (r.kind==='swap' && r.hero){ const a=heroLoc(G,r.hero), b=heroLoc(G,r.hero2);
      const hidden=hiddenGale(G,a,b); for(const w of hidden) revealRitual(G,'gale',w);
      const c=moveCost(G,a,b); if (G.hg<c){ G.hg=Math.max(0,G.hg-1); log(G,'El Vendaval revelado encarece el intercambio y no quedan relojes suficientes: se cancela y se pierde el reloj (FAQ).','bad'); continue; }
      G.hg-=c; G.walls[a].heroes=G.walls[a].heroes.filter(x=>x!==r.hero); G.walls[b].heroes=G.walls[b].heroes.filter(x=>x!==r.hero2);
      G.walls[a].heroes.push(r.hero2); G.walls[b].heroes.push(r.hero);
      log(G,`Intercambio de héroes: ${HEROES[r.hero].name} (${a}) ⇄ ${HEROES[r.hero2].name} (${b}).`,'def'); continue; }
    if (r.kind==='swap'){
      const hidden=hiddenGale(G,r.from,r.to); for(const w of hidden) revealRitual(G,'gale',w);
      const c=moveCost(G,r.from,r.to); if (G.hg<c){ G.hg=Math.max(0,G.hg-1); log(G,'El Vendaval revelado encarece el intercambio y no quedan relojes suficientes: se cancela y se pierde el reloj (FAQ).','bad'); continue; }
      G.hg-=c; spotAdd(G,r.from,r.unit,-1); spotAdd(G,r.to,r.unit2,-1); spotAdd(G,r.from,r.unit2,1); spotAdd(G,r.to,r.unit,1);
      log(G,`Intercambio: ${DEF_NAME[r.unit]} (${LOCNAME(r.from)}) ⇄ ${DEF_NAME[r.unit2]} (${LOCNAME(r.to)}).`,'def'); continue;
    }
    if (r.kind==='invest'){
      const have=(G.progress[r.action]||0), cost=dcost(G,r.action);
      const pool=G.hg+(DACTIONS[r.action].b==='workshop'?G.hgW:0);
      const n=have>=cost?0:Math.max(1,Math.min(r.n||1,pool,cost-have));
      if (n>0) applyInvest(G,r.action,n);
      if (G.progress[r.action]>=cost) yield* completeDAction(G,r.action,r);
      continue;
    }
    if (r.kind==='hero'){
      G.heroUsed[r.hero]=true; G.orderUsed[r.order]=true;
      if (ritualAt(G,'possession',r.order) && revealRitual(G,'possession',r.order)){ G.ordersRemoved[r.order]=true; log(G,`¡Posesión! La Orden Heroica "${HERO_ORDERS[r.order].name}" se pierde sin efecto.`,'bad'); continue; }
      const hl=heroLoc(G,r.hero);
      if (r.order==='h1'){ G.courtyard[r.unit]--; G.walls[hl].du[r.unit]++; log(G,`${HEROES[r.hero].name}: ¡A la muralla! 1 ${DEF_NAME[r.unit]} del Patio a la muralla ${hl}.`,'def'); }
      if (r.order==='h2'){ spotAdd(G,r.from,r.unit,-1); G.bunits[DACTIONS[r.action].b][r.unit]++; log(G,`${HEROES[r.hero].name}: 1 ${DEF_NAME[r.unit]} de ${LOCNAME(r.from)} al edificio ${BUILDINGS[DACTIONS[r.action].b].name}; +1 reloj para ${DACTIONS[r.action].name}.`,'def');
        G.progress[r.action]=(G.progress[r.action]||0)+1; if (G.progress[r.action]>=dcost(G,r.action)) yield* completeDAction(G,r.action,{...r, unit:r.unit2}); }
      if (r.order==='h3'){ G.walls[r.from].du[r.unit]--; G.courtyard[r.unit]++; log(G,`${HEROES[r.hero].name}: ¡Retirada! 1 ${DEF_NAME[r.unit]} de la muralla ${r.from} al Patio.`,'def'); }
      continue;
    }
  }
}

// ---------- maneuver ----------
const ORDER_NAMES = {fury:'Furia Goblin', det:'Detonación Orca', call:'Llamada de los Trols', bluff:'Farol'};
function* maneuverFlow(G){
  G.step='man';
  const doneM={major:false, minor:false}; let hg=0;
  while(true){
    const avail=['major','minor'].filter(k=>!doneM[k]);
    if (!avail.length) break;
    const canStop = doneM.major||doneM.minor;
    const r=yield* ask(G,{player:'I', type:'maneuverChoice', avail, canStop, validate:r=>{ if(!r) return 'x'; if(r.kind==='none') return canStop?null:'Debes realizar al menos una Maniobra.'; if(!avail.includes(r.kind)) return 'No disponible.'; return null; }});
    if (r.kind==='none') break;
    doneM[r.kind]=true; hg += r.kind==='major'?5:3;
    log(G,`El Invasor realiza la Maniobra ${r.kind==='major'?'Mayor (hasta 7)':'Menor (hasta 5)'}.`,'inv');
    yield* doManeuver(G, r.kind==='major'?7:5);
    if (G.winner) return;
    yield* checkObjectives(G,'man');
  }
  // Orders
  const r = yield* ask(G,{player:'I', type:'orders', validate:r=>validateOrders(G,r)});
  if (r.mode!=='none' && Object.keys(r.place||{}).length){
    const up = r.mode==='open';
    for (const [w,o] of Object.entries(r.place)){ G.walls[w].order={type:o, up}; G.orders.pool.splice(G.orders.pool.indexOf(o),1); }
    if (!up) hg+=1;
    log(G, up? `Orden abierta: ${ORDER_NAMES[Object.values(r.place)[0]]} en la muralla ${Object.keys(r.place)[0]}.` : `Órdenes secretas en las murallas ${Object.keys(r.place).join(', ')} (+1 reloj).`,'inv');
  }
  G.phaseName='Maniobra y Órdenes';
  yield* defenderPhase(G,hg);
}
function validateOrders(G,r){
  if(!r||!r.mode) return 'x'; if (r.mode==='none') return null;
  const pl=Object.entries(r.place||{}); if (r.mode==='open' && pl.length>1) return 'La Orden abierta es solo una.';
  const pool=G.orders.pool.slice();
  for (const [w,o] of pl){ const i=pool.indexOf(o); if(i<0) return 'No te quedan fichas de esa Orden.'; pool.splice(i,1);
    const u=G.walls[w].iu; if (!tot(u)) return `No hay invasores en la muralla ${w}.`;
    if (o==='fury'&&!u.G) return 'Furia Goblin requiere Goblins en esa muralla.'; if (o==='det'&&!u.O) return 'Detonación requiere Orcos.'; if (o==='call'&&!u.T) return 'Llamada requiere un Trol en la muralla.'; }
  return null;
}
// Maneuver steps: 0 sap, 1 ramparts->walls, 2 foregrounds->ramparts (+QM jump), 3 supply->foregrounds
const MSTEPS=['Túnel → murallas','Trincheras → murallas','Asentamientos → trincheras','Suministro → asentamientos'];
// Objetivo «Asalto planificado»: «Mueve 2 de tus unidades de cada Asentamiento» (no «hasta 2»): no se puede terminar mientras quede un Asentamiento con menos de 2 movidas y algún movimiento legal
function bonusPending(G,M){
  if (M.only==null || M.k!==2) return null;
  for (const f of ['WF','EF']){ if ((M.moved[f]||0)>=2) continue; const u=G.areas[f].u;
    const tos=[...new Set(nextSteps(f).flatMap(x=>AREAS[x]?[x,...nextSteps(x).filter(y=>WALLS[y])]:[x]))];
    for (const t of ['G','O','T']) if (u[t]>0) for (const to of tos) if (validateMove(G,{kind:'move',from:f,to,units:{[t]:1}})===null) return 'Asalto planificado: debes mover 2 unidades de cada Asentamiento (aún puedes mover desde '+LOCNAME(f)+').'; }
  return null; }
function* doManeuver(G,k,only){
  const M={k, moved:{}, fresh:{}, sapUsed:{}, qmUsed:{}, trolled:{}, marauders:false, only};
  G.man=M;
  for (const id in G.machines) G.machines[id].stopped=false; // a trapped Siege Tower only misses the current Maneuver
  for (M.step=0; M.step<4; M.step++){
    if (M.step===0 && !WALL_IDS.some(w=>G.walls[w].equip.includes('sap') && !M.sapUsed[w])) continue;
    if (M.only!=null && M.step!==M.only) continue;
    while(true){
      const r = yield* ask(G,{player:'I', type:'maneuverMove', step:M.step, k, bonus:only!=null, validate:r=>r&&r.kind==='next'?bonusPending(G,M):validateMove(G,r)});
      if (r.kind==='next') break;
      yield* applyMove(G,r);
    }
  }
  G.man=null;
}
function freshAt(M,loc,t){ return (M.fresh[loc]&&M.fresh[loc][t])||0; }
function movableAt(G,loc){ // units at loc not fresh
  const M=G.man; const u = loc==='supply'? G.isup : locInvUnits(G,loc); const r={};
  for (const t of ['G','O','T']) r[t]=u[t]-freshAt(M,loc,t);
  r.siege = loc==='supply'?0: AREAS[loc]? G.areas[loc].mach.filter(id=>G.machines[id].type==='siege' && !(M.fresh[loc]&&M.fresh[loc]['s'+id]) && !G.machines[id].stopped).length : 0;
  return r;
}
function moveSources(G,step){
  if (step===0) return ['supply'];
  if (step===1) return RAMPART_IDS;
  if (step===2) return ['WF','EF']; // las máquinas ocupan sus propios espacios: no limitan el movimiento de unidades
  return ['supply'];
}
function moveDests(G,step,from){
  if (step===0) return WALL_IDS.filter(w=>G.walls[w].equip.includes('sap') && !G.man.sapUsed[w]);
  if (step===1 || step===2) { const d=nextSteps(from).slice(); // Intendente (p.7): 1 unidad ignora esa Trinchera y avanza directa a las murallas (desde un Asentamiento o desde la Trinchera anterior)
    for (const r of nextSteps(from)) if (AREAS[r] && AREAS[r].kind==='R' && G.areas[r].train.includes('quartermaster') && !G.man.qmUsed[r]) for (const w of nextSteps(r)) if (WALLS[w] && !d.includes(w)) d.push(w); return d; }
  return ['WF','EF'];
}
// «Units may only move to a location if there is a space available» y «The Siege Tower moves like any other Unit»: en una muralla (sin espacios de máquina) la Torre ocupa un espacio de unidad
function roomAt(G,loc){ return locCap(G,loc) - tot(locInvUnits(G,loc)) - (WALLS[loc]?G.walls[loc].siege.length:0); }
// Intendente: la Trinchera que se ignora la elige el jugador cuando hay más de una posible hacia la misma muralla (r.via); sin r.via se usa la primera
function qmVias(G,from,to){ const M=G.man; if (!(WALLS[to] && AREAS[from] && !pathBetween(from,to))) return [];
  return nextSteps(from).filter(rp=>AREAS[rp] && G.areas[rp].train.includes('quartermaster') && !M.qmUsed[rp] && nextSteps(rp).includes(to)); }
function validateMove(G,r){
  const M=G.man; if(!r||r.kind!=='move') return 'x';
  const step=M.step; const {from,to}=r; const u={G:0,O:0,T:0,siege:0,...r.units};
  if (!moveSources(G,step).includes(from)) return 'Origen no válido en este paso.';
  if (!moveDests(G,step,from).includes(to)) return 'Destino no conectado.';
  const n=u.G+u.O+u.T, ns=u.siege;
  if (n+ns<=0) return 'Elige unidades.';
  const mv=movableAt(G,from);
  for (const t of ['G','O','T','siege']) if (u[t]<0||u[t]>mv[t]) return 'No hay tantas unidades disponibles.';
  if (step===0){ if (n!==1||u.T||ns) return 'La Túnel envía exactamente 1 Goblin u Orco.'; }
  const usedKey = step===3? 'sup>'+to : from;
  const already = M.moved[usedKey]||0;
  if (already+n+ns > M.k) return `Máximo ${M.k} unidades desde ${from==='supply'?'el Suministro a cada Asentamiento':LOCNAME(from)} en esta Maniobra.`;
  // FAQ v2.0: las unidades que caerán en una Trampa del camino no ocupan sitio en el destino
  if (r.via && !qmVias(G,from,to).includes(r.via)) return 'Esa Trinchera no puede ignorarse en este movimiento.';
  { const vs=r.via?[r.via]:(qmVias(G,from,to).length?qmVias(G,from,to):[undefined]); if (vs.every(v=>n-trapLoss(G,from,to,u,v)+(WALLS[to]&&!trapStops(G,from,to,u,v)?ns:0)>roomAt(G,to))) return `No hay sitio en ${LOCNAME(to)} (libres: ${roomAt(G,to)}).`; }
  const vs0=()=>r.via?[r.via]:(qmVias(G,from,to).length?qmVias(G,from,to):[undefined]);
  if (ns && !(AREAS[to]||WALLS[to])) return 'x'; if (ns && AREAS[to] && G.areas[to].mach.length+ns>2 && !(vs0().every(v=>trapStops(G,from,to,u,v)))) return `No hay espacio para otra máquina en ${LOCNAME(to)} (2 espacios).`;
  if (WALLS[to] && AREAS[from] && !pathBetween(from,to)){ if (n+ns!==1) return 'El Intendente solo deja pasar 1 unidad.'; }
  return null;
}
function routeOf(G,from,to,pv){
  if (from==='supply') return [];
  if (WALLS[to] && AREAS[from] && !pathBetween(from,to)){ const M=G.man;
    const vs=qmVias(G,from,to); const via=pv&&vs.includes(pv)?pv:vs[0];
    return via?[pathBetween(from,via), pathBetween(via,to)]:[]; }
  return [pathBetween(from,to)];
}
function trapStops(G,from,to,u,pv){ if (!(u.siege>0)) return false; for (const p of routeOf(G,from,to,pv)){ const tr=p&&G.paths[p.id].trap; if (tr && tr.type==='S') return true; } return false; }
function trapLoss(G,from,to,u,pv){ let g=u.G||0, t=u.T||0, lost=0;
  for (const p of routeOf(G,from,to,pv)){ const tr=p&&G.paths[p.id].trap; if (!tr) continue;
    if (tr.type==='G' && g>0){ lost+=g; g=0; } else if (tr.type==='T' && t>0 && !(G.man && G.man.trolled && G.man.trolled[p.id])){ lost++; t--; } }
  return lost; }
function* applyMove(G,r){
  const M=G.man; const {from,to}=r; const u={G:0,O:0,T:0,siege:0,...r.units}; const step=M.step;
  const usedKey = step===3? 'sup>'+to : from; M.moved[usedKey]=(M.moved[usedKey]||0)+u.G+u.O+u.T+u.siege;
  let route=[];
  if (from!=='supply'){
    if (WALLS[to] && AREAS[from] && !pathBetween(from,to)){ // quartermaster jump
      const vs=qmVias(G,from,to); const nn=u.G+u.O+u.T; const via=r.via&&vs.includes(r.via)?r.via:(vs.find(v=>nn-trapLoss(G,from,to,u,v)+(WALLS[to]&&!trapStops(G,from,to,u,v)?u.siege:0)<=roomAt(G,to))||vs[0]);
      M.qmUsed[via]=true; route=[pathBetween(from,via), pathBetween(via,to)];
    } else route=[pathBetween(from,to)];
  }
  if (step===0) M.sapUsed[to]=true; // Túnel: una vez por cada Maniobra (hoja de ayuda)
  // remove from source
  const src = from==='supply'? G.isup : locInvUnits(G,from);
  const grp={G:u.G,O:u.O,T:u.T}; for (const t of ['G','O','T']) src[t]-=grp[t];
  let sieges=[];
  if (u.siege){ sieges = G.areas[from].mach.filter(id=>G.machines[id].type==='siege' && !(M.fresh[from]&&M.fresh[from]['s'+id]) && !G.machines[id].stopped).slice(0,u.siege); }
  log(G,`Movimiento: ${fmtI(grp)}${sieges.length?' + Torre de asedio':''} de ${from==='supply'?'el Suministro':LOCNAME(from)} a ${LOCNAME(to)}.`,'inv');
  // traps
  for (const p of route){ const P=G.paths[p.id]; if (!P.trap) continue;
    const tr=P.trap; let hit=false;
    if (tr.type==='G' && grp.G>0){ G.dead.G+=grp.G; log(G,`¡Trampa para Goblins! Mueren ${grp.G} Goblins.`,'good'); grp.G=0; hit=true; }
    // FAQ/foros de BGG sobre el reglamento: la Trampa de Trols mata 1 Trol por acción de Maniobra (Menor o Mayor), sea cual sea el número de grupos que crucen
    else if (tr.type==='T' && grp.T>0 && !M.trolled[p.id]){ G.dead.T++; grp.T--; M.trolled[p.id]=true; log(G,'¡Trampa para Trols! Muere 1 Trol.','good'); hit=true; }
    else if (tr.type==='T' && grp.T>0){ log(G,'La Trampa para Trols ya se cobró su Trol en esta Maniobra: los demás Trols pasan.','good'); }
    else if (tr.type==='S' && sieges.length){ for(const id of sieges) G.machines[id].stopped=true; log(G,'¡Trampa! La Torre de asedio queda atascada esta Maniobra.','good'); sieges=[]; hit=true; }
    if (hit){ tr.rev=true; } else if (!tr.rev){ tr.rev=true; log(G,`El Invasor descubre una trampa (${{G:'Goblin',T:'Trol',S:'Torre'}[tr.type]}) en el camino, sin efecto sobre este grupo.`,''); }
  }
  // add to destination
  const dst=locInvUnits(G,to); for (const t of ['G','O','T']) dst[t]+=grp[t];
  M.fresh[to]=M.fresh[to]||{}; for (const t of ['G','O','T']) M.fresh[to][t]=(M.fresh[to][t]||0)+grp[t];
  for (const id of sieges){ G.areas[from].mach=G.areas[from].mach.filter(x=>x!==id); if (WALLS[to]) G.walls[to].siege.push(id); else G.areas[to].mach.push(id); G.machines[id].loc=to; M.fresh[to]['s'+id]=true; }
  // marauders: «if the Invader moves any unit to the final Rampart, two Marauders join the attack. The Invader draws 1 Green and 1 White cube from the pouch and adds them to the last Rampart».
  // La primera vez salen del espacio de Merodeadores (preparación, ejemplos págs. 14-15); después se roban de la bolsa en ese momento. Solo si alguna unidad LLEGA a la Trinchera 7 (las caídas en una Trampa no llegan) y solo caben los que tienen sitio.
  if (to==='R7' && !M.marauders && (tot(grp)+sieges.length)>0){
    M.marauders=true; const room=roomAt(G,'R7'); let j=0;
    for (const t of ['O','G']){ if (j>=room) break; if (G.marauders[t]>0) G.marauders[t]--; else if (G.pouch[t]>0) G.pouch[t]--; else continue; G.areas.R7.u[t]++; M.fresh.R7[t]=(M.fresh.R7[t]||0)+1; j++; }
    if (j) log(G,`¡Los Merodeadores se unen al ataque en la Trinchera 7 (${j})!`,'inv');
  }
  yield* [];
}

// ---------- assault ----------
// El reglamento no fija el orden de disparo/resolución: lo elige el jugador que controla esos elementos.
function* chooseOrder(G,player,kind,ids,labels){
  if (ids.length<2) return ids.slice();
  const r=yield* ask(G,{player,type:'fireOrder',kind,ids:ids.slice(),labels,validate:r=>(r&&Array.isArray(r.order)&&r.order.length===ids.length&&ids.every(x=>r.order.includes(x)))?null:'Elige el orden completo.'});
  return r.order.slice();
}
function* assaultFlow(G){
  G.step='assault'; G.phaseName='Asalto';
  log(G,`=== ASALTO del turno ${G.turn} ===`,'turn');
  G.astage='preRanged'; yield* planWindow(G,'preRanged');
  G.astage='ranged';
  // Ranged 1: cannons
  let cannonShots = TOWER_IDS.flatMap(t=> G.towers[t].mach==='cannon' ? (G.fx.disparad?[t+'#1',t+'#2']:[t]) : []);
  cannonShots = cannonShots.filter(t=>towerDefaultTargets(G,t.split('#')[0]).some(a=>tot(G.areas[a].u)>0));
  cannonShots = yield* chooseOrder(G,'D','cannon',cannonShots,Object.fromEntries(cannonShots.map(t=>[t,'Cañón torre '+t.slice(1).replace('#',' · disparo ')])));
  for (const tt of cannonShots){ const t=tt.split('#')[0];
    const opts=towerDefaultTargets(G,t).filter(a=>tot(G.areas[a].u)>0);
    if (!opts.length) continue;
    const r=yield* ask(G,{player:'D', type:'cannonTarget', tower:t, opts, validate:r=>(r&&(r.target===null||opts.includes(r.target)))?null:'Objetivo no válido.'});
    if (!r.target) continue;
    const card=drawDHit(G); G.lastCard={kind:'d', card, who:'Cañón torre '+t.slice(1)};
    if (G.areas[r.target].train.includes('trenchmaster')){ log(G,`Cañón (torre ${t.slice(1)}) contra ${LOCNAME(r.target)}: el Maestro de trincheras lo anula.`,''); continue; }
    const cand=card.cannon.filter(x=>G.areas[r.target].u[x]>0);
    if (!cand.length){ log(G,`Cañón (torre ${t.slice(1)}) dispara a ${LOCNAME(r.target)}: falla.`,''); continue; }
    const pool={}; for (const x of cand) pool[x]=G.areas[r.target].u[x];
    const u=yield* pickUnits(G,'D',`Cañón: elige la unidad abatida en ${LOCNAME(r.target)}`,pool,{exact:1,str:INV_STR});
    for (const x in u) killInvAt(G,r.target,x,u[x],'Cañón');
  }
  reshuffleDHit(G);
  // Ranged 2: siege machines
  { const ids=Object.keys(G.machines).filter(id=>['ballista','catapult','trebuchet'].includes(G.machines[id].type));
    G.machOrder = yield* chooseOrder(G,'I','machine',ids,Object.fromEntries(ids.map(id=>[id,`${ACTIONS[G.machines[id].type].name} (${LOCNAME(G.machines[id].loc)})`]))); }
  for (const id of G.machOrder){ const m=G.machines[id]; if (!m || !['ballista','catapult','trebuchet'].includes(m.type)) continue;
    if (G.malf===id){ log(G,`${ACTIONS[m.type].name} (${LOCNAME(m.loc)}) sufre una Malfunción y no dispara.`,'good'); continue; }
    const opts=machineTargets(G,m).filter(w=>w!==G.glare);
    const r=yield* ask(G,{player:'I', type:'machineTarget', machine:id, opts, validate:r=>{ if(!r) return 'Objetivo no válido.';
      // Reglamento: «The Invader selects a Wall section each Siege Machine will fire upon»; consenso de los foros de BGG: una máquina en juego debe disparar (la Ballesta puede abstenerse si no hay defensores en ningún objetivo, porque también mata a un invasor)
      if (r.target===null) return (!opts.length || (m.type==='ballista' && opts.every(w=>tot(G.walls[w].du)===0)))?null:'Una máquina de asedio debe disparar: elige una muralla.';
      return opts.includes(r.target)?null:'Objetivo no válido.'; }});
    if (!r.target) continue;
    const w=r.target; if (!m.deck.length){ continue; }
    const card=m.deck.shift(); G.lastCard={kind:'a', hit:card==='H', who:ACTIONS[m.type].name};
    const blood = ritualAt(G,'bloodstones',id) ? revealRitual(G,'bloodstones',id) : false;
    if (card==='M'){ G.hitSup.M++; log(G,`${ACTIONS[m.type].name} (${LOCNAME(m.loc)}) dispara a la muralla ${w}: ¡fallo! (la carta de fallo se retira)`,''); }
    else {
      m.deck.push('H');
      log(G,`${ACTIONS[m.type].name} (${LOCNAME(m.loc)}) dispara a la muralla ${w}: ¡impacto!`,'bad');
      const W=G.walls[w];
      if (m.type==='ballista'){
        if (tot(W.du)>0){ const u=yield* pickUnits(G,'I',`Ballesta: elige el defensor que muere en la muralla ${w}`,{...W.du},{exact:1,str:DEF_STR}); for(const k in u) killDefOnWall(G,w,k,u[k],'Ballesta'); }
        if (tot(W.iu)>0){ const u=yield* pickUnits(G,'D',`Ballesta: elige el invasor que muere en la muralla ${w}`,{...W.iu},{exact:1,str:INV_STR}); for(const k in u) killInvAt(G,w,k,u[k],'Ballesta'); }
      } else {
        if (wallComps(G,w)>0){ if (W.woodc>0) W.woodc--; else W.stone--; G.comps++; log(G,`Se destruye 1 componente de la muralla ${w} (quedan ${wallComps(G,w)}).`,'bad'); markDestroyed(G,w); }
        else if (W.cauldrons.length){ let c=W.cauldrons[0]; const kinds=[...new Set(W.cauldrons)];
          if (kinds.length>1){ const rr=yield* ask(G,{player:'I',type:'chooseCauldron',wall:w,opts:kinds,validate:r=>r&&kinds.includes(r.c)?null:'Elige caldero.'}); c=rr.c; }
          W.cauldrons.splice(W.cauldrons.indexOf(c),1); log(G,`Se destruye el Caldero ${CAULDRON_NAME[c]} de la muralla ${w}.`,'bad'); }
        else { const ts=WALLS[w].towers.filter(t=>G.towers[t].mach);
          if (ts.length){ let t=ts[0]; if (ts.length>1){ const rr=yield* ask(G,{player:'I',type:'chooseTower',opts:ts,validate:r=>r&&ts.includes(r.tower)?null:'Elige torre.'}); t=rr.tower; }
            log(G,`Se destruye ${DACTIONS[G.towers[t].mach].name} de la torre ${t.slice(1)}.`,'bad'); G.towers[t].mach=null; } }
      }
      if (blood && tot(W.du)>0){ const u=yield* pickUnits(G,'I',`Piedras de sangre: elige otro defensor que muere en ${w}`,{...W.du},{exact:1,str:DEF_STR}); for(const k in u) killDefOnWall(G,w,k,u[k],'Piedras de sangre'); }
    }
    shuffle(G,m.deck);
    yield* placeSpecters(G);
  }
  yield* checkObjectives(G,'ranged');
  if (G.objs.some(o=>o.id==='artilleros'&&o.state==='armed')){ for (const id in G.machines){ const m=G.machines[id]; if (m.deck){ const i=m.deck.indexOf('M'); if (i>=0){ m.deck.splice(i,1); G.hitSup.M++; shuffle(G,m.deck); } } } log(G,'Artilleros experimentados: cada máquina retira 1 carta de fallo.','bad'); completeObj(G,'artilleros'); }
  // Ranged 3: marksmen
  if (G.fx.archersBanned) log(G,'Los Arqueros ya no pueden disparar (¡Lanzad las flechas!).','');
  else { yield* volleyFlow(G); if (G.fx.flechas){ log(G,'¡Lanzad las flechas!: segunda descarga.','def'); yield* volleyFlow(G); } }
  // ---- Melee ----
  G.astage='preMelee'; yield* planWindow(G,'preMelee'); G.astage='melee';
  const fight = WALL_IDS.filter(w=>tot(G.walls[w].iu)>0 && G.glare!==w);
  if (G.glare && tot(G.walls[G.glare].iu)>0) log(G,`Resplandor sobrenatural: no hay asalto en la muralla ${G.glare}.`,'good');
  for (const w of fight){ const W=G.walls[w];
    if (W.equip.includes('poison') && W.du.M>0){ killDefOnWall(G,w,'M',1,'Veneno'); }
  }
  yield* placeSpecters(G);
  // cauldrons
  for (const w of fight){ const W=G.walls[w]; if (!W.cauldrons.length) continue;
    if (siegeAt(G,w)){ log(G,`La Torre de asedio protege la muralla ${w} de los calderos.`,''); continue; }
    for (const c of W.cauldrons){ if (c==='G') killInvAt(G,w,'G',W.iu.G,'Caldero'); else killInvAt(G,w,c,1,'Caldero'); }
  }
  // poles
  { const poles=TOWER_IDS.filter(t=>G.towers[t].mach==='pole' && TOWERS[t].walls.some(w=>fight.includes(w)&&tot(G.walls[w].iu)>0));
    G.poleOrder = yield* chooseOrder(G,'D','pole',poles,Object.fromEntries(poles.map(t=>[t,'Lanza torre '+t.slice(1)]))); }
  for (const t of G.poleOrder){ if (G.towers[t].mach!=='pole') continue;
    const opts=TOWERS[t].walls.filter(w=>fight.includes(w)&&tot(G.walls[w].iu)>0); if(!opts.length) continue;
    const r=yield* ask(G,{player:'D',type:'poleTarget',tower:t,opts,validate:r=>(r&&(r.target===null||opts.includes(r.target)))?null:'x'});
    if (!r.target) continue;
    const card=drawDHit(G); G.lastCard={kind:'d',card,who:'Lanza torre '+t.slice(1),pole:true};
    { const u=G.walls[r.target].iu; const k=['G','O','T'].find(x=>card.pole.includes(x) && u[x]>0);
      if (k) killInvAt(G,r.target,k,1,'Lanza'); else log(G,`La Lanza de la torre ${t.slice(1)} no alcanza a nadie (${card.pole.length?'la carta indica '+card.pole.map(x=>INV_NAME[x]).join('/'):'fallo'}).`,''); }
  }
  reshuffleDHit(G);
  // orders
  const fury={}; const executed={};
  for (const w of WALL_IDS){ const W=G.walls[w]; if (!W.order) continue; const o=W.order;
    if (!o.up) log(G,`Se revela la Orden de la muralla ${w}: ${ORDER_NAMES[o.type]}.`,'inv');
    o.up=true;
    if (fight.includes(w) && tot(W.iu)===0){ log(G,`Todos los invasores de ${w} han caído: la Orden ${ORDER_NAMES[o.type]} se retira del juego.`,'good'); G.orders.removed.push(o.type); W.order=null; } }
  { const ow=WALL_IDS.filter(w=>G.walls[w].order && fight.includes(w) && G.walls[w].order.type!=='bluff');
    G.ordOrder = yield* chooseOrder(G,'I','order',ow,Object.fromEntries(ow.map(w=>[w,`${ORDER_NAMES[G.walls[w].order.type]} (muralla ${w})`]))); }
  for (const w of G.ordOrder){ const W=G.walls[w]; if (!W.order) continue; const o=W.order;
    if (tot(W.iu)===0) continue;
    if (o.type==='fury' && W.iu.G>0){ fury[w]=true; executed.fury=true; log(G,`¡Furia Goblin en ${w}! Cada Goblin tiene Fuerza 3.`,'bad'); }
    if (o.type==='det' && W.iu.O>0){
      const r=yield* ask(G,{player:'I',type:'detonate',wall:w,max:W.iu.O,validate:r=>(r&&r.n>=1&&r.n<=W.iu.O)?null:'Detona entre 1 y '+W.iu.O+'.'});
      W.iu.O-=r.n; G.dead.O+=r.n; executed.det=true; let d=0; for(let i=0;i<r.n;i++){ if (wallComps(G,w)>0){ if(W.woodc) W.woodc--; else W.stone--; G.comps++; d++; } }
      log(G,`¡Detonación Orca en ${w}! ${r.n} Orcos estallan y destruyen ${d} componente(s).`,'bad'); markDestroyed(G,w); }
    if (o.type==='call' && W.iu.T>0){
      const opts=[]; for (const l of [...AREA_IDS]) { if (AREAS[l].side!==WALLS[w].side || !G.areas[l].u.T) continue;
        if (AREAS[l].kind==='R' && nextSteps(l).includes(w) && roomAt(G,w)>0) opts.push(l);
        if (AREAS[l].kind==='F' && nextSteps(l).some(r=>nextSteps(r).includes(w) && roomAt(G,r)>0)) opts.push(l);
        if (AREAS[l].kind==='R' && nextSteps(l).some(r=>AREAS[r]&&nextSteps(r).includes(w)&&roomAt(G,r)>0)) opts.push(l); }
      if (opts.length){ const r=yield* ask(G,{player:'I',type:'callTroll',wall:w,opts,validate:r=>(r&&opts.includes(r.from))?null:'Si es posible, al menos una unidad debe cumplir la Orden: elige el Trol que avanza.'});
        if (r.from){ const from=r.from; const to = nextSteps(from).includes(w)? w : nextSteps(from).find(x=>AREAS[x]&&nextSteps(x).includes(w)&&roomAt(G,x)>0);
          G.areas[from].u.T--; executed.call=true; const P=G.paths[pathBetween(from,to).id]; let dead=false;
          if (P.trap && P.trap.type==='T'){ dead=true; G.dead.T++; P.trap.rev=true; log(G,'¡El Trol llamado cae en una trampa!','good'); }
          if (!dead){ locInvUnits(G,to).T++; log(G,`Llamada de los Trols: un Trol avanza de ${LOCNAME(from)} a ${LOCNAME(to)}.`,'bad'); } } }
    }
  }
  let noLoss=false;
  if (objPending(G,'golpe') && executed.fury && executed.det && executed.call){ noLoss=true; completeObj(G,'golpe'); }
  yield* checkObjectives(G,'orders');
  // strength
  for (const w of fight){ const W=G.walls[w]; if (tot(W.iu)===0) continue;
    const I=invMeleeStr(G,w,fury[w]), D=defMeleeStr(G,w);
    G.closest=G.closest||{}; G.closest[w]=Math.max(G.closest[w]||0, D>0? I/D : (I>0?1:0));  // estadística para el aprendizaje de la IA
    const detail=`Invasor ${I} vs Defensor ${D}`;
    if (I>D){
      const adv=I-D, du=defStr(W.du);
      if (adv>du){ log(G,`Muralla ${w}: ${detail}. Ventaja ${adv} > fuerza de los defensores (${du}). ¡LA FORTALEZA HA CAÍDO!`,'win'); G.winner='I'; G.breach=w; return; }
      log(G,`Muralla ${w}: ${detail}. El Invasor gana con ventaja ${adv}.`,'bad');
      const u=yield* pickUnits(G,'I',`Muralla ${w}: el Defensor pierde fuerza ${adv}. Elige las bajas`,{...W.du},{adv,str:DEF_STR,best:lossOptions(W.du,DEF_STR,adv).best});
      for (const k in u) if(u[k]) killDefOnWall(G,w,k,u[k],'cuerpo a cuerpo');
      if (fury[w]){ killInvAt(G,w,'G',W.iu.G,'fin de la Furia'); }
    } else if (D>I){
      const adv=D-I;
      if (fury[w]){ killInvAt(G,w,'G',W.iu.G,'Furia: antes de las bajas'); }
      log(G,`Muralla ${w}: ${detail}. El Defensor gana con ventaja ${adv}.`,'good');
      if (noLoss) log(G,'Golpe preciso: las unidades invasoras no mueren en esta resolución.','bad');
      else if (tot(W.iu)>0){ const u=yield* pickUnits(G,'D',`Muralla ${w}: el Invasor pierde fuerza ${adv}. Elige las bajas`,{...W.iu},{adv,str:INV_STR,best:lossOptions(W.iu,INV_STR,adv).best});
        for (const k in u) if(u[k]) killInvAt(G,w,k,u[k],'cuerpo a cuerpo'); }
    } else { log(G,`Muralla ${w}: ${detail}. Empate, sin bajas.`,''); if (fury[w]) killInvAt(G,w,'G',W.iu.G,'fin de la Furia'); }
    if (G.fx.agaria===w && (G.killedAt[w]||0)>0 && tot(W.iu)>0){
      // Carta: «Mata un número de unidades invasoras igual a 3x la fuerza total de tus unidades muertas allí» (número de unidades, no de Fuerza)
      const V=3*G.killedAt[w]; const N=Math.min(V,tot(W.iu)); log(G,`¡Esto es Agaria! Los defensores caídos en ${w} (fuerza ${G.killedAt[w]}) se cobran ${V} unidades invasoras.`,'good');
      if (N>=tot(W.iu)){ for (const k of ['G','O','T']) if (W.iu[k]) killInvAt(G,w,k,W.iu[k],'¡Esto es Agaria!'); }
      else { const u=yield* pickUnits(G,'D',`¡Esto es Agaria!: elige ${N} unidades invasoras de la muralla ${w}`,{...W.iu},{exact:N,str:INV_STR});
        for (const k in u) if (u[k]) killInvAt(G,w,k,u[k],'¡Esto es Agaria!'); } }
    yield* placeSpecters(G);
  }
  // cleanup orders
  for (const w of WALL_IDS){ const o=G.walls[w].order; if (o){ G.orders.pool.push(o.type); G.walls[w].order=null; } }
  G.malf=null; G.astage=null;
  if (G.fx.disparad){ for (const t of TOWER_IDS) if (G.towers[t].mach==='cannon') G.towers[t].mach=null; log(G,'¡Disparad todo!: se descartan todas las fichas de Cañón.','def'); }
}
function volleySources(G){
  const s=[];
  for (const w of WALL_IDS){ const W=G.walls[w]; if (W.du.M>0 && tot(W.iu)===0) s.push({id:w, n:W.du.M, side:WALLS[w].side, opts:WALLS[w].ramparts.slice()}); }
  for (const t of TOWER_IDS){ if (G.towers[t].m>0) s.push({id:t, n:G.towers[t].m, side:TOWERS[t].side, opts:TOWERS[t].opp.slice()}); }
  for (const x of s){ if (G.blessing===x.side) x.opts = RAMPART_IDS.filter(r=>AREAS[r].side===x.side); x.opts = x.opts.filter(r=>tot(G.areas[r].u)>0); }
  return s.filter(x=>x.opts.length);
}
function volAlloc(x,a){ if (!a) return []; if (typeof a==='string') return [[a,x.n]]; return Object.entries(a); }
function* volleyFlow(G){
  const src=volleySources(G); if (!src.length) return;
  const r=yield* ask(G,{player:'D',type:'volley',sources:src,validate:r=>{
    if(!r||!r.assign) return 'x';
    for (const x of src){ const a=r.assign[x.id]; if (!a) continue;
      if (typeof a==='string'){ if (!x.opts.includes(a)) return 'Objetivo no válido.'; continue; }
      // reparto por Arquero: cada Arquero que dispara suma +1 en su Trinchera
      let n=0; for (const [rp,k] of Object.entries(a)){ if (!(k>=0)||k!==Math.floor(k)) return 'x'; if (k && !x.opts.includes(rp)) return 'Objetivo no válido.'; n+=k; }
      if (n>x.n) return `En ${LOCNAME(x.id)} solo hay ${x.n} Arquero(s).`; }
    if (G.blessing){ const ts=new Set(); for (const x of src.filter(x=>x.side===G.blessing)) for (const [rp,k] of volAlloc(x,r.assign[x.id])) if (k) ts.add(rp);
      if (ts.size>1) return 'Con la Bendición, los Arqueros de ese lado disparan juntos a una única Trinchera.';
      if (ts.size===1){ for (const x of src.filter(x=>x.side===G.blessing)){ const n=volAlloc(x,r.assign[x.id]).reduce((a,[,k])=>a+k,0); if (n!==x.n) return 'Con la Bendición disparan todos los Arqueros de ese lado que no están en cuerpo a cuerpo.'; } } }
    return null; }});
  const vol={}; for (const x of src) for (const [rp,k] of volAlloc(x,r.assign[x.id])) if (k) vol[rp]=(vol[rp]||0)+k;
  for (const [rp,V] of Object.entries(vol)){
    if (G.areas[rp].mach.some(id=>G.machines[id].type==='mantelet')){ log(G,`Descarga de ${V} Arqueros contra ${LOCNAME(rp)}: el Cobertura la detiene.`,''); continue; }
    if (!Object.keys(G.areas[rp].u).some(k=>G.areas[rp].u[k]>0 && INV_STR[k]<=V)) { log(G,`Descarga de ${V} Arqueros contra ${LOCNAME(rp)}: sin efecto.`,''); continue; }
    log(G,`Descarga de ${V} Arquero(es) contra ${LOCNAME(rp)}.`,'def');
    const u=yield* pickUnits(G,'D',`Descarga (fuerza ${V}) contra ${LOCNAME(rp)}: elige las bajas`,{...G.areas[rp].u},{max:V,str:INV_STR,must:true});
    for (const k in u) if (u[k]) killInvAt(G,rp,k,u[k],'Arqueros');
  }
}
function* placeSpecters(G){
  while (G.specterQueue && G.specterQueue.length){
    const q=G.specterQueue.shift();
    for (let i=0;i<q.n;i++){
      if (!(G.pouch[q.t]>0)) break; // «killed and removed from the game»: las bajas invasoras no vuelven; el cubo sale de la bolsa (como los Merodeadores)
      const opts=['WF','EF'].filter(f=>tot(G.areas[f].u)<10); if(!opts.length) break;
      let f=opts[0]; if (opts.length>1){ const r=yield* ask(G,{player:'I',type:'chooseArea',title:`Espectro: ¿a qué Asentamiento va el nuevo ${INV_NAME[q.t]}?`,opts,validate:r=>r&&opts.includes(r.area)?null:'x'}); f=r.area; }
      G.pouch[q.t]--; G.areas[f].u[q.t]++; log(G,`Un espectro se une al Invasor como ${INV_NAME[q.t]} en ${LOCNAME(f)}.`,'bad');
    }
  }
}

// ---------- end of turn ----------
function* endTurn(G){
  G.step='end';
  const h=tot(G.hospital);
  if (h>0 && G.fx.noHospital){ for (const k of ['M','S','V']) (G.dgone=G.dgone||D0())[k]+=G.hospital[k]; log(G,`El Hospital no está disponible: ${fmtD(G.hospital)} salen del juego (FAQ).`,'bad'); G.hospital=D0(); }
  else if (h>0){
    let back=G.hospital;
    if (h>2){ const r=yield* ask(G,{player:'D',type:'hospital',pool:{...G.hospital},validate:r=>{ if(!r||!r.units) return 'x'; const u=r.units; if(tot(u)!==2) return 'Elige 2 unidades.'; for(const k in u) if(u[k]>G.hospital[k]) return 'x'; return null; }}); back=r.units; }
    const b={...D0(),...back};
    for (const k of ['M','S','V']){ G.courtyard[k]+=b[k]; G.dsup[k]+=G.hospital[k]-b[k]; }
    log(G,`Hospital: ${fmtD(b)} se recuperan y vuelven al Patio${h>2?'; el resto no sobrevive':''}.`,'def');
    G.hospital=D0();
  }
  G.rituals=[]; G.glare=null; G.blessing=null;
  if (G.fx.sudor){ const h=G.fx.sudor.hero; for (const w of WALL_IDS) G.walls[w].heroes=G.walls[w].heroes.filter(x=>x!==h); G.heroCourt=G.heroCourt.filter(x=>x!==h); G.heroGone[h]=true; log(G,`${HEROES[h].name} se retira del juego (Sangre y sudor).`,'def'); }
  if (G.fx.flechas) G.fxNextArchers=true;
  const keepArchers=G.fx.archersBanned||G.fxNextArchers;
  G.fx={archersBanned:keepArchers};
  for (const b in G.blockNext) G.blockedB[b]=true; G.blockNext={};
  for (const k of Object.keys(G.done)) { delete G.done[k]; G.progress[k]=0; }
  G.heroUsed={officer:false,warrior:false}; G.orderUsed={};
  G.woodPool += G.woodSpent; G.woodSpent=0; G.used={};
  for (const id in G.machines) G.machines[id].stopped=false;
  G.turn++; G.hgBonus=2;
  if (G.turn<=7) log(G,`=== Turno ${G.turn} ===`,'turn');
}

// ---------- objectives ----------
function completeObj(G,id){ const o=G.objs.find(x=>x.id===id); if(!o||o.state==='done'||o.state==='active') return; o.state = OBJECTIVES[id].stay?'active':'done'; log(G,`¡Objetivo cumplido: ${OBJECTIVES[id].name}! ${OBJECTIVES[id].reward}`,'bad'); }
// FAQ: «Para destruir una sección de muro hay que retirar todas sus piezas. Los calderos no cuentan. Si el Defensor reconstruye una pieza, la sección sigue contando.»
function markDestroyed(G,w){ if (wallComps(G,w)===0) G.destroyedW[w]=true; }
function wallsDestroyed(G){ return WALL_IDS.filter(w=>G.destroyedW[w]).length; }
function wallFull(G,w){ return tot(G.walls[w].iu)>=wallInvCap(G,w); }
function* checkObjectives(G,when){
  for (const o of G.objs){ if (o.state!=='open') continue; const id=o.id;
    switch(id){
      case 'artilleros': if (wallsDestroyed(G)>=2){ o.state='armed'; log(G,'Artilleros experimentados: objetivo logrado; se aplicará tras el próximo combate a distancia.','bad'); } break;
      case 'piedra': if (wallsDestroyed(G)>=2) completeObj(G,id); break;
      case 'asalto': if (when==='start' && WALL_IDS.some(w=>wallFull(G,w) && WALLS[w].adj.some(x=>wallFull(G,x)))){ completeObj(G,id); log(G,'Asalto planificado: mueve hasta 2 unidades desde cada Asentamiento.','inv'); yield* doManeuver(G,2,2); } break;
      case 'horda': if ([...AREA_IDS].every(a=>G.areas[a].u.O>0)){ completeObj(G,id); for (const a of AREA_IDS){ if (tot(G.areas[a].u)<AREAS[a].cap){ const g=drawInv(G,1); for(const k in g) G.areas[a].u[k]+=g[k]; } } } break;
      case 'trolls': if (WALL_IDS.some(w=>G.walls[w].iu.T>=4)){ completeObj(G,id);
          for (let i=0;i<2;i++){ const opts=RAMPART_IDS.filter(r=>G.areas[r].u.G>0); if (!opts.length||!G.pouch.T) break;
            let a=opts[0]; if (opts.length>1){ const rr=yield* ask(G,{player:'I',type:'chooseArea',title:`El momento de los Trolls: ¿en qué Trinchera cambias un Goblin por un Trol? (${i+1}/2)`,opts,validate:r=>r&&opts.includes(r.area)?null:'x'}); a=rr.area; }
            G.areas[a].u.G--; G.pouch.G++; G.areas[a].u.T++; G.pouch.T--; log(G,`Un Goblin de ${LOCNAME(a)} se convierte en Trol.`,'bad'); } } break;
      case 'epico': if (WALL_IDS.filter(w=>tot(G.walls[w].iu)>0).length>=6){ completeObj(G,id); for (const f of ['WF','EF']){ const n=Math.min(3,AREAS[f].cap-tot(G.areas[f].u)); const g=drawInv(G,n); for(const k in g) G.areas[f].u[k]+=g[k]; } } break;
      case 'orco': if (WALL_IDS.filter(w=>wallFull(G,w) && G.walls[w].iu.O===tot(G.walls[w].iu)).length>=2){ completeObj(G,id); const g=drawInv(G,3); for(const k in g) G.isup[k]+=g[k]; } break;
      case 'brujos': if (Object.keys(G.ritualsDone).length>=3){ completeObj(G,id); for (const k of PHASE_CARDS[5]) if (!G.line.includes(k)){ const i=G.line.indexOf('maneuver'); G.line.splice(i,0,k); const j=G.csup.indexOf(k); if (j>=0) G.csup.splice(j,1); } } break;
      case 'sangre': if (G.goblinsRitual>=5) completeObj(G,id); break;
    }
  }
}
// ---------- defense plans ----------
function planInHand(G,id){ return G.plans.find(p=>p.id===id && !p.used); }
function validatePlan(G,r){
  const P=PLANS[r.id]; if (!P || !planInHand(G,r.id)) return 'No tienes ese Plan de Defensa.';
  switch(r.id){
    case 'marmol': if (!WALLS[r.target]) return 'Elige una muralla.'; if (wallComps(G,r.target)>=2) return 'Esa muralla ya tiene 2 piezas o más.'; if (!G.comps) return 'No quedan piezas de muralla.'; return null;
    case 'agaria': return WALLS[r.target]?null:'Elige una muralla.';
    case 'sudor': { const w=r.target; if (!WALLS[w]||!G.walls[w].heroes.length) return 'Elige una muralla con un Héroe.'; return null; }
    case 'farlorn': { const u=r.units||{}; if (!['WF','EF'].includes(r.target)) return 'Elige un Asentamiento.'; let n=0; for (const k of ['M','S','V']){ if ((u[k]||0)>G.courtyard[k]) return 'Unidades no disponibles en el Patio.'; n+=u[k]||0; } if (!n) return 'Elige unidades del Patio.'; return null; }
    case 'flechas': case 'disparad': if (G.step==='assault' && G.astage!=='preRanged') return 'Juégalo antes del combate a distancia.'; return null;
  }
  return null;
}
function playablePlans(G){ return G.plans.filter(p=>!p.used).map(p=>p.id); }
const STAGE_PLANS={preRanged:['flechas','disparad'], preMelee:['agaria','sudor','marmol','farlorn']};
function* planWindow(G,stage){
  // Defense Plans may be used at any time: offer a window at each Assault stage where a plan in hand can still matter
  while (playablePlans(G).some(id=>STAGE_PLANS[stage].includes(id))){
    const r=yield* ask(G,{player:'D',type:'planWindow',stage,validate:r=>{ if(!r) return 'x'; if(r.kind==='pass') return null; if(r.kind!=='plan') return 'x'; return validatePlan(G,r); }});
    if (r.kind==='pass') return;
    yield* playPlan(G,r);
  }
}
function* playPlan(G,r){
  const p=planInHand(G,r.id); p.used=true; const P=PLANS[r.id];
  log(G,`El Defensor juega el Plan de Defensa «${P.name}».`,'def');
  switch(r.id){
    case 'marmol': { const W=G.walls[r.target]; let n=0; while (wallComps(G,r.target)<2 && G.comps>0){ W.woodc++; G.comps--; n++; } log(G,`+${n} pieza(s) en la muralla ${r.target}. La Catedral quedará cerrada desde el próximo turno.`,'def'); G.blockNext.cathedral=true; break; }
    case 'muebles': G.hgW+=3; G.blockNext.workshop=true; log(G,'+3 relojes para el Taller. El Taller quedará cerrado desde el próximo turno.','def'); break;
    case 'agaria': G.fx.agaria=r.target; G.fx.noHospital=true; log(G,`¡Esto es Agaria! en la muralla ${r.target}. El Hospital no funciona este turno.`,'def'); break;
    case 'farlorn': { const u={M:0,S:0,V:0,...r.units}; let V=0; for (const k in u){ G.courtyard[k]-=u[k]; (G.dgone=G.dgone||D0())[k]+=u[k]; V+=u[k]*DEF_STR[k]; }
      log(G,`${fmtD(u)} del Patio se sacrifican (fuerza ${V}).`,'def');
      if (tot(G.areas[r.target].u)>0){ const k2=yield* pickUnits(G,'D',`La esperanza de Farlorn: elige invasores de ${LOCNAME(r.target)} (fuerza hasta ${V})`,{...G.areas[r.target].u},{max:V,str:INV_STR,must:true}); for (const k in k2) if (k2[k]) killInvAt(G,r.target,k,k2[k],'La esperanza de Farlorn'); }
      break; }
    case 'prisioneros': { for (const k of ['V','S']) if (G.dsup[k]>0){ G.dsup[k]--; G.courtyard[k]++; } for (const o of Object.keys(HERO_ORDERS)) G.ordersRemoved[o]=true; log(G,'Un Veterano y un Soldado llegan al Patio. Se retiran todas las Órdenes de Héroe.','def'); break; }
    case 'flechas': G.fx.flechas=true; break;
    case 'disparad': G.fx.disparad=true; break;
    case 'sudor': { const h=G.walls[r.target].heroes[0]; G.fx.sudor={wall:r.target, hero:h}; log(G,`${HEROES[h].name}: +2 de Fuerza en la muralla ${r.target} este turno; después se retira.`,'def'); break; }
    case 'negociaciones': { G.hg+=2; const opts=Object.keys(HERO_ORDERS).filter(o=>!G.ordersRemoved[o]);
      if (opts.length){ const rr=yield* ask(G,{player:'I',type:'removeHeroOrder',opts,validate:x=>x&&opts.includes(x.order)?null:'Elige una Orden de Héroe.'}); G.ordersRemoved[rr.order]=true; log(G,`El Invasor retira la Orden de Héroe «${HERO_ORDERS[rr.order].name}».`,'inv'); } break; }
    case 'reasignaciones': { let n=0; const acts=(r.actions&&r.actions.length)? r.actions : Object.keys(G.progress); for (const k of acts){ if (G.done[k] && !DACTIONS[k].repeat) continue; const v=G.progress[k]||0; if (v>0){ n+=v; G.progress[k]=0; } } G.hg+=n; G.hgMalus++; log(G,`Recupera ${n} reloj(es). Recibirá 1 reloj menos al comienzo de cada turno.`,'def'); break; }
  }
}

// ---------- driver ----------
function Game(seed){ this.seed=seed; this.G=newGame(seed); this.gen=gameFlow(this.G); this.responses=[]; this.rnd=[]; this.reseeds=[]; const s=this.gen.next(); this.prompt=s.value; }
Game.prototype.respond=function(r){
  // Tras el fin de la partida no se admite nada: ni cambia el estado, ni se guarda la respuesta, ni se pierde el aviso de fin
  if (this.prompt && this.prompt.type==='over') return 'La partida ha terminado.';
  const G=this.G; const before=G.lastError;
  // Entrada no válida (cantidades no enteras, NaN, claves de prototipo): se rechaza sin tocar el estado
  const CNT=new Set(['n','pay','G','O','T','M','S','V','siege']), UK=new Set(['G','O','T','M','S','V','siege']);
  const bad=(o,d,pk)=>{ if (typeof o==='number') return !Number.isInteger(o); if (typeof o==='string') return (o in Object.prototype)||o.length>40; if (o&&typeof o==='object'){ if (d>6) return true; for (const k of Object.keys(o)) if (k==='__proto__'||k==='constructor'||k==='prototype'||(CNT.has(k)&&pk!=='assign'&&o[k]&&typeof o[k]==='object')||bad(o[k],d+1,k)) return true;
    if (o.units&&typeof o.units==='object'&&!Array.isArray(o.units)&&Object.keys(o.units).some(k=>!UK.has(k)||typeof o.units[k]!=='number'||o.units[k]<0)) return true;
    for (const k of ['n','pay']) if (k in o&&o[k]!==undefined&&(typeof o[k]!=='number'||o[k]<0)) return true; } return false; };
  if (bad(r,0)){ G.lastError='Respuesta no válida.'; return G.lastError; }
  if (r!==undefined) r=JSON.parse(JSON.stringify(r));   // copia propia: el generador conserva la respuesta entre prompts; si el llamador la reutiliza o la modifica no debe afectar a la partida
  let s; const rs0=G.rs;
  try { s=this.gen.next(r); }
  catch(e){ // un generador que lanza queda muerto: se reconstruye la partida desde las respuestas válidas y se rechaza la entrada
    const g=Game.replay(this.seed,this.responses,this.reseeds);
    this.G=g.G; this.gen=g.gen; this.prompt=g.prompt; this.G.lastError='Respuesta no válida.'; return this.G.lastError; }
  this.prompt=s.value;
  if (!G.lastError){ this.responses.push(r===undefined?r:JSON.parse(JSON.stringify(r))); this.rnd.push(G.rs!==rs0); }
  return G.lastError;
};
// reseeds: [{n,salt}] — tras n respuestas se renueva el estado del generador aleatorio (deshacer): el azar posterior ya no se repite igual
Game.replay=function(seed,responses,reseeds){ const g=new Game(seed); g.reseeds=(reseeds||[]).map(x=>({n:x.n,salt:x.salt}));
  const ap=n=>{ for (const x of g.reseeds) if (x.n===n) g.G.rs=(g.G.rs^x.salt)|0; };
  for (let i=0;i<responses.length;i++){ ap(i); g.respond(responses[i]); } ap(responses.length); return g; };
Game.prototype.undoTo=function(n,salt){ const rs=this.reseeds.filter(x=>x.n<=n); rs.push({n,salt:salt|0}); return Game.replay(this.seed,this.responses.slice(0,n),rs); };

if (typeof module!=='undefined') module.exports = { bonusPending, defenderValidate, markDestroyed, wallsDestroyed, BUILD_HOLD, Game, newGame, PRESET_CARDS, lineOrderErr, sortedMid, gameFlow, lossOptions, wallInvCap, wallDefCap, wallComps, invMeleeStr, defMeleeStr, cardCostOptions, cardTargets, dTargets, dcost, investable, connected, legalDefMove, legalHeroMove, heroLoc, spotHas, spotRoom, moveSources, moveDests, movableAt, roomAt, volleySources, volAlloc, machineTargets, towerDefaultTargets, validateMove, validateOrders, defenderValidate, anySpendPossible, isTrap, tot, invStr, defStr, U0, D0, locInvUnits, siegeAt, fmtI, fmtD, LOCNAME, ORDER_NAMES, MSTEPS, moveCost, ritualAt, towerMachCount, bayBonus, heroStr };

