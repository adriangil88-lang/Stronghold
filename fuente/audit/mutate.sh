#!/bin/bash
# Prueba de mutación: rompe una regla en una copia del motor y comprueba que el auditor la detecta.
cd "$(dirname "$0")/.."; T=$(mktemp -d); 
run() { name="$1"; from="$2"; to="$3"; rm -rf $T/a; cp -r audit $T/a; python3 - "$T/a/engine.js" "$from" "$to" <<'PY'
import sys
p,a,b=sys.argv[1:4]; s=open(p).read()
if s.count(a)!=1: print("MUTACIÓN NO APLICABLE",a); sys.exit(3)
open(p,'w').write(s.replace(a,b))
PY
 [ $? -ne 0 ] && return; out=$(FORCE=${FORCE:-0} node $T/a/run.js ${GAMES:-60} 0 3 2>&1 | grep -E "violaciones distintas|\[" | head -3 | tr '\n' ' '); sc=$(node $T/a/scenarios.js 2>&1 | grep -c "^FALLO"); echo "[$name] $out | escenarios fallidos: $sc"; }
run "Hospital recupera 3" "if (h>2){ const r=yield* ask" "if (h>3){ const r=yield* ask"
run "Orco fuerza 3" "u.O*2+u.T*3 + (G.walls[w]" "u.O*3+u.T*3 + (G.walls[w]"
run "Brecha con >=" "if (adv>du){ log" "if (adv>=du){ log"
run "Veneno no mata" "killDefOnWall(G,w,'M',1,'Veneno')" "0"
run "Maniobra mayor 8" "r.kind==='major'?7:5" "r.kind==='major'?8:5"
run "Merodeadores sin límite de sitio" "j<room" "j<99"
run "Trampa de Goblins mata solo 1" "G.dead.G+=grp.G; log(G,\`¡Trampa para Goblins! Mueren \${grp.G} Goblins.\`,'good'); grp.G=0;" "G.dead.G+=1; grp.G-=1; log(G,'¡Trampa para Goblins!','good');"
run "Descarga sin Cobertura" "if (G.areas[rp].mach.some(id=>G.machines[id].type==='mantelet')){" "if (false){"
run "Arqueros de murallas disparan en melé" "if (W.du.M>0 && tot(W.iu)===0) s.push" "if (W.du.M>0) s.push"
run "Lanza mata al más fuerte" "['G','O','T'].find(x=>card.pole.includes(x) && u[x]>0)" "['T','O','G'].find(x=>card.pole.includes(x) && u[x]>0)"
run "Caldero Goblin mata solo 1" "if (c==='G') killInvAt(G,w,'G',W.iu.G,'Caldero')" "if (c==='G') killInvAt(G,w,'G',1,'Caldero')"
run "Agaria mata solo 1" "const N=Math.min(V,tot(W.iu));" "const N=Math.min(1,tot(W.iu));"
