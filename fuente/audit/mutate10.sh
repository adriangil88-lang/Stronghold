#!/bin/bash
# Mutaciones del oráculo 10: cada una debe hacer fallar node oracle10.js
cd "$(dirname "$0")"; cp engine.js /tmp/o10_engine.js; cp data.js /tmp/o10_data.js
N=${N:-20000}; fail=0
m(){ name="$1"; file="$2"; from="$3"; to="$4"; cp /tmp/o10_engine.js engine.js; cp /tmp/o10_data.js data.js
  python3 - "$file" "$from" "$to" <<'P'
import sys
f,a,b=sys.argv[1:4]; s=open(f).read()
if s.count(a)<1: print('NO-MATCH'); sys.exit(3)
open(f,'w').write(s.replace(a,b,1))
P
  [ $? -eq 3 ] && { echo "?? $name: patrón no encontrado"; fail=1; return; }
  if node oracle10.js $N 1 >/dev/null 2>&1; then echo "✗ NO detectada: $name"; fail=1; else echo "✓ detectada: $name"; fi; }
m "Cañón ignora Maestro de trincheras" engine.js "if (G.areas[r.target].train.includes('trenchmaster')){" "if (false){"
m "Cañón sin reordenar mazo" engine.js "  reshuffleDHit(G);
  // Ranged 2: siege machines" "  // Ranged 2: siege machines"
m "Cañón mata sin carta" engine.js "const cand=card.cannon.filter(x=>G.areas[r.target].u[x]>0);" "const cand=['G','O','T'].filter(x=>G.areas[r.target].u[x]>0);"
m "Cañón elige D→I (jugador)" engine.js "pickUnits(G,'D',\`Cañón:" "pickUnits(G,'I',\`Cañón:"
m "Ballesta no mata defensor" engine.js "if (tot(W.du)>0){ const u=yield* pickUnits(G,'I',\`Ballesta" "if (false){ const u=yield* pickUnits(G,'I',\`Ballesta"
m "Ballesta no mata invasor" engine.js "if (tot(W.iu)>0){ const u=yield* pickUnits(G,'D',\`Ballesta" "if (false){ const u=yield* pickUnits(G,'D',\`Ballesta"
m "Ballesta defensor elige D" engine.js "pickUnits(G,'I',\`Ballesta: elige el defensor" "pickUnits(G,'D',\`Ballesta: elige el defensor"
m "Fallo no se retira" engine.js "if (card==='M'){ G.hitSup.M++;" "if (card==='M'){ m.deck.push('M');"
m "Impacto no vuelve al mazo" engine.js "      m.deck.push('H');
" "
"
m "Catapulta salta Caldero" engine.js "else if (W.cauldrons.length){ let c=W.cauldrons[0];" "else if (false){ let c=W.cauldrons[0];"
m "Trabuquete solo lado contrario" engine.js "WALL_IDS.filter(w=>WALLS[w].side===AREAS[m.loc].side);
  if (m.type==='catapult'" "WALL_IDS.filter(w=>WALLS[w].side!==AREAS[m.loc].side);
  if (m.type==='catapult'"
m "Resplandor ignorado" engine.js "const opts=machineTargets(G,m).filter(w=>w!==G.glare);" "const opts=machineTargets(G,m);"
m "Máquina puede abstenerse siempre" engine.js "if (r.target===null) return (!opts.length ||" "if (r.target===null) return (true ||"
m "Lanza mata el más fuerte" engine.js "const k=['G','O','T'].find(x=>card.pole.includes(x) && u[x]>0);" "const k=['T','O','G'].find(x=>card.pole.includes(x) && u[x]>0);"
m "Lanza mata 2" engine.js "if (k) killInvAt(G,r.target,k,1,'Lanza');" "if (k) killInvAt(G,r.target,k,2,'Lanza');"
m "Lanza sin reordenar mazo" engine.js "  }
  reshuffleDHit(G);
  // orders" "  }
  // orders"
m "Lanza ignora Resplandor" engine.js "const fight = WALL_IDS.filter(w=>tot(G.walls[w].iu)>0 && G.glare!==w);" "const fight = WALL_IDS.filter(w=>tot(G.walls[w].iu)>0);"
cp /tmp/o10_engine.js engine.js; cp /tmp/o10_data.js data.js; exit $fail
