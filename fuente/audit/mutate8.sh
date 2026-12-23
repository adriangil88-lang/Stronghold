#!/bin/bash
# Mutaciones del oráculo 8: cada una debe hacer fallar node oracle8.js
cd "$(dirname "$0")"; cp engine.js /tmp/o8_engine.js; cp ai.js /tmp/o8_ai.js
G=${G:-40}; fail=0
m(){ name="$1"; file="$2"; from="$3"; to="$4"; cp /tmp/o8_engine.js engine.js; cp /tmp/o8_ai.js ai.js
  python3 - "$file" "$from" "$to" <<'P'
import sys
f,a,b=sys.argv[1:4]; s=open(f).read()
if s.count(a)<1: print('NO-MATCH'); sys.exit(3)
open(f,'w').write(s.replace(a,b,1))
P
  [ $? -eq 3 ] && { echo "?? $name: patrón no encontrado"; fail=1; return; }
  if node oracle8.js $G 1 >/dev/null 2>&1; then echo "✗ NO detectada: $name"; fail=1; else echo "✓ detectada: $name"; fi; }
m "Rechazo guarda la respuesta" engine.js "if (!G.lastError){ this.responses.push(r); this.rnd.push(G.rs!==rs0); }" "this.responses.push(r); this.rnd.push(G.rs!==rs0);"
m "Contador global fuera del estado" engine.js "case 'siegetower': { const id='m'+(G.mid++);" "case 'siegetower': { globalThis.__mm=(globalThis.__mm||0)+1; const id='m'+(1000+globalThis.__mm);"
m "Deshacer con sal altera otro estado" engine.js "g.G.rs=(g.G.rs^x.salt)|0; };" "g.G.rs=(g.G.rs^x.salt)|0; if (x.salt) g.G.hg++; };"
m "Respuesta tras el fin altera el estado" engine.js "Game.prototype.respond=function(r){" "Game.prototype.respond=function(r){ if (this.prompt && this.prompt.type==='over') this.G.turn++;"
m "Repetición ignora la última respuesta" engine.js "for (let i=0;i<responses.length;i++){ ap(i); g.respond(responses[i]); }" "for (let i=0;i<responses.length-(responses.length>300?1:0);i++){ ap(i); g.respond(responses[i]); }"
m "IA Defensora lee el Objetivo de los rituales" ai.js "  if (G.walls[w].order) t += W.order;" "  if (G.walls[w].order) t += W.order; if (G.rituals.some(r=>r.target&&r.loc===w)) t += 40;"
m "IA Defensora lee el tipo de la Orden boca abajo" ai.js "  if (G.walls[w].order) t += W.order;" "  if (G.walls[w].order) t += W.order + (G.walls[w].order.type==='fury'?40:0);"
m "IA Invasora lee el mazo de impactos" ai.js "cands.push({r:{kind:'next'}, v:W.mvStop});" "cands.push({r:{kind:'next'}, v:W.mvStop+(G.dhit[0]===1?9:0)});"
m "IA Invasora sondea Trampas con el motor" ai.js "if (!validateBlind(r)) cands.push" "if (!validateMove(G,r)) cands.push"
m "IA Invasora lee los Planes del Defensor" ai.js "const turn7=G.turn===7;" "const turn7=G.turn===7 || (G.plans.length>0 && G.plans[0].id==='agaria');"
cp /tmp/o8_engine.js engine.js; cp /tmp/o8_ai.js ai.js
exit $fail
