// Lancement sans réseau. VERSION et la liste sont mises à jour par « node tests/version.mjs --ecrire ».
const VERSION='2d604bba'
const FICHIERS=["./mobile.css?v=ff5737d0","./ecran.css?v=eccdcfae","./config.js?v=2885f536","./data.js?v=348a0d77","./trajets.js?v=5d919b12","./carte.js?v=9d37a307","./moteur.js?v=343cf0a4","./sauvegarde.js?v=9acfa188","./routing.js?v=8d67fdea","./fond.js?v=699e6b12","./contexte.js?v=14e32e46","./cerveau.js?v=fd6c66b6","./app.js?v=c90ed722","./manifest.webmanifest","./icon-192.png","./icon-512.png","./apple-touch-icon.png"]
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
