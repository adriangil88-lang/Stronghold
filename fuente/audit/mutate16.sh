#!/bin/bash
# Mutaciones del oráculo 16 (final de turno, Relojes del turno y fin de partida): todas deben ser detectadas
cd "$(dirname "$0")"; cp engine.js /tmp/o16_engine.js; fail=0
m(){ name="$1"; from="$2"; to="$3"; cp /tmp/o16_engine.js engine.js
  python3 - "$from" "$to" <<'P'
import sys
a,b=sys.argv[1:3]; s=open('engine.js').read()
if s.count(a)<1: sys.exit(3)
open('engine.js','w').write(s.replace(a,b,1))
P
  [ $? -eq 3 ] && { echo "?? $name: patrón no encontrado"; fail=1; return; }
  if node oracle16.js 80 1 >/dev/null 2>&1; then echo "✗ NO detectada: $name"; fail=1; else echo "✓ detectada: $name"; fi; }
m "Hospital: con 3 se recuperan todas" "if (h>2){ const r=yield* ask" "if (h>3){ const r=yield* ask"
m "Hospital: el resto no vuelve al Suministro" "G.dsup[k]+=G.hospital[k]-b[k];" "G.dsup[k]+=0;"
m "Hospital: no se vacía" "G.hospital=D0();
  }
  G.rituals=[]" "
  }
  G.rituals=[]"
m "Rituales no caducan" "G.rituals=[]; G.glare=null;" "G.glare=null;"
m "Resplandor no caduca" "G.glare=null; G.blessing=null;" "G.blessing=null;"
m "Bendición no caduca" "G.glare=null; G.blessing=null;" "G.glare=null;"
m "Sangre y sudor no retira al héroe" "G.heroGone[h]=true;" ""
m "Flechas: el veto no se mantiene" "if (G.fx.flechas) G.fxNextArchers=true;" ""
m "Cierre de edificio no se aplica" "for (const b in G.blockNext) G.blockedB[b]=true;" ""
m "Se borran también los relojes de acciones incompletas" "for (const k of Object.keys(G.done)) { delete G.done[k]; G.progress[k]=0; }" "for (const k of Object.keys(G.progress)) { delete G.done[k]; G.progress[k]=0; }"
m "Las acciones completadas conservan sus relojes" "delete G.done[k]; G.progress[k]=0; }" "delete G.done[k]; }"
m "Héroes conservan su Orden usada" "G.heroUsed={officer:false,warrior:false}; G.orderUsed={};" "G.orderUsed={};"
m "Órdenes heroicas usadas persisten" "G.heroUsed={officer:false,warrior:false}; G.orderUsed={};" "G.heroUsed={officer:false,warrior:false};"
m "La Madera gastada no vuelve" "G.woodPool += G.woodSpent;" "G.woodPool += 0;"
m "La Madera se duplica al volver" "G.woodPool += G.woodSpent; G.woodSpent=0;" "G.woodPool += G.woodSpent; "
m "Las máquinas siguen paradas" "G.woodSpent=0; G.used={};
  for (const id in G.machines) G.machines[id].stopped=false;" "G.woodSpent=0; G.used={};"
m "Relojes del turno: 3 en vez de 2" "G.turn++; G.hgBonus=2;" "G.turn++; G.hgBonus=3;"
m "Relojes del turno: Reasignaciones no resta" "hg += Math.max(0,G.hgBonus-G.hgMalus);" "hg += G.hgBonus;"
m "Relojes del Turno 1: 4 en vez de 6" "hgBonus:6," "hgBonus:4,"
m "Fin: el Defensor gana en el turno 7" "while (!G.winner && G.turn<=7){" "while (!G.winner && G.turn<=6){"
m "Fin: se juega un 8º turno" "while (!G.winner && G.turn<=7){" "while (!G.winner && G.turn<=8){"
cp /tmp/o16_engine.js engine.js; exit $fail
