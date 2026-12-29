// Lancement sans réseau. VERSION et la liste sont mises à jour par « node tests/version.mjs --ecrire ».
const VERSION='824a4cd9'
const FICHIERS=["./mobile.css?v=fd206629","./config.js?v=b1b7ab5a","./data.js?v=db685a23","./moteur.js?v=767ce4a3","./sauvegarde.js?v=9acfa188","./routing.js?v=a3efdaf6","./cerveau.js?v=f98cdcf5","./app.js?v=5fb6fdf9","./manifest.webmanifest","./icon-192.png","./icon-512.png","./apple-touch-icon.png"]
const NOM='virage-'+VERSION
self.addEventListener('install',e=>e.waitUntil(caches.open(NOM).then(c=>Promise.all(['./',...FICHIERS].map(async f=>{
 const r=await fetch(new Request(f,{cache:'reload'}));if(!r.ok)throw Error(f)
 await c.put(f,r)
})))))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(l=>Promise.all(l.filter(n=>n.startsWith('virage-')&&n!==NOM).map(n=>caches.delete(n)))).then(()=>self.clients.claim())))
self.addEventListener('message',e=>{if(e.data==='activer')self.skipWaiting()})
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(e.request.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(self.registration.scope))return
 e.respondWith(caches.open(NOM).then(async c=>(e.request.mode==='navigate'?await c.match('./'):await c.match(e.request))||fetch(e.request)))
})
