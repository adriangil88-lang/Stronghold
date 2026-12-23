#!/bin/bash
# Mutación del oráculo 24 (modelo independiente de combate): cada mutante estropea el combate del motor; el modelo debe discrepar.
cd "$(dirname "$0")"; ok=0; tot=0
run(){ tot=$((tot+1)); name="$1"; cp ../src/engine.js engine.js; python3 -c "
import sys
s=open('engine.js').read(); a,b=sys.argv[1],sys.argv[2]
assert a in s, 'patrón no encontrado'
open('engine.js','w').write(s.replace(a,b,1))" "$2" "$3" || { echo "ERROR patrón $name"; return; }
  if node oracle24.js 800 >/dev/null 2>&1; then echo "SUPERVIVE  $name"; else echo "detectado  $name"; ok=$((ok+1)); fi; }
run "brecha con >=" "if (adv>du){ log(G,\`Muralla" "if (adv>=du){ log(G,\`Muralla"
run "Orco fuerza 3" "return u.G*(fury?3:1)+u.O*2+u.T*3" "return u.G*(fury?3:1)+u.O*3+u.T*3"
run "Estandarte +2" "(G.walls[w].equip.includes('banner')&&tot(u)>0?1:0)" "(G.walls[w].equip.includes('banner')&&tot(u)>0?2:0)"
run "Furia sin muerte en empate" "Empate, sin bajas.\`,''); if (fury[w]) killInvAt(G,w,'G',W.iu.G,'fin de la Furia'); }" "Empate, sin bajas.\`,''); }"
run "Furia: Goblins no se retiran antes (Defensor gana)" "if (fury[w]){ killInvAt(G,w,'G',W.iu.G,'Furia: antes de las bajas'); }" "/*x*/"
run "Veneno mata siempre aunque no haya Arquero extra" "if (W.equip.includes('poison') && W.du.M>0){ killDefOnWall(G,w,'M',1,'Veneno'); }" "if (W.equip.includes('poison') && W.du.M>0){ killDefOnWall(G,w,'M',2,'Veneno'); }"
run "Lanza mata al más fuerte" "const k=['G','O','T'].find(x=>card.pole.includes(x) && u[x]>0);" "const k=['T','O','G'].find(x=>card.pole.includes(x) && u[x]>0);"
run "Caldero Goblin mata solo uno" "if (c==='G') killInvAt(G,w,'G',W.iu.G,'Caldero');" "if (c==='G') killInvAt(G,w,'G',Math.min(1,W.iu.G),'Caldero');"
run "Torre de asedio no anula calderos" "if (siegeAt(G,w)){ log(G,\`La Torre de asedio protege la muralla \${w} de los calderos.\`,''); continue; }" "/*x*/"
run "Héroe Oficial vale 2" "const I=invMeleeStr(G,w,fury[w]), D=defMeleeStr(G,w);" "const I=invMeleeStr(G,w,fury[w]), D=defMeleeStr(G,w)-(G.walls[w].heroes.includes('officer')?1:0);"
run "Detonación no destruye piezas" "if (wallComps(G,w)>0){ if(W.woodc) W.woodc--; else W.stone--; G.comps++; d++; } }" "}"
run "Ventana voladiza sin Arquero cuenta" "G.towers[t].mach==='baywindow' && G.towers[t].m>0" "G.towers[t].mach==='baywindow'"
cp ../src/engine.js engine.js; echo "mutantes detectados: $ok/$tot"; [ $ok -eq $tot ]
