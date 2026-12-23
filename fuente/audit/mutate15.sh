#!/bin/bash
# Mutaciones del oráculo 15 (cobertura de uso): deben dejar mecánicas sin ejercer
cd "$(dirname "$0")"; cp ai.js /tmp/o15_ai.js; fail=0
m(){ name="$1"; from="$2"; to="$3"; cp /tmp/o15_ai.js ai.js
  python3 - "$from" "$to" <<'P'
import sys
a,b=sys.argv[1:3]; s=open('ai.js').read()
if s.count(a)<1: print('NO-MATCH'); sys.exit(3)
open('ai.js','w').write(s.replace(a,b,1))
P
  [ $? -eq 3 ] && { echo "?? $name: patrón no encontrado"; fail=1; return; }
  if node oracle15.js 150 1 >/dev/null 2>&1; then echo "✗ NO detectada: $name"; fail=1; else echo "✓ detectada: $name"; fi; }
m "la IA solo cambia cartas de la misma Fase" "if (ACTIONS[out].fixed) continue;" "if (ACTIONS[out].fixed || ACTIONS[out].ph!==ACTIONS[inn].ph) continue;"
m "la IA nunca cambia cartas" "if (G.turn>=W.swapTurn) for" "if (false) for"
m "la IA nunca pone Trampas" "case 'defTurn'" "case 'defTurnX'"
cp /tmp/o15_ai.js ai.js; exit $fail
