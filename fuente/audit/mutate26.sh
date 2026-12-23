#!/bin/bash
# Mutación de las pruebas nuevas (scenarios14): cada mutante del motor debe hacer FALLAR scenarios14.
cd "$(dirname "$0")"; cp ../src/engine.js /tmp/engine.orig; n=0; ok=0
run(){ n=$((n+1)); cp /tmp/engine.orig engine.js; python3 - "$1" "$2" <<'PY'
import sys;s=open('engine.js').read();a,b=sys.argv[1],sys.argv[2]
assert a in s,a; open('engine.js','w').write(s.replace(a,b,1))
PY
 if node scenarios14.js 2>&1 | grep -aq "^FALLO"; then ok=$((ok+1)); echo "detectado: $3"; else echo "NO DETECTADO: $3"; fi; }
run "if (blood && tot(W.du)>0)" "if (false && tot(W.du)>0)" "Piedras de sangre sin efecto"
run "if (ritualAt(G,'possession',r.order) && revealRitual" "if (false && ritualAt(G,'possession',r.order) && revealRitual" "Posesión sin efecto"
run "if (!up) hg+=1;" "if (!up) hg+=0;" "Órdenes secretas sin coste"
run "m.deck.splice(m.deck.indexOf('M'),1); G.hitSup.M++; shuffle(G,m.deck); txt+=" "txt+=" "Artillero sin efecto"
run "  reshuffleDHit(G);
  // Ranged 2" "  // Ranged 2" "Cañones sin reshuffle"
run "if (P.trap && P.trap.type==='T'){ dead=true;" "if (false && P.trap && P.trap.type==='T'){ dead=true;" "Trampa no afecta al Trol llamado"
run "if (u.siege){ sieges =" "if (false && u.siege){ sieges =" "Torre de asedio no se mueve"
run "G.areas[from].u.T--; executed.call=true;" "executed.call=true;" "Trol llamado no sale de su sitio"
cp /tmp/engine.orig engine.js; echo "mutate26: $ok/$n detectados"; diff -q engine.js ../src/engine.js
