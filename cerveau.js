// Gestionnaire d'événements : le moteur du téléphone répond tout de suite, l'IA réfléchit ensuite.
// Chaque proposition de l'IA est contrôlée par le moteur avant d'être appliquée.
const EVENEMENTS={
 DEMARRAGE:['full-day-optimization',3],REORGANISATION:['full-day-optimization',3],MULTI_JOURS:['multi-day-optimization',3],
 VALIDATION:['validation-review',1],REPRISE:['validation-review',1],POSITION:['validation-review',2],HORS_ORDRE:['validation-review',2],AJOUT:['validation-review',2],
 NOTE:['note-interpretation',1],FERMETURE:['closure-analysis',2],
 REPLANIF_AUTO:['automatic-reschedule',2],REPLANIF_HEURE:['time-reschedule',2],REPLANIF_DEMAIN:['next-day-reschedule',2],
 RETARD:['late-route-recovery',2],FERMETURE_PROCHE:['late-route-recovery',2],FIN_MODIFIEE:['late-route-recovery',2],RESEAU:['late-route-recovery',2],
 AVANCE:['early-route-opportunity',2],ANTICIPE:['early-route-opportunity',2],PROXIMITE:['nearby-opportunity',1],
 VOITURE:['parking-strategy',2],BOUCLE:['walking-loop',2],MATERIEL:['material-planning',2]
}
const DELAI={1:15000,2:30000,3:60000},GROUPE=25000,GROUPE_MAX=60000
const acces=()=>lireStock('virage-serveur')||{}
const serveurActif=()=>!!(acces().url&&acces().jeton)
let file=[],fileTimer=null,enCours=null,reflexion=false
// ---- Mémoire de la journée : seulement ce qui sert à la prochaine décision ----
function memoire(){
 const s=session(),r=plan();if(!r)return null
 const jour=pts.filter(p=>p.day===shiftDay)
 return {currentDay:nomJour(shiftDay),currentTime:hm(r.S.depart),lastCompletedStop:s.anchor??null,activeStop:r.result[0]?.p.id??null,travelStarted:!!s.enRoute,
  movementMode:r.result[0]?.mode||null,vehicleMinutesOnFoot:s.voiture&&r.S.xy?Moteur.aPied(dist(s.voiture,r.S.xy)):null,
  remaining:r.S.points.length,completed:jour.filter(p=>p.status==='Validé').length,closed:jour.filter(p=>p.status==='Fermé').length,
  targetFinish:s.finMax?hm(s.finMax):null,projectedFinish:hm(r.sim.fin),currentDelayMinutes:Math.round(r.sim.fin-(s.finRef??r.sim.fin)),
  material:{basketsAvailable:!s.sansPanier},recentEvents:(s.evts||[]).slice(-8).map(({version,...e})=>e)}
}
// Contexte compact : numéros, minutes, horaires. Ni nom, ni adresse, ni position GPS.
function contexte(evt){
 const r=plan(),m=memoire();if(!r||!m)return null
 const S=r.S,pt=S.points,min=(a,b)=>Moteur.trajet(a,S.voiture&&a===S.xy?S.voiture:a,b).minutes
 const h=([a,b])=>hm(a)+'-'+hm(b)
 const eligibleStops=pt.map(q=>{
  const p=point(q.id),o={id:q.id,open:q.plages.filter(x=>x[1]>S.depart).map(h),visit:q.duree}
  if(q.incertain)o.uncertain=true
  if(q.pasAvant>S.depart)o.notBefore=hm(q.pasAvant)
  if(q.rangMin)o.postponedForStops=q.rangMin
  if(p.motif)o.postponedReason=p.motif
  if(q.panier)o.basket=true
  if(p.f2f)o.f2f=true
  if(p.note)o.note=String(p.note).slice(0,140)
  return o
 })
 const tout=pt.length<=12
 const travelMatrix={fromHere:Object.fromEntries(pt.map(q=>[q.id,Moteur.trajet(S.xy,S.voiture,q.xy).minutes])),between:Object.fromEntries(pt.map(q=>[q.id,pt.filter(x=>x!==q).map(x=>[x.id,min(q.xy,x.xy)]).sort((a,b)=>a[1]-b[1]).slice(0,tout?11:6)]))}
 const strategies=Moteur.strategies(S,r.ordre).map(x=>({name:x.nom,order:x.ordre,finish:hm(x.sim.fin),travel:x.sim.trajet,waiting:x.sim.attente,parkings:x.sim.parkings,impossible:x.sim.manques}))
 const demain=pts.filter(p=>p.day===shiftDay+1&&p.day<3&&p.status==='À faire')
 return {event:evt.type,targetStop:evt.id??null,reason:evt.motif||null,note:evt.note?String(evt.note).slice(0,300):null,details:evt.details||null,version:session().version||0,
  situation:m,currentOrder:r.ordre,eligibleStops,travelMatrix,strategies,
  constraints:{lastIfPossible:S.regles.dernier.filter(id=>pt.some(p=>p.id===id)),before:S.regles.avant.filter(x=>x.every(id=>pt.some(p=>p.id===id))),lockedFirstStop:tete(S)},
  futureOpportunities:opportunites().map(p=>p.id),tomorrow:{stops:demain.length,targetPossible:evt.id&&point(evt.id)&&shiftDay<2?!!passageAutreJour(point(evt.id),shiftDay+1):null}}
}
// ---- Événements ----
function evenement(type,data={}){
 const s=db.sessions[shiftDay]??={}
 s.version=(s.version||0)+1
 const e={type,time:clock(),version:s.version};if(data.id)e.id=data.id;if(data.motif)e.motif=data.motif;if(data.note)e.note=String(data.note).slice(0,120)
 ;(s.evts??=[]).push(e);s.evts.splice(0,Math.max(0,s.evts.length-30));save()
 if(!serveurActif()||s.state!=='on')return
 if(!navigator.onLine){s.aReprendre=true;save();return}
 const niveau=EVENEMENTS[type]?.[1]||1
 file.push({type,...data,details:data.minutes||data.ids?{minutes:data.minutes,ids:data.ids}:null,niveau,at:Date.now()})
 // Une demande en cours devenue inutile est annulée ; plusieurs validations rapprochées ne font qu'une analyse.
 if(niveau>1&&enCours){enCours.abort();enCours=null}
 clearTimeout(fileTimer)
 const attente=file.some(x=>x.niveau>1)?300:Math.max(0,Math.min(GROUPE,file[0].at+GROUPE_MAX-Date.now()))
 fileTimer=setTimeout(analyser,attente)
}
async function analyser(){
 if(!file.length||!serveurActif())return
 if(locating()){fileTimer=setTimeout(analyser,1500);return}
 const lot=file;file=[]
 const evt=lot.reduce((a,b)=>b.niveau>=a.niveau?b:a)
 let [prompt,niveau]=EVENEMENTS[evt.type]
 const [nb]=[pts.filter(p=>p.day===shiftDay&&p.status==='À faire').length]
 if(nb<2&&prompt!=='multi-day-optimization')return
 if(nb>=30&&['FERMETURE','RETARD','FERMETURE_PROCHE','RESEAU'].includes(evt.type))niveau=3
 const c=contexte(evt);if(!c)return
 // Une seule escalade possible, jamais de cascade.
 const rep=await demander(prompt,niveau,c)
 if(rep?.decision?.escalate&&niveau===1){const s=session();if(!file.length&&s.state==='on')appliquer(await demander('late-route-recovery',2,contexte(evt)||c),evt)}
 else appliquer(rep,evt)
}
async function demander(prompt,niveau,ctx){
 const a=acces(),stop=enCours=new AbortController(),t0=Date.now(),chrono=setTimeout(()=>stop.abort('lent'),DELAI[niveau])
 const j={at:t0,type:ctx.event,prompt,niveau,resultat:'échec'}
 reflexion=niveau>1;etatReflexion()
 try{
  const r=await fetch(a.url+'/decision',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+a.jeton},body:JSON.stringify({prompt,niveau,contexte:ctx}),signal:stop.signal})
  const v=await r.json().catch(()=>({}))
  Object.assign(j,v.mesure||{})
  if(!r.ok){j.motif=v.erreur||'serveur '+r.status;if(r.status===401)j.motif='appareil à reconnecter';return null}
  j.resultat='reçu';return {...v,journal:j,contexte:ctx,prompt}
 }catch{j.motif=stop.signal.reason==='lent'?'trop lent, moteur local gardé':stop.signal.aborted?'remplacée par un événement plus récent':'réseau';return null}
 finally{
  clearTimeout(chrono);j.ms=Date.now()-t0
  if(enCours===stop){enCours=null;reflexion=false;etatReflexion()}
  ;(db.ia??=[]).push(j);db.ia.splice(0,Math.max(0,db.ia.length-400));save()
 }
}
function appliquer(rep,evt){
 if(!rep)return
 const d=rep.decision,j=rep.journal,refuser=m=>{j.resultat='refusé';j.motif=m;save()},s=session()
 if(!d||s.state!=='on')return refuser('shift terminé ou réponse vide')
 if(rep.prompt==='multi-day-optimization'){j.resultat='conseil';if(d.explanation)noter(d.explanation);return save()}
 if(d.version!==rep.contexte.version)return refuser('version de planning différente de la demande')
 // Réponse tardive : les points traités entre-temps sont retirés, puis tout est contrôlé sur la situation actuelle.
 const tardive=(s.version||0)!==d.version,S=situation(),ici=ordreCourant(S),reste=new Set(S.points.map(p=>p.id)),connus=new Set(rep.contexte.eligibleStops.map(p=>p.id))
 const garde=id=>reste.has(id)||!connus.has(id)
 const prop={...d,proposedOrder:(d.proposedOrder||[]).filter(garde),deferredStops:(d.deferredStops||[]).filter(x=>garde(x.id))}
 if(tardive)prop.nextStopId=null
 if(d.decision==='KEEP'||!prop.proposedOrder.length){j.resultat='parcours confirmé';const avis=d.warnings?.[0]||(evt.type==='PROXIMITE'?d.explanation:'');if(avis){noter(avis);if(evt.niveau>1&&!modal.open)toast(avis)}return save()}
 const v=Moteur.verifier(S,prop,ici,{premier:tete(S)})
 if(!v.ok)return refuser((tardive?'réponse tardive · ':'')+v.motif)
 if(v.identique&&!v.reports.length){j.resultat='parcours confirmé';return save()}
 for(const [id,m] of v.reports){const p=point(id);if(m>maintenant()&&!(p.fixed&&minute(p.time)>=m)){p.fixed=true;p.time=hm(m)}}
 const avant=ici[0]
 adopter(v.ordre,d.explanation||'Suite réorganisée','IA')
 j.resultat='appliqué';j.gain={fin:v.sim.fin-v.ref.fin,manques:v.sim.manques.length-v.ref.manques.length};save()
 if(!modal.open&&(page===0||page===1||page===3)){render();if(v.ordre[0]!==avant||evt.niveau>1)toast(d.explanation||'Suite réorganisée')}
}
function noter(texte){const s=session();(s.decisions??=[]).push({at:Date.now(),source:'IA',texte:String(texte).slice(0,200)});save()}
function etatReflexion(){const e=$('reflexion');if(e)e.hidden=!reflexion}
// Retour du réseau : un seul résumé de la situation réelle, pas de relecture événement par événement.
window.addEventListener('online',()=>{const s=session();if(s.aReprendre){delete s.aReprendre;evenement('RESEAU')}envoyerCopie()})
// ---- Connexion de l'appareil, coûts ----
function reglageIA(){
 const a=acces(),l=db.ia||[],cout=l.reduce((n,x)=>n+(x.cout||0),0)
 show('Assistance intelligente',serveurActif()?'<p class="sheetPlace">Cet appareil est connecté.</p><p>'+l.length+' décision(s) · '+cout.toFixed(3).replace('.',',')+' $ au total</p>'+l.slice(-12).reverse().map(x=>'<div class="logs">'+quand(x.at)+' · '+esc(x.type)+' · '+esc(x.resultat)+(x.motif?' ('+esc(x.motif)+')':'')+' · '+(x.ms/1000).toFixed(1).replace('.',',')+' s · '+(x.cout||0).toFixed(4).replace('.',',')+' $</div>').join('')+'<button class="wide" onclick="localStorage.removeItem(\'virage-serveur\');modal.close();toast(\'Appareil déconnecté\')">Déconnecter cet appareil</button>':
 '<p class="sheetPlace">Une seule fois par appareil. Sans connexion, Virage fonctionne avec son moteur interne.</p><form id="lier"><label>Adresse du serveur<input name="url" type="url" required value="'+esc(a.url||CONFIG.serveur)+'" placeholder="https://…"></label><label>Code d’accès<input name="code" type="password" required autocomplete="off"></label><p id="lierErreur" role="alert"></p><button class="wide primary">Connecter</button></form>')
 const f=$('lier');if(f)f.onsubmit=async e=>{
  e.preventDefault();const v=Object.fromEntries(new FormData(f)),url=v.url.replace(/\/+$/,'')
  try{
   if(!/^https:\/\/|^http:\/\/localhost/.test(url))throw Error('L’adresse doit commencer par https://')
   const r=await fetch(url+'/appareil',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code:v.code})}),j=await r.json()
   if(!r.ok)throw Error(j.erreur||'Connexion refusée')
   localStorage.setItem('virage-serveur',JSON.stringify({url,jeton:j.jeton}));modal.close();toast('Appareil connecté');envoyerCopie()
  }catch(x){$('lierErreur').textContent=x.message==='Failed to fetch'||x.name==='TypeError'?'Serveur injoignable':x.message}
 }
}
// Copie privée de la progression sur le serveur, si l'appareil est connecté.
let copieServeurTimer,derniereCopie=0
function programmerCopie(){if(!serveurActif())return;clearTimeout(copieServeurTimer);copieServeurTimer=setTimeout(envoyerCopie,Math.max(5000,derniereCopie+60000-Date.now()))}
async function envoyerCopie(){
 if(!serveurActif()||!navigator.onLine||!db.logs.length)return
 derniereCopie=Date.now();const a=acces()
 try{await fetch(a.url+'/copie',{method:'PUT',headers:{'content-type':'application/json',authorization:'Bearer '+a.jeton},body:JSON.stringify({logs:db.logs.length,db})})}catch{}
}
async function copieServeur(){
 const a=acces()
 try{
  const r=await fetch(a.url+'/copie',{headers:{authorization:'Bearer '+a.jeton}}),v=await r.json()
  if(!r.ok||!v.db)throw Error()
  listeCopies=[{at:v.at,logs:v.logs,texte:JSON.stringify(v.db)}];confirmerCopie(v.at)
 }catch{toast('Aucune copie récupérable sur le serveur')}
}
// Reformulation facultative du récap : refusée si un établissement manque ou a été ajouté.
async function reformuler(){
 const e=$('report'),brouillon=e.innerText;toast('Rédaction en cours…')
 const r=await demander('daily-report',1,{event:'RECAP',version:0,draft:brouillon})
 const t=r?.decision?.text,noms=x=>pts.filter(p=>x.includes(p.name)).map(p=>p.id).join()
 if(!t||noms(t)!==noms(brouillon)){if(r){r.journal.resultat='refusé';r.journal.motif='établissement manquant ou ajouté';save()}return toast('Texte d’origine gardé')}
 if($('report')===e&&e.innerText===brouillon){e.textContent=t;r.journal.resultat='appliqué';save();toast('Récap reformulé · relis avant de copier')}
}
