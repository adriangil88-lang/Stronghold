// ===== Juego en línea (jugador contra jugador) =====
// Cada partida es un documento games/<id> del artefacto: semilla + lista de respuestas.
// El motor es determinista, así que cada dispositivo reconstruye la partida reproduciendo las respuestas.
// Solo escribe el jugador al que le toca; el otro recibe los cambios al momento (onSnapshot).
const ON = { db:null, user:null, uid:null, ready:false, failed:false, lobbyUnsub:[], gameUnsub:null, id:null, side:null, writing:false, pending:false, names:{} };

async function onlineInit(){
  try {
    if (!window.claude || !window.claude.use) { ON.failed=true; learnInit(null,null); onlineRenderAvail(); return; }
    const [db,user] = await Promise.all([claude.use('db'), claude.use('user')]);
    ON.db=db; ON.user=user;
    ON.uid = user ? await user.id() : null;
    ON.ready = !!(db && ON.uid);
    if (ON.uid) onlineNames([ON.uid]);
    if (!ON.ready) ON.failed=true;
    learnInit(db, ON.uid);
  } catch(e){ ON.failed=true; learnInit(null,null); }
  onlineRenderAvail();
}
function onlineRenderAvail(){
  const b=$('#onlineBtn'); if (!b) return;
  b.disabled = !ON.ready;
  b.querySelector('small').textContent = ON.ready ? 'Contra otra persona, cada uno en su dispositivo' : (ON.failed ? 'Disponible en el artefacto publicado, con sesión iniciada' : 'Conectando…');
}
async function onlineNames(ids){
  ids=ids.filter(x=>x && !(x in ON.names)); if (!ids.length || !ON.user) return;
  try { const ps=await ON.user.profiles(ids); for (const id of ids) ON.names[id]=(ps[id]&&ps[id].name)||''; } catch(e){}
}
const onName = id => id===ON.uid ? 'Tú' : (ON.names[id] || 'Otro jugador');

// ---------- sala ----------
function onlineOpenLobby(){
  if (!ON.ready) return;
  $('#lobby').hidden=false; $('#lobbyList').innerHTML='<p class="small">Cargando partidas…</p>';
  onlineCloseLobbySubs();
  const t=setTimeout(()=>{ $('#lobbyNote').textContent='No se puede conectar con el servidor de partidas todavía; vuelve a intentarlo en un momento.'; },10000);
  const render=()=>onlineRenderLobby();
  ON.lobby={ open:[], mine:[] };
  ON.lobbyUnsub.push(ON.db.collection('games').where('status','==','open').orderBy('updated','desc').limit(30).onSnapshot(s=>{ clearTimeout(t); $('#lobbyNote').textContent=''; ON.lobby.open=s.docs.map(d=>({id:d.id,...d.data()})); render(); }, e=>{ clearTimeout(t); $('#lobbyNote').textContent='No se pudieron leer las partidas ('+e.code+').'; }));
  ON.lobbyUnsub.push(ON.db.collection('games').where('players','array-contains',ON.uid).limit(50).onSnapshot(s=>{ ON.lobby.mine=s.docs.map(d=>({id:d.id,...d.data()})); render(); }, ()=>{}));
}
function onlineCloseLobbySubs(){ for (const u of ON.lobbyUnsub) try{u();}catch(e){} ON.lobbyUnsub=[]; }
function onlineCloseLobby(){ onlineCloseLobbySubs(); $('#lobby').hidden=true; }
async function onlineRenderLobby(){
  const L=ON.lobby; await onlineNames([...L.open,...L.mine].flatMap(g=>[g.sideI,g.sideD]));
  const side=s=>s==='I'?'Invasor':'Defensor';
  const row=(g,btn)=>{ const mine=g.sideI===ON.uid?'I':g.sideD===ON.uid?'D':null;
    const who=['I','D'].map(s=>`${side(s)}: ${g['side'+s]?esc(onName(g['side'+s])):'<i>libre</i>'}`).join(' · ');
    const st=g.status==='open'?'Esperando rival':g.status==='over'?(g.winner? (g.winner===mine?'Ganada':'Perdida'):'Terminada'):`Turno ${g.turn||1}/7${g.toMove&&mine?(g.toMove===mine?' · <b>te toca</b>':' · le toca al rival'):''}`;
    return `<div class="lrow"><div><b>${esc(g.title||'Partida')}</b><small>${who}<br>${st}</small></div>${btn}</div>`; };
  const mine=L.mine.slice().sort((a,b)=>(b.updated||0)-(a.updated||0));
  const open=L.open.filter(g=>g.host!==ON.uid);
  let h='';
  h+=`<div class="lbl">Tus partidas</div>`+(mine.length? mine.map(g=>row(g, g.status==='over'?`<button class="btn" data-act="onView" data-id="${g.id}">Ver</button>`:`<button class="btn pri" data-act="onResume" data-id="${g.id}">${g.status==='open'?'Abrir':'Continuar'}</button>`)).join('') : '<p class="small">Aún no tienes partidas en línea.</p>');
  h+=`<div class="lbl">Partidas abiertas de otros jugadores</div>`+(open.length? open.map(g=>row(g,`<button class="btn pri" data-act="onJoin" data-id="${g.id}">Unirme como ${side(g.sideI?'D':'I')}</button>`)).join('') : '<p class="small">No hay partidas esperando rival. Crea una y pide a tu rival que abra este artefacto.</p>');
  $('#lobbyList').innerHTML=h;
}
async function onlineCreate(side){
  const id='g'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  const seed=(Date.now()^(Math.random()*1e9))&0x7fffffff;
  const doc={ v:1, seed, title:`Partida de ${ON.names[ON.uid]||'un jugador'}`, host:ON.uid, sideI: side==='I'?ON.uid:null, sideD: side==='D'?ON.uid:null,
    players:[ON.uid], status:'open', responses:[], n:0, turn:1, toMove:'I', created:Date.now(), updated:Date.now() };
  try { await ON.db.doc('games/'+id).set(doc); }
  catch(e){ toast(e.code==='invalid_argument'?'No tienes permiso para crear partidas en este artefacto: pide acceso de Colaborador.':(e.code==='quota_exceeded'?'El artefacto ha llegado a su límite de partidas.':'No se pudo crear la partida.')); return; }
  onlineEnter(id, side, doc);
}
async function onlineJoin(id){
  const ref=ON.db.doc('games/'+id);
  try {
    const lease=await ref.acquire({holder:ON.uid, ttlMs:5000});
    if (!lease.acquired){ toast('Otra persona se está uniendo a esa partida. Prueba otra vez en un momento.'); return; }
    const snap=await ref.get(); if (!snap.exists){ toast('La partida ya no existe.'); return; }
    const g=snap.data(); const free=!g.sideI?'I':!g.sideD?'D':null;
    if (!free || g.status!=='open'){ toast('La partida ya tiene dos jugadores.'); return; }
    await ref.update({ ['side'+free]:ON.uid, players:[...g.players,ON.uid], status:'playing', updated:Date.now() });
    onlineEnter(id, free, {...g, ['side'+free]:ON.uid, status:'playing'});
  } catch(e){ toast(e.code==='invalid_argument'?'No tienes permiso para jugar en este artefacto: pide acceso de Colaborador.':'No se pudo unir a la partida.'); }
}
function onlineEnter(id, side, doc){
  onlineCloseLobby(); onlineLeaveGame();
  ON.id=id; ON.side=side; ON.doc=doc;
  startGame('ON', doc.seed, (doc.responses||[]).slice());
  try { localStorage.setItem('stronghold2e-online', JSON.stringify({id,side})); } catch(e){}
  const t=setTimeout(()=>toast('Sin conexión con la partida en línea todavía…'),10000);
  ON.gameUnsub=ON.db.doc('games/'+id).onSnapshot(s=>{ clearTimeout(t); if (!s.exists) return; onlineRemote(s.data()); }, e=>{ clearTimeout(t); toast('Se perdió la conexión con la partida ('+e.code+').'); });
  onlineStatus();
}
function onlineLeaveGame(){ if (ON.gameUnsub) try{ON.gameUnsub();}catch(e){} ON.gameUnsub=null; ON.id=null; if (ON.rtc){ ON.rtc=false; rtcClose(); } }
// llegan respuestas del rival: aplícalas en orden
function onlineRemote(d){
  ON.doc=d; const g=UI.game; if (!g || UI.mode!=='ON') return;
  const rs=d.responses||[];
  if (rs.length>g.responses.length){
    for (let i=g.responses.length;i<rs.length;i++){ const T=uxTrailPre(g,g.prompt,rs[i]); const err=g.respond(rs[i]); if (!err) uxTrailPost(T,g); if (err){ console.warn('online desync', err); UI.game=Game.replay(d.seed, rs.slice()); break; } }
    UI.sel=null; if (ON.rtc) save(); render(); schedule();
  }
  onlineStatus();
}
// tras una respuesta propia válida: guarda la lista completa (una escritura cada vez)
async function onlinePush(){
  if (!ON.id) return;
  if (ON.rtc){ if (!rtcSend({t:'state',responses:UI.game.responses.slice()})) toast('Sin conexión con tu rival: reconecta desde la pantalla de inicio.'); onlineStatus(); return; } if (ON.writing){ ON.pending=true; return; }
  ON.writing=true;
  try {
    do { ON.pending=false; const g=UI.game, G=g.G, p=g.prompt;
      await ON.db.doc('games/'+ON.id).update({ responses:g.responses.slice(), n:g.responses.length, turn:Math.min(G.turn,7), toMove:p&&p.player||null,
        status: p&&p.type==='over'?'over':'playing', winner:G.winner||null, updated:Date.now() });
    } while (ON.pending);
  } catch(e){ toast('No se pudo enviar tu jugada; se reintentará con la siguiente.'); }
  ON.writing=false; onlineStatus();
}
async function onlineResign(){
  if (!ON.id || !ON.doc) return;
  if (ON.rtc){ rtcSend({t:'resign',side:ON.side}); ON.doc=Object.assign({},ON.doc,{status:'over',resigned:ON.side,winner:ON.side==='I'?'D':'I'}); toast('Has abandonado la partida.'); onlineStatus(); return; }
  const other=ON.side==='I'?'D':'I';
  try { await ON.db.doc('games/'+ON.id).update({ status:'over', winner:other, resigned:ON.side, updated:Date.now() }); } catch(e){}
  toast('Has abandonado la partida.');
}
function onlineStatus(){
  const el=$('#onstat'); if (!el) return;
  if (UI.mode!=='ON'){ el.hidden=true; return; }
  el.hidden=false; const d=ON.doc||{}; const other=ON.side==='I'?'D':'I';
  const p=curPrompt();
  let t = `${ON.rtc?'Directo':'En línea'} · eres ${ON.side==='I'?'el Invasor':'el Defensor'}`;
  if (d.status==='open') t+=' · esperando a que se una tu rival';
  else if (d.status==='over' || (p&&p.type==='over')) t+= d.resigned ? (d.resigned===ON.side?' · abandonaste':' · tu rival abandonó: ganas') : ' · partida terminada';
  else if (p && p.player!==ON.side) t+=` · turno de ${esc(onName(d['side'+other]))}`;
  else t+=' · te toca';
  el.innerHTML=t+(ON.rtcDown?' · <b>conexión perdida</b>':'')+(ON.writing?' · enviando…':'');
}
function onlineResumeSaved(){ try { const s=JSON.parse(localStorage.getItem('stronghold2e-online')||'null'); return s; } catch(e){ return null; } }

