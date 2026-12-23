const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
 for (const mode of ['2d','3d']){
 const ctx=await b.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:2});
 const pg=await ctx.newPage(); const errs=[]; pg.on('pageerror',e=>errs.push(e.message));
 await pg.addInitScript((m)=>{ localStorage.setItem('sh-v3',m==='3d'?'1':'0'); localStorage.setItem('sh-v3q','media'); localStorage.setItem('sh-pol',JSON.stringify({tut:true})); },mode);
 await pg.goto('http://localhost:8767/index.html'); await pg.waitForTimeout(1500);
 await pg.evaluate(()=>startGame('I',777)); await pg.waitForTimeout(800);
 for (let i=0;i<200;i++){ await pg.evaluate(()=>{ const p=curPrompt(); if(!p||p.type==='over') return; respond(AI.respond(UI.game.G,p)); }); }
 await pg.waitForTimeout(2500);
 let pt;
 if (mode==='2d'){ pt=await pg.evaluate(()=>{ const us=[...document.querySelectorAll('#dyn use')].filter(u=>{const h=u.getAttribute('href').replace('#i-',''); return ASSETS[h]&&!UX_GENERIC_ICON.has(h);}); if(!us.length) return null; const u=us[0]; const x=+u.getAttribute('x')+(+u.getAttribute('width'))/2, y=+u.getAttribute('y')+(+u.getAttribute('height'))/2; viewTo(x,y,900); const q=u.getBoundingClientRect(); return [q.x+q.width/2,q.y+q.height/2,u.getAttribute('href'),us.length]; }); }
 else { pt=await pg.evaluate(()=>{ const found=[]; V3.dyn.traverse(o=>{ if(o.userData&&o.userData.pname&&V3_SPEC[o.userData.pname]&&V3_SPEC[o.userData.pname].tex) found.push(o); }); if(!found.length) return null; const o=found[0]; const v=new THREE.Vector3(); o.getWorldPosition(v); v.y+=0.3; V3.cam.target.copy(v); V3.cam.dist=20; v3ApplyCam(); V3.camera.updateMatrixWorld(); const r=V3.canvas.getBoundingClientRect(); return [r.x+r.width/2, r.y+r.height/2, o.userData.pname, found.length]; }); await pg.waitForTimeout(1500); }
 console.log(mode,JSON.stringify(pt));
 if (pt){ const tgt=mode==='2d'?'#map':'#v3canvas'; await pg.evaluate(([t,x,y])=>{ const e=document.querySelector(t); e.dispatchEvent(new PointerEvent('pointerdown',{pointerId:7,pointerType:'touch',clientX:x,clientY:y,bubbles:true,isPrimary:true,button:0,buttons:1})); },[tgt,pt[0],pt[1]]); await pg.waitForTimeout(700);
  console.log(mode,'cardzoom visible:',await pg.evaluate(()=>!document.getElementById('cardzoom').hidden),'src len',await pg.evaluate(()=>document.querySelector('#cardzoom img').src.length));
  await pg.screenshot({path:'/tmp/hold2_'+mode+'.png'}); }
 console.log(errs.join('|')); await ctx.close(); }
 await b.close();
})();
