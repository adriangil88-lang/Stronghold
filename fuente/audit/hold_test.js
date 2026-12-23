const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
 const out={};
 for (const mode of ['2d','3d']){
 const ctx=await b.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:2});
 const pg=await ctx.newPage(); const errs=[]; pg.on('pageerror',e=>errs.push(e.message));
 await pg.addInitScript((m)=>{ localStorage.setItem('sh-v3',m==='3d'?'1':'0'); localStorage.setItem('sh-v3q','media'); localStorage.setItem('sh-pol',JSON.stringify({tut:true})); },mode);
 await pg.goto('http://localhost:8767/index.html'); await pg.waitForTimeout(1500);
 await pg.evaluate(()=>startGame('I',777)); await pg.waitForTimeout(800);
 for (let i=0;i<120;i++){ await pg.evaluate(()=>{ const p=curPrompt(); if(!p||p.type==='over') return; respond(AI.respond(UI.game.G,p)); }); }
 await pg.waitForTimeout(3000);
 const tgt = mode==='2d'?'#map':'#v3canvas';
 const r=await pg.evaluate((t)=>{const e=document.querySelector(t).getBoundingClientRect();return [e.x,e.y,e.width,e.height]},tgt);
 const fire=(type,id,x,y)=>pg.evaluate(([t,type,id,x,y])=>{ document.querySelector(t).dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:'touch',clientX:x,clientY:y,bubbles:true,isPrimary:id===1,button:0,buttons:1})); },[tgt,type,id,x,y]);
 const res={};
 if (mode==='2d'){
  // pellizco: dos dedos separándose, soltar uno y mover el otro un poco -> el mapa no debe saltar
  const cx=r[0]+r[2]/2, cy=r[1]+r[3]/2;
  await fire('pointerdown',1,cx-30,cy); await fire('pointerdown',2,cx+30,cy);
  for (let i=1;i<=10;i++){ await fire('pointermove',1,cx-30-i*8,cy); await fire('pointermove',2,cx+30+i*8,cy); }
  const vb1=await pg.evaluate(()=>UI.vb.slice());
  await fire('pointerup',2,cx+110,cy);
  await fire('pointermove',1,cx-110+1,cy);
  const vb2=await pg.evaluate(()=>UI.vb.slice());
  res.pinch={vb1,vb2,saltoPx:Math.round(Math.hypot(vb2[0]-vb1[0],vb2[1]-vb1[1]))};
  await fire('pointerup',1,cx-109,cy);
 }
 // mantener pulsado sobre una zona con pieza
 const pt = mode==='2d' ? await pg.evaluate(()=>{ const vis=u=>{const q=u.getBoundingClientRect();return q.x>10&&q.x<350&&q.y>150&&q.y<450&&q.width>4;}; const z=[...document.querySelectorAll('#dyn use')].filter(vis).find(u=>/i-(cannon|catapult|ballista|trebuchet|mantelet|siege|pole|baywindow|ladder|spy|banner|bridge)/.test(u.getAttribute('href'))); const e=z||[...document.querySelectorAll('#dyn use')].filter(vis)[0]; const q=e.getBoundingClientRect(); return [q.x+q.width/2,q.y+q.height/2,z?z.getAttribute('href'):'generico']; }) : [r[0]+r[2]/2, r[1]+r[3]/2,'centro'];
 await fire('pointerdown',5,pt[0],pt[1]); await pg.waitForTimeout(700);
 res.hold={pt, cardzoomVisible:await pg.evaluate(()=>!document.getElementById('cardzoom').hidden), ovl:await pg.evaluate(()=>[...document.querySelectorAll('.ovl')].filter(e=>!e.hidden&&e.offsetParent).map(e=>e.id))};
 await pg.screenshot({path:'/tmp/hold_'+mode+'.png'});
 await fire('pointerup',5,pt[0],pt[1]);
 res.err=errs; out[mode]=res; await ctx.close(); }
 console.log(JSON.stringify(out,null,1)); await b.close();
})();
