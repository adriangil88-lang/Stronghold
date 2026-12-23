#!/usr/bin/env python3
# ORÁCULO 22 — TRAZABILIDAD REGLAMENTO ↔ PRUEBAS (método documental, sin ejecutar partidas).
# Para cada FRASE del reglamento v1.3 (y de las FAQ si existen) decide si alguna prueba del repositorio (oracle*.js, scenarios*.js, audit.js, run.js, mutate*.sh)
# la vigila, y emite la lista de frases SIN vigilar. Método:
#  1. Divide el reglamento en frases (con página). Descarta títulos, avisos de maquetación y frases de puro contexto.
#  2. Extrae de cada frase sus CONCEPTOS (glosario bilingüe EN→{términos EN, ES, identificadores del motor}) y sus NÚMEROS.
#  3. Cada prueba (archivo) aporta un texto de búsqueda: comentarios, mensajes y literales. Una frase está VIGILADA por una prueba si esa prueba menciona
#     todos los conceptos «fuertes» de la frase (o ≥ 70 %) y sus números; la evidencia citada es el archivo y las líneas con más coincidencias.
#  4. Cita literal: si un fragmento ≥ 6 palabras seguidas de la frase aparece en un comentario de prueba, se marca CITADA (evidencia más fuerte).
#  5. Clasificación: CITADA > VIGILADA (todos los conceptos) > PARCIAL (≥ 50 %) > SIN VIGILAR. El informe lista las SIN VIGILAR y PARCIAL por página.
# Uso: python3 oracle22.py [--json out.json] [--min-citada N]
import re, sys, os, json, glob, collections
HERE = os.path.dirname(os.path.abspath(__file__))
RULES = os.environ.get('RULES_TXT') or next((p for p in [os.path.join(HERE, 'reglamento_v1_3.txt'), '/tmp/claude-0/-home-claude/e9b5753e-fef0-548a-b474-41a9221305c4/scratchpad/regl_full.txt', os.path.join(HERE, 'rules_dump.txt')] if os.path.exists(p)), None)
txt = open(RULES, encoding='utf8', errors='ignore').read()
# ---------- 1. frases
pages = re.split(r'=====PAGE (\d+)=====', txt); sents = []
for i in range(1, len(pages), 2):
    pg = int(pages[i]); body = pages[i + 1]
    body = re.sub(r'Version 1\.3\s*\n\s*\d+\s*$', '', body.strip())
    body = body.replace('\u2019', "'").replace('\u201c', '"').replace('\u201d', '"')
    body = re.sub(r'-\n(?=[a-z])', '', body); body = re.sub(r'\s*\n\s*', ' ', body)
    for s in re.split(r'(?<=[.!?:])\s+(?=[A-Z0-9"(])', body):
        s = s.strip()
        if len(s.split()) >= 5: sents.append((pg, s))
# ---------- 2. glosario: concepto -> regex de términos (EN) y regex de términos en pruebas (EN|ES|ids)
G = {
 'wall': (r'\bwalls?\b', r'wall|muralla|walls\b'), 'tower': (r'\btowers?\b', r'tower|torre'), 'courtyard': (r'\bcourtyard\b', r'courtyard|patio'),
 'hospital': (r'\bhospital\b', r'hospital'), 'hourglass': (r'\bhourglass(?:es)?\b', r'hourglass|reloj|\bhg\b'), 'barracks': (r'\bbarracks\b', r'barracks|cuarteles'),
 'guardhouse': (r'\bguardhouse\b', r'guard|garita'), 'forge': (r'\bforge\b', r'forge|forja'), 'workshop': (r'\bworkshop\b', r'workshop|taller'),
 'cathedral': (r'\bcathedral\b', r'cathedral|catedral'), 'scouts': (r'\bscouts?\b', r'scouts?|exploradores'), 'hero': (r'\bheroe?s?\b|\bheroic\b', r'hero|héroe|heroe'),
 'order': (r'\borders?\b', r'order|orden'), 'plan': (r'\bplans?\b', r'plan\b|plans|planes'), 'objective': (r'\bobjectives?\b', r'objective|objetivo|\bobjs\b'),
 'ritual': (r'\britual', r'ritual'), 'bluff': (r'\bbluff', r'bluff|farol'), 'trap': (r'\btraps?\b', r'trap|trampa'), 'spy': (r'\bspy|spies\b', r'spy|spies|esp[ií]a'),
 'saboteur': (r'\bsaboteurs?\b', r'saboteur|sabote|\bsab\b'), 'wood': (r'\bwood\b', r'wood|madera'), 'siege': (r'\bsiege\b', r'siege|asedio'),
 'ladder': (r'\bladders?\b', r'ladder|escalera'), 'cauldron': (r'\bcauldrons?\b', r'cauldron|caldero'), 'cannon': (r'\bcannons?\b', r'cannon|ca[ñn][oó]n'),
 'ballista': (r'\bballista', r'ballista|ballesta'), 'catapult': (r'\bcatapult', r'catapult|catapulta'), 'trebuchet': (r'\btrebuchet', r'trebuchet|trabuquete'),
 'mantelet': (r'\bmantelet', r'mantelet|manta'), 'bridge': (r'\bbridge', r'bridge|puente'), 'banner': (r'\bbanner', r'banner|estandarte'), 'sap': (r'\bsap\b|\bsapper', r'\bsap\b|zapa'),
 'poison': (r'\bpoison', r'poison|veneno'), 'artilleryman': (r'\bartillery', r'artillery|artillero'), 'quartermaster': (r'\bquartermaster', r'quartermaster|intendente'),
 'trenchmaster': (r'\btrench\s?master', r'trenchmaster|maestro de trinchera'), 'trainer': (r'\btrainer', r'trainer|instructor'), 'bloodstones': (r'\bblood\s?stones?', r'blood\s?stones?|piedras de sangre'),
 'possession': (r'\bpossession', r'possession|posesi'), 'demon': (r'\bdemon', r'demon'), 'specter': (r'\bspecters?\b|\bspectres?\b', r'specter|spectre|espectro'), 'gale': (r'\bgale\b', r'gale|vendaval'),
 'trench': (r'\btrenches\b|\btrench\b', r'trench|trinchera'), 'settlement': (r'\bsettlements?\b', r'settlement|asentamiento'), 'camp': (r'\bcamps?\b', r'camp|campamento|\barea'),
 'rampart': (r'\bramparts?\b', r'rampart'), 'path': (r'\bpaths?\b', r'path|camino|sendero'), 'maneuver': (r'\bmaneuver', r'maneuver|maniobra'), 'assault': (r'\bassault', r'assault|asalto'),
 'melee': (r'\bmelee\b', r'melee|cuerpo a cuerpo'), 'ranged': (r'\branged\b|\bvolley', r'ranged|volley|volea|distancia'), 'unit': (r'\bunits?\b', r'unit|unidad|units'),
 'goblin': (r'\bgoblins?\b', r'goblin'), 'orc': (r'\borcs?\b', r'orc'), 'troll': (r'\btrolls?\b', r'troll'), 'militia': (r'\bmilitia', r'militia|milicia|\bM\b'), 'soldier': (r'\bsoldiers?\b', r'soldier|soldado'),
 'veteran': (r'\bveterans?\b', r'veteran'), 'archer': (r'\barchers?\b', r'archer|arquero'), 'supply': (r'\bsupply\b', r'supply|suministro|csup|dsup'), 'pouch': (r'\bpouch\b|\bbag\b', r'pouch|bolsa'),
 'briefing': (r'\bbriefing\b', r'briefing|reuni[oó]n'), 'resources': (r'\bresources\b', r'resources|recursos'), 'instructions': (r'\binstructions\b', r'instructions|instrucciones'),
 'phase': (r'\bphases?\b', r'phase|fase'), 'turn': (r'\bturns?\b', r'\bturn|turno'), 'draw': (r'\bdraw|\bshuffle', r'draw|shuffle|mazo|baraj|roba'), 'card': (r'\bcards?\b', r'card|carta'),
 'fury': (r'\bfury\b', r'fury|furia'), 'detonation': (r'\bdetonat', r'detonat|detonaci'), 'agaria': (r'\bagaria\b', r'agaria'), 'marble': (r'\bmarble\b', r'marble|m[aá]rmol'),
 'blessing': (r'\bblessing', r'blessing|bendici'), 'glare': (r'\bglare\b', r'glare|resplandor'), 'malfunction': (r'\bmalfunction', r'malf|malfunci'), 'furniture': (r'\bfurniture\b', r'furniture|mueble'),
 'hit': (r'\bhit\b|\bhits\b|\bimpact', r'hit|impacto'), 'victory': (r'\bbreach|\bwins?\b|\bconquer', r'breach|winner|gana|victoria|conquer'), 'discard': (r'\bdiscard|\bremove', r'discard|remove|descart|retir|quita'),
 'recover': (r'\brecover', r'recover|recuper'), 'reroll': (r'\broll', r'roll|dado|tirada'), 'line': (r'\bline\b', r'\bline\b|l[ií]nea'), 'exchange': (r'\bexchange|\bswap', r'exchange|swap|canje|cambio'),
 'move': (r'\bmov(?:e|ement|ing)\b', r'move|mover|movimiento|nextSteps|moves'), 'neighbor': (r'\badjacent|\bneighbo', r'adjacent|vecin|nextSteps|adyacen'),
}
GC = {k: (re.compile(a, re.I), re.compile(b, re.I)) for k, (a, b) in G.items()}
WEAK = {'unit', 'card', 'turn', 'move', 'discard', 'draw', 'phase', 'hit', 'order', 'line', 'camp', 'path', 'wall', 'supply', 'victory', 'plan'}   # conceptos muy comunes (no deciden por sí solos)
def concepts(s):
    return {k for k, (ra, _) in GC.items() if ra.search(s)}
def numbers(s):
    ws = {'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5, 'six': 6, 'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10, 'twelve': 12, 'fourteen': 14, 'twenty': 20, 'half': 0.5}
    out = {int(x) for x in re.findall(r'(?<![\w.])(\d+)(?![\w.])', s) if int(x) < 100}
    out |= {v for w, v in ws.items() if re.search(r'\b' + w + r'\b', s, re.I)}
    return out
# ---------- 3. corpus de pruebas
files = sorted(glob.glob(os.path.join(HERE, 'oracle*.js')) + glob.glob(os.path.join(HERE, 'scenarios*.js')) + [os.path.join(HERE, f) for f in ('audit.js', 'run.js')] + glob.glob(os.path.join(HERE, 'mutate*.sh')) + glob.glob(os.path.join(HERE, '..', '..', 'uitests', 'oracle20.js')))
files = [f for f in files if os.path.exists(f) and not os.path.basename(f).startswith(('oracle22', 'mutate22'))]   # el propio oráculo y su mutación no cuentan como pruebas
def lit_text(src):   # comentarios + literales de texto (no código puro)
    parts = re.findall(r'//[^\n]*|/\*.*?\*/|#[^\n]*|`[^`]*`|\'[^\'\n]*\'|"[^"\n]*"', src, re.S)
    return '\n'.join(parts)
ASSERT = re.compile(r"\bV\(|out\.push|viol|bad\+\+|\bfail|assert|\bcheck\w*\(|\bok\(|\bF\(|addV|console\.log\(`?(?:RECHAZ|FALL|ERROR)|process\.exit|errors?\.push|\bT\(|\bexpect")
corpus = {}
for f in files:
    src = open(f, encoding='utf8', errors='ignore').read(); name = os.path.basename(f)
    L = src.split('\n'); wins = []
    for i, ln in enumerate(L):
        if ASSERT.search(ln): wins.append('\n'.join(L[max(0, i - 8):i + 3]).lower())
    corpus[name] = {'text': lit_text(src), 'lines': L, 'wins': wins}
def norm(w): return re.sub(r'[^a-z0-9ñáéíóúü]', '', w.lower())
def quoted(sentence, text):
    ws = [norm(w) for w in sentence.split() if norm(w)]; tn = ' '.join(norm(w) for w in text.split() if norm(w))
    for i in range(0, max(1, len(ws) - 5)):
        frag = ' '.join(ws[i:i + 6])
        if len(ws) >= 6 and frag in tn: return True
    return False
STOP = set('the a an of to in on is are be it its this that and or with for as by at from if any all each one his her their they them has have had not no only may can must will when then than also into out up per after before during other another same both either which who whom while until'.split())
tokdf = collections.Counter()
for _, s_ in sents:
    for w in set(re.findall(r"[a-z]{4,}", s_.lower())): tokdf[w] += 1
def rare(s_):
    return {w for w in set(re.findall(r"[a-z]{4,}", s_.lower())) if w not in STOP and tokdf[w] <= 6}
res = []; stat = collections.Counter()
SKIP = re.compile(r'^(version|skip the text|watch the tutorial|scan the qr|you can skip)|portalgames|©|^\W*$', re.I)
for pg, s in sents:
    if SKIP.search(s): continue
    cs = concepts(s); strong = {c for c in cs if c not in WEAK} or cs; nums = numbers(s)
    best = (0, None, 0, False)
    for name, c in corpus.items():
        t = c['text']; low = t.lower()
        if not cs: break
        wbest = (0, 0, False)
        for w in c['wins']:
            hit = {k for k in cs if GC[k][1].search(w)}; sh = len(hit & strong) / max(1, len(strong)); ah = len(hit) / len(cs)
            numok = all(re.search(r'(?<![\w.])' + str(int(n) if n == int(n) else n) + r'(?![\w])', w) for n in nums) if nums else True
            rr = rare(s); tk = (len({x for x in rr if x in w}) / len(rr)) if rr else 0
            sc0 = 0.7 * sh + 0.3 * ah + (0.05 if numok else 0)
            if (len(hit & strong) < 2 and tk < 0.3) or (tk < 0.12 and not nums): sc0 = min(sc0, 0.8)
            if sc0 > wbest[0]: wbest = (sc0, len(hit), numok)
        sc = wbest[0]; hit = range(wbest[1])
        q = quoted(s, t)
        if q: sc += 1
        if sc > best[0]: best = (sc, name, len(hit), q)
    if not cs: cls = 'SIN-CONCEPTO'
    elif best[3]: cls = 'CITADA'
    elif best[0] >= 1.0: cls = 'VIGILADA'
    elif best[0] >= 0.6: cls = 'PARCIAL'
    else: cls = 'SIN VIGILAR'
    stat[cls] += 1; res.append({'pg': pg, 's': s, 'cls': cls, 'concepts': sorted(cs), 'nums': sorted(nums), 'best': best[1], 'score': round(best[0], 2)})
# ---------- registro manual verificado
REG = json.load(open(os.path.join(HERE, 'oracle22_registro.json'), encoding='utf8'))['grupos']
src_all = {os.path.basename(f): open(f, encoding='utf8', errors='ignore').read() for f in files}
reg_bad = []
for g in REG:
    if g['verdict'] == 'PRUEBA' or g['verdict'] == 'EJEMPLO':
        t = src_all.get(g['file']);
        if t is None or not re.search(g['evidence'], t, re.I): reg_bad.append(f"evidencia ausente: {g['file']} /{g['evidence']}/ ({g['note'][:50]})")
for r in res:
    if r['cls'] in ('PARCIAL', 'SIN VIGILAR', 'SIN-CONCEPTO'):
        for g in REG:
            if g['pg'][0] <= r['pg'] <= g['pg'][1] and (not g.get('match') or re.search(g['match'], r['s'], re.I)):
                if g['verdict'] == 'CONTEXTO': r['cls'] = 'CONTEXTO'
                elif not any(b.startswith('evidencia ausente: ' + g['file']) for b in reg_bad): r['cls'] = 'REGISTRO-' + g['verdict']
                r['reg'] = g['note']; break
stat = collections.Counter(r['cls'] for r in res)
# ---------- informe
tot = sum(stat.values()); print(f'Oráculo 22 — trazabilidad reglamento ↔ pruebas: {tot} frases, {len(corpus)} archivos de prueba')
for k in ['CITADA', 'VIGILADA', 'REGISTRO-PRUEBA', 'REGISTRO-EJEMPLO', 'CONTEXTO', 'PARCIAL', 'SIN VIGILAR', 'SIN-CONCEPTO']: print(f'  {k:13s} {stat[k]:4d}  ({100 * stat[k] / tot:.1f} %)')
print(f"\nLÍMITES DE ESTE ORÁCULO (documentados): (1) CITADA/VIGILADA son coincidencias automáticas de conceptos+cifras en ventanas alrededor de las aserciones (no prueban que la aserción sea la correcta); (2) REGISTRO-* ({stat['REGISTRO-PRUEBA']+stat['REGISTRO-EJEMPLO']} frases) se ata por TEMA a una prueba concreta (archivo + patrón comprobado en cada ejecución), no frase a frase; (3) CONTEXTO ({stat['CONTEXTO']}) son frases sin efecto en las reglas; (4) las FAQ no están en el reglamento analizado: se auditan en los oráculos 8-16 por su efecto.")
for b in reg_bad: print('REGISTRO ROTO: ' + b)
unres = [r for r in res if r['cls'] in ('PARCIAL', 'SIN VIGILAR', 'SIN-CONCEPTO')]
print(f"\nfrases sin resolver: {len(unres)}; evidencias rotas del registro: {len(reg_bad)}")
for r in unres[:40]: print(f"  SIN RESOLVER p{r['pg']}: {r['s'][:160]}")
if '--json' in sys.argv: json.dump(res, open(sys.argv[sys.argv.index('--json') + 1], 'w'), ensure_ascii=False, indent=1)
if '--list' in sys.argv:
    for cl in sys.argv[sys.argv.index('--list') + 1].split(','):
        print(f'\n== {cl} ==')
        for r in res:
            if r['cls'] == cl: print(f"  p{r['pg']:>2} [{','.join(r['concepts'][:6])}] {r['s'][:230]}  (mejor: {r['best']} {r['score']})")

sys.exit(1 if (unres or reg_bad) else 0)
