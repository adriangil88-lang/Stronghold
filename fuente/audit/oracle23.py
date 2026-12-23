#!/usr/bin/env python3
# ORÁCULO 23 — ÍNDICE FRASE A FRASE CON HUELLA, PRUEBAS PROPIAS Y COMPROBACIÓN AUTOMÁTICA.
# Para cada frase del reglamento: huella SHA-1, clase (CUBIERTA-PROPIA / CUBIERTA-AMPLIA / NO-NORMATIVA / HUECO) y las pruebas (IDs) que la vigilan.
#  PROPIA  = existe una prueba con ID cuyo mensaje CITA entre «…» un fragmento literal (≥3 palabras) de ESA frase. Es la medida fuerte.
#  AMPLIA  = solo la vigilan pruebas amplias (oráculo 22: coincidencia de conceptos/cifras, registro por tema, oráculos de partidas): no hay una comprobación propia.
# El oráculo (sin intervención humana): 1) re-extrae y compara huellas con el índice guardado (indice_frases.json); 2) ejecuta los ficheros scenarios*.js y
# exige que cada ID citado exista y esté OK; 3) re-extrae del PDF si hay uno (RULES_PDF o reglamento_v1_3.pdf) y compara; 4) se autoprueba corrompiendo el índice
# (frase alterada, ID falso, clase cambiada, frase borrada/añadida) y exige detectarlo; 5) imprime el reparto y los LÍMITES.
# Uso: python3 oracle23.py [--update] [--list HUECO,AMPLIA] [--selftest-only]
import re, os, sys, json, hashlib, subprocess, glob, copy
HERE = os.path.dirname(os.path.abspath(__file__)); os.chdir(HERE)
TXT = os.path.join(HERE, 'reglamento_v1_3.txt'); INDEX = os.path.join(HERE, 'indice_frases.json')
LIMITES = [
 'L1 La «cobertura propia» solo mide que una prueba cita la frase; no demuestra que la aserción de la prueba sea correcta ni agote la frase (una frase con varias reglas puede estar propia solo en una).',
'L2 Las frases MAPEADAS (311) tienen una prueba asignada a mano tras leer ambas (cobertura_frases.json, con nota): la prueba comprueba la regla que la frase enuncia, pero no se garantiza que mire CADA detalle de la frase; las PROPIAS citan la frase literalmente. Los ejemplos del libro (págs. 9, 13-15) se asignan a las pruebas de la regla que ilustran y a las réplicas numéricas S11-EX*/RES-*; la numeración gráfica de las Maniobras no está en el texto y no se reproduce.',
 'L2b Las 22 frases DESCRIPTIVAS (ambientación, remisiones a otra página, guardar cartas en la caja, colocación física de fichas) se excluyen del recuento normativo con el motivo escrito en cobertura_frases.json (--descriptivas las lista): es juicio de quien audita, revisable por una persona.',
 'L3 No hay PDF original en este entorno: la re-extracción compara el .txt ya extraído (huella), no el PDF. Si se aporta reglamento_v1_3.pdf (o RULES_PDF) se re-extrae y compara automáticamente.',
 'L4 La segmentación en frases es automática (puntuación + mayúscula); líneas de <5 palabras (títulos, listas de fuerza) se descartan del índice y se cuentan aparte: pueden contener reglas (p. ej. «Marksman - Strength 1»).',
 'L5 Reglas que están solo en imágenes (marcas del tablero, numeración de los ejemplos gráficos, línea roja de cartas predefinidas) no tienen texto y no están en el índice.',
 'L6 NO-NORMATIVA es una decisión automática (frase de contexto/maquetación/créditos): puede ocultar una regla mal clasificada; el listado --list NO-NORMATIVA permite revisarla.',
 'L7 No hay FAQ en el repositorio (solo el reglamento v1.3): lo que contradiga una FAQ no está indexado.',
]
def norm(s): return re.sub(r'\s+', ' ', s.replace('\u2019', "'").replace('\u201c', '"').replace('\u201d', '"')).strip().lower()
def fp(s): return hashlib.sha1(norm(s).encode()).hexdigest()[:12]
def sentences(txt):
    pages = re.split(r'=====PAGE (\d+)=====', txt); out = []; dropped = 0; n = {}
    for i in range(1, len(pages), 2):
        pg = int(pages[i]); body = re.sub(r'Version 1\.3\s*\n\s*\d+\s*$', '', pages[i + 1].strip())
        body = body.replace('\u2019', "'").replace('\u201c', '"').replace('\u201d', '"'); body = re.sub(r'-\n(?=[a-z])', '', body); body = re.sub(r'\s*\n\s*', ' ', body)
        for s in re.split(r'(?<=[.!?:])\s+(?=[A-Z0-9"(])', body):
            s = s.strip()
            if len(s.split()) >= 5: n[pg] = n.get(pg, 0) + 1; out.append({'id': f'p{pg}-{n[pg]}', 'pg': pg, 's': s, 'fp': fp(s)})
            elif s: dropped += 1
    return out, dropped
def load_checks():
    """IDs de prueba con su mensaje (scenarios*.js: check('ID', cond, 'mensaje'))."""
    res = {}
    for f in sorted(glob.glob('scenarios*.js')):
        src = open(f, encoding='utf8').read()
        for m in re.finditer(r"check\(\s*'([A-Za-z0-9\-]+)'\s*,", src):
            seg = src[m.end(): m.end() + 1800]; end = seg.find("\n"); line = seg[:end if end > 0 else len(seg)]
            res.setdefault(m.group(1), {'file': f, 'msg': ''}); res[m.group(1)]['msg'] += ' ' + line
    for f in sorted(glob.glob('scenarios*.js')):
        src = open(f, encoding='utf8').read()
        for m in re.finditer(r"\bQ\(\s*'(p\d+-\d+)'\s*,\s*'((?:[^'\\]|\\.)*)'", src):
            res.setdefault('S14-' + m.group(1), {'file': f, 'msg': ''}); res['S14-' + m.group(1)]['msg'] += ' «' + m.group(2).replace("\\'", "'") + '»'
    return res
def quotes(msg):
    out = []
    for q in re.findall(r'«([^»]+)»', msg):
        for seg in re.split(r'…|\.\.\.', q):
            seg = norm(seg).strip(' .,;:"\'')
            if len(seg.split()) >= 3: out.append(seg)
    return out
def classify(sents, checks, o22):
    cob = json.load(open(COB)) if os.path.exists(COB) else {}
    qs = {cid: quotes(c['msg']) for cid, c in checks.items()}
    for s in sents:
        ns = norm(s['s']); s['tests'] = sorted(cid for cid, ql in qs.items() if any(q in ns for q in ql))
        w = o22.get(fp(s['s']))
        c = cob.get(s['id'])
        if s['tests']: s['cls'] = 'PROPIA'
        elif c and c.get('t') and c.get('n'): s['cls'] = 'MAPEADA'; s['tests'] = sorted(c['t']); s['nota'] = c['n']
        elif c and c.get('d'): s['cls'] = 'DESCRIPTIVA'; s['nota'] = c['d']
        elif NO_NORM.search(s['s']): s['cls'] = 'NO-NORMATIVA'
        elif w in ('CITADA', 'VIGILADA', 'REGISTRO-PRUEBA', 'REGISTRO-EJEMPLO', 'PARCIAL'): s['cls'] = 'AMPLIA'; s['broad'] = w
        elif w == 'CONTEXTO': s['cls'] = 'NO-NORMATIVA'
        else: s['cls'] = 'HUECO'
    return sents
COB = os.path.join(HERE, 'cobertura_frases.json')
NO_NORM = re.compile(r'tutorial|All Rights Reserved|Portal Games|Game Designer|Beta ?testers|BETATESTERS|Illustrations:|Graphic Design|ACKNOWLEDGEMENTS|portalgames', re.I)
def oracle22_map():
    p = subprocess.run([sys.executable, 'oracle22.py', '--json', '/tmp/o22_for23.json'], capture_output=True, text=True)
    d = json.load(open('/tmp/o22_for23.json')); return {fp(x['s']): x['cls'] for x in d}
def run_tests():
    ok, bad = set(), set()
    for f in sorted(glob.glob('scenarios*.js')):
        r = subprocess.run(['node', f], capture_output=True, text=True, timeout=900)
        for line in (r.stdout or '').splitlines():
            m = re.match(r'(OK|FALLO)\s+([A-Za-z0-9\-]+)', line)
            if m: (ok if m.group(1) == 'OK' else bad).add(m.group(2))
    return ok, bad
def compare(stored, cur, ok, bad, checks):
    """Devuelve la lista de problemas entre un índice guardado y el recalculado (+ estado de las pruebas)."""
    pr = []; sm = {x['id']: x for x in stored}; cm = {x['id']: x for x in cur}
    for i in sorted(set(sm) | set(cm)):
        a, b = sm.get(i), cm.get(i)
        if a is None: pr.append(f'FRASE NUEVA en el reglamento {i}'); continue
        if b is None: pr.append(f'FRASE DESAPARECIDA {i}'); continue
        if a['fp'] != b['fp']: pr.append(f'REGLAMENTO CAMBIADO en {i}')
        elif a['cls'] != b['cls'] or a.get('tests') != b.get('tests'): pr.append(f'ÍNDICE DISTINTO en {i}: {a["cls"]}{a.get("tests")} ≠ {b["cls"]}{b.get("tests")}')
    for x in stored:
        for t in x.get('tests', []):
            if t not in checks and t not in ok and t not in bad: pr.append(f'PRUEBA CITADA INEXISTENTE {t} (frase {x["id"]})')
            elif t in bad: pr.append(f'PRUEBA CITADA FALLA {t} (frase {x["id"]})')
            elif t not in ok: pr.append(f'PRUEBA CITADA NO SE EJECUTÓ {t} (frase {x["id"]})')
    return pr
def pdf_check(sents):
    pdf = os.environ.get('RULES_PDF') or next((p for p in [os.path.join(HERE, 'reglamento_v1_3.pdf')] if os.path.exists(p)), None)
    if not pdf: return None, 'sin PDF en el entorno: re-extracción del PDF NO verificada (límite L3)'
    r = subprocess.run(['pdftotext', pdf, '-'], capture_output=True, text=True)
    if r.returncode: return None, 'pdftotext falló'
    words = lambda t: re.sub(r'[^a-z0-9 ]', '', norm(t))
    pw = words(r.stdout); miss = [x['id'] for x in sents if words(x['s']) not in pw]
    return miss, f'PDF {os.path.basename(pdf)}: {len(sents) - len(miss)}/{len(sents)} frases halladas literalmente (columnas pueden partir frases)'
def main():
    a = sys.argv[1:]; txt = open(TXT, encoding='utf8', errors='ignore').read()
    sents, dropped = sentences(txt); checks = load_checks(); cur = classify(copy.deepcopy(sents), checks, oracle22_map())
    if '--update' in a: json.dump(cur, open(INDEX, 'w'), ensure_ascii=False, indent=0); print('índice regenerado:', len(cur), 'frases')
    stored = json.load(open(INDEX)); ok, bad = run_tests()
    probs = compare(stored, cur, ok, bad, checks)
    # autoprueba del índice
    mut = []
    def mutant(name, f):
        s2 = copy.deepcopy(stored); f(s2); mut.append((name, bool(compare(s2, cur, ok, bad, checks))))
    mutant('frase alterada', lambda s: s[3].__setitem__('fp', 'deadbeef0000'))
    mutant('frase borrada', lambda s: s.pop(5))
    mutant('frase añadida', lambda s: s.append({'id': 'p99-1', 'pg': 99, 's': 'x y z a b', 'fp': 'ffff', 'cls': 'HUECO', 'tests': []}))
    pi = next(i for i, x in enumerate(stored) if x['cls'] == 'PROPIA')
    mutant('ID de prueba falso', lambda s: s[pi]['tests'].append('S12-p99-99'))
    mutant('prueba quitada', lambda s: s[pi].__setitem__('tests', []))
    mutant('clase cambiada a HUECO', lambda s: s[pi].__setitem__('cls', 'HUECO'))
    bad2 = set(bad) | {stored[pi]['tests'][0]}
    mut.append(('prueba citada que falla', bool(compare(stored, cur, ok, bad2, checks))))
    pdf_miss, pdf_msg = pdf_check(cur)
    from collections import Counter
    c = Counter(x['cls'] for x in cur); n = len(cur)
    print(f'ORÁCULO 23 — {n} frases indexadas ({dropped} líneas <5 palabras descartadas)')
    for k in ['PROPIA', 'MAPEADA', 'AMPLIA', 'DESCRIPTIVA', 'NO-NORMATIVA', 'HUECO']: print(f'  {k:13s} {c.get(k, 0):4d}  ({100 * c.get(k, 0) / n:.1f} %)')
    norm_n = n - c.get('NO-NORMATIVA', 0) - c.get('DESCRIPTIVA', 0); own = c.get('PROPIA', 0) + c.get('MAPEADA', 0)
    print(f'  Entre las {norm_n} frases normativas (sin las {c.get("NO-NORMATIVA", 0)} no normativas ni las {c.get("DESCRIPTIVA", 0)} descriptivas con motivo): {own} ({100 * own / norm_n:.1f} %) tienen comprobación propia ({c.get("PROPIA", 0)} la citan literalmente, {c.get("MAPEADA", 0)} están asignadas a una prueba que las cubre); {c.get("AMPLIA", 0)} dependen solo de pruebas amplias; {c.get("HUECO", 0)} sin vigilar.')
    pages = Counter(x['pg'] for x in cur if x['cls'] in ('AMPLIA', 'HUECO')); print('  Frases sin prueba propia por página:', dict(sorted(pages.items())))
    cited = {t for x in cur for t in x['tests']}; print(f'  Pruebas distintas citadas: {len(cited)} (todas existen y pasan: {not any(("INEXISTENTE" in p or "FALLA" in p or "NO SE EJECUTÓ" in p) for p in probs)}); IDs OK ejecutados: {len(ok)}, FALLO: {len(bad)}')
    print('  Autoprueba del índice:', ', '.join(f'{nm}: {"detectado" if d else "NO DETECTADO"}' for nm, d in mut))
    print('  PDF:', pdf_msg + ('' if pdf_miss is None else f'; no halladas: {pdf_miss[:10]}'))
    for p in probs: print('  ✗', p)
    if '--descriptivas' in a:
        for x in cur:
            if x['cls'] == 'DESCRIPTIVA': print(f'   [DESCRIPTIVA] {x["id"]}: {x["s"][:90]} → {x["nota"]}')
    if '--list' in a:
        want = a[a.index('--list') + 1].split(',')
        for x in cur:
            if x['cls'] in want: print(f'   [{x["cls"]}] {x["id"]}: {x["s"][:150]}')
    print('LÍMITES (parte del oráculo):'); [print('  -', l) for l in LIMITES]
    fail = bool(probs) or not all(d for _, d in mut) or c.get('HUECO', 0) > 0 or c.get('AMPLIA', 0) > 0 or bool(bad) or bool(pdf_miss)
    print('RESULTADO:', 'FALLO' if fail else 'CORRECTO'); sys.exit(1 if fail else 0)
main()
