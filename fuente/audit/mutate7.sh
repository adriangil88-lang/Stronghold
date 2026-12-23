#!/bin/bash
# Mutaciones del oráculo 7: cada una debe hacer fallar node oracle7.js
cd "$(dirname "$0")"; cp ../src/engine.js /tmp/engine_orig_o7.js 2>/dev/null || cp engine.js /tmp/engine_orig_o7.js
N=${N:-300}; fail=0
m(){ name="$1"; from="$2"; to="$3"; cp /tmp/engine_orig_o7.js engine.js
  python3 - "$from" "$to" <<'P'
import sys
f,t=sys.argv[1],sys.argv[2]; s=open('engine.js').read()
if s.count(f)<1: print('NO-MATCH'); sys.exit(3)
open('engine.js','w').write(s.replace(f,t,1))
P
  [ $? -eq 3 ] && { echo "?? $name: patrón no encontrado"; fail=1; return; }
  if node oracle7.js $N 1 >/dev/null 2>&1; then echo "✗ NO detectada: $name"; fail=1; else echo "✓ detectada: $name"; fi; }
m "Primer plano 3 Orcos->2" "[['G',1],['O',3],['T',1]]" "[['G',1],['O',2],['T',1]]"
m "Merodeadores 2 Orcos" "G.marauders.G=1; G.marauders.O=1; G.pouch.G--; G.pouch.O--;" "G.marauders.G=1; G.marauders.O=2; G.pouch.G--; G.pouch.O-=2;"
m "Relojes 6->5" "hgBonus:6" "hgBonus:5"
m "Madera inicial 4" "wood:5, woodPool:15" "wood:4, woodPool:16"
m "Fase 1 roba 13" "drawInv(G,14); for(const k in got) G.isup[k]+=got[k];
    const w=" "drawInv(G,13); for(const k in got) G.isup[k]+=got[k];
    const w="
m "Bolsa sesgada" "let r=Math.floor(rnd(G)*total);" "let r=Math.floor(rnd(G)*rnd(G)*total);"
m "Barajado sesgado (Sattolo)" "const j=Math.floor(rnd(G)*(i+1));" "const j=Math.floor(rnd(G)*i);"
m "Mazo impactos sin barajar" "function reshuffleDHit(G){ G.dhit = shuffle(G,DHIT_DECK.map(c=>c.id));" "function reshuffleDHit(G){ G.dhit = DHIT_DECK.map(c=>c.id);"
m "Objetivos: sorteo de 2" "Object.keys(OBJECTIVES)).slice(0,3)" "Object.keys(OBJECTIVES)).slice(0,2)"
m "Defensores 16 Arqueros" "dsup:{M:17,S:20,V:4}" "dsup:{M:16,S:20,V:4}"
m "Cuartel 2 Soldados" "G.barracks.S=1;" "G.barracks.S=2;"
m "Fase 4: sólo 2 cartas" "shuffle(G, PHASE_CARDS[ph].slice()).slice(0,3)" "shuffle(G, PHASE_CARDS[ph].slice()).slice(0,ph===4?2:3)"
m "RNG no uniforme" "((t ^ t >>> 14) >>> 0) / 4294967296" "Math.pow(((t ^ t >>> 14) >>> 0) / 4294967296,1.1)"
m "Piedras 1 en un muro" "G.walls[w].stone=2;" "G.walls[w].stone=(w==='E'?1:2);"
m "Héroe Guerrero en E" "G.walls.F.heroes.push('warrior')" "G.walls.E.heroes.push('warrior')"
m "Plan: sorteo con repetición" "Object.keys(PLANS)).slice(0,3)" "Object.keys(PLANS)).slice(0,3).map((x,i,a)=>i===2?a[0]:x)"
cp /tmp/engine_orig_o7.js engine.js
exit $fail
