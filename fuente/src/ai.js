// ===== Heuristic AI for both sides =====
if (typeof module!=='undefined') { Object.assign(globalThis, require('./data.js'), require('./engine.js')); }

const AI = {};
// ===== Pesos de la IA (aprendidos por autojuego; se adaptan al jugador) =====
// Cada decisión opcional de la IA sale de estos pesos: ninguna regla fija decide por ella.
const AIW_BASE = {
  I:{ near:1.0, fg:0.4, def:1.6, cap:1.2, siege:4, opp:1.0,
      payT:3.2, payO:2.2, payG:0.9, payN:0.4, minSup:6, minorSup:4, minorRamp:5, resG:4, swapTurn:2,
      furyG:2, furyV:2, detV:1.2, callV:1.5, classTurn:3, bDef:2, bInv:1, cComp:0.5, mInv:3, mFocus:0.1,
      waitMargin:3, commitMargin:1, s2room:0.5, s2focus:0.3, s2R6:1, share:0.6, preset:-1, trainerFull:9,
      ordFury:1, ordDet:2, ordCall:3, mOrd:1, twCannon:3, twPole:2, twBay:1, cdT:3, cdO:2, cdG:1, detFrac:1, callNear:1, specFew:1,
      o_epico:10, o_horda:9, o_trolls:8, o_sangre:7, o_brujos:6, o_piedra:5, o_artilleros:4, o_orco:3, o_asalto:2, o_golpe:1,
      // --- decisiones opcionales aprendidas (antes eran reglas fijas) ---
      tMove:0.5, tCard:0.4, tTgt:0.3,                       // temperaturas: cuánto se desvía de su mejor opción (nunca juega siempre igual)
      mvMarg:1.0, mvLoss:0.4, mvSupp:0.8, mvEmpty:0.5, mvLast:2, mvSiege:1.5, mvAll:0.5, mvFwd:0.3, mvStop:1.2, mvProbe:0.6,
      mvT:1.0, mvO:0.8, mvG:0.6, mvWeak:0.5, mvPartial:0.4, sapVal:2, sideFocus:1, shareW:1,
      mjVal:3, mjSup:1, mnVal:2.5, mnLast:2, mnNone:1.5,
      useBase:0.5, resN:1, resGv:1, resOv:0.6,
      hr_h1:3, hr_h2:2, hr_h3:1, pw_h1:3, pw_h2:2, pw_h3:1, bsVal:1,
      sw_in_trainer:2, sw_in_quartermaster:2, sw_in_artilleryman:1.5, sw_in_specter:1, sw_in_gale:0.8, sw_in_demon:0.8, sw_in_possession:0.6, sw_in_bloodstones:0.8,
      sw_keep_bridge:1, sw_keep_poison:1, sw_keep_sap:1, sw_keep_mantelet:1, sw_keep_banner:2.5, sw_keep_ladder:2.5, sw_keep_ballista:3, sw_keep_catapult:3, sw_keep_trebuchet:3, sw_keep_siegetower:3,
      sw_keep_artilleryman:2.5, sw_keep_quartermaster:2.5, sw_keep_trenchmaster:2, sw_keep_saboteur:2, sw_keep_trainer:2.5,
      b_forge:3, b_workshop:2, b_cathedral:1.5, b_barracks:1, b_scouts:1.5, b_guards:1, sabAgain:0.5,
      kV:3, kS:2, kM:1, kT:3, kO:2, kG:1, killStr:1 },
  D:{ order:2, arriveCap:2.6, arrive:0.75, needE:1, needL:2, opp:1.0, oppPath:1.0,
      skipNeed:-2, moveGain:2.2, moveEarly:0.2, moveUrg:1, barr:0.3, swap:2.0, swapB:0.5, towerBase:1.1, towerLoad:0.08,
      heroOrd:5, heroMove:0.8, wall:2.0, cannon:3.6, pole:2.2, poleNeed:0.3, bay:1.2, cT:3.2, cG:2.0, cO:2.2,
      trap:2.4, trap2:2.0, dladder:2.4, trainMS:1.5, trainSV:2.3, sharp:1.6, sharpStr:0.5, mixup:3.0, glare:3.0, glareEarly:0.7,
      blessM:4, bless:1.0, blessK:0.1, malf:2.5, findsab:2.5, spy:0.8, generic:0.05, genericHave:0.1, progress:0.15, cannonR:2,
      hospV:3, hospS:2, hospM:1, fireLoad:1,
      // --- decisiones opcionales aprendidas (antes eran reglas fijas) ---
      tDef:0.5, tTgt:0.3,
      retreat:0.3, retreatSur:0.5, reserve:0.4, heroKeep:0.5, posture:0.3, bait:0.2,
      cTrench:1, volMant:1, poleStr:1, sabNeed:1,
      kV:3, kS:2, kM:1, kT:3, kO:2, kG:1, killStr:1,
      t_negociaciones:2, t_prisioneros:4, t_reasignaciones:6, t_marmol:5, t_muebles:5, t_flechas:6, t_disparad:6, n_agaria:1, n_sudor:2,
      p_negociaciones:10, p_prisioneros:9, p_agaria:8, p_reasignaciones:7, p_marmol:6, p_flechas:5, p_muebles:4, p_disparad:3, p_sudor:2, p_farlorn:1 },
};
let AIW = (()=>{ const L=(typeof AIW_LEARNED!=='undefined')?AIW_LEARNED:{}; return {I:{...AIW_BASE.I,...(L.I||{})}, D:{...AIW_BASE.D,...(L.D||{})}}; })();
let W = AIW.I;                       // pesos del bando que decide ahora
// Modelo del rival humano: frecuencias aprendidas de sus partidas (ataques por muralla, caminos usados, refuerzos)
let OPP = { att:{}, path:{}, reinf:{}, games:0 };
function oppAtt(w){ const t=Object.values(OPP.att).reduce((a,b)=>a+b,0); return t? (OPP.att[w]||0)/t*WALL_IDS.length : 0; }
function oppPath(id){ const t=Object.values(OPP.path).reduce((a,b)=>a+b,0); return t? (OPP.path[id]||0)/t*PATHS.length : 0; }
function oppWeak(w){ const t=Object.values(OPP.reinf).reduce((a,b)=>a+b,0); return t? 1-(OPP.reinf[w]||0)/t*WALL_IDS.length : 0; }
function best(arr, f){ let b=null, bv=-Infinity; for (const x of arr){ const v=f(x); if (v>bv){ bv=v; b=x; } } return b; }
// Elección estocástica (softmax) con temperatura aprendida: las decisiones opcionales no son siempre la misma
function softBest(arr, f, t){ if (!arr.length) return null; const T=Math.max(0.1, t||0); if (arr.length===1) return arr[0];
  const vs=arr.map(f); const m=Math.max(...vs); const ws=vs.map(v=>Math.exp((v-m)/T)); let r=Math.random()*ws.reduce((a,b)=>a+b,0);
  for (let i=0;i<arr.length;i++){ r-=ws[i]; if (r<=0) return arr[i]; } return arr[arr.length-1]; }
function sumTopStr(u,k){ let s=0,n=0; for (const t of ['T','O','G']) { const m=Math.min(u[t],k-n); s+=m*INV_STR[t]; n+=m; } return s; }

// ---------- shared evaluation ----------
function wallDefNow(G,w){ return defMeleeStr(G,w); }
function wallInvNow(G,w){ return invMeleeStr(G,w,false); }
function wallThreat(G,w, early){
  // present + what may still arrive (connected ramparts, siege)
  let t = wallInvNow(G,w);
  if (G.walls[w].order) t += W.order;
  const room = Math.max(0, wallInvCap(G,w)-tot(G.walls[w].iu)-G.walls[w].siege.length);
  let arrive=0; for (const r of WALLS[w].ramparts) arrive += sumTopStr(G.areas[r].u, 7);
  arrive = Math.min(arrive, room*W.arriveCap);
  if (early) t += arrive*W.arrive;
  return t;
}

// ---------- INVADER ----------
function invFocus(G){
  // score each wall: how weak relative to nearby strength
  const sc={};
  for (const w of WALL_IDS){
    let near=0; for (const r of WALLS[w].ramparts) near += invStr(G.areas[r].u);
    const fg = WALLS[w].side==='W'?'WF':'EF';
    near += invStr(G.areas[fg].u)*W.fg + wallInvNow(G,w);
    sc[w] = near*W.near - wallDefNow(G,w)*W.def + wallInvCap(G,w)*W.cap + (siegeAt(G,w)?W.siege:0) + W.opp*oppWeak(w);
  }
  const order = WALL_IDS.slice().sort((a,b)=>sc[b]-sc[a]);
  return {sc, order};
}
function invPayIdx(G,opts){
  // prefer paying with Goblins; keep Trolls for fighting unless rich
  let bi=0, bv=-1e9; opts.forEach((p,i)=>{ const v = -(p.T*W.payT+p.O*W.payO+p.G*W.payG) - tot(p)*W.payN; if (v>bv){bv=v;bi=i;} }); return bi;
}
function spyUnit(G,p){ for (const t of ['G','O','T']) if (G.isup[t] > (p[t]||0)) return t; return 'G'; }
AI.invader = function(G,p){
  const F=invFocus(G); const focus=F.order;
  switch(p.type){
    case 'pickObjectives': return {keep: p.opts.slice().sort((a,b)=>(W['o_'+b]||0)-(W['o_'+a]||0)).slice(0,2)};
    case 'setupCards': return {preset: W.preset>0};
    case 'fireOrder': { if (p.kind==='order'){ const pr={fury:W.ordFury,det:W.ordDet,call:W.ordCall,bluff:9}; return {order:p.ids.slice().sort((a,b)=>pr[G.walls[a].order.type]-pr[G.walls[b].order.type])}; }
      const val=id=>{ const m=G.machines[id]; return m? Math.max(...machineTargets(G,m).map(w=>F.sc[w]||0),0):0; }; return {order:p.ids.slice().sort((a,b)=>(val(b)-val(a))*W.mOrd)}; }
    case 'removeHeroOrder': return {order: softBest(p.opts,o=>W['hr_'+o]||0,W.tTgt)};
    case 'briefing': {
      // Intercambios Suministro↔línea: cada par se puntúa con el valor aprendido de la carta que entra menos el de la que sale
      const swaps=[]; const taken=new Set();
      const pairs=[]; for (const inn of G.csup){ for (const out of G.line){ if (ACTIONS[out].fixed) continue;   // reglamento: se puede cambiar cualquier carta (salvo Fases 1 y 6) por una del Suministro, también de otra Fase
        const v=(W['sw_in_'+inn]||0.5)-(W['sw_keep_'+out]||3); pairs.push({out,inn,v}); } }
      pairs.sort((a,b)=>b.v-a.v);
      if (G.turn>=W.swapTurn) for (const q of pairs){ if (swaps.length>=2||taken.has(q.out)||taken.has(q.inn)) continue;
        if (q.inn==='artilleryman' && !Object.keys(G.machines).length) continue;
        if (q.v>0 && Math.random() < 1/(1+Math.exp(-(q.v)/Math.max(0.1,W.tCard)))){ swaps.push([q.out,q.inn]); taken.add(q.out); taken.add(q.inn); } }
      return {swaps};
    }
    case 'resources': {
      const need = G.line.slice(G.cardIdx).reduce((a,k)=>a+(ACTIONS[k].wood||0),0);
      const opts=[{unit:null, v:(G.wood>=need?3:0.5)*W.resN}];
      if (G.isup.G>0) opts.push({unit:'G', v:W.resGv*(G.isup.G-W.resG+0.5)-(G.wood>=need?3:0)});
      if (G.isup.O>0) opts.push({unit:'O', v:W.resOv*(G.isup.O-1.5)-(G.wood>=need?3:0)});
      return {unit: softBest(opts,o=>o.v,W.tCard).unit};
    }
    case 'card': {
      const key=p.card, opts=p.payOpts, ts=p.targets;
      if (!opts.length || !ts.length) return {use:false};
      if (key!=='trainer'){ const su=(tot(G.isup)-W.minSup)*W.useBase; if (Math.random() >= 1/(1+Math.exp(-su/Math.max(0.1,W.tCard)))) return {use:false}; }
      const pay=invPayIdx(G,opts); const base={use:true, pay, spyUnit:G.spies[key]?spyUnit(G,opts[pay]):undefined};
      const fw = focus.filter(w=>true);
      const rampOf = w=>WALLS[w].ramparts;
      const pickR = ()=>softBest(ts, r=>{ let s=invStr(G.areas[r].u); for (const w of nextSteps(r)) if (WALLS[w]) s += F.sc[w]; return s; }, W.tTgt);
      switch(key){
        case 'ballista': case 'catapult': case 'mantelet': return {...base, target:pickR()};
        case 'trebuchet': case 'siegetower': { const side=WALLS[focus[0]].side; const t= ts.includes(side==='W'?'WF':'EF')? (side==='W'?'WF':'EF') : ts[0]; return {...base, target:t}; }
        case 'banner': case 'ladder': case 'poison': case 'sap': { const t=fw.find(w=>ts.includes(w)); return t?{...base,target:t}:{use:false}; }
        case 'bridge': { const r=rampOf(focus[0]); const cand=ts.filter(id=>{ const P=PATHS.find(x=>x.id===id); return r.includes(P.from)||r.includes(P.to); }); return cand.length?{...base,target:cand[0]}:{use:false}; }
        case 'artilleryman': return {...base, target: softBest(ts, id=>-G.machines[id].deck.length, W.tTgt)};
        case 'quartermaster': case 'trenchmaster': return {...base, target:pickR()};
        case 'saboteur': return {...base, target: softBest(ts,b=>(W['b_'+b]||1)-(G.sab[b]?W.sabAgain*3:0),W.tTgt)};
        case 'trainer': if (!ts.length) return {use:false}; return {...base, target:[WALLS[focus[0]].side==='W'?'WF':'EF', WALLS[focus[0]].side==='W'?'WF':'EF'].map(f=>tot(G.areas[f].u)<W.trainerFull?f:(f==='WF'?'EF':'WF')).map(f=>ts.includes(f)?f:ts[0])};
        case 'specter': case 'gale': { const t=focus[0]; return {...base, target:t, bluffs: focus.slice(1,3)}; }
        case 'bloodstones': { const val=id=>Math.max(...machineTargets(G,G.machines[id]).map(w=>F.sc[w]||0),0)*W.bsVal; const o=ts.slice().sort((a,b)=>val(b)-val(a)); const t=softBest(o,val,W.tTgt); return {...base, target:t, bluffs: o.filter(x=>x!==t).slice(0,2)}; }
        case 'demon': { const val=b=>W['b_'+b]||1; const t=softBest(ts,val,W.tTgt); return {...base, target:t, bluffs: ts.filter(x=>x!==t).sort((a,b)=>val(b)-val(a)).slice(0,2)}; }
        case 'possession': { const val=h=>W['pw_'+h]||1; const t=softBest(ts,val,W.tTgt); return {...base, target:t, bluffs: ts.filter(x=>x!==t).sort((a,b)=>val(b)-val(a)).slice(0,2)}; }
      }
      return {use:false};
    }
    case 'maneuverChoice': {
      const sup=tot(G.isup), front=Math.max(0,...RAMPART_IDS.map(r=>tot(G.areas[r].u)));
      const o=[]; if (p.avail.includes('major')) o.push({kind:'major', v:W.mjVal+W.mjSup*sup/6+front/4});
      if (p.avail.includes('minor')) o.push({kind:'minor', v:W.mnVal+(G.turn===7?W.mnLast:0)+(sup>=W.minorSup?1:0)+(front>=W.minorRamp?1:0)-1});
      if (p.canStop || !o.length) o.push({kind:'none', v:W.mnNone});
      return {kind: softBest(o,x=>x.v,W.tMove).kind};
    }
    case 'maneuverMove': return invMove(G,p,F);
    case 'orders': {
      const cand=[];
      for (const w of WALL_IDS){ const u=G.walls[w].iu; if (!tot(u)) continue;
        if (u.G>=W.furyG && G.orders.pool.includes('fury')) cand.push({w,o:'fury',v:u.G*W.furyV});
        if (u.O>=1 && wallComps(G,w)>=1 && G.orders.pool.includes('det')) cand.push({w,o:'det',v:Math.min(u.O,wallComps(G,w))*W.detV});
        if (u.T>=1 && G.orders.pool.includes('call')) cand.push({w,o:'call',v:W.callV}); }
      if (!cand.length) return {mode:'none'};
      cand.sort((a,b)=>b.v-a.v);
      if (cand.length>=2 && G.turn>=W.classTurn){ // classified: several orders + bluffs
        const place={}; const pool=G.orders.pool.slice();
        for (const c of cand){ if (place[c.w]) continue; const i=pool.indexOf(c.o); if (i<0) continue; place[c.w]=c.o; pool.splice(i,1); }
        for (const w of WALL_IDS){ if (place[w]||!tot(G.walls[w].iu)) continue; const i=pool.indexOf('bluff'); if (i<0) break; place[w]='bluff'; pool.splice(i,1); }
        return {mode:'classified', place};
      }
      return {mode:'open', place:{[cand[0].w]:cand[0].o}};
    }
    case 'machineTarget': {
      const m=G.machines[p.machine];
      const t=softBest(p.opts, w=> (m.type==='ballista'? defStr(G.walls[w].du)*W.bDef - tot(G.walls[w].iu)*W.bInv : wallComps(G,w)*W.cComp+1) + (tot(G.walls[w].iu)>0?W.mInv:0) + F.sc[w]*W.mFocus, W.tTgt);
      return {target:t};
    }
    case 'chooseTower': { const tv={cannon:W.twCannon,pole:W.twPole,baywindow:W.twBay}; return {tower:softBest(p.opts,t=>tv[G.towers[t].mach]||0,W.tTgt)}; }
    case 'chooseCauldron': { const cv={T:W.cdT,O:W.cdO,G:W.cdG}; return {c:softBest(p.opts,c=>cv[c],W.tTgt)}; }
    case 'chooseArea': return {area: softBest(p.opts, f=>-tot(G.areas[f].u)*W.specFew + (F.sc[F.order[0]]&&WALLS[F.order[0]].side===(f==='WF'?'W':'E')?1:0), W.tTgt)};
    case 'detonate': { const w=p.wall; return {n: Math.max(1, Math.min(p.max, Math.round(wallComps(G,w)*Math.max(0.2,W.detFrac))))}; }
    case 'callTroll': return {from:softBest(p.opts,o=>(AREAS[o]&&AREAS[o].kind==='R'?W.callNear:0)+tot(locInvUnits(G,o))*0.01,W.tTgt)};
    case 'pick': return pickForChooser(p, true);
  }
  return null;
};
function pickForChooser(p, killStrongFirst){
  // Qué bajas elige quien gana el combate: valor aprendido por tipo de unidad (no siempre «la más fuerte»)
  const pool=p.pool, r=p.rule; const kv=k=>W['k'+k]||1;
  const val=(u,str)=>Object.keys(u).reduce((a,k)=>a+u[k]*(str[k]*W.killStr+kv(k)),0);
  if (r.exact>1){ const ks=['V','S','M','T','O','G'].filter(x=>pool[x]>0).sort((a,b)=>(kv(b)+(r.str[b]||0)*W.killStr)-(kv(a)+(r.str[a]||0)*W.killStr)); const u={}; let left=r.exact; for (const k of ks){ const m=Math.min(pool[k],left); if (m>0){ u[k]=m; left-=m; } } return {units:u}; }
  if (r.exact===1){ const ks=['V','S','M','T','O','G'].filter(x=>pool[x]>0); const k=softBest(ks,x=>kv(x)+(r.str[x]||0)*W.killStr,W.tTgt); return {units:{[k]:1}}; }
  if (r.opts){ return {units: softBest(r.opts, u=>val(u,r.str), W.tTgt)}; }
  if (r.max!=null){ const lo=lossOptions(pool,r.str,r.max); return {units: softBest(lo.opts.length?lo.opts:[{}], u=>val(u,r.str), W.tTgt)}; }
  return {units:{}};
}
function invMove(G,p,F){
  // Cada movimiento legal es un candidato con una puntuación lineal en pesos aprendidos; se elige con softmax (temperatura tMove).
  // «Terminar el paso» es otro candidato más. Incluye avanzar, atacar, sondear, sacrificar fuerza en una muralla y colocarse para turnos futuros.
  const M=G.man, step=p.step, k=p.k; const turn7=G.turn===7;
  // Las Trampas están boca abajo: la IA Invasora valida sus movimientos como si no hubiera ninguna (no «sondea» con el rechazo del motor)
  const blind=f=>{ const hid=[]; for (const id in G.paths){ const pt=G.paths[id]; if (pt.trap){ hid.push([pt,pt.trap]); pt.trap=null; } } try { return f(); } finally { for (const [pt,t] of hid) pt.trap=t; } };
  const validateBlind=r=>blind(()=>validateMove(G,r));
  const cands=[]; if (!blind(()=>bonusPending(G,M))) cands.push({r:{kind:'next'}, v:W.mvStop});
  const push=(from,to,u,v)=>{ const r={kind:'move',from,to,units:u}; if (!validateBlind(r)) cands.push({r,v}); };
  const typePref=u=>(u.T||0)*W.mvT+(u.O||0)*W.mvO+(u.G||0)*W.mvG;
  // composiciones: las n mejores unidades por orden fuerte→débil, o débil→fuerte (carne de cañón), con n = 1, mitad o todo
  const comps=(mv,cap,left,withSiege)=>{ const out=[]; const lim=Math.min(cap,left); const sig=new Set();
    for (const order of [['T','O','G'],['G','O','T']]){
      const total=Math.min(lim, mv.T+mv.O+mv.G); if (total<=0) continue;
      for (const n of new Set([1,Math.ceil(total/2),total])){ const u={G:0,O:0,T:0,siege:0}; let c=0;
        for (const t of order){ const m=Math.min(mv[t],n-c); if (m>0){ u[t]=m; c+=m; } }
        const key=JSON.stringify(u); if (c>0 && !sig.has(key)){ sig.add(key); out.push({u,weak:order[0]==='G',n:c}); } } }
    if (withSiege){ for (const c of out.slice()){ if (c.n<lim){ const u={...c.u,siege:1}; out.push({u,weak:c.weak,n:c.n+1,siege:true}); } }
      if (mv.siege>0 && lim>0){ out.push({u:{G:0,O:0,T:0,siege:1},weak:false,n:1,siege:true}); } }
    return out; };
  if (step===0){
    for (const w of moveDests(G,0,'supply')) for (const t of ['O','G']) if (G.isup[t]>0 && roomAt(G,w)>0) push('supply',w,{[t]:1},W.sapVal+(F.sc[w]||0)*W.mFocus+(t==='O'?W.mvO:W.mvG)*0.2);
  }
  if (step===1){
    for (const from of RAMPART_IDS){
      const mv=movableAt(G,from); const left=k-(M.moved[from]||0); if (left<=0) continue;
      if (mv.G+mv.O+mv.T+mv.siege<=0) continue;
      for (const to of moveDests(G,1,from)){
        if (WALLS[to]){
          const room=roomAt(G,to); if (room<=0 && !mv.siege) continue;
          for (const c of comps(mv,room,left,mv.siege>0 && !siegeAt(G,to))){
            const pot=wallInvNow(G,to)+sumTopStr(c.u,99)+(c.siege?W.mvSiege:0)*0; const def=wallDefNow(G,to);
            const m=pot-def-(turn7?0:W.waitMargin);
            let v=W.mvMarg*Math.max(0,m+W.commitMargin) - W.mvLoss*Math.max(0,-(m+W.commitMargin))*(1+(c.n/Math.max(1,room)))
                + (tot(G.walls[to].iu)>0?W.mvSupp:0) + (tot(G.walls[to].iu)===0&&m<0?W.mvProbe*W.mvEmpty:0)
                + (turn7?W.mvLast:0) + (c.siege?W.mvSiege:0) + typePref(c.u)*0.2 + c.n*W.mvAll*0.2 - (c.weak?-W.mvWeak:0)*0.2
                + (c.n<Math.min(room,left)?W.mvPartial*0.2:0) + F.sc[to]*W.mFocus;
            const epico=G.objs.some(o=>o.id==='epico'&&o.state==='open') && tot(G.walls[to].iu)===0 && WALL_IDS.filter(w=>tot(G.walls[w].iu)>0).length>=3 && c.u.G>0;
            if (epico) v+=W.mvEmpty*2;
            push(from,to,c.u,v); }
        } else if (AREAS[to]){
          const room=roomAt(G,to); if (room<=0) continue;
          for (const c of comps({...mv,siege:0},room,left,false)){
            let v=W.mvFwd*c.n+W.s2room*room*0.2+typePref(c.u)*0.1; for (const w of nextSteps(to)) if (WALLS[w]) v+=F.sc[w]*W.s2focus*0.3; if (to==='R6') v+=W.s2R6*0.3;
            push(from,to,c.u,v); }
        }
      }
    }
  }
  if (step===2){
    for (const from of moveSources(G,2)){
      const mv=movableAt(G,from); const left=k-(M.moved[from]||0); if (left<=0) continue;
      if (mv.G+mv.O+mv.T+mv.siege<=0) continue;
      for (const to of moveDests(G,2,from)){
        if (!AREAS[to]) continue; const room=roomAt(G,to); if (room<=0 && !mv.siege) continue;
        let base=room*W.s2room; for (const w of nextSteps(to)) if (WALLS[w]) base+=F.sc[w]*W.s2focus; if (to==='R6') base+=W.s2R6;
        for (const c of comps(mv,room,left,mv.siege>0)) push(from,to,c.u,base+(c.siege?W.mvSiege:0)+c.n*W.mvAll*0.3+typePref(c.u)*0.2+(c.weak?W.mvWeak*0.2:0)); }
    }
  }
  if (step===3){
    const sideFirst = WALLS[F.order[0]].side==='W'?['WF','EF']:['EF','WF'];
    for (const to of sideFirst){
      const used=M.moved['sup>'+to]||0; const left=k-used; const room=roomAt(G,to); const cap=Math.min(left,room); if (cap<=0) continue;
      const total=tot(G.isup); const focus=to===sideFirst[0];
      for (const frac of [0.34,Math.max(0,Math.min(1,W.share)),1]){ const want=Math.max(1,Math.min(cap,Math.ceil(total*frac)));
        for (const order of [['T','O','G'],['G','O','T']]){ const u={G:0,O:0,T:0}; let c=0; for (const t of order){ const m=Math.min(G.isup[t],want-c); if (m>0){u[t]=m;c+=m;} }
          if (c>0) push('supply',to,u,(focus?W.sideFocus:0)+c*W.mvAll*0.3+typePref(u)*0.2-Math.abs(frac-W.share)*W.shareW+(order[0]==='G'?W.mvWeak*0.2:0)); } }
    }
  }
  const pick=softBest(cands,c=>c.v,W.tMove).r;
  // Asalto planificado: si la regla obliga a mover (el motor lo sabe, la IA «a ciegas» no, p. ej. por una Trampa) se mueve con la validación real: es lo que el propio motor le exigiría a cualquiera
  if (pick.kind==='next' && M.only!=null && M.k===2 && bonusPending(G,M)){
    for (const f of ['WF','EF']){ if ((M.moved[f]||0)>=2) continue; const u=G.areas[f].u; const tos=[...new Set(nextSteps(f).flatMap(x=>AREAS[x]?[x,...nextSteps(x).filter(y=>WALLS[y])]:[x]))];
      for (const t of ['G','O','T']) if (u[t]>0) for (const to of tos){ const r={kind:'move',from:f,to,units:{[t]:1}}; if (!validateMove(G,r)) return r; } } }
  return pick;
}

// ---------- DEFENDER ----------
function afterManeuver(G){ return G.line[G.cardIdx]==='maneuver'; }
function wallNeed(G,w){
  const early=!afterManeuver(G);
  const th = wallThreat(G,w,early);
  return th + (early?W.needE:W.needL) + W.opp*oppAtt(w) - wallDefNow(G,w); // >0 means in danger
}
AI.defender = function(G,p){
  switch(p.type){
    case 'defTurn': return defTurnAI(G);
    case 'cannonTarget': return {target: softBest(p.opts, a=> G.areas[a].train.includes('trenchmaster')?-W.cTrench: invStr(G.areas[a].u) + (AREAS[a].kind==='R'?W.cannonR:0), W.tTgt)};
    case 'volley': {
      const assign={};
      if (G.blessing){ const side=G.blessing; const srcs=p.sources.filter(s=>s.side===side); if (srcs.length){ const opts=srcs[0].opts; const t=softBest(opts, r=>G.areas[r].mach.some(id=>G.machines[id].type==='mantelet')?-W.volMant:invStr(G.areas[r].u), W.tTgt); for (const s of srcs) assign[s.id]=t; } }
      for (const s of p.sources){ if (assign[s.id]) continue; assign[s.id]=softBest(s.opts, r=>G.areas[r].mach.some(id=>G.machines[id].type==='mantelet')?-W.volMant: invStr(G.areas[r].u), W.tTgt); }
      return {assign};
    }
    case 'poleTarget': return {target: softBest(p.opts, w=>invStr(G.walls[w].iu)*W.poleStr, W.tTgt)};
    case 'pick': return pickForChooser(p,true);
    case 'fireOrder': { const load=id=>{ const t=id.split('#')[0]; return TOWERS[t]? (p.kind==='pole'? TOWERS[t].walls.reduce((a,w)=>a+invStr(G.walls[w].iu),0) : towerDefaultTargets(G,t).reduce((a,x)=>a+invStr(G.areas[x].u),0)) : 0; };
      return {order:p.ids.slice().sort((a,b)=>(load(b)-load(a))*W.fireLoad)}; }
    case 'sabComplete': { const ts=dTargets(G,p.action); const t=softBest(ts,x=>(WALLS[x]?wallNeed(G,x):0)*W.sabNeed,W.tTgt);
      const r={target:t}; if (p.action==='trap'||p.action==='trap2') r.trapType=['T','G','S'].find(q=>G.traps[q]);
      if (p.action==='sharpshooter'){ const u=locInvUnits(G,t); r.unit=u.T?'T':u.O?'O':'G'; } return r; }
    case 'planWindow': { const need={}; for (const w of WALL_IDS) need[w]=wallNeed(G,w)+(G.step==='assault'?1:0);
      const ok = p.stage==='preRanged' ? ['flechas','disparad'] : ['agaria','sudor','marmol','farlorn'];
      const r=aiPlan(G,need,true); return (r && ok.includes(r.id)) ? r : {kind:'pass'}; }
    case 'pickPlans': return {keep: p.opts.slice().sort((a,b)=>(W['p_'+b]||0)-(W['p_'+a]||0)).slice(0,2)};
    case 'hospital': { const u={M:0,S:0,V:0}; let n=0; const ord=['V','S','M'].sort((a,b)=>W['hosp'+b]-W['hosp'+a]); for (const t of ord) while (n<2 && p.pool[t]>u[t]) { u[t]++; n++; } return {units:u}; }
  }
  return null;
};
const OBJ_PREF=['epico','horda','trolls','sangre','brujos','piedra','artilleros','orco','asalto','golpe'];
const PLAN_PREF=['negociaciones','prisioneros','agaria','reasignaciones','marmol','flechas','muebles','disparad','sudor','farlorn'];
function aiPlan(G,need,late){
  const hand=G.plans.filter(p=>!p.used).map(p=>p.id); if (!hand.length) return null;
  const worst=WALL_IDS.slice().sort((a,b)=>need[b]-need[a])[0];
  const lastTurn=G.turn===7;
  for (const id of hand){
    let r=null;
    switch(id){
      case 'negociaciones': if (G.turn>=W.t_negociaciones) r={kind:'plan',id}; break;
      case 'prisioneros': if (G.turn>=W.t_prisioneros && G.dsup.V+G.dsup.S>0) r={kind:'plan',id}; break;
      case 'reasignaciones': if (G.turn>=W.t_reasignaciones && Object.keys(G.progress).reduce((a,k)=>a+(G.done[k]?0:(G.progress[k]||0)),0)>=3) r={kind:'plan',id}; break;
      case 'marmol': if (late && need[worst]>0 && wallComps(G,worst)<2 && (G.turn>=W.t_marmol)) r={kind:'plan',id,target:worst}; break;
      case 'muebles': if (G.turn>=W.t_muebles) r={kind:'plan',id}; break;
      case 'agaria': if (late && need[worst]>W.n_agaria) r={kind:'plan',id,target:worst}; break;
      case 'flechas': if (late && (lastTurn || G.turn>=W.t_flechas)) r={kind:'plan',id}; break;
      case 'disparad': if (late && TOWER_IDS.some(t=>G.towers[t].mach==='cannon') && (lastTurn||G.turn>=W.t_disparad)) r={kind:'plan',id}; break;
      case 'sudor': { const hw=WALL_IDS.find(w=>G.walls[w].heroes.length && need[w]>0); if (late && hw && (lastTurn||need[hw]>W.n_sudor)) r={kind:'plan',id,target:hw}; break; }
      case 'farlorn': { if (!late) break; const f=['WF','EF'].sort((a,b)=>invStr(G.areas[b].u)-invStr(G.areas[a].u))[0]; const u={M:G.courtyard.M,S:0,V:0}; if (lastTurn && u.M>=2 && invStr(G.areas[f].u)>=3) r={kind:'plan',id,target:f,units:u}; break; }
    }
    if (r && !defenderValidate(G,r)) return r;
  }
  return null;
}
function defTurnAI(G){
  const late = afterManeuver(G);
  const need={}; for (const w of WALL_IDS) need[w]=wallNeed(G,w);
  const pl=aiPlan(G,need,late); if (pl) return pl;
  const cands=[];
  const add=(v,r)=>{ if (!defenderValidate(G,r)) cands.push({v,r}); };
  // ---- unit moves to threatened walls ----
  const sources=['courtyard','barracks','guards', ...WALL_IDS, ...TOWER_IDS];
  for (const w of WALL_IDS){
    if (need[w] <= W.skipNeed && !late) continue;
    for (const s of sources){ if (s===w) continue;
      for (const t of ['V','S','M']){
        if (!spotHas(G,s,t)) continue;
        if (s==='guards' && t==='M' && G.guards.M<=1) continue;
        if (WALLS[s] && need[s] > -DEF_STR[t]) continue; // don't weaken threatened walls
        if (legalDefMove(G,s,w,t)) continue;
        const gain = Math.min(DEF_STR[t], Math.max(0, need[w]+1));
        const v = (gain*W.moveGain + (late?0:W.moveEarly)) / moveCost(G,s,w) + (need[w]>0?W.moveUrg:0) - (s==='barracks'?W.barr:0) - (s==='courtyard'&&tot(G.courtyard)<=2?W.reserve:0);
        add(v,{kind:'move',from:s,to:w,unit:t});
      }
    }
  }
  // retiradas: sacar unidades de una muralla con exceso de defensa hacia el Patio o los Cuarteles (reserva para turnos futuros)
  for (const w of WALL_IDS){ const sur=-need[w]; if (sur<=W.retreatSur) continue;
    for (const t of ['V','S','M']){ if (!G.walls[w].du[t] || DEF_STR[t]>sur) continue;
      for (const d of ['courtyard','barracks']){ if (legalDefMove(G,w,d,t)) continue;
        add(W.retreat*(sur-DEF_STR[t]+0.5)/moveCost(G,w,d)+(d==='barracks'?W.posture:0)-(late?W.bait:0),{kind:'move',from:w,to:d,unit:t}); } } }
  // swaps on full threatened walls
  for (const w of WALL_IDS){ if (need[w]<=0 || tot(G.walls[w].du)<wallDefCap(G,w)) continue;
    for (const s of ['courtyard','barracks', ...WALLS[w].adj]){
      if (WALLS[s] && need[s]>-2) continue;
      for (const t2 of ['V','S']) for (const t1 of ['M','S']){ if (DEF_STR[t2]<=DEF_STR[t1]) continue;
        const r={kind:'swap',from:s,to:w,unit:t2,unit2:t1}; if (!defenderValidate(G,r)) cands.push({v:(DEF_STR[t2]-DEF_STR[t1])*W.swap/moveCost(G,s,w)+W.swapB, r}); } } }
  // marksmen to towers facing loaded ramparts
  for (const t of TOWER_IDS){ if (G.towers[t].m>=2) continue;
    const load=TOWERS[t].opp.reduce((a,r)=>a+invStr(G.areas[r].u),0); if (!load) continue;
    for (const s of ['courtyard','barracks']) if (spotHas(G,s,'M')) add(W.towerBase+load*W.towerLoad,{kind:'move',from:s,to:t,unit:'M'});
  }
  // hero orders (free)
  for (const h of ['officer','warrior']){ if (G.heroUsed[h]) continue; const hl=heroLoc(G,h);
    if (WALLS[hl] && !G.orderUsed.h1 && !G.ordersRemoved.h1) for (const t of ['V','S','M']) if (G.courtyard[t]>0 && spotRoom(G,hl,t) && need[hl]>-3){ add(W.heroOrd,{kind:'hero',hero:h,order:'h1',unit:t}); break; }
  }
  // hero repositioning (late): move hero to most threatened adjacent wall
  if (late) for (const h of ['officer','warrior']){ const hl=heroLoc(G,h); if (!WALLS[hl]) continue;
    for (const w of WALLS[hl].adj){ if (need[w]>0 && need[hl] + HEROES[h].str < 0) add(need[w]*W.heroMove,{kind:'move',hero:h,to:w}); } }
  // ---- building actions ----
  const inv=(key,v,extra)=>{ if (!investable(G,key)) return; const have=G.progress[key]||0, cost=dcost(G,key); const rem=cost-have;
    if (rem<=1 && !extra) return; // need target
    const r={kind:'invest',action:key,n:1,...(extra||{})}; if (!defenderValidate(G,r)) cands.push({v:v/Math.max(1,rem)+ have*W.progress, r}); };
  const worst = WALL_IDS.slice().sort((a,b)=>need[b]-need[a]);
  // Wall reinforcement
  if (G.comps>0) inv('wall', W.wall*Math.max(0.4,Math.min(2,need[worst[0]]+1)), {target:worst[0]});
  // cannon
  const freeT=TOWER_IDS.filter(t=>!G.towers[t].mach);
  if (freeT.length){
    const t=best(freeT,t=>towerDefaultTargets(G,t).reduce((a,x)=>a+invStr(G.areas[x].u),0)+TOWERS[t].walls.length);
    inv('cannon', W.cannon, {target:t});
    const tp=best(freeT,t=>TOWERS[t].walls.reduce((a,w)=>a+Math.max(0,need[w]+2),0));
    inv('pole', W.pole+TOWERS[tp].walls.reduce((a,w)=>a+Math.max(0,need[w]),0)*W.poleNeed, {target:tp});
    const tb=best(freeT,t=>G.towers[t].m>0?TOWERS[t].walls.length:0);
    if (G.towers[tb].m>0) inv('baywindow', W.bay*TOWERS[tb].walls.length, {target:tb});
  }
  // cauldrons
  const cw=WALL_IDS.filter(w=>G.walls[w].cauldrons.length<WALLS[w].cauldrons.length);
  if (cw.length){ const w=best(cw,w=>need[w]); inv('cauldronT',W.cT,{target:w}); inv('cauldronG',W.cG,{target:w}); inv('cauldronO',W.cO,{target:w}); }
  // traps on foreground->rampart paths
  const tpaths=PATHS.filter(x=>!G.paths[x.id].trap && !G.paths[x.id].bridge);
  if (tpaths.length){ const pt=best(tpaths,x=>tot(locInvUnits(G,x.from))+(AREAS[x.from].kind==='F'?1:0)+W.oppPath*oppPath(x.id)); const tt=G.traps.T?'T':G.traps.G?'G':'S'; if (G.traps[tt]) { inv('trap',W.trap,{target:pt.id,trapType:tt}); if (G.done.trap) inv('trap2',W.trap2,{target:pt.id,trapType:tt}); } }
  // ladder for defenders
  const full=worst.find(w=>need[w]>0 && tot(G.walls[w].du)>=wallDefCap(G,w) && !G.walls[w].dladder);
  if (full) inv('dladder',W.dladder,{target:full});
  // training
  if (G.barracks.M>0 && G.barracks.S<2 && G.dsup.S>0) inv('trainMS',W.trainMS,{target:'barracks'});
  if (G.barracks.S>0 && G.barracks.V<2 && G.dsup.V>0) inv('trainSV',W.trainSV,{target:'barracks'});
  // cathedral
  const tgtSharp=[...WALL_IDS,...AREA_IDS].filter(l=>tot(locInvUnits(G,l))>0);
  if (tgtSharp.length){ const l=best(tgtSharp,l=>(WALLS[l]?3:0)+locInvUnits(G,l).T); const u=locInvUnits(G,l); const k=u.T?'T':u.O?'O':'G'; inv('sharpshooter',W.sharp+INV_STR[k]*W.sharpStr,{target:l,unit:k}); }
  const ow=WALL_IDS.filter(w=>G.walls[w].order); if (ow.length) inv('mixup', W.mixup, {target:best(ow,w=>tot(G.walls[w].iu))});
  if (late && need[worst[0]]>1) inv('glare', W.glare+need[worst[0]], {target:worst[0]});
  if (!late && investable(G,'glare') && (G.progress.glare||0) < dcost(G,'glare')-1){ const r={kind:'invest',action:'glare',n:1}; if (!defenderValidate(G,r)) cands.push({v:W.glareEarly, r}); }
  if (!G.blessing){ for (const side of ['W','E']){ const m=WALL_IDS.filter(w=>WALLS[w].side===side).reduce((a,w)=>a+G.walls[w].du.M,0); if (m>=W.blessM) inv('blessing',W.bless+m*W.blessK,{target:side}); } }
  const mach=Object.keys(G.machines).filter(id=>['ballista','catapult','trebuchet'].includes(G.machines[id].type));
  if (mach.length && !G.malf) inv('malfunction', W.malf, {target:best(mach,id=>G.machines[id].deck.filter(x=>x==='H').length/G.machines[id].deck.length)});
  if (Object.values(G.sab).some(x=>x>0) && G.guards.M>0) inv('findsab', W.findsab, {target:'guards'});
  const spyT=dTargets(G,'spy'); if (spyT.length) inv('spy',W.spy,{target:spyT[spyT.length-1]});
  // generic partial investments (always available to dump hourglasses)
  for (const key of ['wall','cannon','cauldronT','trap','trainSV','pole','sharpshooter','glare','dladder','cauldronO','cauldronG','mixup','baywindow','trainMS','blessing','spy','malfunction','findsab']){
    if (!investable(G,key)) continue; const have=G.progress[key]||0, cost=dcost(G,key);
    if (have+1<cost) { const r={kind:'invest',action:key,n:1}; if (!defenderValidate(G,r)) cands.push({v:W.generic+have*W.genericHave, r}); }
  }
  if (G.hg<=0 && G.hgW>0){ const c=cands.filter(c=>c.r.kind==='invest' && DACTIONS[c.r.action].b==='workshop').sort((a,b)=>b.v-a.v)[0]; if (c) return c.r; }
  if (!cands.length && G.hg>0 && defenderValidate(G,{kind:'done'})){
    // las reglas obligan a gastar todos los relojes: busca cualquier inversión legal que la heurística no haya propuesto
    for (const key of Object.keys(DACTIONS)){ if (!investable(G,key)) continue;
      const ts=dTargets(G,key); const opts=ts.length?ts:[undefined];
      for (const t of opts){ const u=t&&(WALLS[t]||AREAS[t])?locInvUnits(G,t):null; const unit=u?(u.T?'T':u.O?'O':'G'):undefined;
        for (const tt of (isTrap(key)?['G','T','S']:[undefined])){ const r={kind:'invest',action:key,n:1,target:t,trapType:tt,unit};
          if (!defenderValidate(G,r)) cands.push({v:0,r}); } } }
  }
  if (G.hg<=0 || !cands.length){
    if (!defenderValidate(G,{kind:'done'})) return {kind:'done'};
    if (!defenderValidate(G,{kind:'discard'})) return {kind:'discard'};
  }
  // hero orders have no hg cost; prefer them first
  cands.sort((a,b)=>b.v-a.v);
  if (G.hg<=0){ const h=cands.find(c=>c.r.kind==='hero'); return h?h.r:{kind:'done'}; }
  return cands.length ? softBest(cands,c=>c.v,W.tDef).r : {kind:'discard'};
}

// Nivel de dificultad: ruido en los pesos en cada decisión (fácil = errático, difícil = sin ruido)
AI.noise = { I:0, D:0 };
function aiJitter(w, sd){ const o={}; for (const k in w){ let u=0,v=0; while(!u) u=Math.random(); while(!v) v=Math.random(); const n=Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)*sd;
  o[k] = (k==='preset'||k==='skipNeed') ? w[k]+n*3 : w[k]*Math.exp(n); } return o; }
AI.respond = function(G,p){ const sd=AI.noise[p.player]||0; W = sd>0 ? aiJitter(AIW[p.player], sd) : AIW[p.player]; return p.player==='I'? AI.invader(G,p) : AI.defender(G,p); };
AI.setWeights = function(side, w){ AIW[side] = {...AIW_BASE[side], ...w}; };
AI.getWeights = function(){ return JSON.parse(JSON.stringify(AIW)); };
AI.setOpp = function(o){ OPP = o || { att:{}, path:{}, reinf:{}, games:0 }; };
AI.BASE = AIW_BASE;
if (typeof module!=='undefined') module.exports = AI;

