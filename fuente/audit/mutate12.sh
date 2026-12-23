#!/bin/bash
# Prueba de mutación de scenarios12 (auditoría frase a frase): cada mutante rompe UNA frase del reglamento en el motor; scenarios12 debe fallar.
cd "$(dirname "$0")"; ok=0; tot=0
run(){ tot=$((tot+1)); name="$1"; cp ../src/engine.js engine.js; python3 -c "
import sys
s=open('engine.js').read(); a,b=sys.argv[1],sys.argv[2]
assert a in s, 'patrón no encontrado'
open('engine.js','w').write(s.replace(a,b,1))" "$2" "$3" || { echo "ERROR patrón $name"; return; }
  if node scenarios12.js >/dev/null 2>&1; then echo "SUPERVIVE  $name"; else echo "detectado  $name"; ok=$((ok+1)); fi; }
run "brecha con ventaja igual a la fuerza defensora (>=)" "if (adv>du){ log(G,\`Muralla" "if (adv>=du){ log(G,\`Muralla"
run "relojes de inicio de ronda 3" "G.turn++; G.hgBonus=2;" "G.turn++; G.hgBonus=3;"
run "Maniobra Menor mueve 6" "yield* doManeuver(G, r.kind==='major'?7:5)" "yield* doManeuver(G, r.kind==='major'?7:6)"
run "Maniobra Menor da 2 relojes" "hg += r.kind==='major'?5:3;" "hg += r.kind==='major'?5:2;"
run "Escalera +2 espacios" "WALLS[w].def.length + (G.walls[w].dladder?1:0)" "WALLS[w].def.length + (G.walls[w].dladder?2:0)"
run "Lanza mata al más fuerte" "const k=['G','O','T'].find(x=>card.pole.includes(x) && u[x]>0);" "const k=['T','O','G'].find(x=>card.pole.includes(x) && u[x]>0);"
run "Merodeadores en otra Trinchera" "if (to==='R7' && !M.marauders" "if (to==='R6' && !M.marauders"
run "Hospital recupera hasta 3" "if (h>2){ const r=yield* ask(G,{player:'D',type:'hospital'" "if (h>3){ const r=yield* ask(G,{player:'D',type:'hospital'"
run "5 armas de bombardeo" "case 'ballista': case 'catapult': if (barrageCount(G)>=4) return [];" "case 'ballista': case 'catapult': if (barrageCount(G)>=5) return [];"
run "Veneno necesita 2 Arqueros" "if (W.equip.includes('poison') && W.du.M>0){" "if (W.equip.includes('poison') && W.du.M>1){"
run "Orco con Fuerza 3" "return u.G*(fury?3:1)+u.O*2+u.T*3" "return u.G*(fury?3:1)+u.O*3+u.T*3"
run "la Furia no mata a los Goblins al final" "if (fury[w]){ killInvAt(G,w,'G',W.iu.G,'fin de la Furia'); }" "/*x*/"
run "el Espía cabe en la carta de Fase 1" "ACTIONS[k].ph>=2&&ACTIONS[k].ph<=5 && !G.spies[k]" "ACTIONS[k].ph>=1&&ACTIONS[k].ph<=5 && !G.spies[k]"
run "Recursos: Orco da 3 de Madera" "const gain = Math.min({G:1,O:2,T:3}[r.unit], G.woodPool);" "const gain = Math.min({G:1,O:3,T:3}[r.unit], G.woodPool);"
run "los Héroes del Patio van a cualquier sitio" "if(!WALLS[to]) return 'El héroe solo va a murallas.';" "/*x*/"
cp ../src/engine.js engine.js; echo "mutantes detectados: $ok/$tot"; [ $ok -eq $tot ]
