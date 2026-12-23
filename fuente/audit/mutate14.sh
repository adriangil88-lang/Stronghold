#!/bin/bash
# Mutaciones del oráculo 14 (rigor de tipos de las respuestas)
cd "$(dirname "$0")"; cp engine.js /tmp/o14_engine.js
fail=0; ARGS=${ARGS:-"1,2 8"}
m(){ name="$1"; from="$2"; to="$3"; cp /tmp/o14_engine.js engine.js
  python3 - "$from" "$to" <<'P'
import sys
a,b=sys.argv[1:3]; s=open('engine.js').read()
if s.count(a)<1: print('NO-MATCH'); sys.exit(3)
open('engine.js','w').write(s.replace(a,b,1))
P
  [ $? -eq 3 ] && { echo "?? $name: patrón no encontrado"; fail=1; return; }
  if node oracle14.js $ARGS >/dev/null 2>&1; then echo "✗ NO detectada: $name"; fail=1; else echo "✓ detectada: $name"; fi; }
m "se admiten cadenas y negativos en n/pay" "(typeof o[k]!=='number'||o[k]<0)) return true;" "false) return true;"
m "se admiten cadenas en n/pay" "(typeof o[k]!=='number'||o[k]<0)" "(o[k]<0)"
m "se admiten claves de unidad desconocidas" "some(k=>!UK.has(k)||typeof" "some(k=>typeof"
m "se admiten valores no numéricos en units" "||typeof o.units[k]!=='number'||o.units[k]<0)" "||o.units[k]<0)"
m "se admiten fracciones" "if (typeof o==='number') return !Number.isInteger(o);" "if (typeof o==='number') return false;"
m "se admiten NaN/Infinity" "if (typeof o==='number') return !Number.isInteger(o);" "if (typeof o==='number') return o!==o?false:!Number.isInteger(o)&&Number.isFinite(o);"
cp /tmp/o14_engine.js engine.js; exit $fail
