#!/bin/bash
# Prueba de mutación del oráculo 20: se rompe la interfaz (copia de out/index.html en /tmp/o20) y el bot debe detectarlo.
SRC=/home/claude/stronghold/out; D=/tmp/o20; ok=0; tot=0
pkill -f "http.server 8766" 2>/dev/null; rm -rf $D; mkdir -p $D; cp -r $SRC/. $D/; (cd $D && python3 -m http.server 8766 >/dev/null 2>&1 &); sleep 1
run(){ tot=$((tot+1)); cp $SRC/index.html $D/index.html; python3 - "$2" "$3" <<'PY' || { echo "ERROR patrón $1"; return; }
import sys
f='/tmp/o20/index.html'; s=open(f).read(); a,b=sys.argv[1],sys.argv[2]
assert a in s; open(f,'w').write(s.replace(a,b,1))
PY
  if PORT=8766 SIDE=${4:-I} CAP=60000 timeout 400 node oracle20.js 1 3 >/tmp/o20.out 2>&1; then echo "SUPERVIVE  $1"; else echo "detectado  $1"; ok=$((ok+1)); fi; }
run "botón «Saltar carta» no hace nada" "case 'cardSkip': respond({use:false});" "case 'cardSkip': break;"
run "«Confirmar órdenes» lanza excepción" "case 'oOk':" "case 'oOk': throw new Error('x');"
run "«Confirmar disparo» envía respuesta no válida" "case 'fordOk': {" "case 'fordOk': { respond({ford:{__proto__:1,n:1.5}}); return; {"
run "tomar unidades no avanza (maniobra siguiente)" "case 'mnext':" "case 'mnext': return; case 'mnextX':"
pkill -f "http.server 8766"; echo "mutantes detectados: $ok/$tot"; [ $ok -eq $tot ]
