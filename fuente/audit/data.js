// ===== Board geometry (coordinates in full-resolution board pixels 4126x2800) =====
// Espacios de muralla tomados del tablero oficial de la 2ª edición (imagen del mod de TTS registrada sobre este marco):
// casillas de Invasor y Defensor, espacios de Muro y Caldero, Escalera y espacio de Héroe (uno por muralla).
const BOARD_W = 4126, BOARD_H = 2800;

const WALLS = {
  A: { side:'W', inv:[[729,2483],[738,2537],[740,2597],[753,2654],[762,2708]], def:[[942,2503],[956,2577],[980,2648]], setup:['M','S','S'],
       comp:[[847,2508],[882,2688]], equip:[[629,2506],[625,2625]], cauldrons:[[862,2594]], hero:[1029,2552], ladder:[940,2410], ramparts:['R1'], towers:['T1'], adj:['B'] },
  B: { side:'W', inv:[[697,1963],[702,2024],[710,2081],[718,2135]], def:[[860,1929],[874,1999],[884,2069]], setup:['M','M','S'],
       comp:[[784,1957],[802,2087]], equip:[[585,1975],[594,2085]], cauldrons:[], hero:[952,1985], ladder:[892,2141], ramparts:['R1','R2'], towers:['T1','T2'], adj:['A','C'] },
  C: { side:'W', inv:[[923,1304],[891,1346],[857,1398],[835,1448],[804,1495],[781,1542],[751,1593]], def:[[1021,1460],[989,1518],[961,1577]], setup:['M','M','S'],
       comp:[[989,1362],[879,1572]], equip:[[744,1337],[694,1444]], cauldrons:[[944,1441],[921,1493]], hero:[1068,1560], ladder:[1063,1392], ramparts:['R2','R3'], towers:['T2','T3'], adj:['B','D'] },
  D: { side:'W', inv:[[1249,1039],[1298,1027],[1345,1018],[1395,1012],[1449,1005]], def:[[1318,1191],[1385,1182],[1455,1178]], setup:['S','S','M'],
       comp:[[1284,1123],[1465,1096]], equip:[[1175,912],[1300,906]], cauldrons:[[1377,1106]], hero:[1398,1260], ladder:[1518,1163], ramparts:['R3'], towers:['T3'], adj:['C'] },
  E: { side:'E', inv:[[2219,949],[2279,952],[2333,952],[2391,955],[2444,966]], def:[[2229,1124],[2300,1117],[2368,1134]], setup:['S','S','M'],
       comp:[[2221,1045],[2398,1054]], equip:[[2347,853],[2463,853]], cauldrons:[[2311,1045]], hero:[2291,1212], ladder:[2162,1121], ramparts:['R4'], towers:['T6'], adj:['F'] },
  F: { side:'E', inv:[[2742,1050],[2793,1068],[2847,1086]], def:[[2690,1196],[2757,1220]], setup:['S','M'],
       comp:[[2695,1118],[2804,1160]], equip:[[2781,944],[2887,975]], cauldrons:[], hero:[2691,1283], ladder:[2615,1166], ramparts:['R4','R5'], towers:['T6','T7'], adj:['E','G'] },
  G: { side:'E', inv:[[3142,1299],[3175,1354],[3198,1399],[3217,1452],[3247,1501]], def:[[3001,1418],[3034,1480],[3063,1544]], setup:['S','M','M'],
       comp:[[3072,1364],[3150,1522]], equip:[[3306,1362],[3356,1475]], cauldrons:[[3114,1442]], hero:[2950,1524], ladder:[3097,1613], ramparts:['R5','R6'], towers:['T7','T8'], adj:['F','H'] },
  H: { side:'E', inv:[[3319,1896],[3318,1956],[3317,2010],[3315,2067],[3304,2122]], def:[[3136,1954],[3136,2032]], setup:['S','M'],
       comp:[[3218,1880],[3215,2126]], equip:[[3425,1956],[3425,2068]], cauldrons:[[3215,1964],[3215,2022]], hero:[3058,1996], ladder:[3130,1874], ramparts:['R7'], towers:['T8','T9'], adj:['G','I'] },
  I: { side:'E', inv:[[3273,2474],[3273,2534],[3268,2590],[3258,2648],[3253,2701]], def:[[3107,2497],[3096,2572],[3087,2643]], setup:['S','S','M'],
       comp:[[3182,2501],[3162,2677]], equip:[[3385,2550],[3377,2669]], cauldrons:[[3174,2588]], hero:[3004,2554], ladder:[3107,2414], ramparts:['R7'], towers:['T9'], adj:['H'] },
};
const WALL_POLYS = {"A": [[537, 2444], [542, 2798], [992, 2795], [1117, 2473], [1002, 2384]], "B": [[376, 2199], [1001, 2181], [1038, 1996], [907, 1854], [549, 1866], [362, 1978]], "C": [[717, 1184], [582, 1414], [612, 1631], [1030, 1726], [1129, 1583], [1092, 1263], [887, 1134]], "D": [[1134, 820], [1081, 937], [1227, 1250], [1424, 1331], [1555, 1309], [1502, 766]], "E": [[2144, 738], [2142, 1295], [2250, 1269], [2327, 1197], [2443, 1186], [2590, 815], [2432, 733]], "F": [[2637, 1360], [2817, 1328], [2994, 1073], [2990, 912], [2724, 823], [2591, 1218]], "G": [[3075, 1265], [2834, 1400], [2940, 1686], [3448, 1561], [3476, 1457], [3347, 1158], [3226, 1116]], "H": [[3211, 1778], [2985, 1912], [3001, 2089], [3148, 2207], [3409, 2205], [3519, 2151], [3530, 1897], [3417, 1829]], "I": [[3009, 2360], [2946, 2496], [3060, 2774], [3368, 2776], [3506, 2732], [3520, 2561], [3401, 2425]]};
const WALL_IDS = Object.keys(WALLS);
// Casillas de unidades impresas en Asentamientos (10) y Trincheras (7) del tablero de la 2ª edición
const AREA_SLOTS = {"WF":[[496,466],[560,486],[515,508],[542,556],[385,584],[313,600],[543,618],[437,624],[360,632],[495,651]],"EF":[[3554,417],[3620,429],[3573,474],[3629,493],[3605,540],[3660,550],[3773,574],[3710,586],[3661,615],[3753,618]],"R1":[[270,2243],[237,2290],[290,2293],[317,2347],[320,2403],[323,2460],[323,2537]],"R2":[[442,1345],[477,1381],[426,1386],[406,1427],[458,1434],[424,1475],[396,1520]],"R3":[[888,664],[1063,686],[839,694],[1013,711],[899,718],[957,726],[923,768]],"R4":[[2567,327],[2523,367],[2470,407],[2527,423],[2480,463],[2520,490],[2463,523]],"R5":[[3307,733],[3380,717],[3427,743],[3353,767],[3287,780],[3260,840],[3290,887]],"R6":[[3830,1549],[3790,1565],[3831,1604],[3791,1624],[3832,1666],[3800,1700],[3812,1748]],"R7":[[3745,2112],[3700,2132],[3751,2157],[3660,2177],[3706,2191],[3751,2217],[3694,2242]]};

// Casillas del contador de rondas impresas en el tablero de la 2ª edición
const ROUND_TRACK = [[1557,179],[1679,283],[1713,399],[1794,514],[1904,618],[1904,751],[1893,896]];

// 7 Torres (tablero 2ª ed.: las dos torres de la puerta no tienen espacios). Alcance de los Cañones según la FAQ v2.0.
const TOWERS = {
  T1:{ pos:[735,2318], walls:['A','B'], opp:['R1'], adj:['R1','R2'], side:'W' },
  T2:{ pos:[720,1790], walls:['B','C'], opp:['R2'], adj:['R1','R2','R3'], side:'W' },
  T3:{ pos:[1062,1112], walls:['C','D'], opp:['R3'], adj:['R2','R3'], side:'W' },
  T6:{ pos:[2605,1005], walls:['E','F'], opp:['R4'], adj:['R4','R5'], side:'E' },
  T7:{ pos:[3037,1156], walls:['F','G'], opp:['R5'], adj:['R4','R5','R6'], side:'E' },
  T8:{ pos:[3290,1660], walls:['G','H'], opp:['R6'], adj:['R5','R6','R7'], side:'E' },
  T9:{ pos:[3290,2320], walls:['H','I'], opp:['R7'], adj:['R6','R7'], side:'E' },
};
const TOWER_IDS = Object.keys(TOWERS);

// Foregrounds (F) and Ramparts (R). cluster = where units are drawn; mach = machine slots; train = training slots
const AREAS = {
  WF:{ kind:'F', side:'W', cap:10, name:'Asentamiento Oeste', cluster:[330,330], mach:[[560,520],[150,560]],
       poly:[[35,21],[51,521],[385,729],[644,590],[740,22]] },
  EF:{ kind:'F', side:'E', cap:10, name:'Asentamiento Este', cluster:[3800,330], mach:[[3560,420],[3980,700]],
       poly:[[3372,435],[3811,842],[4090,649],[4101,386],[4026,73],[3720,79]] },
  R1:{ kind:'R', side:'W', cap:7, name:'Trinchera 1', cluster:[250,2480], mach:[[150,2690],[420,2700]], train:[[440,2300],[470,2420]],
       poly:[[11,2291],[12,2755],[520,2721],[535,2391],[400,2219]] },
  R2:{ kind:'R', side:'W', cap:7, name:'Trinchera 2', cluster:[260,1450], mach:[[120,1720],[350,1760]], train:[[470,1290],[490,1640]],
       poly:[[57,1190],[14,1414],[20,1683],[388,1845],[573,1660],[569,1317],[273,1173]] },
  R3:{ kind:'R', side:'W', cap:7, name:'Trinchera 3', cluster:[820,700], mach:[[640,880],[960,940]], train:[[1095,745],[775,945]],
       poly:[[909,407],[516,694],[680,1023],[954,1027],[1091,937],[1154,679]] },
  R4:{ kind:'R', side:'E', cap:7, name:'Trinchera 4', cluster:[2690,380], mach:[[2520,600],[2800,640]], train:[[2450,560],[2905,620]],
       poly:[[2395,646],[2464,156],[2972,210],[2891,707],[2619,771]] },
  R5:{ kind:'R', side:'E', cap:7, name:'Trinchera 5', cluster:[3470,860], mach:[[3300,1020],[3600,1080]], train:[[3236,826],[3510,1092]],
       poly:[[3440,528],[3135,782],[3246,1105],[3587,1170],[3792,839]] },
  R6:{ kind:'R', side:'E', cap:7, name:'Trinchera 6', cluster:[3880,1600], mach:[[3700,1700],[4000,1820]], train:[[3660,1440],[3836,1795]],
       poly:[[3557,1434],[3571,1722],[3859,1888],[4127,1776],[4122,1457],[3937,1231]] },
  R7:{ kind:'R', side:'E', cap:7, name:'Trinchera 7', cluster:[3850,2320], mach:[[3640,2420],[3980,2520]], train:[[3680,2090],[3640,2480]],
       poly:[[3465,2267],[3585,2564],[4086,2576],[4103,2295],[4051,2019],[3601,2018]] },
};
const AREA_IDS = Object.keys(AREAS);
const RAMPART_IDS = AREA_IDS.filter(a=>AREAS[a].kind==='R');
const MARAUDERS_POS = [3930,1965];

// Paths: from -> to, with trap space position (the skull on the board)
const PATHS = [
  {id:'P1', from:'WF', to:'R1', pos:[240,927]},
  {id:'P2', from:'WF', to:'R2', pos:[500,787]},
  {id:'P3', from:'WF', to:'R3', pos:[687,567]},
  {id:'P4', from:'R3', to:'D', pos:[1247,767]},
  {id:'P5', from:'R3', to:'C', pos:[787,1053]},
  {id:'P6', from:'R2', to:'C', pos:[567,1422]},
  {id:'P7', from:'R2', to:'B', pos:[433,1828]},
  {id:'P8', from:'R1', to:'B', pos:[489,2176]},
  {id:'P9', from:'R1', to:'A', pos:[522,2555]},
  {id:'P10', from:'EF', to:'R4', pos:[3350,469]},
  {id:'P11', from:'EF', to:'R5', pos:[3525,612]},
  {id:'P12', from:'EF', to:'R6', pos:[3812,800]},
  {id:'P13', from:'R4', to:'E', pos:[2427,660]},
  {id:'P14', from:'R4', to:'F', pos:[2837,737]},
  {id:'P15', from:'R5', to:'F', pos:[3069,931]},
  {id:'P16', from:'R5', to:'G', pos:[3400,1206]},
  {id:'P17', from:'R6', to:'G', pos:[3587,1569]},
  {id:'P18', from:'R6', to:'R7', pos:[3706,1825]},
  {id:'P19', from:'R7', to:'H', pos:[3556,2100]},
  {id:'P20', from:'R7', to:'I', pos:[3485,2437]},
];
function pathBetween(a,b){ return PATHS.find(p=>p.from===a&&p.to===b); }
function nextSteps(loc){ return PATHS.filter(p=>p.from===loc).map(p=>p.to); }

// Buildings: Spanish 2nd-ed tiles (scanned). rect = board placement; tw/th = tile pixel size;
// rows: hourglass slot centres (tile px) per action; sab = x of the red Saboteur slot
const BUILDINGS = {
  forge:    { name:'Forja', rect:[1080,2108,520,269], tw:1252, th:647, sab:488, sabPos:[175,470],
              rows:{cannon:{y:180,x:[585,665,745]}, cauldronT:{y:290,x:[585,665,745]}, cauldronO:{y:405,x:[585,665]}, cauldronG:{y:520,x:[585,665]}} },
  scouts:   { name:'Exploradores', rect:[1158,1395,505,253], tw:1249, th:625, sab:478, sabPos:[175,460],
              rows:{spy:{y:180,x:[570,650]}, trap:{y:285,x:[570,650]}, trap2:{y:395,x:[570,650]}, malfunction:{y:510,x:[570]}} },
  workshop: { name:'Taller', rect:[2458,2436,470,296], tw:1112, th:700, sab:435, sabPos:[150,520],
              rows:{pole:{y:195,x:[520,600,680]}, dladder:{y:325,x:[520]}, baywindow:{y:450,x:[520,600]}, wall:{y:585,x:[520,600]}} },
  cathedral:{ name:'Catedral', rect:[2475,1822,485,284], tw:1194, th:700, sab:430, sabPos:[140,520],
              rows:{glare:{y:200,x:[515,595,675,755]}, blessing:{y:330,x:[515,595]}, mixup:{y:450,x:[515,595]}, sharpshooter:{y:575,x:[515,595]}} },
  barracks: { name:'Cuarteles', rect:[1598,2378,404,294], tw:935, th:680, sab:450, sabPos:[150,260],
              rows:{trainMS:{y:205,x:[545,612]}, trainSV:{y:320,x:[545,612]}},
              slots:{M:[[455,455],[555,455],[655,455]], S:[[455,565],[555,565]], V:[[725,565],[825,565]]} },
  guards:   { name:'Garita', rect:[1612,1985,380,300], tw:792, th:625, sab:null, sabPos:[120,470],
              rows:{findsab:{y:205,x:[460,545,625]}}, slots:{M:[[715,210]]} },
  hospital: { name:'Hospital', rect:[2188,1290,214,410], tw:405, th:776, sab:null, rows:{} },
};
const HERO_TILE_POS = { h1:[2425,1290,110], h2:[2540,1290,110], h3:[2425,1405,110] };
const COURTYARD = { pos:[1867,1750], r:205 };
const KEEP_RECT = [1700,0,320,1365]; // barbican of the 1st ed. board - not used in 2nd ed.

// ===== Units =====
const INV_STR = {G:1,O:2,T:3};
const DEF_STR = {M:1,S:2,V:3};
const INV_NAME = {G:'Goblin',O:'Orco',T:'Trol'};
const INV_PL = {G:'Goblins',O:'Orcos',T:'Trols'};
const DEF_NAME = {M:'Arquero',S:'Soldado',V:'Veterano'};
const DEF_PL = {M:'Arqueros',S:'Soldados',V:'Veteranos'};

// ===== Invader action cards (2nd edition) =====
// pay: list of alternative unit payments; wood: wood cost; hg: extra hourglasses
const T_OR_2G = [{T:1},{G:2}], O_OR_2G=[{O:1},{G:2}];
const ACTIONS = {
  briefing:  {ph:1, name:'Instrucciones', card:'c_briefing', desc:'Roba 14 unidades y coge 5 de madera. Por 1 reloj: cambia cualquier número de cartas de Fase con cartas de tu Reserva.', fixed:true},
  resources: {ph:1, name:'Recursos', card:'c_resources', desc:'Gasta 1 Goblin, Orco o Trol: ganas madera igual a la fuerza de la unidad gastada.', fixed:true},
  ballista:  {ph:2, name:'Ballesta', card:'c_ballista', wood:5, pay:T_OR_2G, token:'ballista', max:3, desc:'En una Trinchera. Con un impacto, mata 1 defensor y 1 unidad invasora en la sección de muralla objetivo del disparo.'},
  catapult:  {ph:2, name:'Catapulta', card:'c_catapult', wood:5, pay:T_OR_2G, token:'catapult', max:3, desc:'En una Trinchera. Con un impacto, destruye 1 pieza de muralla (si no hay, un caldero; si no, la ficha de la torre).'},
  trebuchet: {ph:2, name:'Trabuquete', card:'c_trebuchet', wood:8, pay:T_OR_2G, token:'trebuchet', max:2, desc:'En un Asentamiento. Dispara a cualquier muralla de su lado. Con un impacto, destruye 1 pieza de muralla.'},
  mantelet:  {ph:2, name:'Cobertura', card:'c_mantelet', wood:4, pay:T_OR_2G, token:'mantelet', max:3, desc:'En una Trinchera. Los ataques de los arqueros no tienen efecto donde la cobertura está presente.'},
  siegetower:{ph:2, name:'Torre de asedio', card:'c_siegetower', wood:8, pay:T_OR_2G, token:'siege', max:3, desc:'En un Asentamiento; avanza como una unidad. Las piezas de muralla y los calderos no se resuelven en el combate donde está.'},
  banner:    {ph:3, name:'Estandartes', card:'c_banner', wood:1, pay:O_OR_2G, token:'banner', max:3, desc:'+1 a la fuerza total del invasor donde el estandarte esté presente.'},
  ladder:    {ph:3, name:'Escaleras', card:'c_ladder', wood:2, pay:O_OR_2G, token:'ladder', max:3, desc:'+1 espacio de unidad donde la escalera esté presente.'},
  sap:       {ph:3, name:'Túnel', card:'c_sap', wood:1, pay:O_OR_2G, token:'sap', max:3, desc:'Al comienzo de la fase de Maniobras puedes mover 1 Goblin u 1 Orco de tu Suministro a la muralla del túnel.'},
  bridge:    {ph:3, name:'Puente', card:'c_bridge', wood:1, pay:O_OR_2G, token:'bridge', max:3, desc:'En un camino sin trampa. El Defensor no puede colocar una trampa donde el puente esté presente.'},
  poison:    {ph:3, name:'Veneno', card:'c_poison', wood:1, pay:O_OR_2G, token:'poison', max:3, desc:'Antes del cuerpo a cuerpo, mata 1 arquero donde el veneno esté presente si tienes al menos 1 unidad allí.'},
  artilleryman:{ph:4, name:'Artilleros', card:'c_artilleryman', wood:0, pay:O_OR_2G, token:'artilleryman', desc:'Elige 1 máquina de asedio. Retira 1 carta de fallo de su pila y vuelve a barajarla.'},
  quartermaster:{ph:4, name:'Intendente', card:'c_quartermaster', wood:1, pay:[{O:1}], token:'quartermaster', max:3, desc:'En una Trinchera. En cada Maniobra, 1 unidad puede ignorar esa trinchera y avanzar directamente a las murallas.'},
  trenchmaster:{ph:4, name:'Maestro en trincheras', card:'c_trenchmaster', wood:0, pay:[{O:1}], token:'trenchmaster', max:3, desc:'En una Trinchera. Los ataques de cañón no tienen efecto en ella.'},
  saboteur:  {ph:4, name:'Saboteador', card:'c_saboteur', wood:0, pay:[{O:2},{G:3}], token:'saboteur', max:3, desc:'En un edificio. Todas sus acciones cuestan 1 reloj más.'},
  trainer:   {ph:4, name:'Instructor', card:'c_trainer', wood:0, pay:[{G:2}], token:'trainer', desc:'Roba 2 Trols de la bolsa y colócalos en cualquier Asentamiento.'},
  bloodstones:{ph:5, name:'Piedras de sangre', card:'c_bloodstones', wood:1, pay:[{G:2}], ritual:true, token:'bloodstones', desc:'En máquinas de asedio. Con un impacto de la máquina objetivo, matas 1 unidad defensora adicional.'},
  possession:{ph:5, name:'Posesión', card:'c_possession', wood:1, pay:[{G:1}], ritual:true, token:'possession', desc:'En Órdenes de Héroe. Elimina del juego la Orden objetivo, sin resolverla, cuando sea activada.'},
  demon:     {ph:5, name:'Demonio', card:'c_demon', wood:1, pay:[{G:1}], ritual:true, token:'demon', desc:'En edificios. Si el Defensor usa el edificio objetivo, mata 1 unidad en el Patio.'},
  specter:   {ph:5, name:'Espectro', card:'c_specter', wood:1, pay:[{G:1}], ritual:true, token:'specter', desc:'En murallas. Las unidades defensoras muertas en la objetivo pasan a cualquier Asentamiento como invasoras de igual fuerza.'},
  gale:      {ph:5, name:'Vendaval', card:'c_gale', wood:1, pay:[{G:1}], ritual:true, token:'gale', desc:'En murallas. Enviar una unidad o Héroe a/desde la muralla objetivo cuesta 1 reloj más.'},
  maneuver:  {ph:6, name:'Maniobras y Órdenes', card:'c_maneuver', desc:'Mueve hasta 5 unidades (3 relojes) y/o hasta 7 (5 relojes). Después coloca 1 Orden boca arriba (gratis) o todas boca abajo (1 reloj).', fixed:true},
};
const PHASE_CARDS = {
  2:['ballista','catapult','trebuchet','mantelet','siegetower'],
  3:['banner','ladder','sap','bridge','poison'],
  4:['artilleryman','quartermaster','trenchmaster','saboteur','trainer'],
  5:['bloodstones','possession','demon','specter','gale'],
};
const PHASE_NAMES = {1:'Suministros',2:'Máquinas',3:'Equipo',4:'Entrenamiento',5:'Rituales',6:'Maniobra'};

// ===== Defender building actions (2nd edition costs) =====
const DACTIONS = {
  cannon:    {b:'forge', name:'Cañón', cost:3, desc:'Coloca una ficha de Cañón en una Torre. Dispara a un Asentamiento de su lado o a una Trinchera enfrente o adyacente.'},
  cauldronT: {b:'forge', name:'Caldero Troll', cost:3, desc:'Coloca un Caldero rojo en una sección de Muro: mata 1 Trol en el cuerpo a cuerpo.'},
  cauldronO: {b:'forge', name:'Caldero Orco', cost:2, desc:'Coloca un Caldero verde en una sección de Muro: mata 1 Orco en el cuerpo a cuerpo.'},
  cauldronG: {b:'forge', name:'Caldero Goblin', cost:2, desc:'Coloca un Caldero blanco en una sección de Muro: mata a todos los Goblins en el cuerpo a cuerpo.'},
  pole:      {b:'workshop', name:'Lanza', cost:3, desc:'Sitúa una ficha de Lanza en una Torre. En el cuerpo a cuerpo ataca una muralla adyacente y mata al invasor más débil si acierta.'},
  dladder:   {b:'workshop', name:'Escalera', cost:1, desc:'Sitúa una ficha de Escalera en una sección de Muro: +1 espacio para defensores.'},
  baywindow: {b:'workshop', name:'Ventana voladiza', cost:2, desc:'Coloca una ficha de Ventana voladiza en una Torre: +1 Fuerza en sus murallas si hay un Arquero en la torre.'},
  wall:      {b:'workshop', name:'Muro', cost:2, desc:'Sitúa un componente de Muro en una sección de Muro (+1 Fuerza).'},
  spy:       {b:'scouts', name:'Espía', cost:2, desc:'Coloca una ficha de Espía sobre una carta de acción de Invasión: al usarla paga +1 unidad.'},
  trap:      {b:'scouts', name:'Trampa', cost:2, desc:'Sitúa una ficha de Trampa en un Camino. Trol: mata 1 Trol. Goblin: mata a todos los Goblins. Torre: detiene la Torre de asedio.'},
  trap2:     {b:'scouts', name:'Trampa', cost:2, desc:'Segunda Trampa del turno: sitúa otra ficha de Trampa en un Camino.'},
  malfunction:{b:'scouts', name:'Malfunción', cost:1, desc:'Coloca una ficha de Malfunción sobre una máquina de asedio: no dispara en el próximo Asalto.'},
  glare:     {b:'cathedral', name:'Resplandor sobrenatural', cost:4, desc:'Coloca la ficha de Resplandor en una sección de Muro: allí no se resuelve el Asalto este turno.'},
  blessing:  {b:'cathedral', name:'Bendición del Arquero', cost:2, desc:'Sitúa la Bendición en un lado de la Fortaleza: sus Arqueros disparan juntos a una sola Trinchera de ese lado.'},
  mixup:     {b:'cathedral', name:'Órdenes de confusión', cost:2, desc:'Descarta una loseta de Orden invasora sin revelarla.'},
  sharpshooter:{b:'cathedral', name:'Tirador de primera', cost:2, desc:'Elimina una unidad invasora en cualquier lugar del tablero.'},
  trainMS:   {b:'barracks', name:'Entrenamiento', cost:2, repeat:true, desc:'Reemplaza un Arquero del Cuarteles por un Soldado. Se puede repetir.'},
  trainSV:   {b:'barracks', name:'Entrenamiento', cost:2, repeat:true, desc:'Reemplaza un Soldado del Cuarteles por un Veterano. Se puede repetir.'},
  findsab:   {b:'guards', name:'Seguimiento a los saboteadores', cost:3, desc:'Descarta el Arquero de la Garita para eliminar todas las fichas de Saboteador de la Fortaleza.'},
};
const BARRACKS_CAP = {M:3,S:2,V:2};
const GUARDS_CAP = 1; // the Guard House has a single Archer space
const TOKEN_LIMITS = { cannon:3, pole:3, baywindow:3, dladder:3, cauldronT:3, cauldronO:3, cauldronG:3, trapG:3, trapT:3, trapS:3, malfunction:1, spy:3, comps:23 };

// Defender Hit deck (6 cards): cannon result (types that can be hit), pole hit?
// Defender Hit deck (6 cards). Composition from the VASSAL module's Defender Hit Deck
// (1 Miss, 1 Goblin, 2 Goblin/Orc, 2 Goblin/Orc/Troll); 2nd-ed cards show the same unit set on
// the Cannon half and on the Pole half (rulebook p.2), the Pole killing the weakest indicated unit.
const DHIT_DECK = [
  {id:1, cannon:[],            pole:[]},
  {id:2, cannon:['G'],         pole:['G']},
  {id:3, cannon:['G','O'],     pole:['G','O']},
  {id:4, cannon:['G','O'],     pole:['G','O']},
  {id:5, cannon:['G','O','T'], pole:['G','O','T']},
  {id:6, cannon:['G','O','T'], pole:['G','O','T']},
];

const HERO_ORDERS = {
  h1:{name:'Al muro', desc:'Mueve 1 Unidad del Patio a la sección del Muro donde esté un Héroe.'},
  h2:{name:'Al edificio', desc:'Mueve cualquier Unidad a cualquier Edificio (excepto la Garita y los Cuarteles) y gana 1 Reloj de Arena para usar en el Edificio elegido.'},
  h3:{name:'Al patio', desc:'Mueve 1 Unidad desde una sección de Muro del mismo lado de la Fortaleza donde esté el Héroe, al Patio.'},
};
// Invader Objectives (face up). stay: remains in play once fulfilled
const OBJECTIVES = {
  artilleros:{name:'Artilleros experimentados', card:'o_artilleros', goal:'Destruye 2 secciones de muralla cualesquiera (déjalas sin piezas).', reward:'Después del combate a distancia, retira un fallo de cada pila de cartas de máquina y vuelve a barajar.'},
  asalto:    {name:'Asalto planificado', card:'o_asalto', goal:'Comienza el turno con al menos 2 secciones de muralla adyacentes totalmente llenas con tus unidades.', reward:'Mueve 2 de tus unidades de cada Asentamiento.'},
  horda:     {name:'La horda está aquí', card:'o_horda', goal:'Ten al menos 1 Orco en cada Trinchera y Asentamiento.', reward:'Roba y coloca 1 unidad aleatoria de la bolsa en cada Trinchera y Asentamiento.'},
  trolls:    {name:'El momento de los Trolls', card:'o_trolls', goal:'Ten 4 Trols en una única sección de muralla.', reward:'Cambia 2 de tus Goblins por Trols en cualquier Trinchera.'},
  epico:     {name:'Asedio épico', card:'o_epico', goal:'Ten tus unidades en al menos 6 secciones de muralla.', reward:'Roba 6 unidades de la bolsa y coloca 3 en cada Asentamiento.'},
  golpe:     {name:'Golpe preciso', card:'o_golpe', goal:'Ejecuta los tres tipos de Órdenes en este Asalto.', reward:'Tus unidades no mueren en esta resolución del cuerpo a cuerpo.'},
  orco:      {name:'Asedio orco', card:'o_orco', goal:'Llena 2 secciones de muralla solo con Orcos.', reward:'Roba 3 unidades de la bolsa y colócalas en tu Suministro.'},
  brujos:    {name:'Brujos devotos', card:'o_brujos', goal:'Ejecuta 3 Rituales diferentes durante la partida.', reward:'Tienes los 5 Rituales disponibles el resto de la partida.', stay:true},
  piedra:    {name:'Ni una sola piedra', card:'o_piedra', goal:'Destruye 2 secciones de muralla (déjalas sin piezas).', reward:'Las Catapultas pueden disparar a cualquier muralla de su lado; los Trabuquetes, a cualquier lado.', stay:true},
  sangre:    {name:'Sangre mágica', card:'o_sangre', goal:'Sacrifica al menos 5 Goblins en los Rituales.', reward:'Haces Rituales sin sacrificar Goblins; el Defensor sigue ganando sus relojes.', stay:true},
};
// Defender Defense Plans (face down until played)
const PLANS = {
  marmol:   {name:'Mármol de nuestro Altar', card:'p_marmol', good:'Elige 1 sección de muralla: añade piezas hasta que haya 2.', bad:'No puedes usar la Catedral después de este turno.', need:'wall'},
  muebles:  {name:'¡Usad los muebles!', card:'p_muebles', good:'Gana 3 relojes para usar en acciones del Taller.', bad:'No puedes usar el Taller después de este turno.'},
  agaria:   {name:'¡Esto es Agaria!', card:'p_agaria', good:'Elige 1 sección de muralla: tras el cuerpo a cuerpo, mata un número de unidades invasoras allí igual a 3 veces la fuerza total de tus unidades muertas en ella.', bad:'El Hospital no está disponible este turno.', need:'wall'},
  farlorn:  {name:'La esperanza de Farlorn', card:'p_farlorn', good:'Mata unidades tuyas del Patio para matar unidades enemigas de igual fuerza en 1 Asentamiento.', bad:'Esas unidades se descartan; no van al Hospital.', need:'farlorn'},
  prisioneros:{name:'¡Liberad a los prisioneros!', card:'p_prisioneros', good:'Coloca 1 Veterano y 1 Soldado en el Patio.', bad:'Retira todas las Órdenes de Héroe del juego.'},
  flechas:  {name:'¡Lanzad las flechas!', card:'p_flechas', good:'Tus Arqueros disparan dos veces este Asalto.', bad:'Los Arqueros no pueden disparar después de este turno.'},
  disparad: {name:'¡Disparad todo lo que tengáis!', card:'p_disparad', good:'Tus Cañones disparan dos veces este Asalto.', bad:'Descarta todas las fichas de Cañón después del Asalto.'},
  sudor:    {name:'Sangre y sudor', card:'p_sangresudor', good:'Elige 1 sección de muralla con un Héroe: +2 de Fuerza allí.', bad:'Ese Héroe se retira del juego después de este turno.', need:'herowall'},
  negociaciones:{name:'Negociaciones', card:'p_negociaciones', good:'Gana 2 relojes.', bad:'El Invasor retira del juego 1 Orden de Héroe a su elección.'},
  reasignaciones:{name:'Reasignaciones', card:'p_reasignaciones', good:'Recupera los relojes de cualquier número de acciones no acabadas.', bad:'Recibes 1 reloj menos al comienzo de todos los turnos restantes.'},
};
const HEROES = { officer:{name:'Oficial', str:3}, warrior:{name:'Guerrero', str:2} };

if (typeof module!=='undefined') module.exports = {AREA_SLOTS,ROUND_TRACK,OBJECTIVES,PLANS,HERO_TILE_POS,WALL_POLYS,BOARD_W,BOARD_H,WALLS,WALL_IDS,TOWERS,TOWER_IDS,AREAS,AREA_IDS,RAMPART_IDS,MARAUDERS_POS,PATHS,pathBetween,nextSteps,BUILDINGS,COURTYARD,KEEP_RECT,INV_STR,DEF_STR,INV_NAME,INV_PL,DEF_NAME,DEF_PL,ACTIONS,PHASE_CARDS,PHASE_NAMES,DACTIONS,BARRACKS_CAP,GUARDS_CAP,TOKEN_LIMITS,DHIT_DECK,HERO_ORDERS,HEROES};

