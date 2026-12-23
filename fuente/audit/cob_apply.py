# Aplica líneas "pX-N | T1,T2 | nota" (prueba existente que la cubre) o "pX-N | D | motivo" (descriptiva) a cobertura_frases.json
import json,sys,os
f='cobertura_frases.json'; d=json.load(open(f)) if os.path.exists(f) else {}
for line in open(sys.argv[1],encoding='utf8'):
    line=line.strip()
    if not line or line.startswith('#'): continue
    sid,t,note=[x.strip() for x in line.split('|',2)]
    d[sid]={'d':note} if t=='D' else {'t':[x.strip() for x in t.split(',')],'n':note}
json.dump(d,open(f,'w'),ensure_ascii=False,indent=0,sort_keys=True); print(len(d),'entradas')
