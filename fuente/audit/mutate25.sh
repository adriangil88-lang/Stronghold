#!/bin/bash
# Mutación de las pruebas de dudas (scenarios13): cada mutante del motor debe hacer FALLAR scenarios13.
cd "$(dirname "$0")"; cp ../src/engine.js /tmp/engine.orig; n=0; ok=0
run(){ n=$((n+1)); cp /tmp/engine.orig engine.js; python3 - "$1" "$2" <<'PY'
import sys;s=open('engine.js').read();a,b=sys.argv[1],sys.argv[2]
assert a in s,a; open('engine.js','w').write(s.replace(a,b,1))
PY
 if node scenarios13.js 2>&1 | grep -aq "^FALLO"; then ok=$((ok+1)); echo "detectado: $3"; else echo "NO DETECTADO: $3"; fi; }
run "if (W.woodc>0) W.woodc--; else W.stone--; G.comps++; log(G,\`Se destruye" "if (W.stone>0) W.stone--; else W.woodc--; G.comps++; log(G,\`Se destruye" "piedra antes que madera"
run "if (r && r.revealed && r.target) c++; }" "if (r && r.revealed && r.target) { c++; break; } }" "Vendaval solo una vez"
run "if (ritualAt(G,'demon',D.b) && revealRitual" "if (false && ritualAt(G,'demon',D.b) && revealRitual" "Demonio nunca dispara"
cp /tmp/engine.orig engine.js; echo "mutate25: $ok/$n detectados"; diff -q engine.js ../src/engine.js
