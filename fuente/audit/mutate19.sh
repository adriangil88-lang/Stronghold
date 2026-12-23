#!/bin/bash
# Prueba de mutación del oráculo 19: cada mutante rompe una propiedad del contrato validar/responder; el oráculo debe detectarlo.
cd "$(dirname "$0")"; cp ../src/engine.js engine.js; ok=0; tot=0
run(){ tot=$((tot+1)); name="$1"; py="$2"; cp ../src/engine.js engine.js; python3 -c "
import sys
s=open('engine.js').read(); a,b=sys.argv[1],sys.argv[2]
assert a in s, 'patrón no encontrado'
open('engine.js','w').write(s.replace(a,b,1))" "$py" "$3" || { echo "ERROR patrón $name"; return; }
  if node oracle19.js 40 3 4 >/dev/null 2>&1; then echo "SUPERVIVE  $name"; else echo "detectado  $name"; ok=$((ok+1)); fi; }
run "sin copia de la respuesta" "if (r!==undefined) r=JSON.parse(JSON.stringify(r));" "/*x*/"
run "rechazo no atómico: el error se guarda como válida" "if (!G.lastError){ this.responses.push" "if (true){ this.responses.push"
run "validar modifica el estado (Cañón)" "validate:r=>(r&&(r.target===null||opts.includes(r.target)))?null:'Objetivo no válido.'" "validate:r=>{G.__v=(G.__v||0)+1; return (r&&(r.target===null||opts.includes(r.target)))?null:'Objetivo no válido.';}"
cp ../src/engine.js engine.js; echo "mutantes detectados: $ok/$tot"; [ $ok -eq $tot ]
