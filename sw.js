// Lancement sans réseau. VERSION et la liste sont mises à jour par « node tests/version.mjs --ecrire ».
const VERSION='e21720b4'
const FICHIERS=["./mobile.css?v=ff5737d0","./ecran.css?v=bfecf045","./maplibre.js?v=b7943ba4","./config.js?v=2885f536","./data.js?v=348a0d77","./trajets.js?v=5d919b12","./carte.js?v=9d37a307","./moteur.js?v=337baf23","./sauvegarde.js?v=9acfa188","./routing.js?v=2d01905a","./rues.js?v=4896c88d","./monde.js?v=5eee31d8","./fond.js?v=2cd735f8","./contexte.js?v=14e32e46","./cerveau.js?v=fd6c66b6","./semaine.js?v=7cf9fe0b","./avance.js?v=c7caebf3","./app.js?v=af8e3128","./manifest.webmanifest","./icon-192.png","./icon-512.png","./apple-touch-icon.png"]
const NOM='virage-'+VERSION
self.addEventListener('install',e=>e.waitUntil(caches.open(NOM).then(c=>Promise.all(['./',...FICHIERS].map(async f=>{
 const r=await fetch(new Request(f,{cache:'reload'}));if(!r.ok)throw Error(f)
 await c.put(f,r)
})))))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(l=>Promise.all(l.filter(n=>n.startsWith('virage-')&&n!==NOM).map(n=>caches.delete(n)))).then(()=>self.clients.claim())))
self.addEventListener('message',e=>{if(e.data==='activer')self.skipWaiting()})
// Carte du monde : les zones déjà vues restent disponibles sans réseau, dans la limite de 900 morceaux.
async function carteMonde(q,u){
 const c=await caches.open('carte-monde'),vu=await c.match(u.href),fixe=u.pathname!=='/planet';if(vu&&fixe)return vu
 try{const r=await fetch(q);if(r.ok)c.put(u.href,r.clone()).then(async()=>{const l=await c.keys();if(l.length>900)for(const x of l.slice(0,l.length-800))await c.delete(x)}).catch(()=>{});return r}catch(e){if(vu)return vu;throw e}
}
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(e.request.method==='GET'&&u.host==='tiles.openfreemap.org')return e.respondWith(carteMonde(e.request,u))
 if(e.request.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(self.registration.scope))return
 e.respondWith(caches.open(NOM).then(async c=>(e.request.mode==='navigate'&&/\/(index\.html)?$/.test(u.pathname)?await c.match('./'):await c.match(e.request))||fetch(e.request)))
})
