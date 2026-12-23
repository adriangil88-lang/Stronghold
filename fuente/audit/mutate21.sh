#!/bin/bash
# Prueba de mutación del oráculo 21: se degrada la IA (copia en audit/ai.js) y el oráculo debe detectarlo.
cd "$(dirname "$0")"; ok=0; tot=0
run(){ tot=$((tot+1)); cp ../src/ai.js ai.js; python3 - "$2" "$3" <<'PY' || { echo "ERROR patrón $1"; return; }
import sys
s=open('ai.js').read(); a,b=sys.argv[1],sys.argv[2]; assert a in s; open('ai.js','w').write(s.replace(a,b,1))
PY
  if node oracle21.js 120 1 >/tmp/o21m.out 2>&1; then echo "SUPERVIVE  $1"; else echo "detectado  $1"; ok=$((ok+1)); fi; }
run "el ruido no tiene efecto (niveles indistinguibles)" "W = sd>0 ? aiJitter(AIW[p.player], sd) : AIW[p.player];" "W = AIW[p.player];"
run "la IA ignora los pesos aprendidos (usa BASE)" "W = sd>0 ? aiJitter(AIW[p.player], sd) : AIW[p.player];" "W = AIW_BASE[p.player];"
run "pesos de setWeights se pierden" "AI.setWeights = function(side, w){ AIW[side] = {...AIW_BASE[side], ...w}; };" "AI.setWeights = function(side, w){ AIW[side] = {...AIW_BASE[side]}; };"
cp ../src/ai.js ai.js; echo "mutantes detectados: $ok/$tot"; [ $ok -eq $tot ]
