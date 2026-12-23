#!/bin/bash
# Mutaciones del oráculo 13: cada una debe hacer fallar node oracle13.js
cd "$(dirname "$0")"; cp engine.js /tmp/o13_engine.js; cp data.js /tmp/o13_data.js
fail=0; ARGS=${ARGS:-"3 25"}
m(){ name="$1"; file="$2"; from="$3"; to="$4"; cp /tmp/o13_engine.js engine.js; cp /tmp/o13_data.js data.js
  python3 - "$file" "$from" "$to" <<'P'
import sys
f,a,b=sys.argv[1:4]; s=open(f).read()
if s.count(a)<1: print('NO-MATCH'); sys.exit(3)
open(f,'w').write(s.replace(a,b,1))
P
  [ $? -eq 3 ] && { echo "?? $name: patrón no encontrado"; fail=1; return; }
  if node oracle13.js $ARGS >/dev/null 2>&1; then echo "✗ NO detectada: $name"; fail=1; else echo "✓ detectada: $name"; fi; }
m "madera ignorada al pagar" engine.js "return G.wood >= (A.wood||0);" "return true;"
m "madera no se descuenta" engine.js "G.wood -= (A.wood||0); G.woodSpent += (A.wood||0);" "G.woodSpent += (A.wood||0);"
m "madera gastada no se anota" engine.js "G.woodSpent += (A.wood||0);
  G.used" "G.used"
m "Espía sin unidad extra" engine.js "if (spy && tot(G.isup) < tot(p)+1) return false;" ""
m "Espía no se cobra" engine.js "if (G.spies[key]) pay[r.spyUnit]=(pay[r.spyUnit]||0)+1;" ""
m "Espía con unidad inexistente" engine.js "G.isup[r.spyUnit] < (p[r.spyUnit]||0)+1) return 'Elige la unidad extra por el Espía.'" "G.isup[r.spyUnit] < 0) return 'Elige la unidad extra por el Espía.'"
m "pago sin unidades suficientes" engine.js "for(const k in p) if (G.isup[k] < p[k]) return false;" ""
m "Ritual con 3 faroles" engine.js "if(b.length>2) return 'Máximo 2 faroles.';" ""
m "Ritual con espacios repetidos" engine.js "if(new Set([r.target,...b]).size!==b.length+1) return 'Espacios distintos.';" ""
m "Ritual farol fuera de objetivos" engine.js "if(b.some(x=>!targets.includes(x))) return 'Espacio no válido.';" ""
m "Ritual sin objetivo válido" engine.js "if(!r.target || !targets.includes(r.target)) return 'Elige el objetivo.';" "if(!r.target) return 'Elige el objetivo.';"
m "5 máquinas de bombardeo" engine.js "if (barrageCount(G)>=4) return []; // fallthrough" "if (barrageCount(G)>=5) return []; // fallthrough"
m "4 Trabuquetes" engine.js "builtCount(G,'trebuchet')>=2) return [];" "builtCount(G,'trebuchet')>=4) return [];"
m "Trabuquete en Trinchera" engine.js "return ['WF','EF'].filter(a=>G.areas[a].mach.length<2);
    case 'siegetower'" "return RAMPART_IDS.filter(a=>G.areas[a].mach.length<2);
    case 'siegetower'"
m "máquina en espacio lleno" engine.js "return RAMPART_IDS.filter(r=>G.areas[r].mach.length<2);
    case 'trebuchet'" "return RAMPART_IDS.slice();
    case 'trebuchet'"
m "Torres de asedio ilimitadas" engine.js "if (builtCount(G,'siege')>=3) return [];" ""
m "equipo repetido en muralla" engine.js "G.walls[w].equip.length<2 && !G.walls[w].equip.includes(key)" "G.walls[w].equip.length<2"
m "3 equipos por muralla" engine.js "G.walls[w].equip.length<2 && !G.walls[w].equip.includes(key)" "G.walls[w].equip.length<3 && !G.walls[w].equip.includes(key)"
m "equipo sin tope de 3" engine.js "if (equipCount(G,key)>=3) return []; return WALL_IDS" "return WALL_IDS"
m "Puente sobre Puente" engine.js "&& !G.paths[p.id].bridge && !(G.bridgeProbe" "&& !(G.bridgeProbe"
m "Puente sobre Trampa revelada" engine.js "PATHS.filter(p=>!(G.paths[p.id].trap&&G.paths[p.id].trap.rev) &&" "PATHS.filter(p=>"
m "Puente sin aviso de Trampa oculta" engine.js "if (key==='bridge' && r.use && G.paths[r.target] && G.paths[r.target].trap && !G.paths[r.target].trap.rev){" "if (false){"
m "entrenamiento repetido en Trinchera" engine.js "G.areas[r].train.length<2 && !G.areas[r].train.includes(key)" "G.areas[r].train.length<2"
m "Saboteadores ilimitados" engine.js "if (trainCount(G,'saboteur')>=3) return [];" ""
m "Saboteador en Hospital" engine.js "case 'saboteur': if (trainCount(G,'saboteur')>=3) return []; return Object.keys(BUILDINGS).filter(b=>b!=='hospital');" "case 'saboteur': if (trainCount(G,'saboteur')>=3) return []; return Object.keys(BUILDINGS);"
m "Demonio en Hospital" engine.js "case 'demon': return Object.keys(BUILDINGS).filter(b=>b!=='hospital');" "case 'demon': return Object.keys(BUILDINGS);"
m "Formador sin Troles en la bolsa" engine.js "case 'trainer': return (G.pouch.T>0)?" "case 'trainer': return (true)?"
m "Formador en Asentamiento lleno" engine.js "tot(G.areas[f].u)<10):[];" "true):[];"
m "Artillero sin fallos" engine.js "G.machines[id].deck && G.machines[id].deck.includes('M'));" "G.machines[id].deck);"
m "Posesión sobre Orden quitada" engine.js "Object.keys(HERO_ORDERS).filter(h=>!G.ordersRemoved[h])" "Object.keys(HERO_ORDERS)"
m "Piedras sobre torre de asedio" engine.js "case 'bloodstones': return Object.keys(G.machines).filter(id=>['ballista','catapult','trebuchet'].includes(G.machines[id].type));
    case 'possession'" "case 'bloodstones': return Object.keys(G.machines);
    case 'possession'"
m "Sangre mágica cobra Goblins" engine.js "if (A.ritual && objActive(G,'sangre')) return [U0()]" "if (false) return [U0()]"
m "Recursos: madera = 1" engine.js "const gain = Math.min({G:1,O:2,T:3}[r.unit], G.woodPool);" "const gain = Math.min(1, G.woodPool);"
m "Recursos sin tope de reserva" engine.js "const gain = Math.min({G:1,O:2,T:3}[r.unit], G.woodPool);" "const gain = {G:1,O:2,T:3}[r.unit];"
m "Instrucciones roba 13" engine.js "const got=drawInv(G,14);" "const got=drawInv(G,13);"
m "Instrucciones 4 de madera" engine.js "const w=Math.min(5,G.woodPool);" "const w=Math.min(4,G.woodPool);"
m "cambiar carta de Fase 6" engine.js "if(ia<0||ib<0||ACTIONS[a].fixed) return 'Intercambio no válido.'" "if(ia<0||ib<0) return 'Intercambio no válido.'"
m "orden descendente de fases" engine.js "if (ACTIONS[order[i]].ph<ACTIONS[order[i-1]].ph) return" "if (false) return"
m "Orden de Furia sin Goblins" engine.js "if (o==='fury'&&!u.G) return 'Furia Goblin requiere Goblins en esa muralla.';" ""
m "Orden en muralla sin invasores" engine.js "if (!tot(u)) return \`No hay invasores en la muralla \${w}.\`;" ""
m "dos Órdenes abiertas" engine.js "if (r.mode==='open' && pl.length>1) return 'La Orden abierta es solo una.';" ""
cp /tmp/o13_engine.js engine.js; cp /tmp/o13_data.js data.js
exit $fail
