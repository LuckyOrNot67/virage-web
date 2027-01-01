// Protection de la progression : lecture sans plantage, copies automatiques, export et restauration.
// La clé principale reste celle de la version précédente, dans le même format.
const CLE='virage-liege-20261228',COPIE='virage-copie'
let lectureAbimee=false
function chargerDb(){
 const valide=v=>v&&Array.isArray(v.points)&&v.points.length&&Array.isArray(v.logs)
 const brut=localStorage.getItem(CLE)
 const v=lireStock(CLE)
 if(valide(v)||(v&&Array.isArray(v.points)))return v
 if(brut){
  lectureAbimee=true
  try{localStorage.setItem('virage-illisible',brut)}catch{}
 }
 const c=lireStock(COPIE)
 return valide(c)?c:null
}
const base=()=>new Promise((ok,ko)=>{
 const r=indexedDB.open('virage',1)
 r.onupgradeneeded=()=>r.result.createObjectStore('copies',{keyPath:'at'})
 r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)
})
const demande=r=>new Promise((ok,ko)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)})
let copieTimer
function copier(){
 clearTimeout(copieTimer)
 copieTimer=setTimeout(async()=>{
  try{
   const texte=JSON.stringify(db)
   localStorage.setItem(COPIE,texte)
   const b=await base(),t=b.transaction('copies','readwrite').objectStore('copies')
   await demande(t.put({at:Date.now(),logs:db.logs.length,texte}))
   const cles=await demande(t.getAllKeys())
   for(const k of cles.slice(0,Math.max(0,cles.length-60)))t.delete(k)
   b.close()
  }catch{}
 },700)
}
async function copies(){
 try{const b=await base(),l=await demande(b.transaction('copies').objectStore('copies').getAll());b.close();return l.reverse()}catch{return []}
}
const quand=t=>new Date(t).toLocaleString('fr-BE',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Brussels'})
function remplacer(v){
 if(!v||!Array.isArray(v.points)||!v.points.length||!Array.isArray(v.logs))return toast('Ce fichier n’est pas une sauvegarde Virage')
 localStorage.setItem('virage-avant-restauration',JSON.stringify(db))
 localStorage.setItem(CLE,JSON.stringify(v));location.reload()
}
let listeCopies=[]
async function sauvegardes(){
 listeCopies=await copies()
 const vues=listeCopies.filter((c,i)=>i===0||c.logs!==listeCopies[i-1].logs).slice(0,8)
 show('Sauvegardes','<p class="sheetPlace">Une copie est faite automatiquement après chaque action.</p><button class="wide primary" onclick="exporter()">Exporter ma progression</button><button class="wide" onclick="$(\'restaure\').click()">Restaurer depuis un fichier</button><input id="restaure" type="file" hidden accept=".json,application/json" onchange="lireSauvegarde(this.files[0])">'+(vues.length?'<h3 style="margin:18px 0 8px">Copies sur ce téléphone</h3>'+vues.map(c=>'<button class="wide" onclick="confirmerCopie('+c.at+')">'+quand(c.at)+' · '+c.logs+' actions</button>').join(''):'')+(serveurActif()?'<button class="wide" onclick="copieServeur()">Récupérer la copie du serveur</button>':''))
}
function confirmerCopie(at){
 const c=listeCopies.find(x=>x.at===at);if(!c)return
 show('Restaurer cette copie ?','<p class="sheetPlace">'+quand(at)+' · '+c.logs+' actions (actuellement '+db.logs.length+'). L’état actuel sera gardé de côté.</p><button class="wide primary" onclick="remplacer(JSON.parse(listeCopies.find(x=>x.at==='+at+').texte))">Restaurer</button><button class="wide" onclick="sauvegardes()">Annuler</button>')
}
async function exporter(){
 const nom='virage-'+new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Brussels'})+'.json'
 const f=new File([JSON.stringify({format:'virage-sauvegarde-1',at:Date.now(),import:lireStock('virage-import'),db})],nom,{type:'application/json'})
 if(navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]});return}catch(e){if(e.name==='AbortError')return}}
 const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=nom;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
async function lireSauvegarde(f){
 if(!f)return
 try{
  const v=JSON.parse(await f.text()),d=v.format==='virage-sauvegarde-1'?v.db:v
  if(!Array.isArray(d?.points)||!d.points.length||!Array.isArray(d.logs))throw Error()
  if(d.points.some(q=>!Number.isSafeInteger(q.id)))throw Error()
  window.aRestaurer={d,imp:v.import||null}
  show('Restaurer ce fichier ?','<p class="sheetPlace">'+d.logs.length+' actions dans le fichier, '+db.logs.length+' actuellement. L’état actuel sera gardé de côté.</p><button class="wide primary" onclick="if(aRestaurer.imp)localStorage.setItem(\'virage-import\',JSON.stringify(aRestaurer.imp));remplacer(aRestaurer.d)">Restaurer</button><button class="wide" onclick="modal.close()">Annuler</button>')
 }catch{toast('Fichier illisible · rien n’a été modifié')}
}
// Au démarrage : si une copie contient plus d'actions que l'état lu, la proposer. Jamais d'écrasement automatique.
async function verifierCopies(){
 navigator.storage?.persist?.().catch(()=>{})
 const c=(await copies()).sort((a,b)=>b.logs-a.logs||b.at-a.at)[0]
 if(lectureAbimee&&c&&c.logs>db.logs.length&&!modal.open){listeCopies=[c];return confirmerCopie(c.at)}
 if(lectureAbimee)toast('Sauvegarde abîmée mise de côté · dernière copie utilisée')
}
// Hors connexion et mises à jour.
let nouvelleVersion=null
function installer(){
 if(!('serviceWorker' in navigator)||!/^https:|^http:\/\/localhost/.test(location.href))return
 navigator.serviceWorker.register('./sw.js').then(r=>{
  const pret=()=>{if(r.waiting&&navigator.serviceWorker.controller){nouvelleVersion=r.waiting;if(!modal.open&&page===0&&!swipe)render()}}
  pret()
  r.addEventListener('updatefound',()=>r.installing?.addEventListener('statechange',pret))
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)r.update().catch(()=>{})})
 }).catch(()=>{})
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(nouvelleVersion)location.reload()})
}
// Jamais pendant un shift : le bouton n'apparaît qu'avant ou après.
function bandeauVersion(){
 return nouvelleVersion&&session().state!=='on'?'<button class="light wide" onclick="nouvelleVersion.postMessage(\'activer\')">Une nouvelle version est disponible · Installer</button>':''
}
