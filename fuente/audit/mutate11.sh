#!/bin/bash
# Mutaciones del oráculo 11: cada una debe hacer fallar node oracle11.js
cd "$(dirname "$0")"; cp engine.js /tmp/o11_engine.js; cp data.js /tmp/o11_data.js
N=${N:-4000}; fail=0
m(){ name="$1"; file="$2"; from="$3"; to="$4"; cp /tmp/o11_engine.js engine.js; cp /tmp/o11_data.js data.js
  python3 - "$file" "$from" "$to" <<'P'
import sys
f,a,b=sys.argv[1:4]; s=open(f).read()
if s.count(a)<1: print('NO-MATCH'); sys.exit(3)
open(f,'w').write(s.replace(a,b,1))
P
  [ $? -eq 3 ] && { echo "?? $name: patrón no encontrado"; fail=1; return; }
  if node oracle11.js $N 1 >/dev/null 2>&1; then echo "✗ NO detectada: $name"; fail=1; else echo "✓ detectada: $name"; fi; }
m "Maniobra Mayor 8 por origen" engine.js "if (already+n+ns > M.k)" "if (already+n+ns > M.k+1)"
m "sin tope por origen" engine.js "if (already+n+ns > M.k) return" "if (false) return"
m "aforo ignorado" engine.js "if (vs.every(v=>n-trapLoss(G,from,to,u,v)+" "if (false && vs.every(v=>n-trapLoss(G,from,to,u,v)+"
m "se permite retroceder" engine.js "if (!moveDests(G,step,from).includes(to)) return 'Destino no conectado.';" "if (false) return 'x';"
m "unidad nueva puede moverse otra vez" engine.js "r[t]=u[t]-freshAt(M,loc,t);" "r[t]=u[t];"
m "Túnel envía 2" engine.js "if (n!==1||u.T||ns) return" "if (n>2||u.T||ns) return"
m "Túnel envía Troles" engine.js "if (n!==1||u.T||ns) return" "if (n!==1||ns) return"
m "Intendente deja pasar 2" engine.js "if (n+ns!==1) return 'El Intendente" "if (n+ns>2) return 'El Intendente"
m "Intendente reutilizable" engine.js "M.qmUsed[via]=true;" "M.qmUsed[via]=false;"
m "Trampa de Goblins mata 1" engine.js "G.dead.G+=grp.G; log(G,\`¡Trampa para Goblins! Mueren \${grp.G} Goblins.\`,'good'); grp.G=0;" "G.dead.G+=1; log(G,'trampa','good'); grp.G-=1;"
m "Trampa de Trol cada grupo" engine.js "tr.type==='T' && grp.T>0 && !M.trolled[p.id]){" "tr.type==='T' && grp.T>0){"
m "Trampa no se revela sin efecto" engine.js "else if (!tr.rev){ tr.rev=true;" "else if (false){ tr.rev=true;"
m "Torre atascada se mueve igual" engine.js "else if (tr.type==='S' && sieges.length){ for(const id of sieges) G.machines[id].stopped=true;" "else if (false){ for(const id of sieges) G.machines[id].stopped=true;"
m "caídos en Trampa ocupan sitio" engine.js "vs.every(v=>n-trapLoss(G,from,to,u,v)+" "vs.every(v=>n+"
m "Merodeadores sin límite de sitio" engine.js "if (j>=room) break;" ""
m "Merodeadores cada movimiento" engine.js "if (to==='R7' && !M.marauders &&" "if (to==='R7' &&"
m "Torre ocupa 3 espacios" engine.js "G.areas[to].mach.length+ns>2" "G.areas[to].mach.length+ns>3"
m "orden Túnel al final" engine.js "for (M.step=0; M.step<4; M.step++){" "for (M.step=3; M.step>=0; M.step--){"
m "Asentamiento sin tope 10" data.js "WF:{ kind:'F', side:'W', cap:10" "WF:{ kind:'F', side:'W', cap:99"
m "vía elegida ignorada" engine.js "const via=r.via&&vs.includes(r.via)?r.via:(vs.find" "const via=(vs.find"
m "Torre no ocupa espacio en la muralla" engine.js "- (WALLS[loc]?G.walls[loc].siege.length:0); }" "; }"
m "Torre atascada necesita sitio de máquina" engine.js "&& !(vs0().every(v=>trapStops(G,from,to,u,v)))) return" ") return"
m "Torre atascada necesita sitio en muralla" engine.js "(WALLS[to]&&!trapStops(G,from,to,u,v)?ns:0)>roomAt" "(WALLS[to]?ns:0)>roomAt"
m "Merodeadores llegan sin que llegue nadie" engine.js "&& (tot(grp)+sieges.length)>0){" "){"
m "Merodeadores nunca de la bolsa" engine.js "else if (G.pouch[t]>0) G.pouch[t]--; else continue; G.areas.R7" "else continue; G.areas.R7"
m "Merodeadores sin descontar de la bolsa" engine.js "else if (G.pouch[t]>0) G.pouch[t]--;" "else if (G.pouch[t]>0) G.pouch[t]-=0;"
m "Merodeadores: espacio repuesto de inmediato" engine.js "if (G.marauders[t]>0) G.marauders[t]--; else if" "if (G.marauders[t]>0) { G.marauders[t]--; if (G.pouch[t]>0) { G.pouch[t]--; G.marauders[t]++; } } else if"
cp /tmp/o11_engine.js engine.js; cp /tmp/o11_data.js data.js; exit $fail
