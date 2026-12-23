#!/bin/bash
# Mutaciones del oráculo 9: cada una debe hacer fallar node oracle9.js
cd "$(dirname "$0")"; cp engine.js /tmp/o9_engine.js; cp data.js /tmp/o9_data.js
N=${N:-20000}; fail=0
m(){ name="$1"; file="$2"; from="$3"; to="$4"; cp /tmp/o9_engine.js engine.js; cp /tmp/o9_data.js data.js
  python3 - "$file" "$from" "$to" <<'P'
import sys
f,a,b=sys.argv[1:4]; s=open(f).read()
if s.count(a)<1: print('NO-MATCH'); sys.exit(3)
open(f,'w').write(s.replace(a,b,1))
P
  [ $? -eq 3 ] && { echo "?? $name: patrón no encontrado"; fail=1; return; }
  if node oracle9.js $N 1 >/dev/null 2>&1; then echo "✗ NO detectada: $name"; fail=1; else echo "✓ detectada: $name"; fi; }
m "Guerrero fuerza 3" data.js "warrior:{name:'Guerrero', str:2}" "warrior:{name:'Guerrero', str:3}"
m "Furia Goblin 2" engine.js "u.G*(fury?3:1)" "u.G*(fury?2:1)"
m "Estandarte sin efecto" engine.js "(G.walls[w].equip.includes('banner')&&tot(u)>0?1:0)" "0"
m "Oficial fuerza 2" data.js "officer:{name:'Oficial', str:3}" "officer:{name:'Oficial', str:2}"
m "Brecha con ≥" engine.js "if (adv>du){ log(G,\`Muralla" "if (adv>=du){ log(G,\`Muralla"
m "Veneno no mata" engine.js "if (W.equip.includes('poison') && W.du.M>0){ killDefOnWall(G,w,'M',1,'Veneno'); }" "if (false){}"
m "Caldero Goblin mata 1" engine.js "if (c==='G') killInvAt(G,w,'G',W.iu.G,'Caldero');" "if (c==='G') killInvAt(G,w,'G',1,'Caldero');"
m "Torre de asedio no anula piezas" engine.js "if (!siegeAt(G,w)) s += wallComps(G,w);" "s += wallComps(G,w);"
m "Ventana +2" engine.js "G.towers[t].mach==='baywindow' && G.towers[t].m>0).length;" "G.towers[t].mach==='baywindow' && G.towers[t].m>0).length*2;"
m "Bajas con exceso (≤ adv+1)" engine.js "const rec=(i,cur,sum)=>{ if(sum>adv) return;" "const rec=(i,cur,sum)=>{ if(sum>adv+1) return;"
m "Arqueros disparan en melé" engine.js "if (W.du.M>0 && tot(W.iu)===0) s.push" "if (W.du.M>0) s.push"
m "Cobertura no detiene" engine.js "if (G.areas[rp].mach.some(id=>G.machines[id].type==='mantelet')){" "if (false){"
m "Furia no mata al empatar" engine.js "log(G,\`Muralla \${w}: \${detail}. Empate, sin bajas.\`,''); if (fury[w]) killInvAt(G,w,'G',W.iu.G,'fin de la Furia');" "log(G,\`Muralla \${w}: \${detail}. Empate, sin bajas.\`,'');"
m "Detonación sin piezas" engine.js "for(let i=0;i<r.n;i++){ if (wallComps(G,w)>0){" "for(let i=0;i<r.n;i++){ if (false){"
m "Furia: Goblins no se retiran antes de bajas" engine.js "const adv=D-I;
      if (fury[w]){ killInvAt(G,w,'G',W.iu.G,'Furia: antes de las bajas'); }" "const adv=D-I;"
m "Bendición permite repartir" engine.js "if (ts.size>1) return" "if (false) return"
m "Descarga no obliga al máximo" engine.js "if (rule.max!=null && rule.must && rule.max-s!==lossOptions(pool,rule.str,rule.max).best)" "if (false)"
m "Defensores a Hospital no (mueren)" engine.js "} else { G.hospital[t]+=n; log(G,\`\${n} \${n>1?DEF_PL[t]:DEF_NAME[t]} de la muralla" "} else { log(G,\`\${n} \${n>1?DEF_PL[t]:DEF_NAME[t]} de la muralla"
m "Resplandor no impide la lucha" engine.js "const fight = WALL_IDS.filter(w=>tot(G.walls[w].iu)>0 && G.glare!==w);" "const fight = WALL_IDS.filter(w=>tot(G.walls[w].iu)>0);"
cp /tmp/o9_engine.js engine.js; cp /tmp/o9_data.js data.js
exit $fail
