// ===================== Vista 3D (three.js r149) =====================
// Reproduce en 3D todo lo que dibuja el mapa 2D: lee las piezas del SVG (#dyn) que genera renderMap()
// y las sustituye por las mallas y texturas del mod de Tabletop Simulator de la 2ª edición.
const V3 = { on:false, ready:false, dirty:true, quality:null, labels:[], pulse:false };
const V3S = 0.020335;                         // unidades de mundo por píxel del marco 4126x2800
const v3w = (x,y,h=0)=>new THREE.Vector3((x-2063)*V3S, h, (y-1400)*V3S);
const V3_QUAL = {
  maxima:{ pr:2,   shadow:4096, aniso:16, board:0, hq:true },
  alta:  { pr:2,   shadow:4096, aniso:16, board:0 },
  media: { pr:1.5, shadow:2048, aniso:8,  board:3072 },
  baja:  { pr:1,   shadow:0,    aniso:2,  board:2048 },
};
function v3DefaultQuality(){
  const ua=navigator.userAgent; const phone=/iPhone|Android.+Mobile/.test(ua) || Math.min(screen.width,screen.height)<500;
  return phone?'media':'maxima';
}
function v3Decode(b64, T){ const bin=atob(b64); const u8=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u8[i]=bin.charCodeAt(i); return new T(u8.buffer); }
const V3G = {};   // geometrías
function v3Geo(k){
  if (V3G[k]) return V3G[k];
  const m=A3D.meshes[k]; const g=new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(v3Decode(m.p,Float32Array),3));
  g.setAttribute('normal', new THREE.BufferAttribute(v3Decode(m.n,Float32Array),3));
  g.setAttribute('uv', new THREE.BufferAttribute(v3Decode(m.u,Float32Array),2));
  g.setIndex(new THREE.BufferAttribute(v3Decode(m.i, m.i32?Uint32Array:Uint16Array),1));
  g.computeBoundingBox();
  // apoya la pieza sobre y=0 y céntrala en XZ
  const b=g.boundingBox; g.translate(-(b.min.x+b.max.x)/2, -b.min.y, -(b.min.z+b.max.z)/2); g.computeBoundingBox();
  return V3G[k]=g;
}
const V3T = {};   // texturas por clave/URL
function v3Tex(src, opts={}){
  const key=src+(opts.rep||''); if (V3T[key]) return V3T[key];
  const t=new THREE.Texture(); const img=new Image();
  img.onload=()=>{
    let im=img; const lim=opts.limit||0;
    if (lim && Math.max(img.width,img.height)>lim){ const s=lim/Math.max(img.width,img.height); const c=document.createElement('canvas'); c.width=Math.round(img.width*s); c.height=Math.round(img.height*s); c.getContext('2d').drawImage(img,0,0,c.width,c.height); im=c; }
    t.image=im; t.needsUpdate=true; V3.dirty=true; };
  img.src=src;
  // texturas de máxima calidad publicadas junto a la página (hq/…); si no están, se usa la versión incluida
  if (opts.fallback) img.onerror=()=>{ img.onerror=null; img.src=opts.fallback; };
  else if (opts.onfail) img.onerror=opts.onfail;
  t.encoding=opts.linear?THREE.LinearEncoding:THREE.sRGBEncoding; t.anisotropy=V3.aniso||4;
  if (opts.rep){ t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(opts.rep,opts.rep); }
  if (opts.flipY===false) t.flipY=false;
  return V3T[key]=t;
}
const V3M = {};   // materiales compartidos
function v3Mat(key, make){ return V3M[key] || (V3M[key]=make()); }
const V3_COL = { G:0xf4f1e8, O:0x31b32b, T:0xd81a17, M:0xf4f1e8, S:0x31b32b, V:0xdb1a17 };
function v3ColorMat(c,rough=0.55){ return v3Mat('c'+c+rough, ()=>new THREE.MeshStandardMaterial({color:c, roughness:rough, metalness:0.02})); }
function v3HQ(){ return !!(V3_QUAL[V3.quality]||{}).hq; }
function v3TexSrc(name, embedded){ return v3HQ()? 'hq/'+name+'.webp' : embedded; }
function v3TexMat(k){ return v3Mat('t'+k, ()=>new THREE.MeshStandardMaterial({map:v3Tex(v3TexSrc('t_'+k, A3D.tex['t_'+k]),{flipY:false, fallback:A3D.tex['t_'+k]}), roughness:0.62, metalness:0})); }

// qué modelo usa cada icono del mapa 2D
const V3_SPEC = {
  G:{m:'cube',c:'G'}, O:{m:'cube',c:'O'}, T:{m:'cube',c:'T'},
  M:{m:'archer',c:'M',stand:1}, S:{m:'soldier',c:'S',stand:1}, V:{m:'veteran',c:'V',stand:1},
  hg:{m:'hourglass',col:0x2a8cff,rough:0.25}, wood:{m:'wood',col:0x61331a}, comp:{m:'wall',col:0x8e8a84,rough:0.8},
  cG:{m:'cauldron',c:'G'}, cO:{m:'cauldron',c:'O'}, cT:{m:'cauldron',c:'T'},
  cannon:{m:'machine',tex:'cannon'}, pole:{m:'machine',tex:'pole'}, baywindow:{m:'machine',tex:'baywindow'}, dladder:{m:'ladders',tex:'dladder'},
  banner:{m:'equip',tex:'banner'}, bridge:{m:'equip',tex:'bridge'}, ladder:{m:'equip',tex:'ladder'}, poison:{m:'equip',tex:'poison'},
  sap:{m:'equip',tex:'sap'}, quartermaster:{m:'equip',tex:'quartermaster'}, saboteur:{m:'equip',tex:'saboteur'}, trenchmaster:{m:'equip',tex:'trenchmaster'},
  ballista:{m:'ballista',tex:'ballista'}, catapult:{m:'catapult',tex:'catapult'}, trebuchet:{m:'trebuchet',tex:'trebuchet'},
  mantelet:{m:'mantelet',tex:'mantelet'}, siege:{m:'siege',tex:'siege'},
  trapG:{m:'trap',tex:'trapG',flip:1}, trapT:{m:'trap',tex:'trapT',flip:1}, trapS:{m:'trap',tex:'trapS',flip:1}, trapBack:{m:'trap',tex:'trapT',down:1,flip:1},
  oFury:{m:'order',tex:'oFury'}, oDet:{m:'order',tex:'oDet'}, oCall:{m:'order',tex:'oCall'}, oBluff:{m:'order',tex:'oBluff'}, oBack:{m:'order',tex:'oBluff',down:1},
  spy:{m:'spy',tex:'spy'}, malfunction:{m:'spy',tex:'malfunction'}, blessing:{m:'mglare',tex:'blessing'}, glare:{m:'mglare',tex:'glare'},
  turn:{m:'turn',tex:'turn'},
  bloodstones:{rit:1}, demon:{rit:1}, gale:{rit:1}, possession:{rit:1}, specter:{rit:1},
  officer:{hero:1}, warrior:{hero:1},
};
// fichas troqueladas: qué cara queda arriba sin girar (comprobado con las texturas del mod)
const V3_FACEUP_FLIP = { order:true, trap:true, stone:true };

function v3Init(){
  if (V3.ready) return;
  const wrap=$('#mapwrap');
  const cv=document.createElement('canvas'); cv.id='v3canvas'; wrap.insertBefore(cv, wrap.firstChild);
  const lab=document.createElement('div'); lab.id='v3labels'; wrap.insertBefore(lab, cv.nextSibling);
  V3.canvas=cv; V3.labelBox=lab;
  try { V3.renderer=new THREE.WebGLRenderer({canvas:cv, antialias:true, powerPreference:'high-performance'}); }
  catch(e){ toast('Este dispositivo no admite WebGL: se mantiene la vista 2D.'); V3.failed=true; return; }
  const R=V3.renderer; R.outputEncoding=THREE.sRGBEncoding; R.toneMapping=THREE.ACESFilmicToneMapping; R.toneMappingExposure=0.72;
  R.shadowMap.type=THREE.PCFSoftShadowMap;
  V3.scene=new THREE.Scene(); V3.scene.background=new THREE.Color(0x1b1d20); V3.scene.fog=new THREE.Fog(0x1b1d20,180,320);
  V3.camera=new THREE.PerspectiveCamera(38,1,0.5,600);
  V3.hemi=new THREE.HemisphereLight(0xfff4e0,0x3a3026,0.36); V3.scene.add(V3.hemi);
  const sun=new THREE.DirectionalLight(0xfff1d6,0.62); sun.position.set(-38,70,46); sun.target.position.set(0,0,0);
  sun.shadow.camera.left=-48; sun.shadow.camera.right=48; sun.shadow.camera.top=34; sun.shadow.camera.bottom=-34; sun.shadow.camera.near=10; sun.shadow.camera.far=170; sun.shadow.bias=-0.0004; sun.shadow.normalBias=0.02;
  V3.scene.add(sun); V3.scene.add(sun.target); V3.sun=sun;
  const fill=new THREE.DirectionalLight(0xc8d8ff,0.14); fill.position.set(40,35,-40); V3.scene.add(fill);
  V3.static=new THREE.Group(); V3.scene.add(V3.static);
  V3.dyn=new THREE.Group(); V3.scene.add(V3.dyn);
  V3.hl=new THREE.Group(); V3.scene.add(V3.hl);
  v3Quality(localStorage_get('sh-v3q')||v3DefaultQuality(), true);
  v3BuildTable();
  V3.cam={target:new THREE.Vector3(0,0,3), dist:74, theta:0, phi:0.78}; v3View('all', true);
  v3Controls();
  window.addEventListener('resize',()=>{ V3.dirty=true; });
  V3.ready=true;
  requestAnimationFrame(v3Loop);
}
function localStorage_get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }
function localStorage_set(k,v){ try { localStorage.setItem(k,v); } catch(e){} }
function v3Quality(q, init){
  if (!V3_QUAL[q]) q='alta'; V3.quality=q; const Q=V3_QUAL[q]; localStorage_set('sh-v3q',q);
  V3.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, Q.pr));
  V3.renderer.shadowMap.enabled=Q.shadow>0; V3.sun.castShadow=Q.shadow>0;
  if (Q.shadow){ V3.sun.shadow.mapSize.set(Q.shadow,Q.shadow); if (V3.sun.shadow.map){ V3.sun.shadow.map.dispose(); V3.sun.shadow.map=null; } }
  V3.aniso=Math.min(Q.aniso, V3.renderer.capabilities.getMaxAnisotropy());
  for (const t of Object.values(V3T)) { t.anisotropy=V3.aniso; t.needsUpdate=!!t.image; }
  if (!init){ V3.static.clear(); for (const k of Object.keys(V3T)) if (k.startsWith(ASSETS.map.slice(0,64))||k.startsWith('hq/map')) delete V3T[k]; for (const k of Object.keys(V3M)) if (/^t/.test(k)) { V3M[k].dispose(); delete V3M[k]; } v3BuildTable(); V3.renderer.shadowMap.needsUpdate=true; v3Sync(); }
  const sel=$('#v3q'); if (sel) sel.value=q;
  V3.dirty=true;
}
function v3BuildTable(){
  const S=V3.static, Q=V3_QUAL[V3.quality];
  // tablero oficial de la 2ª edición (el mismo que el mapa 2D)
  const bw=4126*V3S, bd=2800*V3S, th=0.14;
  const boardTex=v3Tex(v3TexSrc('map', ASSETS.map),{limit:Q.board, fallback:ASSETS.map});
  const side=v3Mat('boardside',()=>new THREE.MeshStandardMaterial({color:0x2b2118, roughness:0.9}));
  const top=new THREE.MeshStandardMaterial({map:boardTex, roughness:0.86, metalness:0});
  const board=new THREE.Mesh(new THREE.BoxGeometry(bw,th,bd),[side,side,top,side,side,side]);
  board.position.y=-th/2; board.receiveShadow=true; board.name='board'; S.add(board); V3.board=board;
  // mesa del mod (tablero de mesa + laterales de madera + patas de hierro)
  const ty=-th, dy=ty-1.49-9;   // mundo Unity -> three: y + dy  (tablero de la mesa a y=1.49 en Unity)
  const tt=new THREE.Mesh(new THREE.PlaneGeometry(136.8,82.8), new THREE.MeshStandardMaterial({map:v3Tex(v3TexSrc('table',A3D.tex.table),{rep:3, fallback:A3D.tex.table}), roughness:0.9}));
  tt.rotation.x=-Math.PI/2; tt.position.y=ty-0.01; tt.receiveShadow=true; S.add(tt);
  const wood=new THREE.MeshStandardMaterial({map:v3Tex(v3TexSrc('wooddark',A3D.tex.wooddark),{fallback:A3D.tex.wooddark}), roughness:0.55, metalness:0.05});
  if (A3D.tex.wooddark_n || v3HQ()) { wood.normalMap=v3Tex(A3D.tex.wooddark_n||'hq/wooddark_n.webp',{linear:true, onfail:()=>{ wood.normalMap=null; wood.needsUpdate=true; V3.dirty=true; }}); }
  const iron=new THREE.MeshStandardMaterial({map:v3Tex(v3TexSrc('iron',A3D.tex.iron),{fallback:A3D.tex.iron}), roughness:0.45, metalness:0.75});
  if (A3D.tex.iron_n || v3HQ()) { iron.normalMap=v3Tex(A3D.tex.iron_n||'hq/iron_n.webp',{linear:true, onfail:()=>{ iron.normalMap=null; iron.needsUpdate=true; V3.dirty=true; }}); }
  const unity=(geoKey,mat,px,pz,rotY,sx)=>{
    const g=v3RawGeo(geoKey); const m=new THREE.Mesh(g,mat);
    // malla exportada (x invertida) -> espacio local de Unity -> mundo Unity -> three.js (z invertida)
    const M=new THREE.Matrix4().makeScale(1,1,-1)
      .multiply(new THREE.Matrix4().makeTranslation(px,-9+dy+9,pz))
      .multiply(new THREE.Matrix4().makeRotationY(rotY*Math.PI/180))
      .multiply(new THREE.Matrix4().makeScale(sx,1,1))
      .multiply(new THREE.Matrix4().makeScale(-1,1,1));
    m.matrixAutoUpdate=false; m.matrix.copy(M); m.castShadow=true; m.receiveShadow=true; S.add(m); };
  for (const [x,z,r] of [[-50.4,-23.4,0],[-50.4,23.4,90],[50.4,23.4,180],[50.4,-23.4,270]]) unity('tleg',iron,x,z,r,1);
  for (const [x,z,r,s] of [[0,-23.4,0,3.8],[-50.4,0,90,2.3],[0,23.4,180,3.8],[50.4,0,270,2.3]]) unity('tside',wood,x,z,r,s);
  // suelo
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(600,600), new THREE.MeshStandardMaterial({color:0x17181a, roughness:1}));
  floor.rotation.x=-Math.PI/2; floor.position.y=dy-14; floor.receiveShadow=true; S.add(floor);
}
const V3RG={};
function v3RawGeo(k){ if (V3RG[k]) return V3RG[k]; const m=A3D.meshes[k]; const g=new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(v3Decode(m.p,Float32Array),3)); g.setAttribute('normal', new THREE.BufferAttribute(v3Decode(m.n,Float32Array),3));
  g.setAttribute('uv', new THREE.BufferAttribute(v3Decode(m.u,Float32Array),2)); g.setIndex(new THREE.BufferAttribute(v3Decode(m.i, m.i32?Uint32Array:Uint16Array),1)); return V3RG[k]=g; }

// ---------- piezas ----------
function v3Piece(name, x, y, size, el){
  const sp=V3_SPEC[name]; if (!sp) return null;
  let mesh;
  if (sp.hero){ mesh=v3HeroToken(name, size); }
  else if (sp.rit){
    const up=el && el.getAttribute('data-up')==='1', tgt=el && el.getAttribute('data-tgt')==='1';
    const g=v3Geo('stone'); mesh=new THREE.Mesh(g, v3TexMat(name+(tgt?'2':'1')));
    v3Face(mesh,'stone',up);
  } else {
    const g=v3Geo(sp.m);
    const mat = sp.tex? v3TexMat(sp.tex) : sp.c? v3ColorMat(V3_COL[sp.c], sp.m==='cube'?0.45:0.55) : v3ColorMat(sp.col, sp.rough||0.6);
    mesh=new THREE.Mesh(g,mat);
    if (sp.m==='trap' || sp.m==='order'){ const up = sp.down?false : el && el.hasAttribute('data-up') ? el.getAttribute('data-up')==='1' : true; v3Face(mesh, sp.m, up); }
  }
  // escala: la huella de la pieza ocupa el espacio que el mapa 2D le reserva
  const bb=new THREE.Box3().setFromObject(mesh); const foot=Math.max(bb.max.x-bb.min.x, bb.max.z-bb.min.z)||1;
  const big={ballista:1.7,catapult:1.7,trebuchet:1.6,mantelet:1.5,siege:1.25}[sp.m]||1;
  const want=size*V3S*(sp.stand?0.95:sp.m==='cube'?0.82:0.9)*big;
  const s=want/foot; mesh.scale.multiplyScalar(s);
  if (mesh.rotation.z){ const gb=mesh.geometry.boundingBox; mesh.position.y=(gb.max.y-gb.min.y)*mesh.scale.y; }
  const grp=new THREE.Group(); grp.add(mesh); grp.position.copy(v3w(x,y,0));
  mesh.castShadow=true; mesh.receiveShadow=true;
  grp.userData.pname=name;
  if (sp.m==='archer') mesh.rotation.y = Math.PI/2;  // todas las figuras de frente al jugador defensor (sur)
  return grp;
}
function v3Face(mesh, kind, up){
  const flipBase = !!V3_FACEUP_FLIP[kind];
  const flip = up ? flipBase : !flipBase;
  if (flip) mesh.rotation.z=Math.PI;
}
function v3HeroToken(name,size){
  const key='hero'+name;
  const mat=v3Mat(key,()=>new THREE.MeshStandardMaterial({map:v3Tex(ASSETS[name]), roughness:0.6, transparent:true, alphaTest:0.4}));
  const side=v3Mat('heroside'+name,()=>new THREE.MeshStandardMaterial({color:name==='officer'?0x9a1d15:0x2c7d22, roughness:0.6}));
  const g=new THREE.CylinderGeometry(0.5,0.5,0.12,40);
  return new THREE.Mesh(g,[side,mat,side]);
}
function v3TileMesh(href, w, h, dim){
  const tex=v3Tex(href);
  const mat=new THREE.MeshStandardMaterial({map:tex, roughness:0.8, transparent:true, alphaTest:0.3});
  if (dim) mat.color.setScalar(dim);
  const side=v3Mat('tileside',()=>new THREE.MeshStandardMaterial({color:0x6b5a44, roughness:0.9}));
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,0.09,h),[side,side,mat,side,side,side]);
  m.receiveShadow=true; m.castShadow=true; return m;
}
function v3Label(pos, html, cls){ V3.labels.push({pos, html, cls}); }

// lee el SVG del mapa 2D y construye la escena
function v3Sync(){
  if (!V3.ready || !V3.on || !UI.game) return;
  const dyn=$('#dyn'); if (!dyn) return;
  V3.dyn.clear(); V3.hl.clear(); V3.labels=[]; V3.slides=[]; const NP=!!UX.noPieces;
  const G=UI.game.G;
  // casillas de edificio, Órdenes de Héroe, Patio
  dyn.querySelectorAll('image').forEach(im=>{
    const x=+im.getAttribute('x'), y=+im.getAttribute('y'), w=+im.getAttribute('width'), h=+im.getAttribute('height'); const href=im.getAttribute('href');
    if (im.classList.contains('glareimg')){ const p=v3Piece('glare',x+w/2,y+h/2,w*0.75,null); if (p){ p.position.y+=0.02; V3.dyn.add(p); } return; }
    if (im.classList.contains('ctart')){ // Patio: loseta circular
      const r=(w/2.24)-6; const g=new THREE.CylinderGeometry(r*V3S, r*V3S, 0.09, 64);
      const tex=v3Tex(href); const mat=new THREE.MeshStandardMaterial({map:tex, roughness:0.8}); const side=v3Mat('tileside',()=>new THREE.MeshStandardMaterial({color:0x6b5a44}));
      // la imagen cubre 2.24R; ajusta las UV de la tapa al círculo
      const uv=g.attributes.uv, pos=g.attributes.position; const half=(w/2)*V3S;
      for (let i=0;i<uv.count;i++){ if (Math.abs(pos.getY(i)-0.045)<1e-4){ uv.setXY(i, 0.5+pos.getX(i)/(2*half), 0.5-pos.getZ(i)/(2*half)); } }
      const m=new THREE.Mesh(g,[side,mat,side]); m.position.copy(v3w(x+w/2,y+h/2,0.045)); m.receiveShadow=true; V3.dyn.add(m); return; }
    const parent=im.closest('g'); let dim=0;
    if (parent && parent.classList.contains('hotile')){ if (parent.classList.contains('gone')) dim=0.35; else if (parent.classList.contains('used')) dim=0.55; }
    const m=v3TileMesh(href, w*V3S, h*V3S, dim); m.position.copy(v3w(x+w/2, y+h/2, 0.045)); V3.dyn.add(m);
    if (parent && parent.classList.contains('hotile') && parent.classList.contains('gone')) v3Label(v3w(x+w/2,y+h/2,0.3),'✕','v3x');
  });
  // piezas
  const tileTop=new Set(['hg','M','S','V','saboteur']);
  if (!NP) dyn.querySelectorAll('use').forEach(u=>{
    const name=(u.getAttribute('href')||'').replace('#i-',''); const w=+u.getAttribute('width');
    const x=+u.getAttribute('x')+w/2, y=+u.getAttribute('y')+w/2;
    const inBld=!!u.closest('.bld');
    const p=v3Piece(name,x,y,w,u); if (!p) return;
    if (inBld || u.closest('.hotile')) p.position.y+=0.09;
    if (u.closest('.maraud')) p.position.y+=0;
    V3.dyn.add(p); uxSlide3D(p,u);
  });
  // etiquetas (fuerza de murallas, capacidad, mazos, rituales, Merodeadores…)
  if (!NP) dyn.querySelectorAll('g.wbadge').forEach(g=>{ const r=g.querySelector('rect'); const x=+r.getAttribute('x')+(+r.getAttribute('width'))/2, y=+r.getAttribute('y')+28;
    const t=[...g.querySelectorAll('text')].map(e=>e.textContent); v3Label(v3w(x,y,1.6), `<b>${esc(t[0])}</b>${t.length>2?` <span class="i">${esc(t[1])}</span> vs`:''} <span class="d">${esc(t[t.length-1])}</span>`, 'v3wall'+(g.classList.contains('danger')?' danger':'')); });
  if (!NP) dyn.querySelectorAll('g.badge').forEach(g=>{ const r=g.querySelector('rect'); const x=+r.getAttribute('x')+(+r.getAttribute('width'))/2, y=+r.getAttribute('y')+19;
    v3Label(v3w(x,y,1.2), esc(g.querySelector('text').textContent), 'v3badge '+[...g.classList].filter(c=>c!=='badge').join(' ')); });
  dyn.querySelectorAll('text.donemk').forEach(t=>v3Label(v3w(+t.getAttribute('x'),+t.getAttribute('y')-14,0.6),'✓','v3done'));
  dyn.querySelectorAll('text.closedtx').forEach(t=>v3Label(v3w(+t.getAttribute('x'),+t.getAttribute('y')-10,0.8),esc(t.textContent),'v3closed'));
  if (!NP) dyn.querySelectorAll('g.maraud text').forEach(t=>v3Label(v3w(+t.getAttribute('x'),+t.getAttribute('y'),0.5),esc(t.textContent),'v3tiny'));
  dyn.querySelectorAll('.rspace.cur circle').forEach(c=>{ const ring=new THREE.Mesh(new THREE.RingGeometry(58*V3S*0.9,58*V3S*1.05,48), v3Mat('ring',()=>new THREE.MeshBasicMaterial({color:0xffd86b,transparent:true,opacity:0.8,depthWrite:false})));
    ring.rotation.x=-Math.PI/2; ring.position.copy(v3w(+c.getAttribute('cx'),+c.getAttribute('cy'),0.02)); V3.hl.add(ring); });
  // ocultos que el espectador conoce: etiqueta
  if (!NP) dyn.querySelectorAll('use.ghost').forEach(u=>{ const n=(u.getAttribute('href')||'').replace('#i-',''); const w=+u.getAttribute('width');
    v3Label(v3w(+u.getAttribute('x')+w/2,+u.getAttribute('y')+w/2,0.9), {trapG:'Trampa Goblin',trapT:'Trampa Trol',trapS:'Trampa T. asedio'}[n]||'oculta','v3tiny'); });
  if (!NP) dyn.querySelectorAll('use[data-up="0"]').forEach(u=>{ const n=(u.getAttribute('href')||'').replace('#i-',''); if (!/^o[A-Z]/.test(n)||n==='oBack') return; const w=+u.getAttribute('width');
    v3Label(v3w(+u.getAttribute('x')+w/2,+u.getAttribute('y')+w/2,0.9), {oFury:'Furia',oDet:'Detonación',oCall:'Llamada',oBluff:'Farol'}[n]+' (oculta)','v3tiny'); });
  // Bendición del Arquero (lado del castillo)
  if (G.blessing && !NP){ const p=v3Piece('blessing', G.blessing==='W'?1500:2650, 1700, 170, null); if (p) V3.dyn.add(p); v3Label(v3w(G.blessing==='W'?1500:2650,1760,0.6),'Bendición','v3tiny'); }
  // zonas resaltadas
  dyn.querySelectorAll('g[data-z]').forEach(g=>{
    const hl=g.classList.contains('hl'), sel=g.classList.contains('selz'); if (!hl && !sel) return;
    const shp=g.querySelector('.zhit,.bldbg'); if (!shp) return;
    const mat=v3Mat(sel?'hlsel':'hl',()=>new THREE.MeshBasicMaterial({color:sel?0x63e6ff:0xffcf4a, transparent:true, opacity:0.3, depthWrite:false}));
    let geo=null, cx=0, cy=0;
    if (shp.tagName==='circle'){ cx=+shp.getAttribute('cx'); cy=+shp.getAttribute('cy'); geo=new THREE.CircleGeometry(+shp.getAttribute('r')*V3S, 40); geo.rotateX(-Math.PI/2); }
    else if (shp.tagName==='rect'){ const x=+shp.getAttribute('x'), y=+shp.getAttribute('y'), w=+shp.getAttribute('width'), h=+shp.getAttribute('height'); cx=x+w/2; cy=y+h/2; geo=new THREE.PlaneGeometry(w*V3S,h*V3S); geo.rotateX(-Math.PI/2); }
    else if (shp.tagName==='polygon'){ const pts=shp.getAttribute('points').trim().split(/\s+/).map(p=>p.split(',').map(Number)); const s=new THREE.Shape(pts.map(([x,y])=>new THREE.Vector2((x-2063)*V3S, -(y-1400)*V3S))); geo=new THREE.ShapeGeometry(s); geo.rotateX(-Math.PI/2); cx=2063; cy=1400; }
    const m=new THREE.Mesh(geo,mat); m.position.copy(v3w(cx,cy,0.13)); m.renderOrder=5; V3.hl.add(m);
    const edge=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(v3Outline(shp)), v3Mat(sel?'hlEs':'hlE',()=>new THREE.LineBasicMaterial({color:sel?0x8ff0ff:0xffe08a})));
    edge.position.y=0.16; V3.hl.add(edge);
  });
  uxTrail3D();
  V3.pulse = V3.hl.children.length>0;
  v3TableItems(G);
  V3.dirty=true; V3.labelsDirty=true;
}
function v3Outline(shp){
  const pts=[];
  if (shp.tagName==='circle'){ const cx=+shp.getAttribute('cx'), cy=+shp.getAttribute('cy'), r=+shp.getAttribute('r'); for(let i=0;i<48;i++){ const a=i/48*Math.PI*2; pts.push(v3w(cx+Math.cos(a)*r, cy+Math.sin(a)*r)); } }
  else if (shp.tagName==='rect'){ const x=+shp.getAttribute('x'), y=+shp.getAttribute('y'), w=+shp.getAttribute('width'), h=+shp.getAttribute('height'); pts.push(v3w(x,y),v3w(x+w,y),v3w(x+w,y+h),v3w(x,y+h)); }
  else { shp.getAttribute('points').trim().split(/\s+/).forEach(p=>{ const [x,y]=p.split(',').map(Number); pts.push(v3w(x,y)); }); }
  return pts;
}
// lo que en la partida real está sobre la mesa: cartas de acción, Objetivos, Planes, mazos y reservas
function v3Card(src, w, x, z, rotY, faceDown, back, dim, pick){
  const h=w*1.42; const front=v3Tex(src); const bk=v3Tex(back||ASSETS.cardBack);
  const fm=new THREE.MeshStandardMaterial({map:front, roughness:0.7}); if (dim) fm.color.setScalar(dim);
  const bm=new THREE.MeshStandardMaterial({map:bk, roughness:0.7}); const edge=v3Mat('cardedge',()=>new THREE.MeshStandardMaterial({color:0xe8dfcf}));
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,0.04,h),[edge,edge,faceDown?bm:fm,faceDown?fm:bm,edge,edge]);
  m.position.set(x,-0.12+0.02,z); m.rotation.y=rotY||0; m.castShadow=true; m.receiveShadow=true; if (pick) m.userData.card=pick; return m;
}
function v3TableItems(G){
  const T=new THREE.Group(); V3.dyn.add(T);
  // línea de cartas de acción del Invasor (lado norte, mirando al Invasor)
  const n=G.line.length, cw=5.2, gap=0.6, x0=-(n*cw+(n-1)*gap)/2+cw/2;
  G.line.forEach((k,i)=>{ const A=ACTIONS[k]; const st=G.used[k]===true?0.55:G.used[k]===false?0.4:0;
    const c=v3Card(ASSETS['card_'+A.card], cw, x0+i*(cw+gap), -34.2, Math.PI, false, null, st, A.card); T.add(c);
    if (G.spies[k]){ const p=v3Piece('spy',0,0,90,null); p.position.set(x0+i*(cw+gap),0,-34.2); p.position.y=-0.06; T.add(p); }
    if (i===G.cardIdx && G.step!=='assault') v3Label(new THREE.Vector3(x0+i*(cw+gap),0.6,-30.2),'▲','v3cur'); });
  // reserva de cartas del Invasor: información abierta (FAQ v2.0)
  G.csup.forEach((k,i)=>T.add(v3Card(ASSETS['card_'+ACTIONS[k].card], 3.6, 34+i*4.2, -36.6, Math.PI, false, ASSETS.cardBack, 0, ACTIONS[k].card)));
  // Objetivos (públicos)
  G.objs.forEach((o,i)=>{ const O=OBJECTIVES[o.id]; T.add(v3Card(ASSETS['card_'+O.card], 4.6, -56+i*5.4, -33.5, Math.PI, false, ASSETS.objBack, o.state==='done'?0.45:0, O.card)); });
  // Planes de Defensa (ocultos para el Invasor hasta que se juegan)
  const seeD=sees('D');
  G.plans.forEach((p,i)=>{ const P=PLANS[p.id]; const show=seeD||p.used; T.add(v3Card(ASSETS['card_'+P.card], 4.6, -6+i*5.4, 34.5, 0, !show, ASSETS.planBack, p.used?0.5:0, show?P.card:null)); });
  // mazo de impactos del Defensor y cartas de máquina
  for (let i=0;i<Math.max(1,G.dhit.length);i++) T.add(v3Card(ASSETS.dCard1, 3.4, 12, 34.5, 0, true, ASSETS.dBack, 0, null)).position.y+=i*0.045;
  T.add(v3Card(ASSETS.mHit, 3.0, 50, 33.5, Math.PI, false, ASSETS.mBack, 0, null)); T.add(v3Card(ASSETS.mMiss, 3.0, 54, 33.5, Math.PI, false, ASSETS.mBack, 0, null));
  // reservas: madera y unidades del Invasor, relojes del Defensor
  const pile=(name,count,cx,cz,cols,step,max)=>{ for (let i=0;i<Math.min(count,max||60);i++){ const p=v3Piece(name,0,0,name==='wood'?48:40,null); p.position.set(cx+(i%cols)*step, -0.12, cz+Math.floor(i/cols)*step); T.add(p); } };
  pile('wood', G.wood, -60, -40.2+3, 5, 1.2, 40); v3Label(new THREE.Vector3(-57.5,1.2,-38.2),'Madera '+G.wood,'v3tiny');
  let k=0; for (const t of ['T','O','G']) for (let j=0;j<G.isup[t];j++,k++){ const p=v3Piece(t,0,0,40,null); p.position.set(57+(k%9)*1.05, -0.12, -31+Math.floor(k/9)*1.05); T.add(p); }
  if (tot(G.isup)) v3Label(new THREE.Vector3(61,1.2,-32.5),'Reserva '+tot(G.isup),'v3tiny');
  pile('hg', G.hg, 22, 31, 6, 1.3, 30); if (G.hg) v3Label(new THREE.Vector3(25,1.4,30),'Relojes '+G.hg,'v3tiny');
}

// ---------- cámara ----------
function v3ApplyCam(){
  const c=V3.cam; c.phi=Math.min(Math.max(c.phi,0.12),1.45); c.dist=Math.min(Math.max(c.dist,8),150);
  c.target.x=Math.min(Math.max(c.target.x,-60),60); c.target.z=Math.min(Math.max(c.target.z,-40),40);
  const s=Math.sin(c.phi)*c.dist; const cam=V3.camera;
  cam.position.set(c.target.x+Math.sin(c.theta)*s, c.target.y+Math.cos(c.phi)*c.dist, c.target.z+Math.cos(c.theta)*s);
  cam.lookAt(c.target); V3.dirty=true; V3.labelsDirty=true;
}
function v3View(v, instant){
  const ph0=Math.min(window.innerWidth,window.innerHeight)<600;   // móvil: vista más cenital para que se lean las fichas
  const goal={ all:{t:[0,0,ph0?2:3],d:ph0?98:96,th:0,ph:ph0?0.34:0.62}, W:{t:[-24,0,4],d:40,th:-0.35,ph:0.85}, C:{t:[0,0,8],d:38,th:0,ph:0.8}, E:{t:[24,0,2],d:40,th:0.35,ph:0.85},
    top:{t:[0,0,0],d:92,th:0,ph:0.13}, inv:{t:[0,0,-3],d:96,th:Math.PI,ph:ph0?0.34:0.62} }[v]; if (!goal) return;
  const c=V3.cam; const from={t:c.target.clone(),d:c.dist,th:c.theta,ph:c.phi};
  const to={t:new THREE.Vector3(...goal.t),d:goal.d,th:goal.th,ph:goal.ph};
  // gira por el camino más corto
  while (to.th-from.th>Math.PI) to.th-=2*Math.PI; while (from.th-to.th>Math.PI) to.th+=2*Math.PI;
  if (instant){ c.target.copy(to.t); c.dist=to.d; c.theta=to.th; c.phi=to.ph; v3ApplyCam(); return; }
  V3.anim={from,to,t0:performance.now(),dur:650};
}
function v3Rotate180(){ const c=V3.cam; V3.anim={from:{t:c.target.clone(),d:c.dist,th:c.theta,ph:c.phi}, to:{t:c.target.clone(),d:c.dist,th:c.theta+Math.PI,ph:c.phi}, t0:performance.now(), dur:700}; }
function v3Controls(){
  const cv=V3.canvas; const pts=new Map(); let start=null, moved=false, pinch=null, btn=0, hold=null;
  const holdCancel=()=>{ if (hold){ clearTimeout(hold); hold=null; } };
  for (const ev of ['gesturestart','gesturechange','gestureend']) cv.addEventListener(ev,e=>e.preventDefault(),{passive:false});
  cv.addEventListener('contextmenu',e=>e.preventDefault());
  cv.addEventListener('pointerdown',e=>{ try{ cv.setPointerCapture(e.pointerId); }catch(_){} pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); moved=false; V3.anim=null; btn=e.button;
    if (pts.size===1){ start={x:e.clientX,y:e.clientY,th:V3.cam.theta,ph:V3.cam.phi,t:V3.cam.target.clone(),pan:e.button===2||e.shiftKey||e.ctrlKey};
      holdCancel(); const hx=e.clientX, hy=e.clientY; hold=setTimeout(()=>{ hold=null; if (moved||pts.size!==1) return; moved=true; v3Hold(hx,hy); },UX_HOLD_MS); }
    if (pts.size===2){ holdCancel(); const [a,b]=[...pts.values()]; pinch={d:Math.hypot(a.x-b.x,a.y-b.y), ang:Math.atan2(b.y-a.y,b.x-a.x), mid:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}, dist:V3.cam.dist, th:V3.cam.theta, t:V3.cam.target.clone()}; } });
  cv.addEventListener('pointermove',e=>{ if(!pts.has(e.pointerId)) return; pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const c=V3.cam;
    if (pts.size===2 && pinch){ const [a,b]=[...pts.values()]; const d=Math.hypot(a.x-b.x,a.y-b.y); const ang=Math.atan2(b.y-a.y,b.x-a.x);
      c.dist=pinch.dist*pinch.d/Math.max(d,1); c.theta=pinch.th-(ang-pinch.ang);
      const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2}; v3PanBy(mid.x-pinch.mid.x, mid.y-pinch.mid.y, pinch.t); moved=true; v3ApplyCam(); return; }
    if (pts.size===1 && start){ const dx=e.clientX-start.x, dy=e.clientY-start.y; if (Math.hypot(dx,dy)>7){ moved=true; holdCancel(); } if (!moved) return;
      if (start.pan){ v3PanBy(dx,dy,start.t); }
      else { c.theta=start.th-dx*0.006; c.phi=start.ph-dy*0.005; }
      v3ApplyCam(); } });
  const end=e=>{ const was=moved; holdCancel(); pts.delete(e.pointerId); if (pts.size<2) pinch=null;
    if (pts.size===1){ const q=[...pts.values()][0]; start={x:q.x,y:q.y,th:V3.cam.theta,ph:V3.cam.phi,t:V3.cam.target.clone(),pan:false}; }   // el dedo que queda sigue desde donde está, sin saltos
    if (pts.size===0){ start=null; if (!was && e.type==='pointerup') v3Tap(e); } };
  cv.addEventListener('pointerup',end); cv.addEventListener('pointercancel',end);
  cv.addEventListener('wheel',e=>{ e.preventDefault(); V3.anim=null; V3.cam.dist*=e.deltaY>0?1.1:1/1.1; v3ApplyCam(); },{passive:false});
  window.addEventListener('keydown',e=>{ if (!V3.on || /INPUT|SELECT|TEXTAREA/.test((e.target||{}).tagName||'')) return; const c=V3.cam; let used=true;
    const f=c.dist*0.04, sx=Math.cos(c.theta), sz=Math.sin(c.theta);
    switch(e.key){ case 'ArrowLeft': case 'a': c.target.x-=f*sx; c.target.z+=f*sz; break; case 'ArrowRight': case 'd': c.target.x+=f*sx; c.target.z-=f*sz; break;
      case 'ArrowUp': case 'w': c.target.x-=f*sz; c.target.z-=f*sx; break; case 'ArrowDown': case 's': c.target.x+=f*sz; c.target.z+=f*sx; break;
      case 'q': c.theta+=0.08; break; case 'e': c.theta-=0.08; break; case 'r': c.phi-=0.05; break; case 'f': c.phi+=0.05; break;
      case '+': case '=': c.dist/=1.12; break; case '-': c.dist*=1.12; break; default: used=false; }
    if (used){ e.preventDefault(); V3.anim=null; v3ApplyCam(); } });
}
// ficha o carta ampliada con la MISMA renderización que la vista 3D: se vuelve a dibujar la propia malla (mismos modelos, texturas, luces y tono) de cerca
function v3Closeup(obj){
  let R2=null;
  try{
    const N=720; const cv=document.createElement('canvas'); cv.width=cv.height=N;
    R2=new THREE.WebGLRenderer({canvas:cv, antialias:true, alpha:true, preserveDrawingBuffer:true});
    R2.setSize(N,N,false); R2.setPixelRatio(1); const R=V3.renderer;
    R2.outputEncoding=R.outputEncoding; R2.toneMapping=R.toneMapping; R2.toneMappingExposure=R.toneMappingExposure; R2.setClearColor(0x000000,0);
    const sc=new THREE.Scene();
    const hemi=V3.hemi.clone(); sc.add(hemi);
    const sun=new THREE.DirectionalLight(V3.sun.color.getHex(),V3.sun.intensity); sun.position.set(-38,70,46); sc.add(sun);
    const fill=new THREE.DirectionalLight(0xc8d8ff,0.14); fill.position.set(40,35,-40); sc.add(fill);
    const c=obj.clone(true); c.position.set(0,0,0); c.rotation.set(0,0,0); c.updateMatrixWorld(true); sc.add(c);
    const bb=new THREE.Box3().setFromObject(c); const ctr=bb.getCenter(new THREE.Vector3()); const sz=bb.getSize(new THREE.Vector3());
    const flat=sz.y<0.35*Math.max(sz.x,sz.z);          // cartas y losetas: de frente; figuras y máquinas: en perspectiva
    const rad=bb.getBoundingSphere(new THREE.Sphere()).radius;
    const cam=new THREE.PerspectiveCamera(30,1,0.05,400); const d=rad/Math.sin(THREE.MathUtils.degToRad(15))*1.08;
    const ph=flat?1.45:0.95, th=0.55;
    cam.position.set(ctr.x+d*Math.sin(ph)*Math.sin(th)*(flat?0.05:1), ctr.y+d*Math.cos(ph), ctr.z+d*Math.sin(ph)*Math.cos(th)*(flat?0.05:1)+ (flat?0.001:0)); cam.lookAt(ctr);
    if (flat){ cam.position.set(ctr.x, ctr.y+d, ctr.z+0.001); cam.lookAt(ctr); }
    R2.render(sc,cam); const url=cv.toDataURL('image/png');
    return url;
  }catch(e){ return null; }
  finally{ try{ if (R2){ R2.dispose(); R2.forceContextLoss(); } }catch(_){} }
}
function v3Hold(cx,cy){
  const r=V3.canvas.getBoundingClientRect(); const ndc=new THREE.Vector2(((cx-r.left)/r.width)*2-1, -((cy-r.top)/r.height)*2+1);
  V3_RAY.setFromCamera(ndc,V3.camera);
  const hits=V3_RAY.intersectObjects(V3.dyn.children,true); let src=null;
  for (const h of hits){ let o=h.object; while (o && o.parent!==V3.dyn) o=o.parent; if (!o) continue;
    src=v3Closeup(o); if (src) break;
    // plan B: la textura plana
    let q=h.object; if (q.userData.card){ src=ASSETS['card_'+q.userData.card]; break; } }
  let z=null; const p=new THREE.Vector3();
  if (V3_RAY.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-0.05),p)) z=v3ZoneAt(p.x/V3S+2063,p.z/V3S+1400);
  uxHoldShow(src,z);
}
function v3PanBy(dx,dy,t0){ const c=V3.cam; const k=c.dist*0.0016; const sx=Math.cos(c.theta), sz=Math.sin(c.theta);
  c.target.x=t0.x-(dx*sx+dy*sz/Math.max(Math.cos(c.phi),0.35))*k; c.target.z=t0.z-(-dx*sz+dy*sx/Math.max(Math.cos(c.phi),0.35))*k; }
const V3_RAY=new THREE.Raycaster();
function v3Tap(e){
  const r=V3.canvas.getBoundingClientRect(); const ndc=new THREE.Vector2(((e.clientX-r.left)/r.width)*2-1, -((e.clientY-r.top)/r.height)*2+1);
  V3_RAY.setFromCamera(ndc,V3.camera);
  // cartas sobre la mesa
  const hits=V3_RAY.intersectObjects(V3.dyn.children,true); const card=hits.find(h=>h.object.userData.card);
  if (card && (!hits[0] || hits[0].object===card.object)) { showCard(card.object.userData.card); return; }
  const p=new THREE.Vector3(); if (!V3_RAY.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-0.05),p)) return;
  const bx=p.x/V3S+2063, by=p.z/V3S+1400;
  const z=v3ZoneAt(bx,by); if (z) onZone(z); else { UI.inspect=null; renderPanel(); }
}
function v3ZoneAt(x,y){
  const zs=[...$('#dyn').querySelectorAll('g[data-z]')].reverse();
  // primero las zonas pequeñas (máquinas, caminos, torres), después murallas, áreas y edificios
  const order=z=>{ const s=z.querySelector('.zhit,.bldbg'); return s&&s.tagName==='circle'?0:s&&s.tagName==='rect'?1:2; };
  zs.sort((a,b)=>order(a)-order(b));
  for (const g of zs){ const s=g.querySelector('.zhit,.bldbg'); if (!s) continue;
    if (s.tagName==='circle'){ if (Math.hypot(x-s.getAttribute('cx'),y-s.getAttribute('cy'))<=+s.getAttribute('r')) return g.dataset.z; }
    else if (s.tagName==='rect'){ const rx=+s.getAttribute('x'), ry=+s.getAttribute('y'); if (x>=rx&&y>=ry&&x<=rx+(+s.getAttribute('width'))&&y<=ry+(+s.getAttribute('height'))) return g.dataset.z; }
    else { const pts=s.getAttribute('points').trim().split(/\s+/).map(p=>p.split(',').map(Number)); let inside=false;
      for (let i=0,j=pts.length-1;i<pts.length;j=i++){ const [xi,yi]=pts[i],[xj,yj]=pts[j]; if (((yi>y)!==(yj>y)) && (x<(xj-xi)*(y-yi)/(yj-yi)+xi)) inside=!inside; }
      if (inside) return g.dataset.z; } }
  return null;
}

// ---------- bucle ----------
function v3Loop(t){
  requestAnimationFrame(v3Loop);
  if (!V3.on || document.hidden) return;
  // tapado por el traspaso de turno o por la pantalla inicial: no dibujes
  const ho=$('#handoff'); if (ho && !ho.hidden) return;
  const su=$('#setup'); if (su && !su.hidden && su.offsetParent) return;
  const gd=$('#guide'); if (gd && !gd.hidden) return;
  const R=V3.renderer, cv=V3.canvas; const w=cv.clientWidth, h=cv.clientHeight;
  if (cv.width!==Math.round(w*R.getPixelRatio()) || cv.height!==Math.round(h*R.getPixelRatio())){ R.setSize(w,h,false); V3.camera.aspect=w/Math.max(h,1); V3.camera.updateProjectionMatrix(); V3.dirty=true; V3.labelsDirty=true; }
  if (V3.anim){ const a=V3.anim; let k=Math.min(1,(t-a.t0)/a.dur); k=k<0.5?2*k*k:1-Math.pow(-2*k+2,2)/2; const c=V3.cam;
    c.target.lerpVectors(a.from.t,a.to.t,k); c.dist=a.from.d+(a.to.d-a.from.d)*k; c.theta=a.from.th+(a.to.th-a.from.th)*k; c.phi=a.from.ph+(a.to.ph-a.from.ph)*k; v3ApplyCam(); if (k>=1) V3.anim=null; }
  if (V3.pulse && (!V3.lastPulse || t-V3.lastPulse>66)){ V3.lastPulse=t; const o=0.2+0.12*Math.sin(t/260); for (const k of ['hl','hlsel']) if (V3M[k]) V3M[k].opacity=o; V3.dirty=true; }
  if (typeof uxSlideTick==='function' && uxSlideTick(t)) V3.dirty=true;
  if (!V3.dirty) return; V3.dirty=false;
  R.render(V3.scene,V3.camera);
  if (V3.labelsDirty) v3Labels();
}
function v3Labels(){
  V3.labelsDirty=false; const box=V3.labelBox; const w=V3.canvas.clientWidth, h=V3.canvas.clientHeight;
  let html=''; const v=new THREE.Vector3();
  const near=V3.cam.dist<60;
  for (const L of V3.labels){ v.copy(L.pos).project(V3.camera); if (v.z>1||v.z<-1) continue;
    const x=(v.x*0.5+0.5)*w, y=(-v.y*0.5+0.5)*h; if (x<-40||y<-40||x>w+40||y>h+40) continue;
    if (!near && /v3tiny|v3badge deck/.test(L.cls)) continue;
    html+=`<div class="v3l ${L.cls}" style="transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)">${L.html}</div>`; }
  box.innerHTML=html;
}
function v3Toggle(on){
  if (on===undefined) on=!V3.on;
  if (on){ v3Init(); if (V3.failed) return; }
  V3.on=!!on; document.body.classList.toggle('v3', V3.on); localStorage_set('sh-v3', V3.on?'1':'0');
  const b=$('#v3btn'); if (b) b.textContent=V3.on?'2D':'3D';
  if (V3.on){ v3Sync(); V3.dirty=true; }
}

