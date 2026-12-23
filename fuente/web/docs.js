// ===== Visor de PDF del proyecto: desplegable de documentos + buscador de palabras (pdf.js incluido, sin red) =====
const DOCS = [
  { id:'reglamento', name:'Reglamento (2ª edición, inglés)', url:'docs/reglamento.pdf' },
  { id:'ayuda',      name:'Hojas de ayuda (Cuarteles, Garita, Entrenamiento)', url:'docs/hojas_de_ayuda.pdf' },
  { id:'planes',     name:'Cartas de Planes de Defensa (español)', url:'docs/planes_de_defensa.pdf' },
];
const PDFV = { doc:null, pdf:null, pages:[], scale:1.1, q:'', hits:[], hi:-1, text:{}, loading:false, libOK:null };
(function(){ const st=document.createElement('style'); st.textContent=`
#pdfv{position:fixed;inset:0;z-index:60;background:#14161a;display:flex;flex-direction:column;color:#eee}
#pdfv[hidden]{display:none}
#pdfv .bar{display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:8px calc(8px + env(safe-area-inset-right,0px)) 8px calc(8px + env(safe-area-inset-left,0px));padding-top:calc(8px + env(safe-area-inset-top,0px));background:#1f2228;border-bottom:1px solid #333}
#pdfv select,#pdfv input{background:#2a2e36;color:#eee;border:1px solid #444;border-radius:8px;padding:8px;font-size:15px;min-height:40px}
#pdfv select{flex:1 1 220px;min-width:0}#pdfv input[type=search]{flex:1 1 160px;min-width:0}
#pdfv button{background:#394150;color:#fff;border:0;border-radius:8px;padding:8px 12px;font-size:15px;min-height:40px}
#pdfv .res{font-size:13px;color:#aab;padding:4px 10px;background:#1a1d22;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
#pdfv .scroll{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;padding:10px 0 calc(24px + env(safe-area-inset-bottom,0px));text-align:center}
#pdfv .pg{position:relative;margin:0 auto 12px;background:#fff;box-shadow:0 2px 10px #000a;display:block}
#pdfv .pg canvas{display:block;width:100%;height:100%}
#pdfv .tl{position:absolute;inset:0;overflow:hidden;line-height:1;opacity:.35;text-align:left}
#pdfv .tl span{position:absolute;white-space:pre;color:transparent;transform-origin:0 0;cursor:text}
#pdfv .tl span.hit{background:#ffd23f;color:transparent;opacity:1;border-radius:2px;mix-blend-mode:multiply}
#pdfv .tl span.cur{background:#ff7a1a}
#pdfv .list{max-height:34vh;overflow:auto;background:#1a1d22;border-bottom:1px solid #333}
#pdfv .list div{padding:8px 12px;border-bottom:1px solid #2a2e36;font-size:14px;cursor:pointer}
#pdfv .list b{color:#ffd23f}#pdfv .list small{color:#889;display:block}
#pdfv .msg{padding:30px;color:#bbb}`; document.head.appendChild(st); })();
function pdfNorm(s){ return String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase(); }
function pdfLib(){ return new Promise(res=>{ if (window.pdfjsLib){ res(true); return; } if (PDFV.libOK===false){ res(false); return; }
  const s=document.createElement('script'); s.src='docs/pdf.min.js'; s.onload=()=>{ try{ pdfjsLib.GlobalWorkerOptions.workerSrc='docs/pdf.worker.min.js'; PDFV.libOK=true; res(true); }catch(e){ PDFV.libOK=false; res(false); } }; s.onerror=()=>{ PDFV.libOK=false; res(false); }; document.head.appendChild(s); }); }
function pdfOpen(id){
  let el=$('#pdfv'); if (!el){ el=document.createElement('div'); el.id='pdfv'; document.body.appendChild(el);
    el.innerHTML=`<div class="bar"><select id="pdfSel" aria-label="Documento">${DOCS.map(d=>`<option value="${d.id}">${esc(d.name)}</option>`).join('')}</select>
      <input id="pdfQ" type="search" placeholder="Buscar palabra…" enterkeyhint="search" autocomplete="off"><button data-pdf="find">Buscar</button><button data-pdf="prev" aria-label="Anterior">▲</button><button data-pdf="next" aria-label="Siguiente">▼</button>
      <button data-pdf="zout" aria-label="Alejar">−</button><button data-pdf="zin" aria-label="Acercar">+</button><button data-pdf="close">Cerrar</button></div>
      <div class="res" id="pdfRes"></div><div class="list" id="pdfList" hidden></div><div class="scroll" id="pdfScroll"></div>`;
    el.addEventListener('click',e=>{ const b=e.target.closest('[data-pdf]'); if (!b) return; const a=b.dataset.pdf;
      if (a==='close') el.hidden=true; else if (a==='find') pdfSearch($('#pdfQ').value); else if (a==='next') pdfStep(1); else if (a==='prev') pdfStep(-1);
      else if (a==='zin'||a==='zout'){ PDFV.scale=Math.min(3,Math.max(0.5,PDFV.scale*(a==='zin'?1.25:0.8))); pdfLoad(PDFV.doc.id,true); } });
    $('#pdfSel').addEventListener('change',e=>{ pdfLoad(e.target.value); });
    $('#pdfQ').addEventListener('keydown',e=>{ if (e.key==='Enter'){ e.preventDefault(); pdfSearch(e.target.value); } });
    $('#pdfList').addEventListener('click',e=>{ const d=e.target.closest('[data-hit]'); if (d) pdfGoHit(+d.dataset.hit); }); }
  el.hidden=false; $('#menu').hidden=true; const g=$('#guide'); if (g) g.hidden=true;
  pdfLoad(id||PDFV.doc&&PDFV.doc.id||DOCS[0].id);
}
async function pdfLoad(id, keepQ){
  const d=DOCS.find(x=>x.id===id)||DOCS[0]; PDFV.doc=d; $('#pdfSel').value=d.id; const sc=$('#pdfScroll'); sc.innerHTML='<div class="msg">Cargando…</div>';
  if (!(await pdfLib())){ sc.innerHTML='<div class="msg">No se pudo cargar el visor de PDF en este dispositivo. El mismo contenido está en el Reglamento integrado (📖).</div>'; return; }
  try{
    if (!PDFV.cache) PDFV.cache={};
    if (!PDFV.cache[d.id]) PDFV.cache[d.id]=await pdfjsLib.getDocument({url:d.url}).promise;
    PDFV.pdf=PDFV.cache[d.id]; sc.innerHTML=''; PDFV.pages=[];
    const N=PDFV.pdf.numPages; const io=('IntersectionObserver' in window)? new IntersectionObserver(es=>{ for (const e of es) if (e.isIntersecting) pdfRenderPage(e.target); },{root:sc,rootMargin:'600px'}):null;
    for (let i=1;i<=N;i++){ const pg=await PDFV.pdf.getPage(i); const vp=pg.getViewport({scale:PDFV.scale*Math.min(1.6,Math.max(0.6,(sc.clientWidth-16)/pg.getViewport({scale:1}).width))}); const div=document.createElement('div'); div.className='pg'; div.dataset.n=i;
      div.style.width=vp.width+'px'; div.style.height=vp.height+'px'; sc.appendChild(div); PDFV.pages[i]={div,pg,vp,done:false}; if (io) io.observe(div); else pdfRenderPage(div); }
    $('#pdfRes').textContent=`${d.name} · ${N} página${N>1?'s':''}`;
    pdfIndex(d.id).then(()=>{ if (PDFV.q) pdfSearch(PDFV.q,true); });
    if (keepQ&&PDFV.q) pdfSearch(PDFV.q,true);
  }catch(e){ sc.innerHTML='<div class="msg">No se pudo abrir el documento ('+esc(e.message||e)+').</div>'; }
}
async function pdfRenderPage(div){
  const n=+div.dataset.n; const P=PDFV.pages[n]; if (!P||P.done||P.div!==div) return; P.done=true;
  const cv=document.createElement('canvas'); const r=Math.min(2,window.devicePixelRatio||1); cv.width=Math.floor(P.vp.width*r); cv.height=Math.floor(P.vp.height*r); div.appendChild(cv);
  await P.pg.render({canvasContext:cv.getContext('2d'),viewport:P.vp,transform:r!==1?[r,0,0,r,0,0]:null}).promise;
  try{ const tc=await P.pg.getTextContent(); const tl=document.createElement('div'); tl.className='tl'; div.appendChild(tl); P.spans=[];
    for (const it of tc.items){ if (!it.str||!it.str.trim()) continue; const tx=pdfjsLib.Util.transform(P.vp.transform,it.transform); const fs=Math.hypot(tx[2],tx[3]); const sp=document.createElement('span'); sp.textContent=it.str;
      sp.style.left=tx[4]+'px'; sp.style.top=(tx[5]-fs)+'px'; sp.style.fontSize=fs+'px'; sp.style.width=(it.width*P.vp.scale)+'px'; sp.style.height=fs+'px'; sp.dataset.t=pdfNorm(it.str); tl.appendChild(sp); P.spans.push(sp); }
    pdfMark(n); }catch(e){}
}
async function pdfIndex(id){ if (PDFV.text[id]) return; const pdf=PDFV.cache[id]; const out=[]; for (let i=1;i<=pdf.numPages;i++){ const pg=await pdf.getPage(i); const tc=await pg.getTextContent(); out[i]=tc.items.map(x=>x.str).join(' ').replace(/\s+/g,' '); } PDFV.text[id]=out; }
async function pdfSearch(q, silent){
  PDFV.q=q.trim(); const list=$('#pdfList'); if (!PDFV.q){ list.hidden=true; PDFV.hits=[]; for (const n in PDFV.pages) pdfMark(+n); $('#pdfRes').textContent=PDFV.doc.name; return; }
  await pdfIndex(PDFV.doc.id); const T=PDFV.text[PDFV.doc.id]; const k=pdfNorm(PDFV.q); PDFV.hits=[];
  for (let i=1;i<T.length;i++){ const raw=T[i]||''; const t=pdfNorm(raw); let p=0; while ((p=t.indexOf(k,p))>=0){ PDFV.hits.push({page:i,pos:p,snip:raw.slice(Math.max(0,p-40),p+k.length+60)}); p+=k.length; } }
  for (const n in PDFV.pages) pdfMark(+n);
  $('#pdfRes').textContent=`${PDFV.hits.length} resultado${PDFV.hits.length===1?'':'s'} para «${PDFV.q}»`;
  list.hidden=!PDFV.hits.length; list.innerHTML=PDFV.hits.slice(0,200).map((h,i)=>{ const j=pdfNorm(h.snip).indexOf(k); return `<div data-hit="${i}"><small>Página ${h.page}</small>${esc(h.snip.slice(0,Math.max(0,j)))}<b>${esc(h.snip.slice(Math.max(0,j),Math.max(0,j)+k.length))}</b>${esc(h.snip.slice(Math.max(0,j)+k.length))}</div>`; }).join('');
  if (PDFV.hits.length && !silent) pdfGoHit(0);
}
function pdfMark(n){ const P=PDFV.pages[n]; if (!P||!P.spans) return; const k=pdfNorm(PDFV.q); for (const sp of P.spans){ sp.classList.toggle('hit', !!k && sp.dataset.t.includes(k)); sp.classList.remove('cur'); } }
function pdfGoHit(i){ if (!PDFV.hits.length) return; PDFV.hi=(i+PDFV.hits.length)%PDFV.hits.length; const h=PDFV.hits[PDFV.hi]; const P=PDFV.pages[h.page]; if (!P) return;
  P.div.scrollIntoView({block:'start'}); pdfRenderPage(P.div); setTimeout(()=>{ pdfMark(h.page); const k=pdfNorm(PDFV.q); const same=PDFV.hits.slice(0,PDFV.hi).filter(x=>x.page===h.page).length; let c=0;
    for (const sp of (P.spans||[])) if (sp.classList.contains('hit')){ if (c===Math.min(same,(P.spans.filter(s=>s.classList.contains('hit')).length-1))){ sp.classList.add('cur'); sp.scrollIntoView({block:'center'}); break; } c++; } },400); }
function pdfStep(d){ if (!PDFV.hits.length){ pdfSearch($('#pdfQ').value); return; } pdfGoHit(PDFV.hi+d); }
