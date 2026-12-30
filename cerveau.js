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
  movementMode:r.result[0]?.mode||null,vehicle:r.S.voiture?{minutesOnFoot:Moteur.pied(r.S.xy,r.S.voiture),confirmed:!!s.voitureSure}:'with user',
  remaining:r.S.points.length,completed:jour.filter(p=>p.status==='Validé').length,closed:jour.filter(p=>p.status==='Fermé').length,
  targetFinish:s.finMax?hm(s.finMax):null,projectedFinish:hm(r.sim.fin),currentDelayMinutes:Math.round(r.sim.fin-(s.finRef??r.sim.fin)),
  baskets:s.sansPanier?'none left':s.enMain===0?'in the car':s.portes?{inHand:s.enMain??s.portes,perTrip:s.portes}:'available',recentEvents:(s.evts||[]).slice(-8).map(({version,...e})=>e)}
}
function contexte(evt){
 const r=plan(),m=memoire();if(!r||!m)return null
 const demain=pts.filter(p=>p.day===jourSuivant(shiftDay)&&p.status==='À faire'),n=EVENEMENTS[evt.type]?.[1]||1
 return Contexte.construire(r.S,r.ordre,{evt,situation:m,version:session().version||0,verrou:tete(r.S),bref:n===1,proches:n===1&&evt.type!=='PROXIMITE'?[]:opportunites().map(p=>p.id),
  infos:id=>{const p=point(id);return {note:p.note,motif:p.motif,f2f:p.f2f}},
  demain:/DEMAIN|MULTI|FERMETURE|RETARD|FIN/.test(evt.type)&&jourSuivant(shiftDay)>0?{stops:demain.length,targetPossible:evt.id&&point(evt.id)?!!passageAutreJour(point(evt.id),jourSuivant(shiftDay)):null}:null})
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
 const tardive=(s.version||0)!==d.version,S=situation(),ici=ordreCourant(S),reste=new Set(S.points.map(p=>p.id)),connus=Contexte.numeros(rep.contexte)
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
// Uniquement des coûts mesurés : rien n'est affiché tant qu'aucune décision n'a été facturée.
function coutsMoyens(l){
 const f=(x,n)=>x.toFixed(n).replace('.',','),paye=l.filter(x=>x.cout>0);if(!paye.length)return ''
 const parJour={};for(const x of paye){const d=dateTravail(x.at);parJour[d]=(parJour[d]||0)+x.cout}
 const moy=n=>{const k=paye.filter(x=>x.niveau===n);return k.length?f(k.reduce((s,x)=>s+x.cout,0)/k.length,4)+' $ · '+Math.round(k.reduce((s,x)=>s+(x.entree||0)+(x.cache||0),0)/k.length)+' lus, '+Math.round(k.reduce((s,x)=>s+(x.sortie||0),0)/k.length)+' écrits · '+f(k.reduce((s,x)=>s+x.ms,0)/k.length/1000,1)+' s':null}
 return '<div class="logs">'+[['Validation',1],['Imprévu',2],['Stratégie du jour',3]].map(([t,n])=>moy(n)&&t+' : '+moy(n)).filter(Boolean).join('<br>')+'<br>Par journée : '+f(Object.values(parJour).reduce((a,b)=>a+b,0)/Object.keys(parJour).length,3)+' $ · appliquées '+l.filter(x=>x.resultat==='appliqué').length+', confirmées '+l.filter(x=>x.resultat==='parcours confirmé').length+', refusées '+l.filter(x=>x.resultat==='refusé').length+'</div>'
}
function reglageIA(){
 const a=acces(),l=db.ia||[],cout=l.reduce((n,x)=>n+(x.cout||0),0)
 show('Assistance intelligente',serveurActif()?'<p class="sheetPlace">Cet appareil est connecté.</p><p>'+l.length+' décision(s) · '+cout.toFixed(3).replace('.',',')+' $ au total</p>'+coutsMoyens(l)+l.slice(-12).reverse().map(x=>'<div class="logs">'+quand(x.at)+' · '+esc(x.type)+' · '+esc(x.resultat)+(x.motif?' ('+esc(x.motif)+')':'')+' · '+(x.ms/1000).toFixed(1).replace('.',',')+' s · '+(x.cout||0).toFixed(4).replace('.',',')+' $</div>').join('')+(CONFIG.essai?'<a class="wide" href="./comparer.html">Comparer avec et sans IA</a>':'')+'<button class="wide" onclick="localStorage.removeItem(\'virage-serveur\');modal.close();toast(\'Appareil déconnecté\')">Déconnecter cet appareil</button>':
 '<p class="sheetPlace">Une seule fois par appareil. Sans connexion, Virage fonctionne avec son moteur interne.</p>'+'<form id="lier"><label '+(CONFIG.serveur?'hidden':'')+'>Adresse du serveur<input name="url" type="url" required value="'+esc(a.url||CONFIG.serveur)+'" placeholder="https://…"></label><label>Code d’accès<input name="code" type="password" required autocomplete="off"></label><p id="lierErreur" role="alert"></p><button class="wide primary">Connecter</button></form>')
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
