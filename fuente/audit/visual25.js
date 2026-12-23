// Prueba visual (ítem 5): móvil vertical y horizontal, 2D y 3D baja. Mide desbordes, ventanas, arrastre, consola.
const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
 const out={}; let bad=0;
 for (const [name,w,h,v3] of [['vertical 390x844 2D',390,844,0],['horizontal 844x390 2D',844,390,0],['vertical 390x844 3D',390,844,1],['horizontal 844x390 3D',844,390,1]]) {
  const errs=[]; const ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:true,isMobile:true,deviceScaleFactor:1}); const pg=await ctx.newPage();
  pg.on('pageerror',e=>errs.push('PAGEERR '+e.message)); pg.on('console',m=>{ if(m.type()==='error') errs.push(m.text().slice(0,140)); });
  await pg.addInitScript((v)=>{ try{ localStorage.setItem('sh-v3',v?'1':'0'); localStorage.setItem('sh-v3q','baja'); localStorage.setItem('sh-pol',JSON.stringify({tut:true})); }catch(e){} },v3);
  await pg.goto('http://localhost:8765/index.html'); await pg.waitForTimeout(1500);
  const measure=async(open)=>{ await pg.evaluate((o)=>document.body.classList.toggle('drawer',!!o && document.body.classList.contains('phoneland')),open); await pg.waitForTimeout(450); return pg.evaluate(()=>{ const W=innerWidth,H=innerHeight; const res={docOverflowX:document.documentElement.scrollWidth-W,bodyOverflowX:document.body.scrollWidth-W,out:[]};
    const vis=e=>{ const s=getComputedStyle(e); if(s.display==='none'||s.visibility==='hidden'||+s.opacity===0) return false; const r=e.getBoundingClientRect(); return r.width>0&&r.height>0; };
    const closed=document.body.classList.contains('phoneland')&&!document.body.classList.contains('drawer'); res.drawerClosed=closed; for (const sel of ['#top',...(closed?[]:['#prompt','#tabbody','#side']),'#menu','#lobby','#handoff','#guide','#cardzoom','#toast','#cfm','#bks','#setup','.ovl:not([hidden]) > *']) for (const e of document.querySelectorAll(sel)) { if(!vis(e)) continue; const r=e.getBoundingClientRect(); const sc=e.scrollHeight>e.clientHeight+2 && ['auto','scroll'].includes(getComputedStyle(e).overflowY);
      if (r.left<-1||r.right>W+1||(r.top<-1)||(r.bottom>H+1&&!sc&&getComputedStyle(e).position==='fixed')) res.out.push(sel+' '+[r.left,r.top,r.right,r.bottom].map(Math.round).join(',')); }
    // texto recortado horizontalmente en elementos visibles de texto
    let clipped=0; for (const e of document.querySelectorAll(closed?'#top *,.ovl:not([hidden]) *':'#top *,#prompt *,#tabbody *,.ovl:not([hidden]) *')) { if(!vis(e)||e.children.length) continue; const r=e.getBoundingClientRect(); if(!e.textContent.trim()) continue; if(r.right>W+1||r.left<-1) clipped++; } res.textOut=clipped; return res; }); };
  const r={}; r.setup=await measure(false); await pg.screenshot({path:`/tmp/vis_${w}_${v3}_setup.png`});
  await pg.evaluate(()=>{ startGame('I',4242); }); await pg.waitForTimeout(800);
  // avanza con la IA hasta cada tipo de prompt humano y mide en cada uno
  const kinds={}; const rep=[];
  for (let i=0;i<4000;i++) { const info=await pg.evaluate(()=>{ const p=curPrompt(); if(!p||p.type==='over') return {done:true}; if(UI.human[p.player]) return {type:p.type,human:true}; const g=UI.game,pp=g.prompt,rr=AI.respond(g.G,pp); g.respond(rr); render(); return {type:p.type}; }).catch(e=>({err:e.message}));
    if (info.err||info.done){ r.stop=info; break; } if (info.human) { if(!kinds[info.type]){ kinds[info.type]=1; await pg.waitForTimeout(150); const m=await measure(true); if(m.out.length||m.textOut||m.docOverflowX>0) rep.push({type:info.type,m}); }
      const ok=await pg.evaluate(()=>{ const p=curPrompt(); const r=AI.respond(UI.game.G,p); respond(r); return true; }); } }
  r.promptTypes=Object.keys(kinds); r.problems=rep; await pg.screenshot({path:`/tmp/vis_${w}_${v3}_game.png`});
  // overlays
  const ov=await pg.evaluate(()=>{ const o={}; for (const id of ['guide','cardzoom','handoff','lobby']) { const e=document.getElementById(id); if(!e) continue; e.hidden=false; const r=e.getBoundingClientRect(); const ch=[...e.children].map(c=>c.getBoundingClientRect()); o[id]={w:Math.round(r.width),h:Math.round(r.height),fit:r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1,childOut:ch.some(c=>c.left<-1||c.right>innerWidth+1)}; e.hidden=true; } return o; });
  r.overlays=ov; r.consoleErrors=errs; out[name]=r; if(rep.length||errs.length||Object.values(ov).some(o=>!o.fit||o.childOut)) bad++;
  await ctx.close(); }
 out.LIMITES=['No medido: dispositivo real (iPhone 14 Pro/iPad): solo Chromium emulado con tamaño y tacto de móvil','No medido: gestos táctiles reales (pellizco, arrastre multitáctil, doble toque): solo toques simulados','No medido: rendimiento ni fluidez (3D en swiftshader sin GPU); sin medir consumo ni batería','Dados: Stronghold no usa dados (usa relojes de arena y cartas de impacto), no hay tiradas que mostrar','Ventanas arrastrables: la interfaz no tiene ventanas flotantes; las superposiciones (.ovl) ocupan toda la pantalla y las decisiones van en el panel lateral/cajón, por eso no se prueba el arrastre (no existe)','Solo se midieron 4 configuraciones (390x844, 844x390, 2D y 3D calidad baja) y los tipos de pantalla que salen en una partida IA de la semilla 4242'];
 require('fs').writeFileSync('/home/claude/stronghold/audit/visual25_resultado.json',JSON.stringify(out,null,1)); console.log(JSON.stringify(out,null,1)); console.log('VISUAL: configuraciones con problemas =',bad); await b.close(); process.exit(bad?1:0);
})();
