// ===== Pulido de UX: sonido, vibración, impactos, barra de fase, vista previa del asalto, resumen de la IA, tutorial y accesibilidad =====
// No toca el motor: sólo lee G.log / G.step / el prompt tras cada render().
const POL = { on:true, vol:0.6, music:true, haptic:true, reduce:false, cb:false, scale:1, tut:false, ...(function(){ try{ return JSON.parse(localStorage.getItem('sh-pol')||'{}'); }catch(e){ return {}; } })() };
if (POL.reduce===false && window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches && !localStorage_get('sh-pol')) POL.reduce=true;
function polSave(){ try{ localStorage.setItem('sh-pol',JSON.stringify(POL)); }catch(e){} }

// ---------- audio sintetizado (sin archivos) ----------
const SND = { ctx:null, master:null, mus:null, phase:null };
function sndInit(){
  if (SND.ctx) { if (SND.ctx.state==='suspended') SND.ctx.resume(); return; }
  const C=window.AudioContext||window.webkitAudioContext; if (!C) return;
  SND.ctx=new C(); SND.master=SND.ctx.createGain(); SND.master.gain.value=POL.on?POL.vol:0; SND.master.connect(SND.ctx.destination);
  sndMusic();
}
function sndTone(f,t0,dur,type,vol,f2){ const c=SND.ctx; if (!c||!POL.on) return; const o=c.createOscillator(), g=c.createGain(); o.type=type||'sine'; o.frequency.setValueAtTime(f,c.currentTime+t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2,c.currentTime+t0+dur);
  g.gain.setValueAtTime(0.0001,c.currentTime+t0); g.gain.exponentialRampToValueAtTime(vol||0.2,c.currentTime+t0+0.01); g.gain.exponentialRampToValueAtTime(0.0001,c.currentTime+t0+dur); o.connect(g); g.connect(SND.master); o.start(c.currentTime+t0); o.stop(c.currentTime+t0+dur+0.05); }
function sndNoise(t0,dur,vol,freq){ const c=SND.ctx; if (!c||!POL.on) return; const n=Math.floor(c.sampleRate*dur), b=c.createBuffer(1,n,c.sampleRate), d=b.getChannelData(0); for (let i=0;i<n;i++) d[i]=(Math.random()*2-1)*(1-i/n);
  const s=c.createBufferSource(); s.buffer=b; const f=c.createBiquadFilter(); f.type='lowpass'; f.frequency.value=freq||1200; const g=c.createGain(); g.gain.value=vol||0.3; s.connect(f); f.connect(g); g.connect(SND.master); s.start(c.currentTime+t0); }
const SFX = {
  click(){ sndTone(520,0,0.06,'triangle',0.12); },
  move(){ sndTone(180,0,0.12,'triangle',0.15,120); sndNoise(0,0.06,0.08,600); },
  hit(){ sndNoise(0,0.18,0.35,900); sndTone(110,0,0.18,'sawtooth',0.18,60); },
  kill(){ sndNoise(0,0.12,0.25,1500); sndTone(260,0,0.1,'square',0.1,90); },
  cannon(){ sndNoise(0,0.5,0.55,500); sndTone(70,0,0.45,'sine',0.4,35); },
  machine(){ sndNoise(0,0.22,0.3,800); sndTone(150,0,0.3,'sawtooth',0.15,70); },
  miss(){ sndTone(300,0,0.25,'sine',0.1,160); },
  cauldron(){ sndNoise(0,0.45,0.3,2500); sndTone(90,0,0.3,'sine',0.15); },
  card(){ sndNoise(0,0.07,0.15,4000); sndTone(700,0.03,0.07,'triangle',0.08); },
  breach(){ sndNoise(0,0.7,0.6,400); sndTone(60,0,0.7,'sawtooth',0.35,30); },
  phase(){ sndTone(392,0,0.18,'triangle',0.14); sndTone(523,0.12,0.25,'triangle',0.14); },
  turn(){ sndTone(330,0,0.12,'sine',0.14); sndTone(440,0.1,0.18,'sine',0.14); },
  win(){ [523,659,784,1047].forEach((f,i)=>sndTone(f,i*0.14,0.4,'triangle',0.18)); },
  lose(){ [392,330,262,196].forEach((f,i)=>sndTone(f,i*0.2,0.5,'sawtooth',0.12)); }
};
function sfx(n){ if (!POL.on||!SND.ctx) return; try{ SFX[n]&&SFX[n](); }catch(e){} }
function sndMusic(){ const c=SND.ctx; if (!c||SND.mus) return; const g=c.createGain(); g.gain.value=0; g.connect(SND.master); SND.mus=g; SND.oscs=[55,82.4,110].map((f,i)=>{ const o=c.createOscillator(); o.type=i?'sine':'triangle'; o.frequency.value=f; const og=c.createGain(); og.gain.value=i?0.35:0.5; o.connect(og); og.connect(g); o.start(); return o; }); sndMusicSync('calm'); }
function sndMusicSync(mood){ if (!SND.mus) return; const c=SND.ctx, t=c.currentTime; SND.mus.gain.linearRampToValueAtTime(POL.music&&POL.on?(mood==='war'?0.05:0.03):0,t+1.5); const base=mood==='war'?[49,73.4,98]:[55,82.4,110]; SND.oscs.forEach((o,i)=>o.frequency.linearRampToValueAtTime(base[i],t+2)); }
function polHaptic(ms){ if (POL.haptic && navigator.vibrate) try{ navigator.vibrate(ms); }catch(e){} }

// ---------- efectos visuales ----------
function polFlash(cls){ if (POL.reduce) return; const w=$('#mapwrap'); if (!w) return; w.classList.remove('pol-shake','pol-flash'); void w.offsetWidth; w.classList.add(cls); setTimeout(()=>w.classList.remove(cls),500); }

// ---------- eventos del registro ----------
const POLE = { last:null, phase:'', turn:0, who:'', over:false };
const LOGSFX = [ [/FORTALEZA HA CAÍDO|brecha/,'breach','shake',[40,60,80]], [/Cañón/,'cannon','shake',[60]], [/Ballesta|Catapulta|Trabuquete|impacto!/,'machine','shake',[40]], [/fallo|falla|no alcanza/,'miss','',null], [/Caldero/,'cauldron','flash',[30]], [/Mueren/,'kill','flash',[20]], [/Lanza|Veneno|cuerpo a cuerpo|gana con ventaja/,'hit','',null] ];
function polNewLog(G){ const L=G.log; if (!L.length) return []; let i=POLE.last?L.lastIndexOf(POLE.last):-1; const n=i>=0?L.slice(i+1):(POLE.last?L.slice(-12):[]); POLE.last=L[L.length-1]; return n.slice(-25); }
function polAfter(){
  const g=UI.game; if (!g) return; const G=g.G, p=curPrompt();
  const lines=polNewLog(G); const seen=new Set(); let delay=0;
  for (const e of lines){ for (const [re,s,vis,hap] of LOGSFX){ if (re.test(e.txt)){ if (!seen.has(s)){ seen.add(s); setTimeout(()=>{ sfx(s); if (vis==='shake') polFlash('pol-shake'); else if (vis==='flash') polFlash('pol-flash'); if (hap) polHaptic(hap); },delay); delay+=140; } break; } } }
  const ph=(G.step||'')+'|'+(G.phaseName||''); if (POLE.phase && ph!==POLE.phase){ sfx('phase'); polBanner(G.step==='assault'?'⚔ Asalto':G.step==='end'?'Fin de turno':(G.phaseName||'')); sndMusicSync(G.step==='assault'?'war':'calm'); } POLE.phase=ph;
  if (POLE.turn && G.turn!==POLE.turn && G.turn<=7) polBanner('Turno '+G.turn+' de 7'); POLE.turn=G.turn;
  if (p&&p.type==='over'&&!POLE.over){ POLE.over=true; setTimeout(()=>sfx(UI.human[G.winner]?'win':'lose'),300); } if (!p||p.type!=='over') POLE.over=false;
  polBar(G,p); polSummary(G,p);
}
function polBanner(t){ if (!t||POL.reduce) return; let el=$('#polban'); if (!el){ el=document.createElement('div'); el.id='polban'; document.body.appendChild(el); } el.textContent=t; el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); }

// ---------- barra de fase + vista previa del asalto ----------
function polAssaultPreview(G){ if (G.step!=='assault') return ''; const rows=[]; for (const w of WALL_IDS){ const W=G.walls[w]; if (!tot(W.iu)) continue; const a=invMeleeStr(G,w,false), d=defMeleeStr(G,w); const br=a>d&&tot(W.du)>=0; rows.push(`<span class="pv ${a>d?'br':a===d?'eq':'ok'}" title="Fuerza invasora sin Furia contra fuerza defensora en la muralla ${w}">${w}: ${a}↔${d}</span>`); } return rows.length?`<span class="pvl">Fuerzas (sin Furia):</span>${rows.join('')}`:''; }
function polBar(G,p){ let el=$('#polbar'); const top=$('#top'); if (!top) return; if (!el){ el=document.createElement('div'); el.id='polbar'; top.insertAdjacentElement('afterend',el); }
  if (!p){ el.hidden=true; return; } el.hidden=false; const mine=isHumanTurn();
  el.className='polbar '+(mine?'mine':'ai')+(p.player==='I'?' inv':' def');
  el.innerHTML=`<span class="pdot"></span><b>${mine?'Te toca':(UI.mode==='ON'?'Rival':'IA')}</b> · ${esc(promptLabel(p)||'')}${G.hg>0&&p.player==='D'?` · ⏳ ${G.hg}`:''}${polAssaultPreview(G)?'<span class="pvw">'+polAssaultPreview(G)+'</span>':''}`; }

// ---------- resumen de lo que hizo la IA desde tu última decisión ----------
const POLS = { since:null, text:'' };
function polSummary(G,p){ let el=$('#polsum'); const mine=p&&isHumanTurn();
  if (!mine){ if (!POLS.buf) POLS.buf=[]; return; }
  if (!el){ el=document.createElement('div'); el.id='polsum'; $('#polbar').insertAdjacentElement('afterend',el); }
  const key=G.cardIdx+'|'+G.turn+'|'+(G.log.length); if (POLS.key===key) return; POLS.key=key;
  const L=G.log; const from=POLS.mark!=null&&POLS.mark<=L.length?POLS.mark:Math.max(0,L.length-6); const rec=L.slice(from).filter(e=>!/^Turno|^Fase/.test(e.txt)).slice(-5);
  POLS.mark=L.length; if (rec.length) POLS.last=rec;
  const show=POLS.last||[]; el.hidden=!show.length||UX.uiMode==='phone'&&false; el.innerHTML=show.length?`<button class="linkbtn" data-act="polsum">Qué ha pasado ▾</button><div class="polsl" hidden>${show.map(e=>'<div>'+esc(e.txt)+'</div>').join('')}</div>`:''; }

// ---------- ajustes ----------
function polApplyCss(){ const b=document.body; b.classList.toggle('pol-rm',!!POL.reduce); b.classList.toggle('pol-cb',!!POL.cb); document.documentElement.style.fontSize=(POL.scale*100)+'%'; if (SND.master) SND.master.gain.value=POL.on?POL.vol:0; sndMusicSync(UI.game&&UI.game.G.step==='assault'?'war':'calm'); }
function polMenu(){ const m=$('#menu'); if (!m||$('#polset')) return; const d=document.createElement('div'); d.id='polset'; d.innerHTML=`<div class="lbl" style="color:var(--muted)">Sonido y accesibilidad</div>
  <div class="row"><button class="chip" data-act="polTog" data-k="on">🔊 Sonido</button><button class="chip" data-act="polTog" data-k="music">🎵 Música</button><button class="chip" data-act="polTog" data-k="haptic">📳 Vibración</button></div>
  <div class="row"><button class="chip" data-act="polVol" data-d="-0.2">Vol −</button><button class="chip" data-act="polVol" data-d="0.2">Vol +</button><button class="chip" data-act="polTog" data-k="reduce">🐢 Menos movimiento</button></div>
  <div class="row"><button class="chip" data-act="polTog" data-k="cb">🎨 Modo daltónico</button><button class="chip" data-act="polScale" data-d="-0.1">A−</button><button class="chip" data-act="polScale" data-d="0.1">A+</button><button class="chip" data-act="tutorial">🎓 Tutorial</button></div>`;
  const q=m.querySelector('[data-act=quit]'); m.insertBefore(d,q); polSync(); }
function polSync(){ document.querySelectorAll('[data-act=polTog]').forEach(b=>b.classList.toggle('on',!!POL[b.dataset.k])); }
function polAct(a,d){ switch(a){
  case 'polTog': POL[d.k]=!POL[d.k]; polSave(); polApplyCss(); polSync(); if (d.k==='on'||d.k==='music') sndInit(); sfx('click'); return true;
  case 'polVol': POL.vol=Math.min(1,Math.max(0.1,POL.vol+(+d.d))); polSave(); polApplyCss(); sfx('click'); toast('Volumen '+Math.round(POL.vol*100)+'%'); return true;
  case 'polScale': POL.scale=Math.min(1.4,Math.max(0.8,Math.round((POL.scale+(+d.d))*10)/10)); polSave(); polApplyCss(); return true;
  case 'polsum': { const x=$('.polsl'); if (x) x.hidden=!x.hidden; return true; }
  case 'tutorial': tutStart(); return true;
  case 'tutNext': tutNext(); return true; case 'tutSkip': tutEnd(); return true; }
  return false; }

// ---------- tutorial de la interfaz ----------
const TUT = { i:-1, steps:[
  {sel:'#polbar', t:'Aquí ves siempre quién actúa y qué se espera de ti. «Te toca» se ilumina cuando es tu turno.'},
  {sel:'#mapwrap', t:'El mapa: arrastra para moverte, pellizca para ampliar. Los botones Oeste/Centro/Este centran cada sector; 3D cambia la vista.'},
  {sel:'#prompt', t:'En este panel eliges lo que puedes hacer. Sólo aparecen las opciones legales de ese momento.'},
  {sel:'[data-act=rulesCtx]', t:'El libro de reglas abre directamente la regla del paso en el que estás.'},
  {sel:'[data-act=undo]', t:'Deshacer: vuelve a cualquier decisión anterior de tu turno.'},
  {sel:'[data-act=menu]', t:'Menú: velocidad de la IA, sonido, daltónico, tamaño de letra y este tutorial.'} ] };
function tutStart(){ $('#menu').hidden=true; if (!UI.game) { toast('Empieza una partida para ver el tutorial.'); return; } TUT.i=-1; tutNext(); }
function tutNext(){ TUT.i++; let el=$('#tut'); if (!el){ el=document.createElement('div'); el.id='tut'; document.body.appendChild(el); } document.querySelectorAll('.tuthl').forEach(x=>x.classList.remove('tuthl'));
  if (TUT.i>=TUT.steps.length){ tutEnd(); return; } const s=TUT.steps[TUT.i]; const t=document.querySelector(s.sel); if (t) t.classList.add('tuthl');
  el.hidden=false; el.innerHTML=`<div class="tutc"><p>${s.t}</p><div class="row"><button class="btn" data-act="tutSkip">Saltar</button><button class="btn pri" data-act="tutNext">${TUT.i===TUT.steps.length-1?'Entendido':'Siguiente ('+(TUT.i+1)+'/'+TUT.steps.length+')'}</button></div></div>`; }
function tutEnd(){ const el=$('#tut'); if (el) el.hidden=true; document.querySelectorAll('.tuthl').forEach(x=>x.classList.remove('tuthl')); POL.tut=true; polSave(); }

// ---------- enganche ----------
(function(){
  const r0=render; render=function(){ r0(); try{ polAfter(); }catch(e){ console.error(e); } };
  document.addEventListener('pointerdown',()=>{ sndInit(); },{once:false,passive:true});
  document.addEventListener('click',e=>{ const b=e.target.closest&&e.target.closest('[data-act]'); if (!b) return; const a=b.dataset.act; if (a.startsWith('pol')||a.startsWith('tut')){ if (polAct(a,b.dataset)) e.stopImmediatePropagation(); return; } if (SND.ctx&&!b.classList.contains('dis')) sfx('click'); },true);
  polMenu(); polApplyCss();
  const first=()=>{ if (!POL.tut && UI.game){ setTimeout(tutStart,800); } };
  setInterval(()=>{ if (!POL.tut && UI.game && !$('#app').hidden){ POL.tut=true; polSave(); setTimeout(tutStart,600); } },1500);
})();

// ---------- ventana de elección genérica (p. ej. Trinchera que ignora el Intendente) ----------
function polChoose(title,opts,cb){ let el=document.getElementById('polch'); if (!el){ el=document.createElement('div'); el.id='polch'; document.body.appendChild(el); }
  el.hidden=false; el.innerHTML='<div class="polchc"><p>'+esc(title)+'</p>'+opts.map((o,i)=>'<button class="btn pri" data-i="'+i+'">'+esc(o.t)+'</button>').join('')+'<button class="btn" data-i="x">Cancelar</button></div>';
  el.onclick=e=>{ const b=e.target.closest('button'); if (!b) return; e.stopPropagation(); el.hidden=true; if (b.dataset.i!=='x') cb(opts[+b.dataset.i].v); }; }
