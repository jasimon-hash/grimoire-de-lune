// Garde l'application disponible sans Internet. Ne voit jamais les fiches : elles vivent dans IndexedDB.
const V='grimoire-8',F=['./','index.html','style.css','app.js','pdf.js','manifest.webmanifest','icone-180.png','icone-192.png'];
// « reload » : prend les fichiers sur le site, jamais les copies que le navigateur garde 10 minutes
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||!(u.origin===location.origin||/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)))return;
  // réponse immédiate depuis la copie locale, mise à jour en arrière-plan
  e.respondWith(caches.open(V).then(async c=>{
    const m=await c.match(e.request,{ignoreSearch:u.origin===location.origin});
    const r=fetch(e.request,u.origin===location.origin?{cache:'no-cache'}:{}).then(x=>{if(x.ok)c.put(e.request,x.clone());return x});
    if(m){e.waitUntil(r.catch(()=>{}));return m}
    return r}));
});
