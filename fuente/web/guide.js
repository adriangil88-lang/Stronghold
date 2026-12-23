// ===== Reglamento consultable durante la partida =====
// Guía de reglas redactada para esta versión (resumen propio del reglamento v1.3, la hoja de acciones y las FAQ v2.0),
// con índice, búsqueda y un botón que abre la sección del paso que se está jugando.
// Las secciones de cartas, edificios, Objetivos, Planes y Órdenes de Héroe se generan a partir de los datos del juego,
// así que dicen exactamente lo mismo que el motor aplica.
const GUIDE_STATIC = [
 { id:'objetivo', t:'Objetivo y final', h:`
  <p>Un jugador es el <b>Invasor</b> (hordas de Goblins, Orcos y Trols) y el otro el <b>Defensor</b> de la fortaleza.</p>
  <ul><li>El <b>Invasor gana al instante</b> si abre brecha en una sección de muralla: en el cuerpo a cuerpo, su ventaja de Fuerza vence a todas las unidades defensoras de esa muralla y aún le sobra al menos 1 punto. Los Héroes no son unidades.</li>
  <li>El <b>Defensor gana</b> si la fortaleza resiste los <b>7 turnos</b> (marcador de ronda del tablero).</li></ul>` },
 { id:'prep', t:'Preparación', h:`
  <ul><li><b>Cartas del Invasor:</b> las de las fases 1 (Instrucciones, Recursos) y 6 (Maniobras y Órdenes) son fijas. De cada fase 2–5 se roban 3 cartas: las de las fases 2 y 3 forman la línea de juego y las de 4 y 5 van a la <b>reserva</b>, que es información pública. La línea va en orden de fase; dentro de una fase, el Invasor elige el orden. Para las primeras partidas se puede usar el juego de cartas predefinido (línea roja).</li>
  <li><b>Asentamientos:</b> 1 Goblin, 3 Orcos y 1 Trol en cada uno. Los <b>Merodeadores</b> (1 Goblin y 1 Orco) esperan en el lado Este. El Invasor empieza con 5 de madera.</li>
  <li><b>Objetivos:</b> el Invasor roba 3 y se queda 2, boca arriba.</li>
  <li><b>Planes de Defensa:</b> el Defensor roba 3 y se queda 2, ocultos.</li>
  <li><b>Defensor:</b> cada muralla empieza con las unidades marcadas en su color y 2 piezas de muralla. Garita: 1 Arquero. Cuarteles: 3 Arqueros, 1 Soldado y 1 Veterano. El Oficial empieza en la muralla C y el Guerrero en la F.</li></ul>` },
 { id:'turno', t:'Estructura del turno', h:`
  <ol><li><b>Acciones del Invasor:</b> resuelve sus cartas de izquierda a derecha (fases 1 a 6). Cada carta se usa como mucho una vez; la que se salta se pierde ese turno.</li>
  <li>Tras <b>cada</b> acción que da relojes de arena, el Defensor tiene su fase y debe gastarlos (ver «Relojes de arena»).</li>
  <li><b>Asalto:</b> combate a distancia y cuerpo a cuerpo.</li>
  <li><b>Fin de turno.</b></li></ol>` },
 { id:'relojes', t:'Relojes de arena y pago', h:`
  <ul><li>El Invasor paga sus cartas con unidades y madera de su <b>suministro</b>, nunca con unidades del tablero. Las unidades pagadas salen del juego y la madera vuelve a la reserva.</li>
  <li>Por cada unidad pagada, el Defensor recibe <b>1 reloj de arena</b>, más los relojes extra que indique la carta.</li>
  <li>En cada turno el Defensor recibe <b>2 relojes extra</b> tras la primera acción del Invasor (en el primer turno, 4 + 2 = 6).</li>
  <li>El Defensor <b>debe gastar todos</b> sus relojes después de cada acción del Invasor; los que no pueda gastar se pierden. Si una acción no le da relojes, el Invasor sigue directamente.</li>
  <li>Los relojes invertidos en una acción de edificio que aún no se ha completado se quedan allí para fases y turnos siguientes.</li></ul>` },
 { id:'cartas', t:'Cartas del Invasor', dyn:'cards' },
 { id:'rituales', t:'Rituales', h:`
  <ul><li>Al jugar un Ritual, el Invasor coloca su ficha objetivo y, si quiere, hasta 2 fichas de farol, en espacios distintos y boca abajo. No hace falta colocar las tres.</li>
  <li>Una ficha se revela cuando se usa ese espacio; los faroles no tienen efecto.</li>
  <li>Los Rituales caducan al final del turno.</li>
  <li>Cada Ritual se paga sacrificando Goblins (cuentan para el Objetivo Sangre mágica).</li></ul>` },
 { id:'equipo', t:'Equipo y Entrenamiento: límites', h:`
  <ul><li>Equipo: como mucho 2 fichas <b>distintas</b> por muralla. Se puede poner en una muralla sin invasores.</li>
  <li>Entrenamiento: como mucho 2 fichas distintas por Trinchera (no cuentan Artilleros, Instructor ni Saboteador).</li>
  <li>Máquinas de asedio: como mucho 4 en total. Cada máquina tiene su propio mazo de 2 impactos y 4 fallos: un fallo se retira del mazo y un impacto vuelve y se baraja.</li></ul>` },
 { id:'maniobra', t:'Maniobras', h:`
  <ul><li>La carta de Maniobra permite una <b>Maniobra menor</b> (hasta 5 unidades por origen, 3 relojes para el Defensor), una <b>mayor</b> (hasta 7 por origen, 5 relojes) o ambas, en cualquier orden. Cada una se hace una vez y completa, y al menos una por turno.</li>
  <li>Orden de movimientos de cada Maniobra: <b>Túnel</b> → <b>Trincheras a murallas</b> → <b>Asentamientos a Trincheras</b> → <b>suministro a Asentamientos</b>. Los límites se cuentan por cada origen (y por cada Asentamiento al salir del suministro).</li>
  <li>Las unidades siguen los caminos y <b>nunca retroceden</b>; las de las murallas no se retiran. En el lado Este se puede ir de Trinchera a Trinchera: hay que pasar por la 6 para llegar a la 7.</li>
  <li>Al llegar unidades a la última Trinchera se les unen los <b>Merodeadores</b>, en cada Maniobra; son un extra y no cuentan para el límite.</li>
  <li>Una muralla admite tantos invasores como espacios tenga (más 1 por Escalera). Las unidades que van a caer en una Trampa del camino no necesitan sitio en el destino.</li>
  <li><b>Trampas:</b> están ocultas y se revelan la primera vez que alguien pasa por su camino. Trampa de Trol: mata 1 Trol. Trampa de Goblin: mata a todos los Goblins del grupo. Trampa de Torre: detiene a la Torre de asedio en esa Maniobra (vuelve a su origen). Hay una sola Trampa por camino y se queda toda la partida.</li>
  <li>El Defensor recibe los relojes de la Maniobra cuando terminan todos los movimientos y las Órdenes.</li></ul>` },
 { id:'ordenes', t:'Órdenes del Invasor', h:`
  <ul><li>Tras moverse, el Invasor coloca <b>una Orden boca arriba gratis</b> o <b>varias boca abajo por 1 reloj</b> para el Defensor. Una por muralla, y solo en murallas donde tenga unidades. Los números de las fichas no significan nada: cuenta solo el color.</li>
  <li>Se resuelven en el cuerpo a cuerpo, antes de comparar la Fuerza, en el orden que elija el Invasor. Si mueren todas las unidades de esa muralla, la Orden se retira sin efecto.</li>
  <li><b>Furia Goblin:</b> los Goblins de esa muralla tienen Fuerza 3 en este combate y mueren al final. Si gana el Defensor, mueren antes de quitar las bajas.</li>
  <li><b>Detonación Orca:</b> al menos un Orco se sacrifica; cada Orco sacrificado destruye 1 pieza de muralla.</li>
  <li><b>Llamada de los Trols:</b> un Trol de ese lado avanza un paso hacia la muralla (le afectan las Trampas). Si es posible, al menos uno debe obedecer.</li></ul>` },
 { id:'defensor', t:'Fase del Defensor', h:`
  <ul><li><b>Mover</b> una unidad a un espacio conectado: 1 reloj. Solo los Arqueros pueden estar en las Torres. No se puede mover a la Forja, el Taller, los Exploradores, el Hospital ni la Catedral. Cuarteles, Garita y Patio están conectados con todo. Las murallas a los lados de la puerta no son contiguas; las de los dos lados de una Torre sí.</li>
  <li><b>Intercambiar</b> dos unidades de espacios contiguos: 1 reloj. Dos Héroes en murallas contiguas también pueden intercambiarse.</li>
  <li><b>Héroes:</b> el Oficial (Fuerza 3) y el Guerrero (Fuerza 2) solo van a murallas y al Patio, un Héroe por muralla. No mueren ni cuentan como unidades.</li>
  <li><b>Invertir</b> relojes en una acción de edificio. Al reunir los relojes que cuesta, se completa de inmediato y el Defensor elige el objetivo. Cada acción se completa una vez por turno (Entrenamiento se puede repetir). Un Saboteador encarece en 1 reloj las acciones de su edificio.</li>
  <li><b>Órdenes de Héroe:</b> cada Héroe puede dar una por turno y cada orden se usa una vez por turno. Son gratis. Una unidad movida así puede volver a moverse pagando relojes.</li>
  <li><b>Planes de Defensa:</b> se juegan en cualquiera de sus fases o justo antes del combate a distancia y del cuerpo a cuerpo.</li></ul>` },
 { id:'edificios', t:'Edificios y acciones del Defensor', dyn:'buildings' },
 { id:'heroorders', t:'Órdenes de Héroe', dyn:'heroorders' },
 { id:'distancia', t:'Asalto: combate a distancia', h:`
  <p>En este orden:</p>
  <ol><li><b>Cañones</b> (en el orden que elija el Defensor): cada uno roba una carta de Impacto del Defensor y mata una unidad de las indicadas (si hay varias, elige el Defensor) en su objetivo: un Asentamiento de su lado o una Trinchera enfrente o adyacente, según la tabla de alcance de las FAQ. El Maestro en trincheras los anula.</li>
  <li><b>Máquinas de asedio</b> (en el orden que elija el Invasor): cada una roba de su mazo. La Ballesta mata 1 defensor y 1 invasor de la muralla objetivo; la Catapulta y el Trabuquete destruyen 1 pieza de muralla (si no hay, un Caldero; si no, el equipo de la Torre, nunca a sus Arqueros). Una máquina con Malfunción no dispara.</li>
  <li><b>Arqueros:</b> los de murallas sin invasores disparan a Trincheras conectadas, y los de las Torres a las de enfrente. Cada Arquero suma 1 de Fuerza contra una Trinchera; para matar una unidad hace falta Fuerza igual o mayor que la suya. La Cobertura los anula. Con la Bendición, todos los Arqueros de ese lado disparan juntos a una sola Trinchera.</li></ol>` },
 { id:'cuerpo', t:'Asalto: cuerpo a cuerpo', h:`
  <p>En cada muralla con invasores (salvo la del Resplandor), en este orden:</p>
  <ol><li><b>Calderos:</b> el de Trol mata 1 Trol, el de Orco 1 Orco y el de Goblin a todos los Goblins. Actúan en cada Asalto. No actúan si hay una Torre de asedio.</li>
  <li><b>Lanzas</b> (en el orden que elija el Defensor): atacan una muralla adyacente a su Torre y, con impacto, matan al invasor más débil de los que indica la carta.</li>
  <li><b>Veneno</b> (mata 1 Arquero si hay invasores) y <b>Órdenes</b> del Invasor.</li>
  <li><b>Comparación de Fuerza</b> (ver «Fuerza»). Quien pierde elimina unidades hasta cubrir la ventaja, elegidas por el rival (regla de oro), reduciéndola a 0 si puede y nunca más. Las piezas de muralla no absorben bajas. Si la ventaja del Invasor supera la Fuerza de todas las unidades defensoras, abre brecha y gana.</li>
  <li><b>Hospital:</b> los defensores muertos van al Hospital.</li></ol>` },
 { id:'fuerza', t:'Fuerza', h:`
  <table class="gtab"><tr><th>Invasor</th><th>Defensor</th></tr>
  <tr><td>Goblin 1 · Orco 2 · Trol 3</td><td>Arquero 1 · Soldado 2 · Veterano 3</td></tr>
  <tr><td>Estandarte +1</td><td>Cada pieza de muralla +1 (no con Torre de asedio)</td></tr>
  <tr><td>Furia Goblin: Goblins a 3</td><td>Oficial 3 · Guerrero 2</td></tr>
  <tr><td></td><td>Ventana voladiza +1 (con Arquero en su Torre)</td></tr></table>` },
 { id:'fin', t:'Fin de turno', h:`
  <ul><li>Del Hospital vuelven 2 unidades al Patio (a elección del Defensor); el resto va a su reserva.</li>
  <li>Se retiran los Rituales, las Órdenes, la Bendición y el Resplandor. La Malfunción se retira tras el Asalto. El resto del equipo permanece.</li>
  <li>Las acciones completadas vuelven a estar disponibles y los relojes de las incompletas se quedan.</li>
  <li>Avanza el marcador de ronda. Si era el 7.º turno, gana el Defensor.</li></ul>` },
 { id:'objs', t:'Objetivos del Invasor', dyn:'objectives' },
 { id:'planes', t:'Planes de Defensa', dyn:'plans' },
 { id:'faq', t:'FAQ aplicadas e interpretaciones', h:`
  <p>Las FAQ oficiales v2.0 mandan sobre el reglamento. Lo que el reglamento deja abierto se resuelve así:</p>
  <ul><li>«Destruir una sección de muralla» es dejarla sin piezas de muralla (los Calderos no cuentan). Sigue contando aunque después se reconstruya.</li>
  <li>Hay 7 Torres; las dos de la puerta no tienen espacios. El alcance de cada Cañón sigue la tabla de las FAQ.</li>
  <li>Vendaval revelado sin relojes para pagarlo: el movimiento se cancela y se pierde el reloj.</li>
  <li>El Arquero sacrificado en la Garita y las unidades descartadas por ¡Esto es Agaria! o La esperanza de Farlorn salen del juego.</li>
  <li>Piedras de sangre funciona también con Catapulta y Trabuquete.</li>
  <li>Túnel: 1 unidad en cada Maniobra. Intendente: 1 unidad por Intendente en cada Maniobra.</li>
  <li>¡Esto es Agaria! se resuelve tras el cuerpo a cuerpo de esa muralla.</li>
  <li>El Espía solo se coloca en una carta aún disponible ese turno.</li>
  <li>Resplandor: no hay máquinas, Lanzas ni cuerpo a cuerpo en esa muralla.</li>
  <li>Donde el reglamento no fija un orden, lo elige quien controla los elementos.</li></ul>
  <p><a href="auditoria.html" target="_blank" rel="noopener">Auditoría completa, regla a regla</a></p>` },
];
const GUIDE_CTX = { maneuverChoice:'maniobra', setupCards:'prep', pickObjectives:'objs', pickPlans:'planes', briefing:'cartas', resources:'cartas', card:'cartas', siege:'cartas', mantelet:'cartas',
  chooseArea:'cartas', defTurn:'defensor', sabComplete:'edificios', chooseCauldron:'edificios', chooseTower:'edificios', removeHeroOrder:'planes', planWindow:'planes',
  maneuverMove:'maniobra', orders:'ordenes', callTroll:'ordenes', detonate:'ordenes', fireOrder:'ordenes',
  cannonTarget:'distancia', machineTarget:'distancia', volley:'distancia', pick:'cuerpo', poleTarget:'cuerpo', hospital:'fin', over:'objetivo' };
const GUIDE = { sec:'objetivo', q:'' };
function guideCardImg(c){ return ASSETS['card_'+c] ? `<button class="gcard" data-act="zoomcard" data-c="${c}"><img src="${ASSETS['card_'+c]}" alt=""></button>` : ''; }
function guideDyn(kind){
  if (kind==='cards'){
    let h='<p>Toca una carta para verla en grande.</p>';
    for (const ph of [1,2,3,4,5,6]){
      const ks=Object.keys(ACTIONS).filter(k=>ACTIONS[k].ph===ph);
      h+=`<h4>Fase ${ph} · ${PHASE_NAMES[ph]}</h4>`;
      for (const k of ks){ const A=ACTIONS[k];
        const pay = A.pay ? A.pay.map(p=>Object.keys(p).map(u=>p[u]+' '+(p[u]>1?INV_PL[u]:INV_NAME[u])).join(' + ')).join(' o ') : '';
        h+=`<div class="gitem">${guideCardImg(A.card)}<div><b>${esc(A.name)}</b>${A.ritual?' <i>(Ritual)</i>':''}<br>${esc(A.desc)}${pay||A.wood?`<br><small>Coste: ${[pay, A.wood?A.wood+' de madera':''].filter(Boolean).join(' y ')}${A.max?` · máximo ${A.max} fichas`:''}</small>`:''}</div></div>`; }
    }
    return h;
  }
  if (kind==='buildings'){
    let h='';
    for (const b of ['forge','workshop','scouts','cathedral','barracks','guards']){
      h+=`<h4>${BUILDINGS[b].name}</h4>`;
      for (const k of Object.keys(DACTIONS).filter(k=>DACTIONS[k].b===b)){ const D=DACTIONS[k];
        h+=`<div class="gitem"><div><b>${esc(D.name)}</b> · ${D.cost} reloj${D.cost>1?'es':''}<br>${esc(D.desc)}</div></div>`; }
    }
    return h+'<h4>Hospital</h4><p>Recibe a los defensores muertos en el cuerpo a cuerpo; al final del turno 2 vuelven al Patio.</p>'+
      '<p><small>Límites de fichas: 3 Cañones, 3 Lanzas, 3 Ventanas, 3 Escaleras y 3 Calderos de cada tipo, 3 Trampas de cada tipo, 1 Malfunción, 3 Espías. Cuarteles: hasta 3 Arqueros, 2 Soldados y 2 Veteranos.</small></p>';
  }
  if (kind==='heroorders') return Object.keys(HERO_ORDERS).map(k=>`<div class="gitem"><img class="gho" src="${ASSETS['tile_ho'+k.slice(1)]}" alt=""><div><b>${esc(HERO_ORDERS[k].name)}</b><br>${esc(HERO_ORDERS[k].desc)}</div></div>`).join('');
  if (kind==='objectives') return '<p>Cuando el Invasor cumple un Objetivo, aplica su ventaja. Los marcados «permanece» siguen activos el resto de la partida.</p>'+
    Object.values(OBJECTIVES).map(o=>`<div class="gitem">${guideCardImg(o.card)}<div><b>${esc(o.name)}</b>${o.stay?' <i>(permanece)</i>':''}<br><u>Meta:</u> ${esc(o.goal)}<br><u>Ventaja:</u> ${esc(o.reward)}</div></div>`).join('');
  if (kind==='plans') return '<p>Cada Plan tiene una ventaja y un «pero».</p>'+
    Object.values(PLANS).map(p=>`<div class="gitem">${guideCardImg(p.card)}<div><b>${esc(p.name)}</b><br><u>Ventaja:</u> ${esc(p.good)}<br><u>Pero:</u> ${esc(p.bad)}</div></div>`).join('');
  return '';
}
const GUIDE_TOOLS = { id:'herram', t:'Herramientas de la partida', h:`
  <ul><li><b>🎬 Repetir turno del rival:</b> vuelve a mostrar, a ½× o a velocidad normal, lo que hizo el rival desde tu última acción. La cámara sigue cada jugada y marca el lugar con un aro amarillo.</li>
  <li><b>🎥 Cámara de la IA:</b> mientras juega la IA, la cámara te guía hasta el lugar donde actúa y la barra superior cuenta lo que hace. Se puede elegir ½× o 1× (menú ☰ o la propia barra) y desactivar la cámara.</li>
  <li><b>↶ Deshacer:</b> permite volver a cualquier punto de tu turno (no más atrás de lo que hizo el rival). Si lo que deshaces incluía azar (robos de cartas, tiradas de máquinas…), al repetirlo el azar se vuelve a sortear y el resultado puede ser distinto.</li>
  <li><b>📄 Documentos PDF:</b> el reglamento original, las hojas de ayuda y las cartas de Planes de Defensa, con desplegable para elegir el documento y buscador de palabras.</li></ul>` };
function guideSections(){ return [...GUIDE_STATIC.map(s=>({...s, h:s.dyn?guideDyn(s.dyn):s.h})), GUIDE_TOOLS, { id:'notas', t:'Sobre esta versión', h:(document.getElementById('rulesNotesT')?.content.firstElementChild?.innerHTML)||'' }]; }
function guideRender(){
  const secs=guideSections(), q=GUIDE.q.trim().toLowerCase();
  const norm=s=>s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
  const nq=norm(q);
  $('#guideIdx').innerHTML=secs.map(s=>`<button class="chip${s.id===GUIDE.sec&&!q?' on':''}" data-act="guideSec" data-s="${s.id}">${esc(s.t)}</button>`).join('');
  let body;
  if (q){
    const hits=[];
    for (const s of secs){ const div=document.createElement('div'); div.innerHTML=s.h;
      const parts=[...div.querySelectorAll('li,p,.gitem,tr')].filter(el=>norm(el.textContent).includes(nq) && !el.parentElement.closest('.gitem,li'));
      if (parts.length || norm(s.t).includes(nq)) hits.push(`<h3>${esc(s.t)}</h3>`+(parts.length? parts.map(el=>el.tagName==='LI'?`<ul><li>${el.innerHTML}</li></ul>`:el.tagName==='TR'?`<table class="gtab">${el.outerHTML}</table>`:el.outerHTML).join('') : s.h)); }
    body = hits.length ? hits.join('') : '<p>No hay nada con esas palabras.</p>';
  } else { const s=secs.find(x=>x.id===GUIDE.sec)||secs[0]; body=`<h3>${esc(s.t)}</h3>`+s.h; }
  const el=$('#guideBody'); el.innerHTML=body; el.scrollTop=0;
  if (q) guideMark(el, nq, norm);
}
function guideMark(root, nq, norm){
  const w=document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const ns=[]; while(w.nextNode()) ns.push(w.currentNode);
  for (const n of ns){ const t=n.nodeValue, i=norm(t).indexOf(nq); if (i<0) continue;
    const m=document.createElement('mark'); const r=document.createRange(); r.setStart(n,i); r.setEnd(n,i+nq.length); try { r.surroundContents(m); } catch(e){} }
}
function guideOpen(sec){
  if (sec) GUIDE.sec=sec; GUIDE.q=''; $('#guideQ').value='';
  $('#guide').hidden=false; $('#menu').hidden=true; guideRender();
}
function guideContext(){ const p=curPrompt(); return (p && GUIDE_CTX[p.type]) || 'turno'; }

document.addEventListener('input', e=>{ if (e.target && e.target.id==='guideQ'){ GUIDE.q=e.target.value; guideRender(); } });
document.addEventListener('keydown', e=>{ if (e.key==='Escape' && !$('#guide').hidden && $('#cardzoom').hidden) $('#guide').hidden=true; });

