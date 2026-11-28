import json
t=open('src/index.template.html').read()
t=t.replace('/*DSP*/',open('src/dsp.js').read()).replace('/*DSP2*/',open('src/dsp2.js').read()).replace('/*MODES*/',open('src/modes.js').read()).replace('/*ENGINE*/',open('src/engine.js').read()).replace('/*LEGACY*/',open('src/legacy.js').read()).replace('/*VIDEO*/',open('src/video.js').read()).replace('/*SMART*/',open('src/smart.js').read()).replace('/*APP*/',open('src/app.js').read())
open('dist/index.html','w').write(t)
json.dump({"name":"ترتيل","short_name":"ترتيل","description":"سجّل تلاوتك ونقّيها وجمّلها","lang":"ar","dir":"rtl","start_url":"./","scope":"./","display":"standalone","orientation":"portrait","background_color":"#0b1412","theme_color":"#0b1412","icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png"},{"src":"icon-512.png","sizes":"512x512","type":"image/png","purpose":"any maskable"}]},open('dist/manifest.webmanifest','w'),ensure_ascii=False,indent=1)
open('dist/sw.js','w').write("""const C='tarteel-v12';
const FILES=['./','./index.html','./manifest.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)));self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
e.respondWith(fetch(e.request).then(res=>{if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(e.request,cp));}return res;}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('./index.html'))));});
""")
import subprocess; subprocess.run(['python3','icon.py'],check=True)
print('ok')
