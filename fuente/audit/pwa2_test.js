const { chromium } = require('playwright'); const fs=require('fs');
const SW='/home/claude/stronghold/out/pkg2/sw.js';
(async()=>{ const orig=fs.readFileSync(SW,'utf8'); const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1280,height:800}}); const pg=await ctx.newPage(); const errs=[];
 pg.on('pageerror',e=>errs.push('PAGEERR '+e.message));
 await pg.addInitScript(()=>{ localStorage.setItem('sh-v3','0'); localStorage.setItem('sh-pol',JSON.stringify({tut:true})); });
 await pg.goto('http://localhost:8766/index.html');
 for (let i=0;i<60;i++){ if (await pg.evaluate(()=>localStorage.getItem('sh-offline'))) break; await pg.waitForTimeout(1000); }
 console.log('A escritorio, instalado y offline listo:', await pg.evaluate(()=>localStorage.getItem('sh-offline')));
 // A) en el menú: la versión nueva se aplica sola
 let navs=0; pg.on('framenavigated',f=>{ if(f===pg.mainFrame()) navs++; });
 fs.writeFileSync(SW,orig.replace(/stronghold-[0-9a-f]{10}/,'stronghold-NUEVA00002'));
 await pg.evaluate(()=>PWA.reg.update()); await pg.waitForTimeout(6000);
 console.log('A menú: recargas automáticas', navs, 'cachés', JSON.stringify(await pg.evaluate(()=>caches.keys())), 'barra manual', await pg.evaluate(()=>!!document.querySelector('#updBar:not([hidden])')));
 // B) en plena partida: solo aviso, sin recargar
 await pg.evaluate(()=>startGame('I',99)); await pg.waitForTimeout(800); navs=0;
 fs.writeFileSync(SW,orig.replace(/stronghold-[0-9a-f]{10}/,'stronghold-NUEVA00003'));
 await pg.evaluate(()=>PWA.reg.update()); await pg.waitForTimeout(6000);
 console.log('B partida: recargas', navs, 'aviso:', await pg.evaluate(()=>{ const e=document.getElementById('updBar'); return e&&!e.hidden?e.textContent:null; }), 'turno', await pg.evaluate(()=>UI.game&&UI.game.G.turn));
 fs.writeFileSync(SW,orig); console.log('errores',errs.slice(0,3)); await b.close(); })();
