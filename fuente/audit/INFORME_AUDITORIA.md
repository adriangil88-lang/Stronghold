# Auditoría de la digitalización de Stronghold (2ª ed.) mediante autojuego

Fecha: 2026-12-06 · Motor: `engine.js` + IA aprendida · Herramienta: `audit/run.js`

## Método
1. **Autojuego diverso**: 8 000 partidas completas (más ~3 000 de pruebas previas) con pesos de IA mezclados entre los pesos base y los aprendidos, y ruido de 0 a 25. Se fuerza además el uso de cartas/rituales y las acciones raras del Defensor (héroes, intercambios).
2. **Invariantes del estado** tras cada respuesta (capacidades, componentes, relojes, línea de cartas, órdenes, héroes…).
3. **Oráculos independientes**: Fuerza invasora y defensora, brecha y selección de bajas recalculadas desde el texto del reglamento y comparadas con el motor en cada combate.
4. **Fuzz de rechazo**: 300 222 respuestas alteradas (números, ids, unidades, objetivos…). El motor debe rechazarlas sin tocar el estado; si acepta alguna, el estado resultante debe cumplir todas las reglas y la partida debe poder continuar.
5. **Cobertura**: 92 mensajes/ramas del motor instrumentados.

## Resultado final
| Indicador | Valor |
|---|---|
| Partidas | 8 000 (Invasor 5 283 · Defensor 2 717) |
| Respuestas procesadas | 2 513 113 |
| Respuestas alteradas | 300 222 (216 009 rechazadas · 84 213 aceptadas y verificadas) |
| Violaciones de reglas | **0** |
| Caídas del motor | **0** |
| Cobertura de ramas | 83 / 92 |

## Fallos reales encontrados y corregidos
| # | Hallazgo | Regla | Corrección |
|---|---|---|---|
| 1 | Una Torre de asedio podía moverse a un Asentamiento/Trinchera con los 2 espacios de máquina ocupados (3 fichas) | «Solo una pieza por espacio» (p.3) | `validateMove` rechaza el movimiento |
| 2 | La carta Torre de asedio podía construirse en un Asentamiento con los 2 espacios de máquina llenos | ídem | `cardTargets` filtra los Asentamientos llenos |
| 3 | Intercambio de unidades podía poner un Veterano/Soldado en la Garita (solo Arqueros) | Hoja de tablero | `defenderValidate` (swap) |
| 4 | Respuestas con cantidades no enteras / NaN / claves `__proto__` o `constructor` eran aceptadas y corrompían el estado | robustez | `Game.respond` las rechaza antes de tocar el estado |
| 5 | Una excepción dentro del generador dejaba la partida muerta | robustez | la partida se reconstruye desde las respuestas válidas y la entrada se rechaza |
| 6 | Espía: la unidad extra podía ser un id arbitrario (suministro NaN) | Carta Espía | solo `G`, `O` o `T` |
| 7 | Entrenador: objetivos no válidos / repetidos / de más aceptados (8 > 7 en una Trinchera) | Carta Entrenador | validación contra los objetivos legales, máximo 2 |
| 8 | Contabilidad: la Orden descartada por «Órdenes de confusión» desaparecía (≠ 5 losetas) | p.2 | se registra como retirada del juego |
| 9 | IA: el Invasor elegía un Asentamiento lleno con el Entrenador (6 de 3 000 partidas se atascaban) | — | la IA elige entre los objetivos legales o no usa la carta |

Falsos positivos descartados tras triaje (eran del oráculo, no del motor): fuerza con Furia (los Goblins mueren antes del mensaje), Negociaciones (el Invasor responde a una Orden de Héroe con relojes pendientes del Defensor, no es una acción de Invasor).

## Cobertura: ramas no ejercitadas (9) y revisión manual
| Rama | Regla (texto del reglamento) | Revisión manual |
|---|---|---|
| Demonio mata una unidad del Patio | «Cuando el Defensor realiza una acción en el edificio objetivo, mata 1 unidad en el Patio» | Conforme (el Invasor elige la unidad; va al Hospital como el resto de bajas) |
| Posesión anula una Orden Heroica | «Retira la Orden del juego sin resolverla» | Conforme |
| Maestro de trincheras anula Cañón | «Los ataques de Cañón no tienen efecto en esta Trinchera» | Conforme |
| Vendaval: cancelación por falta de relojes (movimiento, intercambio, héroe) ×4 | «Enviar unidades a o desde la muralla cuesta +1» + FAQ v2.0 | Conforme con el FAQ (se pierde el reloj) |
| Buscar saboteadores: completar acciones pendientes (×2) | Hoja de ayuda | Conforme |

Estas ramas necesitan estados muy específicos (ritual revelado + relojes exactos) que ni el autojuego ni el forzado alcanzaron; recomiendo pruebas dirigidas si se quiere cobertura 100 %.

## Limitaciones
- El autojuego valida **coherencia interna y los cálculos de Fuerza/brecha/bajas**; no puede detectar una regla mal interpretada que el oráculo repita igual. La lectura frase a frase del reglamento sigue en `auditoria_reglas.md`.
- Los datos de cartas (costes/efectos) se contrastaron a mano con las fotos de las cartas.

## Reproducir
`node audit/run.js 8000 0.02 31` (variables `FORCE`, `FORCED`, `NOISES`). Resultados en `audit/final.json`.


---

# Segunda ronda — auditoría frase a frase del reglamento (2026-12-14)

**Fuentes**: Reglamento v1.3 (16 págs., releído completo frase a frase contra `engine.js` y `data.js`), hoja de acciones, textos de cartas y planes. **Las FAQ v2.0 no están en el proyecto**: solo se verificaron los efectos de las FAQ ya codificados (Arquero sacrificado fuera del juego, cancelación del Vendaval, unidades que caen en trampa sin sitio en destino, Hospital no disponible → fuera del juego). Si se adjunta el texto de las FAQ se puede completar la comprobación.

## Fallos reales encontrados y corregidos (5)
| # | Hallazgo | Regla | Corrección |
|---|---|---|---|
| 10 | Un Asentamiento con sus 2 espacios de máquina ocupados (p. ej. Trabuquete + Torre de asedio) **no podía enviar ni recibir unidades** en la Maniobra | p.3 «Units may only move to a location if there is a space available» (las máquinas usan sus propios espacios) | `moveSources`/`moveDests` ya no filtran por máquinas |
| 11 | Descarga de Arqueros, «La esperanza de Farlorn» y «¡Esto es Agaria!» permitían eliminar **menos** Fuerza de la posible (incluso 0) | p.12 «The total Strength of the Volley … determines the total Strength of the Invader Units killed»; planes «de igual fuerza» | `pickUnits` con `must`: hay que quitar la mayor Fuerza posible (como en el combate cuerpo a cuerpo) |
| 12 | La Orden Heroica «Al edificio» mandaba la unidad **al Patio**; no permitía elegir unidades del Patio | p.11 «Move any Unit to any Building (except Guards and Barracks) and gain 1 Hourglass to use on the chosen Building» | Nueva mecánica: unidades alojadas en Forja/Taller/Exploradores/Catedral (`G.bunits`); pueden salir a cualquier espacio por 1 reloj; no se pueden mover *a* esos edificios con movimientos normales; el Demonio, Farlorn y «Al muro» solo afectan al Patio |
| 14 | «¡Esto es Agaria!» mataba invasores por **Fuerza** (3× la fuerza caída); la carta dice «un **número de unidades** invasoras igual a 3× la fuerza total de tus unidades muertas allí» | Carta del Plan de Defensa (OCR/imagen) | Mata exactamente min(3×fuerza, unidades presentes) unidades, las elige el Defensor; texto de la carta corregido; oráculo O-AGARIA |
| 13 | El Intendente solo permitía saltar la Trinchera desde un Asentamiento; no desde la Trinchera anterior (Trinchera 6 → muralla H/I con Intendente en la 7) | p.7 «one Unit may ignore this Rampart and proceed directly to the Walls» | `moveDests`/`routeOf`/`applyMove` generalizados (1 unidad por Intendente y Maniobra, con las trampas de ambos tramos) |

## Oráculos nuevos (audit/oracle2.js) y escenarios (audit/scenarios.js)
| ID | Regla (texto) | Cómo se comprueba |
|---|---|---|
| O-HOSP | Fin de turno: 2 unidades (elige el Defensor) vuelven al Patio, el resto al suministro; con Agaria salen del juego | estado justo antes/después del paso `end` |
| O-HG | 1 reloj por unidad gastada; +1 cambio de cartas; +2 tras la primera acción (6 el turno 1; −Reasignaciones) | diferencia del Suministro y relojes tras cada carta/Instrucciones/Recursos |
| O-WOOD / O-RES | madera de cada carta; Recursos G/O/T → 1/2/3 madera | diferencia de madera |
| O-MOVE | rutas permitidas (Túnel, Trincheras, Asentamientos, Intendente), 7 mayor / 5 menor por origen, 2 por el Objetivo, unidades recién llegadas no se mueven, conservación, Merodeadores (2, una vez por Maniobra, solo Trinchera 7) | diferencia de estado por cada movimiento |
| O-TRAP | Trampa de Trol mata 1 Trol, de Goblin mata a todos | muertos vs. trampas de la ruta (todas las rutas posibles con Intendente) |
| O-POISON | 1 Arquero muere antes del cuerpo a cuerpo si el Invasor tiene ≥1 unidad (no con Resplandor) | estado al empezar el cuerpo a cuerpo vs. registro |
| O-CAUL | Caldero Troll/Orco mata 1; Goblin mata a todos; no se resuelven con Torre de asedio | simulación independiente |
| O-POLE | La Lanza mata al más débil de las unidades indicadas | carta robada vs. baja |
| O-DET | Cada Orco detonado destruye 1 componente | componentes antes/después |
| O-VOLLEY | Arqueros de muralla (sin cuerpo a cuerpo) → Trincheras conectadas por Caminos; de torre → la de enfrente; Bendición | fuentes/objetivos recalculados desde `PATHS` |
| O-MACH / O-CANNON | objetivos de Ballesta/Catapulta/Trabuquete y Cañón (+ Objetivo «Ni una sola piedra») | objetivos recalculados |
| Escenarios | trampa, Cobertura, Intendente, Descarga, Orden «Al edificio», movimientos a edificios prohibidos, ejemplos del reglamento (p.13–14: 8–7, 10–7, 2–4, 8–9, 8–6) | 14 situaciones construidas a mano |

## Prueba de mutación (audit/mutate.sh)
Se rompió el motor a propósito de 12 formas (Agaria mata solo 1, Hospital recupera 3, Orco Fuerza 3, brecha con ≥, el Veneno no mata, Maniobra mayor de 8, Merodeadores sin límite de sitio, Trampa de Goblins mata solo 1, Descarga ignora la Cobertura, Arqueros disparan en melé, Lanza mata al más fuerte, Caldero Goblin mata solo 1): **12/12 detectadas** (las dos primeras versiones del oráculo dejaban sin detectar el Veneno, la Maniobra de 8, la Trampa y la Cobertura; se añadieron O-POISON, O-MOVE y escenarios hasta cubrirlas).

## Interpretaciones y reglas sin verificar al 100 %
- **Merodeadores**: el espacio se repone de la bolsa justo después de usarse (el texto dice que se roban al producirse); no cambia la distribución de las unidades salvo cuando la bolsa se agota.
- **Espectro**: las unidades invasoras se toman primero del montón de muertos y después de la bolsa (el reglamento no dice de dónde).
- **Puente** sobre un Camino con trampa oculta: se coloca y se revela la trampa (el texto exige «Path with no Traps present»; sin FAQ no se puede precisar).
- **Espía** sobre una carta que se intercambia: el Espía se retira.
- **Vendaval** con dos murallas objetivo en el mismo movimiento: +1 por cada una.
- **Resplandor**: la muralla queda fuera de Máquinas, Veneno, Lanzas y combate; los Arqueros de esa muralla siguen en melé si hay invasores.
- Costes y textos de las cartas (madera/unidades): contrastados en la ronda anterior con las fotos; el auditor comprueba la mecánica del pago pero no el número impreso.

## Resultado de las tandas finales (motor corregido)
| Tanda | Partidas | Respuestas | Respuestas alteradas (fuzz) | Violaciones | Caídas | Tiempo |
|---|---|---|---|---|---|---|
| A (cartas y acciones raras forzadas, semilla 101) | 4 000 | 1 114 935 | 132 882 | **0** | 0 | 468 s |
| B (ruido de IA 0–3, semilla 202) | 3 000 | 817 785 | 48 126 | **0** | 0 | 184 s |
| C (motor final, forzado, semilla 303) | 1 500 | 402 292 | 48 270 | **0** | 0 | 118 s |
| **Total** | **8 500** | **2 335 012** | **229 278** | **0** | **0** | ≈ 12 min (2 hilos) |

Rendimiento: ≈ 0,23 s por partida con todos los oráculos y el fuzz activos (2 hilos); no se midió ninguna partida anómalamente lenta. Falsos positivos en las tandas finales: ninguno. Durante el desarrollo, el oráculo de Maniobras tomaba el límite 7/5 del propio motor (y por tanto no detectaba una Maniobra de 8); se rehízo con límites independientes (7 mayor, 5 menor, 2 por el Objetivo) y la mutación pasó a detectarse.

## Reproducir
`node audit/run.js 4000 0.02 101` · `FORCE=0.15 FORCED=0.05` para forzar cartas/acciones raras · `node audit/scenarios.js` (15 escenarios) · `bash audit/mutate.sh` (12 mutaciones; `GAMES=250 FORCE=0.3` para más partidas).

## Tercera pasada (verificación completa de seguimiento)
- **Cartas de Invasor (18/18)** contrastadas una a una con las imágenes impresas: costes en madera, unidades de pago (alternativas) y textos. Sin diferencias.
- **Costes de edificios** (19 acciones) contrastados con los espacios de reloj impresos en cada loseta: sin diferencias. Garita y Hospital no tienen espacio rojo de Saboteador en la loseta (la Garita admite la ficha igualmente).
- **Preparación** verificada contra el tablero y p.4: reserva (G57/O93/T38 tras colocar 12 unidades), 2 muros de piedra por muralla (quedan 5 de 23), 12 Arqueros + 13 Soldados en murallas según las marcas impresas del tablero, Cuarteles 3/1/1, Garita 1, suministro 1/6/3, Oficial en C y Guerrero en F, 6 relojes en la primera acción.
- **10 escenarios nuevos (RES-1…10)** con el resultado completo de los ejemplos de las p.12-14 (quién gana, quién cae, brecha o no, Furia antes/después, empate, ventaja = fuerza → sin brecha). Total 25/25.
- **Tanda nueva**: 2500 partidas (semilla 9001), 714 244 respuestas, 85 476 alteradas, 0 violaciones, 0 caídas.
- **Mutación**: 12/12 detectadas con los escenarios ampliados.
- Sin cambios en el motor en esta pasada.

## Cuarta pasada: FAQ oficial de Portal Games y foros de BoardGameGeek
Fuentes: FAQ oficial de Portal (`portalgames.blob.core.windows.net/stronghold/Stronghold-FAQ.pdf`, entradas Agaria, Farlorn, alcance de cañones, Trampa de Trol, Piedras de sangre, Catapulta/Trabuquete contra Torres, objetivos «Destruye 2 secciones», unidades invasoras fuera del juego), hoja de jugador, y la recopilación de RulesPal de hilos de BGG con rulings del diseñador (trzewik). BGG directo devuelve error de acceso; los rulings se leyeron a través de RulesPal. Muchas entradas de RulesPal son de la 1ª edición (Puerta, Barbacana, Campamento): solo se aplicaron las que no contradicen el reglamento v1.3 de la 2ª ed.
**Confirmado ya correcto:** Agaria («número de unidades = 3× fuerza»), Farlorn, alcance de los 7 Cañones (coincide exacto), Trampa de Trol con límite de muralla (se descuenta el Trol caído), Piedras de sangre con Catapulta/Trabuquete, Catapulta contra Torre (destruye la ficha, Arqueros a salvo), Sangre mágica (5 Goblins pagados en Rituales), unidades invasoras muertas fuera del juego, Furia Goblin antes/después, Glare (máquinas no pueden apuntar), Veneno sin Arqueros no hace nada, empates, Héroes/piezas no absorben bajas, el Guerrero solo puede matar si el Defensor gana.
**Corregido (fallos reales):**
1. **Objetivos «Destruye 2 secciones de muralla» (Artilleros experimentados / Ni una sola piedra):** FAQ: una sección destruida sigue contando aunque el Defensor reconstruya; los calderos no cuentan. El motor contaba solo las secciones sin piezas *en ese momento*. Ahora se registra la destrucción de forma permanente (Catapulta, Trabuquete, Detonación). Oráculo nuevo R-DESTR + escenario FAQ-DESTR; la mutación (no registrar) se detecta.
2. **Puente sobre Trampa oculta:** reglamento («Path with no Traps present») y diseñador: en un espacio solo cabe una pieza, gana la que llegó antes. El motor tendía el Puente y revelaba la trampa. Ahora se avisa al Invasor (sin cobrar), ese Camino queda descartado y debe elegir otro (el Invasor aprende que hay trampa, como en mesa). Escenario R-BRIDGE-TRAP.
3. **Máquinas de asedio:** reglamento («selects a Wall section each Siege Machine will fire upon») y consenso de foros: deben disparar; la Ballesta puede abstenerse solo si no hay defensores en ningún objetivo. El motor permitía no disparar siempre. Escenario R-MACH-FIRE.
**Descartado por ser de otra edición o contradecir el reglamento de la 2ª ed.:** Hospital solo para bajas de melé (1ª ed.; el reglamento 2ª dice «todas las unidades que mueren este turno»), ventaja que «redondea hacia arriba» (los ejemplos de la 2ª ed. muestran lo contrario), Veneno «si el Invasor gana» (la carta 2ª ed. dice «antes del cuerpo a cuerpo»), fin de partida tras resolver todas las murallas (mismo ganador), Arqueros de Torre contra Trincheras adyacentes (el reglamento 2ª dice «opuestas»; la entrada de la FAQ oficial sobre movimiento y disparo desde Torres solo tiene el encabezado en la versión web).
**Sin resolver:** origen de las unidades que genera el Espectro (montón de muertos o bolsa; la FAQ dice que lo que no cabe vuelve al suministro y que las bajas invasoras salen del juego), glare con Arqueros en una muralla sin invasores.
**Resultados:** 28/28 escenarios, tanda de 3000 partidas (semilla 12001, 861 045 respuestas, 104 052 alteradas): 0 violaciones, 0 caídas; mutaciones 12/12 detectadas; pruebas de interfaz sin errores.

## Quinta pasada: más FAQ y foros (RulesPal/BGG, FAQ oficial, libro del Defensor)

Cambio de motor:
- **Trampa de Trols**: mata un Trol **una sola vez por acción de Maniobra** (FAQ), aunque pasen varios grupos por el mismo Camino. Oráculo (O-TRAP) y escenario R-TRAP-ONCE añadidos.

Confirmado sin cambios: Agaria (N.º de unidades = 3×fuerza), tabla de alcance de cañones, Sangre de goblins/Blood Magic, Catapulta contra Torre, Veneno, Resplandor, Confundir Órdenes, un héroe por muralla, caldero con componente de madera, Buscar Saboteadores, horas de arena acumulables, Francotirador, Cobertura solo contra Arqueros.

Descartado por ser de 1.ª edición o contradecir el reglamento v1.3: Hospital solo cuerpo a cuerpo, ventaja redondeada hacia arriba, Veneno solo si gana el Invasor, trampas boca arriba, Bendición de Arqueros por muralla, pérdidas de descarga elegidas por el Invasor, torre con Arqueros O máquina, Arqueros de torre que disparan a murallas adyacentes.

Sin resolver (documentado): origen de la unidad del Espectro, Resplandor con Arqueros en muralla sin invasores, reposición de Merodeadores, Viento en canje, Zapa y límite del Primer Plano, horas de Buscar Saboteadores antes de tener Arquero en Guardias.

Fuentes no accesibles desde el entorno: BoardGameGeek / RPGGeek (bloqueo de cliente), portalgames.pl (robots.txt).

Verificación final: 29/29 escenarios, 1500 partidas (425.050 respuestas, 51.408 alteradas, 0 violaciones, 0 caídas), 12/12 mutaciones detectadas, 4 pruebas de interfaz sin errores.

## Sexta pasada (releída completa del reglamento v1.3, 15-dic-2026)
Releídas las 1013 líneas del reglamento (preparación, 6 fases, maniobras, edificios, héroes, asalto y ejemplos) contra el motor: límites de componentes (4 armas de barrera, 3 de cada ficha, 2 equipos por muralla, 2 entrenamientos por parapeto, 1 máquina y 2 arqueros por torre), orden de movimiento de maniobras, Merodeadores, Órdenes (una vía por turno, Posesión), Órdenes Heroicas (1.ª, 2.ª sin Garita/Cuarteles, 3.ª), Hospital, Regla de Oro (el oponente elige las bajas; Descarga: elige el Defensor), fuerzas, ventaja y brecha. Sin discrepancias nuevas; no hay cambios de motor desde la quinta pasada (29/29 escenarios, 1500 partidas sin violaciones).

## Séptima pasada: tercer oráculo independiente (audit/oracle3.js, «Árbitro de bajas»)
Escrito aparte de audit.js y oracle2.js y sin ninguna función del motor (ni `lossOptions`): a partir de la línea «Invasor I vs Defensor D» y del estado de la muralla en ese instante, deduce del reglamento p.12-14 qué bajas son legales con una programación dinámica propia (la fuerza perdida es la mayor suma de fuerzas de unidades que no supere la Ventaja; los héroes y los muros no absorben bajas).
- O-BRE2: brecha si y solo si Ventaja > fuerza de las unidades defensoras.
- O-LOSS-D / O-LOSS-I: bajas exactas de Defensor e Invasor; el ganador o quien empata no pierde unidades.
- O-FURY2: Furia Goblin (mueren antes de las bajas si gana el Defensor, después si gana el Invasor, y en empate).
Excepciones documentadas: Agaria en esa muralla y «Golpe preciso».
Resultado: 1500 partidas (446.322 respuestas, 52.710 alteradas) con 0 violaciones; 3 mutaciones nuevas (brecha con ventaja+1, Furia sin matar Goblins, bajas con ventaja+1) detectadas. Un falso positivo inicial del oráculo (Golpe preciso emitido después de la línea de fuerza) corregido en el propio oráculo. Sin cambios de motor.

## Octava pasada: cuarto oráculo independiente (audit/oracle4.js + scenarios4.js, «Efectos de cartas con axioma de marco»)
Tabla de efectos escrita a partir del texto de las 19 cartas de Invasión y las 19 acciones del Defensor, no del motor. En cada carta usada o acción completada se calcula el diff hoja a hoja de TODO el estado y se exige que (a) cada cambio esté en la lista permitida de esa carta (O-FRAME / O-FRAME-D: ningún efecto lateral) y (b) los valores concretos cuadren (O-FX-I / O-FX-D): pago exacto de unidades (incl. Espía), máquinas nuevas con baraja de 2 aciertos y 4 fallos, equipo en la muralla elegida, Puente, Artilleros (−1 fallo, vuelve al suministro), entrenamientos, Saboteador +1, Instructor (hasta 2 Trols de la bolsa), rituales (1 objetivo + faroles), cañón/lanza/ventana, calderos, escalera, muro (+1 componente, −1 reserva), trampas (reserva −1, boca abajo), Malfunción, Espía, Bendición, Resplandor, Confusión, entrenamientos de Cuarteles, Buscar Saboteadores. Sin completar, una inversión solo avanza el reloj.
scenarios4.js fuerza cada carta de las Fases 2-5 (en el autojuego las de Fase 4-5 casi no salen) con 3 variantes de pago/objetivo/faroles: 60 cartas, 0 fallos.
Resultado: 2000 partidas (572.124 respuestas, 67.980 alteradas) con 0 violaciones; 9 mutaciones nuevas detectadas (equipo con pieza extra, baraja con 3 aciertos, Instructor con 3 Trols, Saboteador +2, Artilleros quita acierto, ritual sin objetivo, muro −2 reserva, Resplandor con efecto lateral, Entrenamiento y Trampa mal contabilizados). Sin cambios de motor.

## Novena pasada: huecos del oráculo 4 cerrados
- **Tirador de primera**: −1 unidad del tipo elegido en el lugar elegido y +1 baja invasora, sin otro cambio (O-FX-D).
- **Saboteadores en el edificio**: nuevo oráculo O-INV, independiente: coste = coste de la loseta + Saboteadores del edificio; relojes gastados = min(n pedido, reserva, coste − progreso) (los de los muebles primero en el Taller); la acción se completa exactamente cuando progreso + n ≥ coste. Se comprueba en TODA inversión, también sin completar.
- **Demonio** (objetivo y farol, con y sin Saboteador): objetivo → un Defensor del Patio pasa al Hospital y la ficha queda boca arriba; farol → no muere nadie y la ficha se descarta. Se resuelve tras la elección del Invasor (comprobación diferida).
- **Buscar Saboteadores**: −1 Arquero de Guardias que sale del juego (FAQ) y se retiran todos los Saboteadores.
- **Respuestas forzadas del autojuego** (cartas de Invasión y acciones del Defensor, incluidas inversiones aleatorias): ahora también pasan por el oráculo 4.
- audit/scenarios5.js: 72 comprobaciones dirigidas (Tirador, Saboteadores 1 y 2, Demonio objetivo/farol ± Saboteador, Buscar Saboteadores) con 0 fallos; 5 mutaciones nuevas detectadas (Tirador mata 2, Saboteadores sin coste, Demonio farol que mata, Demonio objetivo sin Hospital, Arquero que vuelve al suministro).
- Resultado global: 29/29 escenarios, 60 cartas forzadas, 72 comprobaciones, 2000 partidas (558.675 respuestas) con 0 violaciones. Sin cambios de motor.
- Punto de interpretación documentado: el Demonio y los rituales «se disparan al usar la acción/espacio»; el motor lo dispara al COMPLETAR la acción del edificio objetivo (FAQ no aclara más).

## Décima pasada (15-dic-2026, relectura frase a frase de Fases 1-6, acciones del Defensor y Hospital)
Releídos del reglamento v1.3: Intercambio de cartas y Recursos (tope 8 de madera), Fase 2 (4 armas de barrera, mazo 2 aciertos/4 fallos, Ballesta/Catapulta/Trabuquete/Cobertura/Torre de asedio y su alcance), Fase 3 (máx. 2 equipos distintos por muralla, Puente solo sin Trampa), Fase 4 (2 entrenamientos distintos por Parapeto salvo Artilleros/Instructor/Saboteador; Instructor roba 2 Trols a cualquier Primer Plano), Maniobras (5/7 por origen, orden Zapa→Parapeto→Muralla→Primer Plano→Suministro, Merodeadores, mínimo una maniobra), Órdenes (Furia, Detonación, Llamada, Farol; una vía por turno), Movimiento y Canje del Defensor (solo Arqueros a Torres; sin movimiento a Forja/Taller/Exploradores/Hospital/Catedral), acciones del Defensor (una vez por turno salvo entrenamientos; relojes acumulados; Saboteadores +1 en la casilla roja; Buscar Saboteadores), Hospital. Sin discrepancias nuevas; sin cambios de motor.
Se mantiene como punto de interpretación abierto cuándo se dispara un ritual de Demonio (el motor: al completar una acción del edificio objetivo).

## Undécima pasada: quinto oráculo (oracle5.js + scenarios6.js)
**Árbitro bilateral de legalidad del Defensor.** Calcula desde el reglamento (pp. 10-11) si una respuesta de Defensor (mover/intercambiar unidades, mover héroes, Órdenes Heroicas h1/h3 completas y h2 en condiciones básicas, coste de Céfiro con rituales revelados, capacidades de muralla/torre/patio/cuarteles/guardias) es legal, y la compara con el veredicto del motor en ambos sentidos: O-DLEGAL-ACC (motor acepta algo ilegal) y O-DLEGAL-REJ (motor rechaza algo legal). Además de las partidas, un barrido exhaustivo (`sweep`) prueba todas las respuestas plausibles en ~35 % de los turnos de Defensor, y scenarios6.js genera 720 estados aleatorios (héroes, unidades, torres, cuarteles, guardias, patio, escalera, Céfiro revelado, banderas usadas).
**Hallazgo real corregido:** el motor aceptaba una respuesta de héroe sin héroe o con Orden desconocida (`{"kind":"hero"}`, orden "zz") y quemaba las banderas de héroe/orden. Ahora `defenderValidate` rechaza héroe y orden desconocidos.
**Resultados:** 29/29 escenarios dirigidos, scenarios4 60 cartas 0 fallos, scenarios5 72 comprobaciones 0 fallos, scenarios6 708.041 respuestas comparadas 0 fallos, 2000 partidas 0 violaciones. mutate.sh 12/12 detectadas; 7 mutaciones propias del oráculo 5 detectadas (mutación equivalente descartada: comprobación redundante de espacio).
**Límites:** la Orden Heroica h2 solo se juzga en condiciones básicas; los intercambios unidad==unidad2 no concluyen; el comportamiento de Céfiro con ritual oculto (FAQ) no se juzga. Punto abierto: momento del disparo del Demonio (al completar acción en el edificio objetivo, según el motor).

### Ampliación de la undécima pasada (13:30)
Cerrado el límite de la Orden Heroica h2: el oráculo 5 ahora juzga unidad presente en el origen, edificio permitido (no Garita ni Cuarteles), edificio no bloqueado, acción no realizada y si el reloj completa la acción (en ese caso solo se exige objetivo, que lo juzgan los oráculos 2 y 4). El barrido pasó de 708.041 a 2.650.216 respuestas comparadas en 720 estados: 0 fallos. Dos mutaciones nuevas de h2 (acción ya realizada aceptada; Garita/Cuarteles aceptados) detectadas. 1500 partidas más: 0 violaciones. Sin cambios en el motor.

## Duodécima pasada: puntos pendientes incorporados al oráculo 5
- **Intercambios entre unidades iguales:** ahora se juzgan literalmente («swap places with another Unit», coste 1 reloj + Vendaval). El barrido los incluye (2,0 M respuestas por pasada de estados). Mutación (motor rechaza el canje igual) detectada.
- **Céfiro (Vendaval) con ritual oculto:** nuevo juicio de EFECTOS (`pre5`/`post5`, IDs O-GALE-COST, O-GALE-REV, O-MOVE-EFF) sobre movimientos y canjes de unidades y héroes: coste = 1 + 1 por cada muralla origen/destino con Vendaval objetivo (revelado u oculto), el ritual se revela al usar el espacio, y si falta reloj para el coste real la acción se cancela y se pierde 1 reloj (FAQ). 612 efectos reales comprobados con Vendavales ocultos/revelados, relojes bajos y faroles; 0 fallos. Mutaciones detectadas: coste ignorado (O-GALE-COST/O-MOVE-EFF) y cancelación sin perder reloj.
- **Demonio:** lo juzga el oráculo 4 (se activa al completar la acción en el edificio objetivo; decisión del usuario: no cambiar). El texto «when the Defender performs an action» no fija si es al primer reloj o al completar; el reglamento y la FAQ no lo aclaran, así que no existe una regla escrita más exacta con la que compararlo.
- **Sin regla escrita (no se pueden juzgar sin inventar):** origen de las unidades de Espectro, Cegadora con Arqueros en muralla sin invasores, reposición de Merodeadores, Zapa dentro del límite de Primer plano, relojes de Encontrar Saboteadores antes de un Arquero en la Garita. El motor aplica la filosofía de diseño; si la FAQ oficial los aclara, se añadirán.
- Resultados: 29/29 escenarios, scenarios4 60 cartas, scenarios5 72 comprobaciones, scenarios6 0 fallos, 2000 partidas 0 violaciones, mutate.sh 12/12 detectadas. Motor sin cambios.

## Decimotercera pasada: los 5 «casos sin regla» contrastados con el texto de los PDF (reglamento v1.3, hojas de ayuda, planes de defensa)
1. **Espectro** — «Defender Units killed at the Target Wall section are placed on the Foregrounds as Invader Units of equal strength.» El texto fija: unidades muertas en esa muralla, destino Asentamientos (Foregrounds), fuerza igual (Arquero 1→Goblin 1, Soldado 2→Orco 2, Veterano 3→Trol 3). El motor lo cumple (incl. elección de Asentamiento por el Invasor y tope de 10). Lo único que el texto no dice es de qué reserva se toma el cubo (el motor usa primero las bajas invasoras y luego la bolsa).
2. **Resplandor sobrenatural** — «The Assault is not resolved at this Wall section.» Con la regla de Descarga («Marksmen ... not currently engaged in Melee Combat ... may fire at the Ramparts connected to their Wall section») un Arquero en esa muralla sin invasores sigue disparando contra los Baluartes (no hay combate que resolver en la muralla, y el disparo es a Baluartes). El motor excluye la muralla solo del combate cuerpo a cuerpo y de las máquinas de asedio: coincide con el texto.
3. **Merodeadores** — «if the Invader moves any unit to the final Rampart, two Marauders join the attack. The Invader draws 1 Green and 1 White cube from the pouch and adds them to the last Rampart» (en Maniobra menor y mayor; los ejemplos de p.14-15 los cogen del espacio de Merodeadores). Texto + ejemplos = se toman del espacio y se reponen del saco para la siguiente Maniobra; respetando el tope de 7 del Baluarte («Units may not enter a Rampart ... which is full»). El motor lo cumple y el oráculo 2 (R-CAP) lo cubre con mutación detectada.
4. **Zapa** — «may move 1 [Goblin] or 1 [Orc] from his Supply to this Wall section during Maneuvers», paso 1 del orden de movimiento (p.8) y la hoja de ayuda: una vez por Maniobra. Va directamente a la muralla, no entra en ningún Asentamiento, así que no cuenta para el límite de 10 del Asentamiento ni para el «hasta 5/7 desde el suministro a cada Asentamiento». El motor lo cumple (la Zapa gasta una cuenta aparte «supply», no «sup>destino»).
5. **Encontrar Saboteadores** — «Discard 1 Marksman from the Guards to remove all Saboteur tokens.» Los relojes se pueden ir poniendo antes («does not need to have all the Hourglasses ... at one time»; los relojes en acciones no cumplidas se conservan); la acción solo se completa cuando se descarta el Arquero de la Garita. El motor permite acumular relojes y exige el Arquero para poner el último: coincide.
**Conclusión:** de los 5 puntos, 4 quedan cerrados por texto y coinciden con el motor; en el Espectro solo queda sin escribir la reserva de la que sale el cubo. Motor sin cambios.

## Decimocuarta pasada: archivos del mod (Stronghold_0-2-0.vmod) y corrección del origen del cubo del Espectro
- **Mod VASSAL v0.2.0:** contiene solo `buildFile.xml` y 149 imágenes (sin reglas escritas ni ayuda). Es un módulo de la 1.ª edición (rituales Accidente, Fuego, Pánico; sin Demonio): la ficha de Espectros existe (`R_spectres.png`) pero sin texto; no aporta nada sobre el Demonio ni el origen del cubo.
- **Reglamento v1.3 p.12:** «Those Units are killed and removed from the game (in case of the Invader)». Las bajas invasoras salen del juego y no pueden reutilizarse; p.2: «all components ... are limited to those provided». El Espectro solo dice «placed on the Foregrounds as Invader Units of equal strength», así que el cubo sale de la bolsa (igual que los Merodeadores: «draws ... from the pouch»).
- **Fallo real corregido:** el motor tomaba primero el cubo del Espectro de las bajas invasoras (`G.dead`), reintroduciendo en el juego unidades «removidas del juego». Ahora sale siempre de la bolsa; si no queda ese tipo, no se coloca.
- **Oráculo:** nueva invariante R-COMP en `audit.js` (las bajas invasoras nunca disminuyen) y `scenarios7.js` (150 partidas con Espectro objetivo forzado, 151.461 comprobaciones, 0 fallos; la mutación con el comportamiento anterior se detecta).
- Verificación completa tras el cambio: 29/29 escenarios, scenarios4-7 sin fallos, 2000 partidas 0 violaciones, mutate.sh 12/12.
- **Único punto sin texto:** momento exacto del Demonio (se mantiene al completar la acción, decisión del usuario).

## Decimoquinta pasada: sexto oráculo (oracle6.js + scenarios8.js) — Objetivos del Invasor y Planes de Defensa
Áreas que ningún oráculo anterior juzgaba: las 10 cartas de Objetivo y los 10 Planes de Defensa (texto de las cartas transcrito a metas y efectos, sin llamar al motor).
- **Metas (bilateral):** O-OBJ-MISS (meta cumplida en dos puntos de control seguidos y el objetivo sigue abierto) y O-OBJ-EARLY (concedido sin que la meta se haya cumplido nunca). Cubre Artilleros experimentados y Ni una sola piedra (secciones vistas sin piezas, FAQ: una reconstruida sigue contando), La horda, El momento de los Trolls, Asedio épico, Asedio orco, Brujos devotos y Sangre.
- **Recompensas inmediatas (O-OBJ-FX):** La horda (1 unidad a cada Trinchera y Asentamiento con sitio), Asedio épico (3 por Asentamiento), Asedio orco (3 de la bolsa al Suministro), El momento de los Trolls (2 Goblins→Trols), Brujos devotos (los 5 Rituales en línea).
- **Planes (O-PLAN):** Mármol (piezas hasta 2 desde la reserva), Muebles (+3 relojes del Taller), Prisioneros (1 Veterano + 1 Soldado, retira todas las Órdenes de Héroe), Negociaciones (+2 relojes), Reasignaciones (recupera los relojes de las acciones no acabadas elegidas y «1 reloj menos al comienzo de todos los turnos restantes»), Agaria, Sudor, Flechas y Disparad (efecto registrado al jugarlos en turno del Defensor; los efectos dentro del Asalto los siguen cubriendo scenarios.js y los oráculos 3 y 4).
- **Resultados:** 2500 partidas con 0 violaciones; cobertura real en autojuego de 14 de los 17 eventos (piedra 39, artilleros 19, trolls 36, épico 17, asalto 9, golpe 3, y los 9 planes comprobables); scenarios8.js fuerza las metas de horda, trolls, épico, orco, brujos y sangre y los 9 planes: 81 escenarios, 0 fallos. Sin fallos en el motor en esta pasada.
- **Mutaciones:** 9 mutaciones del motor (meta de Trolls 5, Asedio épico 2 por Asentamiento, Reasignaciones sin malus, Muebles +2, Asedio orco roba 2, Piedra con 1 sección, Prisioneros sin retirar Órdenes, Mármol hasta 1, Sangre con 6) detectadas por escenarios o por autojuego.
- **No juzgado por este oráculo:** efectos de Asalto de Agaria/Farlorn/Golpe preciso (ya cubiertos por scenarios.js y el oráculo 3), recompensa de Asalto planificado (movimiento por prompts).

## Decimosexta pasada: el oráculo 6 incorpora los efectos de Asalto (Agaria, Golpe preciso, Farlorn, Asalto planificado)
- **¡Esto es Agaria!** (hook `O6.hook`, sobre el registro del motor, nuevo porque el oráculo 3 omitía esas murallas): tras el cuerpo a cuerpo debe morir un NÚMERO de unidades invasoras igual a 3 × la fuerza total de las unidades defensoras caídas en esa muralla (todas las causas del turno), limitado a las que queden. ID O-AGARIA.
- **Golpe preciso:** meta evaluada de forma independiente (los tres tipos de Orden ejecutados: Furia Goblin, Detonación Orca y Llamada de los Trols) y efecto bilateral: si se cumple y el Defensor gana el combate, las unidades invasoras no mueren en el cuerpo a cuerpo (salvo la propia Furia); si no se cumple, el efecto no se aplica. ID O-GOLPE.
- **La esperanza de Farlorn:** las unidades del Patio sacrificadas salen del juego (no van al Hospital) y se mata la mayor fuerza invasora posible sin pasar de la sacrificada («de igual fuerza»). ID O-PLAN.
- **Asalto planificado — fallo real corregido:** la carta dice «Mueve 2 de tus unidades de cada Asentamiento» (no «hasta 2»), pero el motor dejaba terminar el movimiento extra sin mover nada. Ahora el Invasor no puede terminar mientras algún Asentamiento tenga menos de 2 movidas y un movimiento legal posible (`bonusPending`); la IA tampoco ofrece «terminar» en ese caso. ID O-OBJ-ASALTO.
- **Resultados:** 2500 partidas con 0 violaciones; scenarios9.js (Golpe preciso, Agaria, Farlorn, Asalto planificado con cierres anticipados forzados): 34.443 pasos, 0 fallos; todo lo anterior sin cambios (29/29, scenarios4-8, mutate.sh 12/12).
- **Mutaciones detectadas (7):** Agaria 2× en vez de 3×; Golpe preciso con solo dos tipos de Orden; Farlorn con tope V-1 y V+1; Farlorn manda las bajas al Hospital; Asalto planificado con cierre libre.
- **Punto de interpretación señalado:** la Furia Goblin sigue matando a los Goblins afectados aunque haya Golpe preciso (la regla de la Furia es propia de la Orden y la carta solo habla de las bajas del cuerpo a cuerpo).

## Decimoséptima pasada — oráculo 7 (preparación inicial y estadístico del azar)

Oráculo independiente (`oracle7.js`, no reutiliza ninguna cifra del motor: las cantidades están escritas a mano desde el reglamento v1.3, pág. 4, y las marcas de preparación de cada muralla desde la hoja de tablero).

**A. Preparación (600 partidas nuevas, ~35.000 comprobaciones).** Bolsa total 60 Goblins / 100 Orcos / 40 Trolls conservada; Primer plano W y E con 1 Goblin + 3 Orcos + 1 Troll; Merodeadores 1 Goblin + 1 Orco; 5 de madera (+15 en reserva); 6 relojes en el turno 1; 10 cartas de acierto y 26 de fallo; 9 secciones de muralla (A–I) con 2 piedras y las marcas de Defensores del tablero (23 componentes − 18 = 5 restantes); Garita 1 Arquero; Cuartel 3 Arqueros + 1 Soldado + 1 Veterano; conservación de Defensores (17/20/4); Oficial en C y Guerrero en F; línea de cartas Fase 1 + 3 de Fase 2 + 3 de Fase 3 + Fase 6 y reserva de 3 de Fase 4 + 3 de Fase 5; mazo de impactos del Defensor con 6 cartas; sorteo de 3 Objetivos y 3 Planes distintos; Fase 1 roba exactamente 14 unidades y 5 de madera.

**B. Estadística (41 contrastes, |z| máx = 2,18, umbral 4).** Generador (16 cubos, media, correlación serial); barajado (24 permutaciones de 4, posición de cada elemento entre 6); robo de la bolsa (14 unidades, hipergeométrica: media y varianza por tipo, conservación, bolsa agotada); mazo de impactos (cada ciclo de 6 contiene las 6 cartas, primera carta uniforme, también tras reciclar); sorteos de preparación (cada carta de fase sale con prob. 3/5, Objetivos y Planes uniformes, 60 órdenes posibles de las 3 cartas de Fase 2); posición de aciertos en mazos de máquina; media de Fase 1 en partidas reales; determinismo por semilla.

**Resultado:** 0 violaciones, 0 cambios en el motor. **Mutaciones (`mutate7.sh`): 16/16 detectadas** (Orcos del Primer plano, Merodeadores, relojes, madera, robo de 13, bolsa sesgada, barajado Sattolo, mazo sin barajar, sorteo de 2 Objetivos, Defensores, Cuartel, Fase 4 con 2 cartas, RNG no uniforme, piedra de menos, Héroe mal colocado, Plan repetido).

## Decimoctava pasada — relectura completa del reglamento (págs. 1–15) y nueva semilla

- Relectura frase a frase de todo el reglamento v1.3 (preparación, componentes, Acciones, Maniobras, Defensor, Asalto, ejemplos págs. 13–15) contra el motor: sin discrepancias nuevas. Comprobados a mano: relojes de Maniobra Mayor 5 + Menor 3 = 8 (ejemplo pág. 15); al menos una Maniobra por turno; límites de componentes (R-COMP cubre unidades, madera 20, 23 componentes de muralla, 10/26 cartas de máquina, Cañones/Lanzas/Ventanas, Calderos 3+3+3, Trampas, Espías, Saboteadores, equipo, Puentes, entrenamientos, máquinas).
- Autojuego con semilla nueva (913, 2.500 partidas): 1 aviso del oráculo 6 — **falso positivo del oráculo, no del motor**. «Asalto planificado» dice «Mueve 2 de tus unidades de cada Asentamiento»; la Torre de asedio «se mueve como cualquier otra Unidad» (pág. 7) y el motor la cuenta como unidad movida (2 = 1 Orco + 1 Torre), pero el oráculo sólo contaba cubos. Corregido: el oráculo cuenta ahora las Torres que salen del Asentamiento (comprobación: total entre el mínimo exigible y 2). Con la corrección: 0 violaciones; cobertura del caso con Torre: 1.
- Motor sin cambios; `stronghold_max.zip` sigue vigente.

## Decimonovena pasada — oráculo 8 (repetición, deshacer, bloqueos e información oculta)

Oráculo independiente nuevo (`oracle8.js`, mutaciones en `mutate8.sh`) con un enfoque distinto a los siete anteriores: no mira reglas de combate sino la **integridad de la partida** y la **limpieza de la IA**.

**Qué verifica (400 partidas, 49.195 comprobaciones, 30.379 decisiones comparadas):**
1. *Repetición/guardado:* repetir las respuestas guardadas (con ida y vuelta por JSON) reproduce exactamente el estado final y el prompt.
2. *Deshacer:* volver al paso n con la misma semilla reproduce el estado exacto de ese paso; con otra sal sólo cambia el azar; la partida sigue siendo jugable hasta el final; ningún estado depende de contadores fuera de `G`.
3. *Rechazos:* una respuesta inválida no altera el estado, ni la lista de respuestas, ni el prompt, y la respuesta válida siguiente se sigue aceptando.
4. *Sin bloqueos:* la IA nunca envía una respuesta que el motor rechace; todas las partidas terminan.
5. *Información oculta (dos métodos):* (a) un proxy anota si la IA lee campos que el reglamento oculta al rival (Objetivo/farol de Rituales, tipo de Órdenes boca abajo, Objetivos del Invasor, tipo de Trampas, Planes en mano, mazo de impactos); (b) **no interferencia**: se comparan dos copias del estado idénticas salvo lo oculto (inyectando fichas ocultas cuando no existen) y la decisión de la IA, con el mismo azar, debe ser idéntica.

**Hallazgos corregidos:**
- **Tras el fin de la partida, `respond()` aceptaba cualquier entrada**, guardaba la respuesta y perdía el prompt «fin» (prompt = undefined; una pulsación doble podía corromper la partida guardada). Ahora devuelve «La partida ha terminado.» sin tocar nada.
- **La IA Invasora «sondeaba» las Trampas boca abajo:** validaba sus movimientos con el motor, y por la FAQ v2.0 una unidad que cae en una Trampa no ocupa sitio, de modo que la validez de un movimiento a un destino lleno revelaba la Trampa. Ahora valida «a ciegas» (sin Trampas); sólo en el caso obligado de *Asalto planificado* («debes mover») usa la validación real, como el propio motor le exige a cualquier jugador.
- Nota (sin cambio): `G.rs` crece como número sin truncar; el generador sólo usa sus 32 bits bajos y la repetición/deshacer lo comparan módulo 2³², sin efecto en el juego. Nota de diseño: un jugador humano Invasor podría sondear Trampas intentando mover a un destino lleno (la FAQ obliga a aceptar ese movimiento); no se cambia por exactitud con la FAQ.

**Limpio (0 fallos):** no hay decisión de la IA que dependa de Rituales, Órdenes boca abajo, Objetivos, Planes, mazo de impactos ni orden de las cartas de máquina (la IA Defensora sí usa el recuento de aciertos de cada mazo, que es público: composición inicial + Artilleros y objetivo, todos anunciados).

**Mutaciones del oráculo 8: 10/10 detectadas** (rechazo que guarda la respuesta, contador global, deshacer que altera estado, respuesta tras el fin, repetición que ignora una respuesta, IA que lee Rituales / Órdenes / mazo de impactos / Planes, IA que sondea Trampas). Regresión completa tras los cambios: escenarios 29/29, 60 cartas, 72, 612 efectos reales, 151.461, 81, 34.443; 2.500 partidas (semilla 5521): 0 violaciones; mutaciones anteriores 12/12 y 16/16; pruebas de interfaz correctas.

## Vigésima pasada — oráculo 9 (verificación exhaustiva del Asalto)

Oráculo independiente nuevo (`oracle9.js`, mutaciones en `mutate9.sh`) con un método distinto: en vez de esperar a que el autojuego produzca combates, **construye situaciones de muralla de forma sistemática** y ejecuta el `assaultFlow` real del motor contra un modelo escrito desde el texto del reglamento (págs. 10–14), sin leer ninguna fórmula del motor.

**Combate cuerpo a cuerpo (300.000 situaciones, 2,1 M de comprobaciones):** unidades invasoras y defensoras de todas las composiciones, piezas de piedra/madera, Estandarte, Veneno, Calderos (Goblin/Orco/Trol), Torre de asedio (anula piezas y Calderos), Ventana, Oficial y Guerrero, Orden de Furia (Goblins a 3, muertos al final, retirados antes de las bajas si gana el Defensor, también si hay empate), Detonación orca (piezas destruidas, Orcos retirados), Orden retirada si caen todos los invasores, Resplandor sobrenatural. Se comparan: ganador y muralla de la brecha, unidades que quedan, Hospital, bajas invasoras, piezas y Órdenes retiradas, y que el motor pida (o no) elegir bajas exactamente cuando hay más de una opción.
**Validador de bajas contra TODAS las selecciones posibles** (92.000 selecciones en el combate): para cada elección de bajas se enumeran todos los subconjuntos y se exige que el motor acepte justo los de Fuerza máxima ≤ Ventaja («lose Units counted in Strength points equal to the Advantage»; si una unidad no cabe, no se pierde — ejemplo de los 3 Orcos, pág. 13).
**Descarga de Arqueros (150.000 situaciones adicionales):** fuentes correctas (Arqueros de muralla sólo si no están en melé; Arqueros de torre contra Trincheras opuestas), reparto legal aceptado y variantes ilegales rechazadas (demasiados Arqueros, Trinchera no conectada), Bendición (todos los Arqueros del lado a una sola Trinchera), Cobertura, y el validador de bajas de la descarga contra todas las selecciones posibles (las bajas deben usar toda la Fuerza posible).

**Resultado:** 0 violaciones, sin cambios en el motor. **Mutaciones: 19/19 detectadas** (Furia a 2, Estandarte, Guerrero a 3, Brecha con ≥, Veneno, Caldero Goblin, Torre de asedio, Ventana, bajas con exceso, Arqueros en melé, Cobertura, Furia en empate, Detonación, Furia antes de las bajas, Bendición dividida, descarga sin máximo, Hospital, Resplandor).
Cobertura de casos en 300.000 situaciones: 161.612 luchas (38.953 victorias del Invasor, 67.444 del Defensor, 18.415 empates, 36.800 brechas), 53.709 Furias, 26.790 Detonaciones, 32.025 Venenos, 48.569 con Calderos, 24.053 con Torre de asedio, 99.913 descargas (30.192 con Bendición).

## Vigesimoprimera pasada — Oráculo 10 (fuego a distancia y Lanzas)
- `oracle10.js`: harness exhaustivo con mazos controlados que ejecuta el `assaultFlow` real contra un modelo escrito desde el reglamento: **Cañones** (objetivos = Primer plano del lado o Trincheras opuesta/adyacentes con invasores; Maestro de trincheras anula; unidades elegibles = las de la carta presentes; elige el Defensor; mazo de impactos barajado después), **máquinas de asedio** (Ballesta/Catapulta/Trabuquete: muros alcanzables por caminos o por lado, Resplandor, Malfunción, impacto → Ballesta mata 1 defensor [elige el Invasor] y 1 invasor [elige el Defensor]; Catapulta/Trabuquete: componente → Caldero → máquina de torre; fallo se retira a la reserva, impacto vuelve al mazo; abstención sólo sin objetivos o Ballesta sin defensores) y **Lanzas** (murallas adyacentes con invasores, Resplandor excluye, mata la unidad más débil de las indicadas por la carta).
- Resultado: 600.000+ situaciones, ~26 M de comprobaciones, 0 violaciones. Los fallos iniciales fueron del oráculo (el motor baraja el mazo de impactos tras los Cañones; log con campo `txt`; el motor autoresuelve elecciones únicas). `mutate10.sh`: 17/17 mutaciones detectadas.
- Sin cambios en el motor. No verificable por texto: el orden madera/piedra al destruir un componente (decisión de diseño del motor: madera primero).

## Vigesimosegunda pasada — Oráculo 11 (árbitro exhaustivo de la Maniobra del Invasor)
- `oracle11.js` ejecuta el `doManeuver` real y, en cada petición de movimiento, compara el validador del motor con un modelo escrito desde las págs. 8-9/13-15 sobre **todos** los orígenes, destinos y combinaciones de unidades (también los no conectados). Después aplica un movimiento legal al azar y compara todo el estado (unidades, murallas, suministro, Torres de asedio, Trampas reveladas, bajas, Merodeadores). Modela: orden Túnel→Trincheras→Asentamientos→Suministro, solo avance por Caminos, tope 5/7 por origen, aforos 10/7/muralla (+Escala), «solo si hay sitio», unidad ya movida no se mueve otra vez, Túnel (1 Goblin u Orco), Intendente (1 unidad, 1 vez por Maniobra), Torre de asedio (2 espacios, Trampa de Torre la deja quieta, se reanuda en la siguiente Maniobra), Trampas (Goblin: todos; Trol: 1 por Maniobra y Camino; se revelan al pasar; FAQ v2.0: los caídos no ocupan sitio) y Merodeadores (una vez por Maniobra al llegar a la Trinchera 7).
- Resultado: 90.000+ situaciones, ~1.200 M de comprobaciones, 1,3 M de movimientos aplicados, 0 violaciones. `mutate11.sh`: 20/20 mutaciones detectadas.
- **Hallazgo real (corregido):** si dos Trincheras con Intendente conducen a la misma muralla (R1/R2→B, R2/R3→C, R4/R5→F, R5/R6→G), el motor elegía por el jugador la Trinchera que se ignora (la primera) y rechazaba movimientos válidos por la otra vía. Ahora el movimiento admite `via`: el jugador elige la Trinchera (ventana «Intendente: ¿qué Trinchera ignora la unidad?»); sin `via` el motor usa la primera vía que cabe. Validado por el oráculo (51+ casos con vías alternativas).
- Falsos positivos del oráculo resueltos: R6→R7 es movimiento Trinchera→Trinchera permitido en el paso de Trincheras (nota de la pág. 8); el paso del Túnel se repite hasta «siguiente»; el estado «atascada» de la Torre se reinicia al empezar la siguiente Maniobra.
- **Límites sin texto (incluidos en el oráculo como cobertura, sin cambios):** una Torre atascada por Trampa sigue necesitando espacio de máquina en el destino; una Torre que llega a una muralla no cuenta para su aforo; los Merodeadores llegan aunque la unidad que entra en la Trinchera 7 caiga en una Trampa; la reposición de Merodeadores desde la bolsa.

## Vigesimotercera pasada — los 4 «casos sin texto» pasan a ser reglas exactas del motor
Decisiones tomadas leyendo literalmente el reglamento v1.3 (págs. 7-9, 13-15) y aplicando el principio de la FAQ v2.0 («los que caen en una Trampa no ocupan sitio»):
1. **Torre atascada por Trampa:** «The Siege Tower does not move during this maneuver» → si una Trampa de Torre del camino la deja quieta, **no necesita espacio de máquina (ni de unidad) en el destino** (`trapStops`).
2. **Torre en una muralla:** «moves like any other Unit» + «Units may only move to a location if there is a space available» → en una muralla (no tiene espacios de máquina) la Torre **ocupa un espacio de unidad**: `roomAt` descuenta las Torres de la muralla y el movimiento exige sitio para ella (la IA lo respeta). Límite sin texto que se mantiene: los Objetivos «muralla llena» siguen contando solo cubos.
3. **Merodeadores sin unidad que llegue:** «if the Invader moves any unit to the final Rampart, two Marauders join the attack» → llegar es requisito: si todas las unidades del movimiento mueren en una Trampa (o la Torre queda atascada), **no se unen**.
4. **Reposición:** «The Invader draws 1 Green and 1 White cube from the pouch and adds them» + preparación (1 blanco y 1 verde en el espacio) + ejemplos (pág. 14-15 los toman del espacio) → la primera vez salen del espacio de Merodeadores; **después se roban de la bolsa en el momento** (ya no se reserva por adelantado: antes el motor reponía el espacio justo después de usarlo y cambiaba las probabilidades de «NEW UNITS»). Solo entran los que caben en la Trinchera 7 y solo se roban esos.
- Oráculo 11 actualizado (espacio, bolsa, llegada, Torre/aforo) con cobertura de cada caso; oráculo 2 (O-MOVE) ajustado a la nueva regla de Merodeadores. **mutate11.sh: 27/27 detectadas.** Regresión: 3.000+ partidas, escenarios 1/4/5/6/7/8/9, oráculos 6/7/8/10/11 y mutate.sh sin fallos.

## Vigesimocuarta pasada — Oráculo 12 (Acciones del Defensor en los edificios)

Árbitro independiente (`audit/oracle12.js`, mutaciones en `audit/mutate12.sh`) del gasto de relojes en las Acciones de los edificios. El modelo usa su propia tabla de costes (Hoja de ayuda), no la del motor.

Verifica, con todas las combinaciones de acción × reparto (n = sin valor, 0, 1, 2, 4, 9) × objetivo (todas las torres, murallas, zonas, caminos, máquinas, cartas) × tipo de Trampa × unidad del Tirador:
- Coste = base + 1 por Saboteador en el edificio (reglamento, «Saboteurs in a Building»).
- Edificio cerrado, acción ya hecha este turno (salvo Entrenamientos, repetibles), reserva de relojes (los relojes de «¡Usad los muebles!» solo valen en el Taller y se gastan primero).
- Reparto: n acotado a la reserva y a lo que falta; los relojes parciales se conservan; al completar el progreso vuelve a 0 y la acción queda hecha (los Entrenamientos no).
- Objetivos válidos y límites de fichas: 1 máquina por torre y 3 fichas de Cañón/Pértiga/Ventanal, 3 de cada Caldero y solo en murallas con espacio libre, 3 Escaleras, Muralla solo con componentes, Trampa en camino sin Trampa ni Puente y con ficha del tipo elegido (colocada oculta), 1 Malfunción, máx. 3 Espías y no en Fases 1/6, Bendición/Cegadora únicas, Tirador sobre unidad presente, Mezcla solo con Orden, Entrenamientos con tope de Cuarteles y reserva, Buscar Saboteadores con Arquero y Saboteador.
- Obligación de gastar todos los relojes: «terminar» solo si no queda gasto posible.
- Contabilidad real tras aplicar: relojes, relojes de muebles, progreso, marca de hecha, fichas consumidas y efecto (Trampa oculta, Espía, Cegadora, Bendición, Malfunción, Entrenamiento, Saboteadores retirados).

Resultado: 8 semillas, ≈41 millones de respuestas comparadas (posiciones reales de partida + posiciones aleatorias sobre ellas), ≈1.000 acciones aplicadas de verdad, **0 violaciones**; mutaciones 29/29 detectadas (2 mutantes equivalentes descartados por redundancia de comprobaciones). Falsos positivos del propio oráculo corregidos durante la pasada: marca «hecha» preexistente en Entrenamientos con estado aleatorio. Sin cambios en el motor.

Observación sin cambio: si «Terminar» se pulsa con 0 relojes normales, los relojes de muebles sin gastar se pierden (son un bonus opcional de la carta, no relojes obligatorios).

## Vigesimoquinta pasada — Oráculo 13 (Fase del Invasor: Acciones 2-5, Recursos, Instrucciones y Órdenes)

Árbitro independiente (`audit/oracle13.js`, mutaciones en `audit/mutate13.sh`) de todo lo que el Invasor paga y coloca antes de las Maniobras. Los costes de las 18 cartas (madera y alternativas de unidades) se escriben en el oráculo contrastados con las imágenes impresas; la legalidad y la contabilidad salen del texto del reglamento (pp. 5-9).

Comprueba, con barridos exhaustivos de pago × unidad del Espía × objetivo × faroles sobre `prompt.validate` del motor (posiciones reales y posiciones aleatorias) y con respuestas aplicadas de verdad:
- Pago: alternativas disponibles, madera suficiente, Espía (+1 unidad de cualquier tipo, con unidad existente), Sangre mágica (Rituales sin Goblins).
- Objetivos y límites: Ballesta/Catapulta/Trabuquete (máx. 4 de bombardeo, 3/3/2 por tipo, Trinchera o Asentamiento, 2 espacios por zona), Cobertura, Torre de asedio, equipamiento (máx. 3 fichas, 2 distintas por muralla), Puente (sin Trampa; si hay Trampa oculta se avisa sin cobrar), entrenamientos (máx. 3, 2 distintos por Trinchera), Saboteador (máx. 3, no Hospital), Artillero, Formador (Trols en la bolsa y sitio en el Asentamiento).
- Rituales: 1 objetivo + hasta 2 faroles en espacios distintos y válidos, colocados boca abajo.
- Contabilidad tras aplicar: unidades y madera pagadas, madera gastada, máquinas creadas con su mazo de 2 aciertos + 4 fallos, fichas colocadas en el objetivo, Saboteador, Artillero.
- Recursos (madera = fuerza de la unidad con tope de la reserva), Instrucciones (14 unidades, 5 de madera, intercambios legales y orden ascendente de fases; las cartas de Fase 1 y 6 no se cambian) y Órdenes (fichas disponibles, invasores presentes, Furia/Detonación/Llamada con su tipo de unidad, una sola Orden abierta).

Resultado: 8 semillas, ≈25 millones de respuestas comparadas, ≈5.000 aplicadas, **0 violaciones**; mutaciones 41/41 detectadas (1 mutante equivalente descartado). Sin cambios en el motor.

Hallazgo sobre la IA (no del motor): la IA nunca cambia las cartas de Fase 4-5 (Entrenamientos y Rituales) en las Instrucciones, de modo que en el autojuego esas cartas no se jugaban; el oráculo fuerza los intercambios para cubrirlas. Es una limitación del autoaprendizaje de la IA, no una regla mal aplicada.

## Vigesimosexta pasada — Oráculo 14 (rigor de tipos de TODAS las respuestas)

Árbitro independiente (`audit/oracle14.js`, mutaciones en `audit/mutate14.sh`). Parte de cada respuesta legal de cada prompt de la partida (≈12.000 prompts de 3 semillas, más Hospital sintético) y altera hoja a hoja cada valor (números → −1, 0,5, 1,5, NaN, ∞, 1e9, «1», null, true, [], {}; textos → número, [], {}, «», null, true; claves de unidad desconocidas). Si el validador acepta la alteración, la aplica de verdad sobre una réplica exacta de la partida y comprueba: sin NaN/fracciones en el estado, invariantes de `checkState`, sin excepciones, y que ninguna cantidad acepte un tipo cambiado. Si la rechaza, comprueba que el rechazo no deja rastro en el estado. ≈300.000 alteraciones comparadas.

Hallazgos reales (corregidos en `Game.respond`, solo alcanzables con una entrada manipulada —modo en línea o consola—, no desde la interfaz):
1. `n: {}` en una inversión del Defensor dejaba `G.hg = NaN` y `progress = NaN`.
2. `units.G: {}` en una Maniobra dejaba `areas.EF.u.G = NaN`.
3. `detonate n: "1"` (texto) dejaba 87.112.151 Orcos en una muralla (concatenación en vez de suma).
4. Claves de unidad desconocidas (`units.ZZ`) y valores nulos/texto en cantidades se aceptaban.
Corrección: el filtro de entrada rechaza ahora, antes de validar, objetos como cantidad, `n`/`pay` que no sean números ≥ 0, y `units` con claves desconocidas o valores que no sean enteros ≥ 0.

Resultado tras la corrección: 0 violaciones; mutaciones 5/5 detectadas (2 equivalentes descartadas: los validadores ya rechazaban negativos). Regresión completa: run.js 1200 partidas con alteraciones (0 violaciones distintas), escenarios 1-9, oráculos 6, 8, 10, 11, 12 y 13: sin fallos.

## Vigesimoséptima pasada — Oráculo 15 (cobertura de uso del autojuego)

**Qué verifica.** `oracle15.js` corre N partidas IA vs IA y cuenta qué mecánicas se ejercen de verdad (cartas, acciones del Defensor, órdenes heroicas, planes, objetivos, rituales, maniobras, recursos, trampas…). Falla si una mecánica esperada no se usa nunca y no está en la lista de límites documentados. `mutate15.sh`: 3/3 mutaciones de la IA detectadas (cambio de cartas solo de la misma Fase, nunca cambiar cartas, nunca poner Trampas).

**Hallazgos reales**
1. **La IA nunca tomaba cartas de Fase 4/5.** Su Briefing solo cambiaba cartas de la misma Fase, aunque el reglamento (p.5) permite cambiar cualquier carta salvo Fases 1 y 6. Resultado: Instructor, Artillero e Intendente (Fase 4) y los Rituales (Fase 5) no se jugaban en autojuego, así que sus reglas apenas se auditaban. Corregido en `ai.js`; IA reentrenada (`train.js 14 40`). Ahora se juegan Instructor (~950 usos/300 partidas) y Artillero (~1000). Victorias del Invasor en IA vs IA ≈ 0,83 (antes 0,845).
2. **Regla de acción ya pagada (motor).** Si se retira un Saboteador con relojes ya puestos, la acción queda pagada. Antes el jugador debía gastar un reloj más; ahora se completa sin coste (validador, aplicación y botón «Completar» de la interfaz).
3. **Regresión propia detectada por los escenarios (R-VOLLEY).** El filtro de entradas del motor (pasada 26) rechazaba una descarga cuyo id de lado coincidía con una clave de unidad (`G`). Corregido; escenarios 29/29.

**Modelos del oráculo actualizados**: Brujos devotos (línea de 17 cartas), Sangre mágica (relojes nominales), cambio de estado de objetivos por rituales, conteo único de la máquina de asedio, acción pagada (R-DCOST y oráculo 12 con 2 mutantes nuevos).

**Límites documentados dentro del oráculo 15** (la IA aprendida no los ejerce aún; las reglas sí están verificadas por los oráculos 10–13 con estados forzados): cartas Trebuchet, Torre de asedio, Zapa, Veneno, Intendente, Maestro de trincheras, Saboteador, Piedras de sangre, Posesión, Demonio, Espectro, Vendaval; acción Buscar saboteadores; órdenes heroicas h2/h3; recursos de Troll; veneno. Cualquier otra mecánica sin uso hace fallar el oráculo.

**Regresión**: run.js 1200 (sem. 7717) y 1000 (sem. 9191) con fuzz 0,05: 0 violaciones; escenarios 1,4–9 sin fallos; oráculos 7, 8, 10–14 sin fallos.

## Vigesimoctava pasada — Oráculo 16 (final de turno, Relojes del turno y fin de partida)

**Qué verifica.** `oracle16.js` envuelve el generador REAL `endTurn` y toma una foto de G a la entrada y a la salida. Antes de entrar desordena el estado (Hospital con 0-9 unidades, Hospital cerrado, Sangre y sudor, ¡Lanzad las flechas!, cierres de edificio anunciados, Madera gastada, acciones completadas/incompletas con relojes, héroes y Órdenes usadas, fichas caducables, máquinas paradas) para forzar todos los casos. El modelo esperado está escrito a mano desde «END OF THE TURN» y «The Hospital» (axioma de marco: nada más cambia): Hospital (≤2 vuelven todas; con más, el Defensor elige 2 y el resto va al Suministro; cerrado: salen del juego), caducidad de Rituales/Resplandor/Bendición, retirada del héroe, veto de Arqueros, cierre de edificios, relojes (sólo se quitan los de acciones completadas; los de incompletas permanecen), Madera de las cartas vuelve a la reserva, héroes/Órdenes/máquinas, ronda +1. Además comprueba los Relojes del primer turno del Defensor (4+2 = 6 en el Turno 1; 2 después; menos 1 por cada Reasignaciones) y el fin de partida (gana el Defensor sólo al terminar el 7º turno y sin brecha; gana el Invasor sólo con brecha y en turnos ≤7; nunca hay un prompt con ganador).

**Resultado.** 4 semillas × 250 partidas (≈11 000 comprobaciones de fin de turno con estados desordenados): 0 violaciones. `mutate16.sh`: 21/21 mutaciones detectadas (Hospital, caducidades, relojes, Madera, héroes, máquinas, 6/4 relojes iniciales, 6 u 8 turnos). Dos fallos eran del propio oráculo (JSON elimina `undefined`; `dgone` no existe hasta que hace falta) y se corrigieron; un primer mutante «máquinas» no se detectaba porque el patrón apuntaba a la Maniobra, no al fin de turno.

**Sin cambios en el motor** en esta pasada: el final de turno coincide con el reglamento (Reasignaciones, Taller de Muebles y Sangre y sudor incluidos). Punto sin texto que se deja explícito: los relojes del Taller (`hgW`, «Muebles») no caducan al terminar el turno; el reglamento no dice lo contrario y el oráculo los trata como inalterados.

## Vigesimonovena pasada — Oráculo 17 (mutación automática del motor) y escenarios 10

**Qué es.** `oracle17.js` genera mutantes del código de reglas de `engine.js` (un cambio mínimo: `<`↔`<=`, `>`↔`>=`, `===`↔`!==`, `&&`↔`||`, ±1 en cifras, `Math.min`↔`Math.max`, quitar una negación; nunca en textos ni comentarios) y ejecuta contra cada uno toda la batería (escenarios 1, 4-10, oráculos 7-16 y autojuego auditado). Un mutante que sobrevive es una regla que nadie vigila. `TRIAGE=1` compara además la firma del autojuego (estado/registro) para separar «cambia el juego» de «sin efecto»; `SURV=archivo.json` reejecuta sólo los supervivientes tras añadir pruebas.

**Resultado.** Ronda 1 (semilla 7, 160 mutantes): 125 detectados (78,1 %), 35 supervivientes. Ronda 2 (semilla 11, 110 mutantes): 92 detectados (83,6 %), 18 supervivientes. Triaje: los supervivientes que cambiaban el juego eran huecos reales de verificación (no fallos del motor). Se cerraron con `scenarios10.js` (≈45 comprobaciones nuevas), incluidas en la batería del oráculo 17:
- azar (rango del generador) y unidades iniciales de los Asentamientos (se añadió el oráculo 7 a la batería);
- «sin relojes no hay turno del Defensor» (salvo Maniobra con Planes), Plan «Disparad todo» (4 disparos y descarte de Cañones tras el Asalto), Espectro (capacidad 10, elección y validación del Asentamiento), validadores del Hospital, Negociaciones, Plan fuera de la mano, completar acciones tras retirar Saboteadores (objetivo, trampa, unidad, ni «Buscar saboteadores» ni la ya hecha);
- aplicación de movimientos e intercambios de héroes, Vendaval oculto (unidades y héroes), terminar con relojes sobrantes, Madera de los Rituales con Sangre mágica y Espía, Asalto planificado (pendiente/terminado/sin destinos), Detonación Orca (rechaza 0 y exceso), Llamada de los Trols (sitio libre), La esperanza de Farlorn (sin sacrificar de más), Agaria, carta de máquina mostrada, aviso «incluye azar» del deshacer, Fuerza invasora 1/2/3.
Tras las pruebas nuevas, los supervivientes quedan clasificados en `oracle17_equivalentes.json` (24 entradas): texto del registro, valores sobrescritos, código muerto, comprobaciones redundantes, etiquetas de orden; y 2 **límites** explícitos (sin prueba dirigida): validador de la torre elegida tras Catapulta con varias torres, y rechazo de ceros en la selección de bajas (más estricto que el texto, sin consecuencias). Reejecución de los supervivientes de la ronda 1: 0 sin clasificar.

**Motor.** Sin cambios: ningún mutante reveló un fallo del motor; todos los huecos eran de verificación. Regresión: autojuego (300 partidas), oráculos 7 y 16 y escenarios 10, sin violaciones.

## Trigésima pasada — Oráculo 18 (mecánicas forzadas)

Motivo: la IA aprendida nunca juega algunas cartas (Trabuquete, Torre de asedio, Zapa, Veneno, Intendente, Maestro de trincheras…) porque las descarta en la Reunión; el autojuego normal no las audita.

- `oracle18.js`: (a) cobertura forzada (`BASEW=1 FORCED=1 oracle15.js`: pesos base + decisiones legales aleatorias) — deben jugarse TODAS las mecánicas (90-91), sin lista de límites; (b) autojuego auditado en régimen forzado (`BRIEF=1 FORCE=0.6 FORCED=0.3 run.js`) con los oráculos 2-6: 0 violaciones en 3 semillas × 300 partidas.
- `run.js`: nuevo modo `BRIEF` (cambios de Reunión legales aleatorios, incluidos entre fases).
- Hallazgo: falso positivo del oráculo 4 (Demonio en la Garita con «Buscar saboteadores»: el Demonio se resuelve tras las finalizaciones liberadas, pendientes de `sabComplete`). Corregido en el oráculo; el motor era correcto.
- Mutación (oracle17 con `GREP` sobre líneas de cartas/rituales, batería con autojuego forzado): 45 mutantes, 43 detectados; 2 supervivientes equivalentes (rama idéntica en Trabuquete; `&&`/`||` con `revealRitual` ya falso) añadidos a `oracle17_equivalentes.json`.
- Motor sin cambios en esta pasada.

## Trigésimo primera pasada — Oráculo 19 (contrato validar/responder, propiedades metamórficas)

Independiente de las reglas del juego: vigila el contrato del motor con cualquier cliente (UI, IA, red). `oracle19.js` aplica a cada prompt la respuesta legal de la IA y 4 mutaciones por prompt (cifras ±1/0/0.5, ids cambiados, claves quitadas/añadidas, listas invertidas…) y comprueba: P1 `validate` no modifica estado ni respuesta; P2 una respuesta rechazada no cambia estado, prompt, registro de partida ni registro de repetición; P3 coherencia validate↔respond; P4 sin aliasing (el motor no conserva ni guarda referencias a la respuesta del llamador); P5 determinismo de la repetición; P6 ninguna excepción (ni siquiera interna del generador).
- 300 partidas, 72 049 prompts, 662 554 comprobaciones: 0 violaciones tras la corrección.
- **Hallazgo real (endurecimiento del motor):** `Game.respond` pasaba la MISMA referencia del objeto de respuesta al generador, que la conserva entre prompts (p. ej. Cañón: lee `r.target` después de pedir la baja) y la guardaba en el registro de repeticiones. Si el cliente reutilizaba o modificaba su objeto después de responder, la partida lanzaba una excepción interna (`killInvAt`) o la repetición divergía. Ahora `respond` trabaja con una copia propia y guarda otra copia en el registro.
- `mutate19.sh`: 3/3 mutantes detectados (sin copia de respuesta, rechazadas guardadas como válidas, validador que modifica el estado).
- Regresión: run.js 400 partidas, oráculos 8 y 14, escenarios 1, 4, 5 y 10: 0 fallos.

## Trigésimo segunda pasada — Oráculo 20 (bot de interfaz: partidas completas como humano)

Los oráculos 1-19 hablan con el motor directamente; ninguno comprobaba que una persona pueda TERMINAR una partida con lo que la interfaz le ofrece. `oracle20.js` (Playwright + Chromium, móvil 430×900) arranca la aplicación real y juega partidas completas como humano (Invasor y Defensor) usando solo botones `[data-act]` activos y casillas `[data-z]` (el bot prefiere los botones de confirmar con ~45 % y elige el resto al azar, hasta 330 acciones por prompt); la IA lleva al rival.
Verifica: (1) ningún error de JavaScript ni excepción; (2) sin callejones: en cada prompt humano alguna secuencia de controles visibles produce una respuesta aceptada; (3) la interfaz nunca envía «Respuesta no válida.» (entrada malformada) y todo rechazo del motor llega al jugador como mensaje legible; (4) el registro de respuestas crece exactamente 1 por respuesta aceptada; (5) la partida llega al final.
- Resultado: 24 partidas (I y D), ≈1 900 respuestas construidas por la interfaz, ≈6 000 clics, 17 tipos de prompt atendidos (briefing, card, maneuverMove, defTurn, volley, pick, planWindow, cannonTarget, chooseTower…): 0 violaciones, 0 errores JS. Rechazos observados (todos legítimos y legibles): «No tienes relojes suficientes.», «Elige exactamente 1.», «Elige el tipo de trampa.», «No hay sitio en la muralla.».
- Un callejón aparente en una partida de Defensor (flujo «ddest» con solo «Cancelar») no se reprodujo en 18 partidas más: era límite del bot (80 acciones); se subió a 330.
- `mutate20.sh`: 4/4 mutantes de la interfaz detectados (botón que no hace nada, botón que lanza excepción, botón que envía respuesta malformada, «Maniobra siguiente» inerte).
- Limitación documentada: el bot no ejercita los gestos táctiles (pellizco/arrastre; `onZone` se invoca directamente) ni el modo en línea/RTC, que tienen sus propias pruebas en /uitests.
- Se necesita `cd out && python3 -m http.server 8765` y `node oracle20.js [partidas] [semilla]` desde /uitests (Playwright).

## Trigésimo tercera pasada — Oráculo 21 (escalera de fuerza y sanidad del aprendizaje de la IA)

Verifica estadísticamente lo que prometen los niveles Fácil/Medio/Difícil y el autoaprendizaje (la regla del proyecto: las decisiones opcionales de la IA salen del aprendizaje), sin depender de las reglas del juego. `oracle21.js` [partidas por celda] [semilla]:
- S1 sanidad de los 436 pesos (finitos, claves ⊆ BASE, positivos siguen positivos, sin desvíos >50× de BASE) y contraste de los niveles con el fuente real de `web/learn.js` (ruido y pesos de arranque).
- S2 escalera por bando frente al mismo rival (Difícil, sin ruido), 500 partidas por celda: Invasor Fácil 48,4 % < Medio 67,4 % < Difícil 78,8 % (z 6,08 y 4,06); Defensor 2,4 % < 7,0 % < 21,2 % (z 3,44 y 6,45). Con 100 partidas el escalón Medio-Fácil no alcanzaba z=2 (potencia insuficiente, no fallo): el oráculo se ejecuta con ≥300.
- S3 pesos aprendidos vs base (sin ruido), contra la tasa base-base de cada bando: Invasor 97,4 % vs 81,8 % (z 8,08); Defensor 38,2 % vs 18,2 % (z 7,03): el aprendizaje mejora de verdad en ambos bandos.
- S4 con el ruido de cada nivel: 0 rechazos del motor y todas las partidas terminan. S5 misma semilla + pesos + ruido ⇒ partida idéntica (reproducible).
- `mutate21.sh`: 3/3 mutantes de la IA detectados (ruido sin efecto, IA que ignora los pesos aprendidos, `setWeights` que pierde los pesos).
- Límite documentado: el Defensor gana pocas partidas contra Difícil (≈21 %); la escalera de ese bando se mide con victorias bajas y necesita ≥300 partidas por celda. No es un fallo de reglas (el equilibrio del juego favorece al Invasor en autojuego).
- Motor sin cambios en esta pasada.

## Trigésimo cuarta pasada — Oráculo 22 (trazabilidad reglamento ↔ pruebas: ¿qué frases siguen sin vigilar?)

Método distinto a todos los anteriores: no ejecuta partidas, **lee el reglamento v1.3 (`reglamento_v1_3.txt`) y las pruebas** y cruza ambos. `oracle22.py`: (1) divide el reglamento en 517 frases con su página; (2) extrae de cada una sus conceptos (glosario bilingüe EN→términos EN/ES/ids del motor, ≈90 conceptos) y sus cifras; (3) busca en ventanas de ±8 líneas alrededor de las aserciones de las 45 pruebas (oracle*.js, scenarios*.js, audit.js, run.js, mutate*.sh, oracle20.js) las que mencionan todos los conceptos fuertes, las cifras y palabras raras de la frase; (4) CITADA si una prueba reproduce ≥6 palabras seguidas del reglamento; (5) lo que el método automático no ata queda PARCIAL/SIN VIGILAR hasta que `oracle22_registro.json` lo resuelve con una prueba concreta (archivo + patrón que se comprueba en cada ejecución; si desaparece la prueba, el oráculo falla), o lo declara CONTEXTO (sin efecto en reglas).
- Resultado final: CITADA 48 · VIGILADA 175 · REGISTRO-PRUEBA 246 · REGISTRO-EJEMPLO 7 · CONTEXTO 41 · SIN RESOLVER 0 (de 517 frases).
- **Primera pasada (solo automático, ya con criterios estrictos):** 215 frases sin atar con certeza (212 PARCIAL + 3 SIN VIGILAR) y 60 sin concepto. Entre ellas aparecieron huecos reales de vigilancia: **los 9 ejemplos impresos de Asalto y Furia de Goblins (págs. 13-14), las cifras literales de la caja y del Asentamiento/Trinchera, y el orden ascendente por Fase de las cartas** no estaban reproducidos en ninguna prueba como tales (los vigilaba solo el modelo propio de los oráculos 9/10).
- **Pruebas nuevas (`scenarios11.js`, 20 comprobaciones, todas correctas, sin cambios en el motor):** S11-EX13a-d y S11-EX14a-e = los 9 ejemplos del libro montados tal cual y resueltos por el Asalto real del motor (ventaja 1, Orcos que no pierden, brecha 7, Oficial/Héroe no absorbe bajas, Veterano frente a 2 Arqueros, Soldado superviviente, 2 Goblins contra 4 piezas, Furia con el Goblin retirado ANTES y DESPUÉS de las bajas); S11-DAT-* = 10 cifras literales (7 turnos, 23 cartas, fuerzas, 10/7 plazas, 3 fichas por tipo, 5+5+5+5 cartas de fase, inicio 5 Madera/Garita/6 relojes, caja 60/100/40, Órdenes, Héroes); S11-ORD = reordenar cartas de la misma Fase sí, Fases descendentes no.
- `mutate22.sh`: 4/4 mutantes detectados (borrar la prueba de los ejemplos, quitar R-TOWER de audit.js, añadir una frase nueva al reglamento sin prueba, corromper el registro). Se corrigió una autorreferencia (el oráculo contaba su propio script de mutación como «prueba» que citaba la frase).
- LÍMITES documentados (se imprimen en cada ejecución): CITADA/VIGILADA son coincidencias léxicas, no demuestran que la aserción sea la correcta; REGISTRO-* (253 frases) ata por tema, no frase a frase (el fino está en los oráculos 9-13, que verifican el modelo exhaustivamente); las FAQ no forman parte del texto analizado (se auditan por su efecto en los oráculos 8-16); no se analizan las imágenes de las cartas.
- Uso: `python3 oracle22.py [--list SIN\ VIGILAR,PARCIAL] [--json salida.json]`; `./mutate22.sh`; `node scenarios11.js`.

## Trigésimo quinta pasada — auditoría frase a frase, págs. 1-15 (`scenarios12.js`, `mutate12.sh`)
Petición: «auditoría frase a frase de la digitalización de las reglas versus las reglas… 100% exacto… todas las secciones». Se recorrió el reglamento v1.3 página a página y cada frase con efecto de juego se contrastó con el motor REAL mediante una comprobación con ID `S12-p<página>-<n>` que cita la frase en inglés.
- **Cobertura por página** (276 comprobaciones, todas correctas): p.2 componentes (16) · p.3 tablero y límites de Trincheras/Asentamientos, trampas, torres (13) · p.4 preparación (20) · p.5 solo gráfico · p.6 objetivo, orden de acciones, pago con Suministro, relojes por unidad, cambio de cartas, Recursos, Objetivos (≈30) · p.7 máquinas, equipo, entrenamiento, Espía, Veneno, Estandarte, Escalera (≈25) · p.8 Rituales (fichas 1+2, Objetivo/Farol, retirada al fin de turno) y Maniobras (5/7 por Trinchera, 10/14 nuevas, orden Zapa→Trincheras→Asentamientos→Suministro, Merodeadores, al menos una Maniobra, una vez cada una, relojes 3/5/8 juntos al final) · p.9 Órdenes (abierta/secretas, Furia, Detonación, Llamada, Farol) · p.10-11 Defensor (movimiento, intercambio, Héroes, Torres solo Arqueros, edificios prohibidos, acciones una vez por turno, relojes acumulados, Saboteador +1, Órdenes Heroicas, Hospital) · p.12-13 Asalto (Cañones, máquinas, Descarga, Calderos, Lanzas, Órdenes, **fuerza/ventaja/brecha contra un cálculo independiente sobre 395 configuraciones al azar**, Regla de Oro, Hospital, fin de turno) · p.14-15 ejemplos (Veterano vs Arqueros, Soldados, muralla sin defensores, Furia antes/después, Maniobra Mayor+Menor).
- **Desviaciones reales del motor encontradas: 0.** Todos los fallos durante la redacción fueron errores de las pruebas (p. ej. el mazo de impactos se rebaraja tras los Cañones; el validador de una pregunta cerrada tras responderla; muros con menos espacios que el reparto de prueba) y se corrigieron en la prueba, no en el motor.
- **Oráculo 8** (falso positivo corregido en el oráculo): marcaba como «información oculta» la lectura de `G.rituals[].target` cuando la ficha ya estaba revelada (pública; `moveCost` la lee para el coste del Vendaval). Ahora se exime lo ya revelado, igual que las Órdenes boca arriba; `mutate8.sh` sigue detectando todo.
- **Prueba de mutación** (`mutate12.sh`): 15/15 mutantes del motor detectados (brecha con `>=`, relojes de ronda, Maniobra Menor 6, relojes 2, Escalera +2, Lanza al más fuerte, Merodeadores, Hospital >3, 5 bombardeos, Veneno con 2 Arqueros, Orco 3, Furia sin muerte, Espía en Fase 1, Recursos Orco 3, Héroe del Patio). Los 2 primeros supervivientes (Hospital con 3 unidades, Veneno con un solo Arquero, Maniobra por el flujo real, Héroe del Patio a Torres) condujeron a pruebas nuevas S12-p13-14, S12-p7-21, S12-p8-17, S12-p11-35.
- **Oráculo 22** tras añadir `scenarios12.js`: frases CITADAS por pruebas pasan de 48 a 171; sin vigilar 0; `mutate22.sh` 4/4.
- **Regresión**: run.js 200 partidas 0 violaciones; oráculos 7, 8, 14, 16, 19 y scenarios 4-11 sin fallos.
- **Lo que este recorrido NO puede verificar por texto** (se mantiene dentro del oráculo, no como nota): qué Héroe ocupa qué muralla y la numeración de Trincheras/Murallas en los gráficos de ejemplo (imagen); si dos Torres son «conectadas» entre sí (el tablero solo las une por murallas); Vendaval cuando ambas murallas del movimiento son Objetivo (el motor cobra +1 por cada una); el reparto de bajas cuando hay varias combinaciones óptimas (lo elige el rival: Regla de Oro); capacidad de Cuartel 3/2/2 y Garita 1 (cifras del tablero). Los puntos interpretativos ya declarados (Espectro, Demonio, «muralla llena» de objetivos, orden de destrucción madera/piedra, Intendente, Taller) no cambian.
- Uso: `node scenarios12.js`; `./mutate12.sh`.

## Trigésima sexta pasada — verificación automática y continuada (oráculos 23-25, modelo independiente, dudas, prueba visual)

Resultado: **0 desviaciones reales del motor** (src/engine.js sin cambios). Un único cambio de interfaz: `#main` usa `minmax(0,1fr)` (evita que un mapa ancho empuje el panel lateral; medido sin fallo previo, preventivo).

1. **Índice frase a frase (oracle23.py, indice_frases.json):** 522 frases extraídas por huella; 481 normativas: PROPIA 121+ (comprobación propia que cita la frase), AMPLIA ~360 (solo pruebas amplias), NO-NORMATIVA 41, HUECO 0. Cada prueba citada existe y pasa; re-extracción y comparación por huella; 7 corrupciones del índice detectadas. LÍMITE declarado dentro del oráculo: ~75 % de las frases solo dependen de pruebas amplias; sin PDF en el entorno no se verificó la extracción contra el PDF.
2. **Modelo independiente (modelo_combate.js, oracle24.js, mutate24.sh):** escrito solo desde el texto; 3000 estados aleatorios, 357 decisiones de bajas, 0 diferencias; 12/12 mutantes del motor detectados. LÍMITE: no cubre Llamada de los Trols, Resplandor, Planes, Espectros, objetivos, descargas ni máquinas.
3. **Partidas reales:** no se aportó ningún registro; no se reprodujo ni inventó ninguno. oracle25.js reproducirá cualquier JSON en `audit/registros_reales/` cuando exista.
4. **Dudas de interpretación (dudas_interpretacion.json, scenarios13.js, oracle25.js, mutate25.sh):** 13 dudas con frase, lectura del motor, alternativa, prueba y pregunta concreta para una persona; scenarios13 12/12; oracle25 verifica que la frase existe en el libro, que las pruebas existen y pasan, y detecta 5 corrupciones; mutate25 3/3.
5. **Prueba visual (visual25.js, visual25_resultado.json):** Chromium emulado 390×844 y 844×390, 2D y 3D baja, ~13 tipos de pantalla de una partida: 0 desbordes de ventana/texto, 0 errores de consola (el cajón lateral de móvil apaisado se mide abierto y cerrado). NO medido: dispositivo real, gestos táctiles reales, rendimiento. Sin dados en Stronghold. La interfaz NO tiene ventanas arrastrables (las superposiciones ocupan la pantalla): declarado como límite.
6. GitHub: `/home/claude/stronghold` no es un repositorio git y antes se pidió no subir; no se ha subido nada.

## Trigésima séptima pasada — 100 % de las frases normativas con comprobación propia; dudas releídas contra el texto

Resultado: **0 desviaciones reales del motor** (src/engine.js sin cambios).

- **Índice (oracle23.py)**: de 522 frases, 41 no normativas y 22 descriptivas (con motivo escrito en `cobertura_frases.json`); de las **459 normativas, 459 (100 %) tienen comprobación propia**: **148 citan la frase literalmente** (scenarios12/13/14, `Q('pX-N','fragmento',…)` verifica además que el fragmento está en la frase) y **311 están asignadas a mano** a la prueba que cubre la regla (nota por frase). 0 dependen solo de pruebas amplias; 0 huecos. Límite declarado en el oráculo (L2, L2b): una asignación no garantiza que la prueba mire cada detalle de la frase, y la clasificación «descriptiva» es juicio del auditor.
- **scenarios14.js (25 pruebas nuevas, todas reales)**: inicio y etapas del Asalto, piezas liberadas, edificios, Trabuquete, Torre de asedio, Artillero, repetición de Rituales, información oculta del Objetivo, Piedras de sangre, Posesión, Llamada de los Trols (+Trampa), coste de Órdenes secretas/abierta, Patio ilimitado, parte negativa de los Planes, reshuffle del mazo de impactos tras Cañones y Picas, Oficial vs Guerrero. `mutate26.sh`: 8/8 mutantes detectados.
- **Dudas (oracle25.js)**: releídas contra el texto: 6 RESUELTAS POR EL TEXTO, 1 SIN EFECTO EN EL JUEGO (madera/piedra), 3 DEPENDEN DEL TABLERO (Torre↔Torre, héroes iniciales, capacidades del Cuartel/Garita) y 3 siguen ABIERTAS por silencio del libro (origen del cubo del Espectro, qué Merodeador entra si solo cabe uno, Ballesta sin defensores). Esas 6 necesitan al diseñador o al tablero físico.
