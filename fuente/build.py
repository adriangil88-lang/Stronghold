import sys
R=lambda p:open(p).read()
parts=['web/pre.js','src/data.js','src/engine.js','src/ai_learned_v1.js','src/ai_learned.js','src/ai.js','web/learn.js','web/online.js','web/rtc.js','web/guide.js','web/view3d.js','web/docs.js','web/watch.js','web/ux.js','web/ui.js','web/polish.js','web/pwa.js']
js='\n'.join(R(p) for p in parts)
out=R('web/shell_head.html')+'<script>\n'+js+'\n</script>\n\n</body></html>\n'
open(sys.argv[1] if len(sys.argv)>1 else 'out/index.html','w').write(out)
print(len(out))

# ---- PWA: sw.js con versión nueva en cada compilación, manifiesto e iconos junto al index.html ----
import hashlib,shutil,os,glob
out=sys.argv[1] if len(sys.argv)>1 else 'out/index.html'; d=os.path.dirname(out) or '.'
ver='stronghold-'+hashlib.sha1(open(out,'rb').read()).hexdigest()[:10]
big=[]
for p in sorted(glob.glob('out/pkg/docs/*.pdf')): big.append(os.path.relpath(p,'out/pkg'))
for p in sorted(glob.glob('out/pkg/hq/*')): big.append(os.path.relpath(p,'out/pkg'))
sw=R('web/pwa/sw.template.js').replace('__VERSION__',ver).replace('__BIG__',__import__('json').dumps(big))
open(os.path.join(d,'sw.js'),'w').write(sw)
for f in ['manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png']: shutil.copy('web/pwa/'+f,os.path.join(d,f))
print('sw',ver,len(big),'ficheros grandes')
