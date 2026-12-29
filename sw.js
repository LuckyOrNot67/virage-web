// Lancement sans réseau. VERSION et la liste sont mises à jour par « node tests/version.mjs --ecrire ».
const VERSION='6c5aef7f'
const FICHIERS=["./mobile.css?v=0da7ac4e","./ecran.css?v=78cddd47","./config.js?v=2885f536","./data.js?v=4f8116ec","./trajets.js?v=0d6eb94d","./carte.js?v=4b626385","./moteur.js?v=8b756745","./sauvegarde.js?v=9acfa188","./routing.js?v=122f0420","./fond.js?v=34e5b19b","./contexte.js?v=14e32e46","./cerveau.js?v=98ca09ff","./app.js?v=f723480b","./manifest.webmanifest","./icon-192.png","./icon-512.png","./apple-touch-icon.png"]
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
 e.respondWith(caches.open(NOM).then(async c=>(e.request.mode==='navigate'&&/\/(index\.html)?$/.test(u.pathname)?await c.match('./'):await c.match(e.request))||fetch(e.request)))
})
