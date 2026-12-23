// Oráculo 7 — independiente: (A) preparación inicial contra el reglamento (cifras escritas aquí a mano, no leídas del motor)
// y (B) estadístico del azar (RNG, mezclas, bolsa, mazos). Uso: node oracle7.js [N=4000] [semilla=1]
const fs=require('fs'), path=require('path'), Module=require('module');
const N=+process.argv[2]||4000, S0=+process.argv[3]||1;
const E=require('./engine.js'), D=require('./data.js');
// motor con las funciones de azar expuestas (mismo código fuente)
const src=fs.readFileSync(path.join(__dirname,'engine.js'),'utf8')+'\nmodule.exports.__t={rnd,shuffle,drawInv,drawDHit,reshuffleDHit};';
const m=new Module(path.join(__dirname,'engine_t.js'),module); m.filename=path.join(__dirname,'engine_t.js'); m.paths=Module._nodeModulePaths(__dirname); m._compile(src,m.filename);
const T=m.exports.__t;
const viol=[]; const V=(id,msg)=>{ if(viol.length<60) viol.push(id+': '+msg); viol.n=(viol.n||0)+1; }; let checks=0;
const eq=(id,a,b,msg)=>{ checks++; if(JSON.stringify(a)!==JSON.stringify(b)) V(id,msg+' esperado '+JSON.stringify(b)+' obtenido '+JSON.stringify(a)); };
const chi=(obs,exp)=>{ let x=0; for(let i=0;i<obs.length;i++) x+=(obs[i]-exp[i])**2/exp[i]; return x; };
const chiZ=(x,k)=>{ const a=2/(9*k); return (Math.pow(x/k,1/3)-(1-a))/Math.sqrt(a); }; // Wilson–Hilferty
const stat=(id,name,obs,exp)=>{ checks++; const x=chi(obs,exp), z=chiZ(x,obs.length-1); if(Math.abs(z)>4) V(id,`${name}: chi²=${x.toFixed(1)} gl=${obs.length-1} z=${z.toFixed(2)}`); return z; };
const zs=[];
// marcas de preparación del tablero (M=Arquero, S=Soldado, V=Veterano), copiadas a mano de la hoja de tablero
const mk=str=>{ const o={M:0,S:0,V:0}; for(const c of str) o[c]++; return o; };
const SETUP={A:mk('MSS'),B:mk('MMS'),C:mk('MMS'),D:mk('SSM'),E:mk('SSM'),F:mk('SM'),G:mk('SMM'),H:mk('SM'),I:mk('SSM')};

// ---------- A. PREPARACIÓN (reglamento v1.3) ----------
const SUM=a=>a.reduce((x,y)=>x+y,0);
for(let i=0;i<Math.min(N,600);i++){
  const G=E.newGame(S0+i);
  eq('SET-POUCH',[G.pouch.G+G.isup.G+SUM(['WF','EF'].map(f=>G.areas[f].u.G))+G.marauders.G, G.pouch.O+SUM(['WF','EF'].map(f=>G.areas[f].u.O))+G.marauders.O, G.pouch.T+SUM(['WF','EF'].map(f=>G.areas[f].u.T))],[60,100,40],'bolsa total (60 G / 100 O / 40 T)');
  for(const f of ['WF','EF']) eq('SET-FG',G.areas[f].u,{G:1,O:3,T:1},'Primer plano '+f+': 1 Goblin, 3 Orcos, 1 Troll');
  eq('SET-MAR',G.marauders,{G:1,O:1,T:0},'Merodeadores: 1 Goblin + 1 Orco');
  eq('SET-WOOD',[G.wood,G.woodPool],[5,15],'madera 5 + reserva 15');
  eq('SET-HG',[G.hgBonus,G.hg],[6,0],'relojes: 6 en el turno 1');
  eq('SET-HIT',G.hitSup,{H:10,M:26},'cartas de impacto');
  eq('SET-COMP',G.comps,23-2*9,'componentes de muralla: 23 menos 2 piedras por cada una de las 9 secciones');
  const walls=Object.keys(G.walls); eq('SET-NW',walls.join(''),'ABCDEFGHI','9 secciones de muralla A–I');
  for(const w of walls){ eq('SET-STONE',G.walls[w].stone,2,'2 piedras en la muralla '+w); eq('SET-WIU',SUM(Object.values(G.walls[w].iu)),0,'muralla '+w+' sin Invasores'); eq('SET-WDU',G.walls[w].du,SETUP[w],'Defensores iniciales (marcas del tablero) en '+w); eq('SET-WALLEMPTY',[G.walls[w].siege.length,G.walls[w].cauldrons.length,G.walls[w].equip.length,G.walls[w].woodc],[0,0,0,0],'muralla '+w+' sin máquinas/calderos/equipo/madera'); }
  eq('SET-GUARD',G.guards,{M:1,S:0,V:0},'Garita: 1 Arquero');
  eq('SET-BARR',G.barracks,{M:3,S:1,V:1},'Cuartel: 3 Arqueros, 1 Soldado, 1 Vigía'.replace('1 Vigía','1 Veterano')&&{M:3,S:1,V:1}) ;
  const du=SUM(walls.map(w=>0)); const tot={M:0,S:0,V:0}; for(const k of ['M','S','V']){ tot[k]=G.dsup[k]+G.guards[k]+G.barracks[k]+SUM(walls.map(w=>G.walls[w].du[k])); }
  eq('SET-DCONS',tot,{M:17,S:20,V:4},'conservación de Defensores (17/20/4)');
  eq('SET-HEROES',[G.walls.C.heroes,G.walls.F.heroes],[['officer'],['warrior']],'Oficial en C, Guerrero en F');
  eq('SET-ISUP',[G.isup,G.dead],[{G:0,O:0,T:0},{G:0,O:0,T:0}],'suministro y bajas vacíos');
  eq('SET-NOMACH',[Object.keys(G.machines).length,G.hg,G.turn,G.winner],[0,0,1,null],'sin máquinas, turno 1, sin ganador');
  eq('SET-LINE',[G.line[0],G.line[1],G.line[G.line.length-1],G.line.length,G.csup.length],['briefing','resources','maneuver',9,6],'línea: Instrucciones, Recursos, 3+3 cartas, Maniobra; 6 en reserva');
  eq('SET-PH23',[G.line.slice(2,5).every(c=>D.PHASE_CARDS[2].includes(c)),G.line.slice(5,8).every(c=>D.PHASE_CARDS[3].includes(c)),new Set(G.line.slice(2,8)).size],[true,true,6],'3 cartas de Fase 2 y 3 de Fase 3, distintas');
  eq('SET-PH45',[G.csup.slice(0,3).every(c=>D.PHASE_CARDS[4].includes(c)),G.csup.slice(3,6).every(c=>D.PHASE_CARDS[5].includes(c)),new Set(G.csup).size],[true,true,6],'3 cartas de Fase 4 y 3 de Fase 5 en reserva');
  eq('SET-DHIT',[G.dhit.slice().sort().join(),G.dhit.length],['1,2,3,4,5,6',6],'mazo de impactos del Defensor: 6 cartas');
  eq('SET-DRAW',[G.objDraw.length,new Set(G.objDraw).size,G.planDraw.length,new Set(G.planDraw).size],[3,3,3,3],'se roban 3 Objetivos y 3 Planes distintos');
  eq('SET-ORD',G.orders.pool.slice().sort().join(),'bluff,bluff,call,det,fury','pool de órdenes');
}

// ---------- B. ESTADÍSTICA ----------
// B1. RNG: 16 cubos, correlación serial, media
{ const G={rs:123456789}; const n=400000, b=new Array(16).fill(0); let prev=null, sxy=0, sx=0, sx2=0, hi=new Array(2).fill(0);
  for(let i=0;i<n;i++){ const r=T.rnd(G); if(!(r>=0&&r<1)) V('RNG-RANGE','fuera de [0,1): '+r); b[Math.floor(r*16)]++; sx+=r; sx2+=r*r; if(prev!==null) sxy+=prev*r; prev=r; hi[r<0.5?0:1]++; }
  zs.push(stat('RNG-UNIF','RNG 16 cubos',b,b.map(()=>n/16)));
  const mean=sx/n, v=sx2/n-mean*mean, cov=sxy/(n-1)-mean*mean; checks+=2;
  if(Math.abs(mean-0.5)>4*Math.sqrt(1/12/n)) V('RNG-MEAN','media '+mean);
  if(Math.abs(cov/v)>4/Math.sqrt(n)) V('RNG-SERIAL','correlación serial '+(cov/v)); }
// B2. barajado: permutaciones de 4 elementos (24 cases) y posición de cada elemento en 6
{ const n=240000,cnt={}; for(let i=0;i<n;i++){ const G={rs:i*2654435761>>>0}; const p=T.shuffle(G,[0,1,2,3]).join(''); cnt[p]=(cnt[p]||0)+1; }
  const ks=Object.keys(cnt); checks++; if(ks.length!==24) V('SHUF-PERM','permutaciones distintas: '+ks.length); zs.push(stat('SHUF-PERM','permutaciones de 4',ks.map(k=>cnt[k]),ks.map(()=>n/24)));
  const M=Array.from({length:6},()=>new Array(6).fill(0)); for(let i=0;i<n;i++){ const G={rs:(i+7)*40503>>>0}; T.shuffle(G,[0,1,2,3,4,5]).forEach((e,pos)=>M[e][pos]++); }
  for(let e=0;e<6;e++) zs.push(stat('SHUF-POS','posición del elemento '+e,M[e],M[e].map(()=>n/6))); }
// B3. bolsa: 14 robos desde la bolsa de la partida (57/93/38 tras la preparación) — hipergeométrica
{ const n=60000, pop={G:57,O:93,T:38}, Nn=188, k=14, s={G:0,O:0,T:0}, s2={G:0,O:0,T:0}; let tl=0;
  for(let i=0;i<n;i++){ const G={rs:(i+1)*2246822519>>>0,pouch:{...pop}}; const g=T.drawInv(G,k); if(g.G+g.O+g.T!==k) V('POUCH-N','robo de '+k+' devolvió '+(g.G+g.O+g.T)); for(const t of 'GOT'){ s[t]+=g[t]; s2[t]+=g[t]*g[t]; if(G.pouch[t]!==pop[t]-g[t]) V('POUCH-CONS','bolsa no conserva '+t); } }
  for(const t of 'GOT'){ checks++; const p=pop[t]/Nn, mean=k*p, varr=k*p*(1-p)*(Nn-k)/(Nn-1), mm=s[t]/n, z=(mm-mean)/Math.sqrt(varr/n), v=s2[t]/n-mm*mm; zs.push(z); if(Math.abs(z)>4) V('POUCH-MEAN',`${t}: media ${mm.toFixed(3)} vs ${mean.toFixed(3)} z=${z.toFixed(2)}`); if(Math.abs(v/varr-1)>0.05) V('POUCH-VAR',`${t}: varianza ${v.toFixed(3)} vs ${varr.toFixed(3)}`); }
  // bolsa agotándose: nunca negativa
  const G={rs:99,pouch:{G:2,O:1,T:0}}; const g=T.drawInv(G,10); eq('POUCH-EMPTY',[g,G.pouch],[{G:2,O:1,T:0},{G:0,O:0,T:0}],'bolsa pequeña: roba lo que hay'); }
// B4. mazo de impactos del Defensor: cada ciclo de 6 contiene las 6 cartas; la primera es uniforme
{ const n=60000, first=new Array(6).fill(0), pairPos=new Array(6).fill(0);
  for(let i=0;i<n;i++){ const G={rs:(i+3)*3266489917>>>0,dhit:[]}; T.reshuffleDHit(G); const ids=[]; for(let j=0;j<12;j++){ ids.push(T.drawDHit(G).id); if(j===5){ const s=ids.slice().sort().join(); if(s!=='1,2,3,4,5,6') V('DHIT-CYCLE','ciclo sin las 6 cartas: '+ids.join()); } } first[ids[0]-1]++; pairPos[ids[6]-1]++;
    const c2=ids.slice(6).slice().sort().join(); if(c2!=='1,2,3,4,5,6') V('DHIT-CYCLE2','segundo ciclo: '+ids.join()); }
  zs.push(stat('DHIT-FIRST','primera carta del mazo',first,first.map(()=>n/6))); zs.push(stat('DHIT-RESH','primera carta tras barajar al agotarse',pairPos,pairPos.map(()=>n/6)));
  const exp={1:[0,0],2:[1,1],3:[2,2],4:[2,2],5:[3,3],6:[3,3]}; for(const c of D.DHIT_DECK){ checks++; if(c.cannon.length!==exp[c.id][0]||c.pole.length!==exp[c.id][1]) V('DHIT-DATA','carta '+c.id+' cañón/palo '+c.cannon+'|'+c.pole); } }
// B5. sorteos de preparación (newGame): cartas de fase, objetivos y planes
{ const n=Math.min(N,6000)*5; const inc={}, objc={}, plc={}, dpos=new Array(6).fill(0); const ordc={};
  for(let i=0;i<n;i++){ const G=E.newGame(1000000+i*7919); for(const c of [...G.line.slice(2,-1),...G.csup]) inc[c]=(inc[c]||0)+1; for(const o of G.objDraw) objc[o]=(objc[o]||0)+1; for(const p of G.planDraw) plc[p]=(plc[p]||0)+1; dpos[G.dhit[0]-1]++; ordc[G.line.slice(2,5).join()]=(ordc[G.line.slice(2,5).join()]||0)+1; }
  for(const c of Object.keys(inc)){ checks++; const exp=n*3/5; const z=(inc[c]-exp)/Math.sqrt(n*0.6*0.4); zs.push(z); if(Math.abs(z)>4) V('SETUP-CARD','carta '+c+' aparece '+inc[c]+' veces, esperado '+exp.toFixed(0)); }
  eq('SETUP-CARDN',Object.keys(inc).length,20,'20 cartas de acción posibles (4 fases x 5)');
  const ko=Object.keys(D.OBJECTIVES), kp=Object.keys(D.PLANS);
  eq('SETUP-OBJN',[Object.keys(objc).length,Object.keys(plc).length],[ko.length,kp.length],'todos los Objetivos y Planes pueden salir');
  for(const [name,cnt,K] of [['Objetivo',objc,ko.length],['Plan',plc,kp.length]]){ const vals=Object.values(cnt); zs.push(stat('SETUP-'+name,name+' en el sorteo de 3',vals,vals.map(()=>n*3/K))); }
  zs.push(stat('SETUP-DHIT','primera carta de impacto',dpos,dpos.map(()=>n/6)));
  const ov=Object.values(ordc); checks++; if(ov.length!==60) V('SETUP-ORD','órdenes distintos de 3 cartas de Fase 2: '+ov.length+' (esperado 5·4·3=60)'); zs.push(stat('SETUP-ORD','orden de las 3 cartas de Fase 2 en la línea',ov,ov.map(()=>n/ov.length))); }
// B6. determinismo
{ const a=JSON.stringify(E.newGame(777)), b=JSON.stringify(E.newGame(777)), c=JSON.stringify(E.newGame(778)); eq('DET',a===b,true,'misma semilla, misma preparación'); eq('DET2',a===c,false,'semilla distinta, preparación distinta'); }
// B7. partida real: Fase 1 roba 14 unidades + 5 madera (primer turno) y las cuentas cuadran
{ const n=Math.min(N,1500); const s={G:0,O:0,T:0}; let used=0;
  for(let i=0;i<n;i++){ const g=new E.Game(S0+i); g.respond({preset:i%2===0, order:null}); if(g.prompt&&g.prompt.type==='setupCards') g.respond({preset:true}); let guard=0;
    while(g.prompt&&g.prompt.type!=='briefing'&&guard++<6){ const t=g.prompt.type; const r= t==='pickObjectives'?{keep:g.prompt.opts.slice(0,2)}: t==='pickPlans'?{keep:g.prompt.opts.slice(0,2)}:null; if(!r) break; g.respond(r); }
    if(g.prompt&&g.prompt.type==='briefing'){ used++; const G=g.G; const tot=G.isup.G+G.isup.O+G.isup.T; eq('P1-14',tot,14,'Fase 1 roba 14 unidades'); eq('P1-WOOD',[G.wood,G.woodPool],[10,10],'Fase 1: +5 madera (5+5, reserva 10)'); for(const t of 'GOT') s[t]+=G.isup[t]; } }
  checks++; if(used<n*0.8) V('P1-REACH','sólo '+used+' de '+n+' partidas llegaron a Instrucciones');
  const pop={G:57,O:93,T:38}; for(const t of 'GOT'){ const p=pop[t]/188, mean=14*p, varr=14*p*(1-p)*(174/187), z=(s[t]/used-mean)/Math.sqrt(varr/used); zs.push(z); checks++; if(Math.abs(z)>4) V('P1-MEAN',`${t}: media ${(s[t]/used).toFixed(3)} vs ${mean.toFixed(3)} z=${z.toFixed(2)}`); } }
// B8. mazo de una máquina (2 aciertos / 4 fallos) y suministro de impactos
{ const G={rs:5}; let okc=0; const n=50000, posH=new Array(6).fill(0); for(let i=0;i<n;i++){ const G={rs:(i+11)*97531>>>0}; const d=T.shuffle(G,['H','H','M','M','M','M']); d.forEach((c,p)=>{ if(c==='H') posH[p]++; }); }
  zs.push(stat('MDECK-POS','posición de aciertos en mazo de máquina',posH,posH.map(()=>n*2/6))); }

const maxZ=Math.max(...zs.map(Math.abs));
console.log(`Oráculo 7: ${checks} comprobaciones, ${viol.n||0} violaciones, ${zs.length} contrastes estadísticos (|z| máx ${maxZ.toFixed(2)})`);
viol.forEach(v=>console.log('  ✗ '+v)); process.exit(viol.n?1:0);
