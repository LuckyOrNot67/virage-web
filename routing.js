// Repères de quartier approximatifs, remplacés par ICAR si l'adresse correspond.
const zones=source.zones||{}
// Trajets réels embarqués, complétés pour les adresses ajoutées ou importées.
let TR=lireStock('virage-trajets');if(!TR?.noeuds||TR.base!==TRAJETS.date)TR=TRAJETS
Moteur.charger(TR)
let fix=null,gpsMsg='',lastWatch=0,routeCache=null
const geo=p=>TR.noeuds[p.addr]||db.places?.[p.addr]||(seed.find(q=>q.id===p.id)?.addr===p.addr?zones[p.id]:null)
const dist=Moteur.dist
async function lookup(d){
 const targets=pts.filter(p=>p.day===d&&p.addr&&!TR.noeuds[p.addr]&&!db.places?.[p.addr])
 const clean=x=>x.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'')
 for(let i=0;i<targets.length;i+=7){
 let batch=targets.slice(i,i+7),keys=batch.map(p=>{
 let [street,zip]=p.addr.split(', '),m=street.match(/^(.*?)\s+(\d+)/)
 if(!m||!zip)return null
 let word=m[1].split(/[ ’'-]/).sort((a,b)=>b.length-a.length)[0]
 return {p,num:m[2],street:clean(m[1]),zip:zip.slice(0,4),word}
 }).filter(Boolean)
 if(!keys.length)continue
 let where=keys.map(k=>"(CODE_POSTAL='"+k.zip+"' AND ADR_NUMERO='"+k.num+"' AND UPPER(RUE_NM) LIKE '%"+k.word.toUpperCase()+"%')").join(' OR ')
 try{
 let params=new URLSearchParams({where,outFields:'RUE_NM,ADR_NUMERO,CODE_POSTAL',returnGeometry:'true',outSR:'4326',f:'json'})
 let res=await fetch('https://geoservices.wallonie.be/arcgis/rest/services/DONNEES_BASE/ICAR_ADR_PT/MapServer/1/query?'+params,{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8500)})
 let data=await res.json()
 if(!data.features)break
 for(let {attributes:a,geometry:g} of data.features){
 let k=keys.find(k=>k.zip===a.CODE_POSTAL&&k.num===a.ADR_NUMERO&&clean(a.RUE_NM)===k.street)
 const z=seed.find(q=>q.id===k?.p.id)?.addr===k?.p.addr?zones[k?.p.id]:null
 if(k&&g&&(!z||dist([g.y,g.x],z)<8)){db.places??={};db.places[k.p.addr]=[g.y,g.x]}
 }
 save();refreshRoute()
 }catch{break}
 }
 completerTrajets()
}
// Vraies durées pour les lieux qui n'en ont pas encore. Seules les coordonnées des établissements sont envoyées, jamais ta position.
let trajetsEnCours=false
async function completerTrajets(){
 const ajout={}
 for(const p of pts)if(p.day!==EXCLUS&&p.addr&&!TR.noeuds[p.addr]&&db.places?.[p.addr])ajout[p.addr]=db.places[p.addr]
 const actifs=new Set(pts.map(p=>p.addr)),noeuds=Object.fromEntries([...Object.entries(TR.noeuds).filter(([a])=>a.startsWith('P:')||actifs.has(a)),...Object.entries(ajout)])
 const l=Object.values(noeuds);if(!Object.keys(ajout).length||l.length>100||trajetsEnCours||!navigator.onLine)return
 trajetsEnCours=true
 try{
  const table=async(profil,mode,a)=>{
   const r=await(await fetch('https://routing.openstreetmap.de/routed-'+profil+'/table/v1/'+mode+'/'+l.map(x=>x[1]+','+x[0]).join(';')+'?annotations='+a,{signal:AbortSignal.timeout(20000)})).json()
   if(r.code!=='Ok'||r.durations.some(x=>x.some(v=>v===null)))throw Error(r.code)
   return r
  }
  const pied=await table('foot','foot','duration');await new Promise(r=>setTimeout(r,1200))
  const auto=await table('car','driving','duration,distance'),plat=(m,f)=>m.map(r=>r.map(v=>Math.round(v/f)))
  TR={base:TRAJETS.date,noeuds,pied:plat(pied.durations,6),auto:plat(auto.durations,6),km:plat(auto.distances,100)}
  localStorage.setItem('virage-trajets',JSON.stringify(TR));Moteur.charger(TR);routeCache=null
  for(const d of JOURS)if(db.sessions[d])delete db.sessions[d].optCle
  save();refreshRoute()
 }catch{}
 trajetsEnCours=false
}
function fresh(){return fix&&Date.now()-fix.at<90000&&day===shiftDay?fix.xy:null}
// Nouvelle position : seuls les chiffres changent. L'écran n'est redessiné que si l'arrêt ou un bandeau change, pour ne jamais perdre une touche.
let vuEcran=''
function actualiser(){
 routeCache=null;noterRoute()
 if(modal.open||swipe)return
 if(page===1)return doigts.size||elan?0:render()
 if(page!==0)return tick()
 const k=(pending()[0]?.id||'')+bandeauIci()+gpsMsg
 if(k!==vuEcran){vuEcran=k;render()}else{tick();peindreCarte()}
}
function refreshRoute(){
 routeCache=null
 if(modal.open||swipe)return
 if(page===1||page===0)render();else tick()
}
let generation=0
function disconnect(){
 generation++
 if(watch!==null)navigator.geolocation?.clearWatch(watch)
 watch=null;fix=null;gpsMsg='';routeCache=null
}
function connect(){
 disconnect()
 if(session().state==='end'){vu=null;try{localStorage.removeItem('virage-position')}catch{}}
 if(!db.gpsEnabled||session().state!=='on')return;lastWatch=0
 if(!navigator.geolocation){gpsMsg='GPS indisponible';return}
 gpsMsg='Position en cours…'
 const token=generation
 setTimeout(()=>{if(token===generation&&gpsMsg==='Position en cours…'){gpsMsg='Position indisponible';refreshRoute()}},12000)
 ecouter()
}
const GPS_OPTIONS={enableHighAccuracy:true,maximumAge:0,timeout:15000}
let ecouteDepuis=0,gpsDemande=0,allure=0
function ecouter(){
 const token=generation;ecouteDepuis=Date.now()
 try{
  if(watch!==null)navigator.geolocation.clearWatch(watch)
  watch=navigator.geolocation.watchPosition(r=>positionLue(r,token),e=>positionRatee(e,token),GPS_OPTIONS)
 }catch{gpsMsg='GPS indisponible'}
}
function positionLue(r,token){
 if(token!==generation)return
 // Date de mesure absurde (déjà vu sur iPhone) : la position vient d'arriver, elle est actuelle.
 const at=Math.abs(Date.now()-r.timestamp)>86400000?Date.now():r.timestamp
 if(r.coords.accuracy>160){if(!fresh())gpsMsg='Signal imprécis';refreshRoute();return}
 if(fix&&at<fix.at)return
 const avant=fix
 fix={xy:[r.coords.latitude,r.coords.longitude],at,acc:Math.round(r.coords.accuracy)}
 const dt=avant?(fix.at-avant.at)/1000:0
 allure=r.coords.speed>=0&&r.coords.speed!=null?r.coords.speed:dt>3&&dt<60?dist(avant.xy,fix.xy)*1000/dt:0
 gpsMsg='';mouvement(fix,r.coords.speed);presence();retenir(fix);positionRecue(fix.xy)
 if(Date.now()-lastWatch>3000){lastWatch=Date.now();actualiser()}else if(page<2&&!modal.open)repeindre()
}
// Un signal manqué n'efface pas la dernière position : seul un refus la retire.
function positionRatee(e,token){
 if(token!==generation)return
 if(e.code===1){fix=null;gpsMsg='Accès GPS refusé'}else if(!fresh())gpsMsg='Signal GPS indisponible'
 refreshRoute()
}
// L'iPhone n'envoie plus rien quand on ne bouge pas, et fige parfois l'écoute : l'app redemande elle-même.
function demanderPosition(){
 if(document.hidden||!db.gpsEnabled||session().state!=='on'||gpsMsg==='Accès GPS refusé'||!navigator.geolocation)return
 const age=fix?Date.now()-fix.at:Infinity,token=generation;if(age<4000||Date.now()-gpsDemande<15000)return
 if(age>30000&&Date.now()-ecouteDepuis>30000)ecouter()
 gpsDemande=Date.now()
 try{navigator.geolocation.getCurrentPosition?.(r=>{gpsDemande=0;positionLue(r,token)},e=>{gpsDemande=0;positionRatee(e,token)},GPS_OPTIONS)}catch{gpsDemande=0}
}
// Tout se passe sur le téléphone : aucun appel à l'IA, aucun crédit.
setInterval(demanderPosition,5000)
// Dernière position vue, gardée sur ce téléphone seulement : elle n'entre ni dans les copies ni dans l'export.
let vu=null
try{vu=JSON.parse(localStorage.getItem('virage-position')||'null')}catch{}
function retenir(f){vu={...vu,xy:f.xy,at:f.at};try{localStorage.setItem('virage-position',JSON.stringify(vu))}catch{}}
// Position actuelle, sinon la dernière vue si elle est plus récente que le dernier point fait, sinon ce point.
function positionConnue(s){
 if(fresh())return fresh()
 if(vu&&s.state==='on'&&Date.now()-vu.at<1800000&&vu.at>(s.anchorA||0))return vu.xy
 const a=point(s.anchor);return a&&geo(a)||null
}
// Trop rapide pour être à pied : la voiture est avec toi. Fonctionne aussi au retour de Waze, en comparant avec la dernière position vue.
let jalon=null
function mouvement(f,vitesse){
 if(f.acc>80)return
 jalon??=vu&&Date.now()-vu.at<7200000?vu:null
 if(!jalon){jalon=f;return}
 const k=dist(jalon.xy,f.xy),h=(f.at-jalon.at)/3600000,roule=vitesse>6||(k>=.35&&h>0&&k/h>8.5)
 if(roule){jalon=f;voitureSuit(f.xy)}
 else if(k>=.35||h>.05)jalon=f
 // Arrivé à un arrêt prévu en voiture, app fermée pendant la route : elle n'est plus à l'arrêt précédent.
 const p=point(vu?.auto),s=session()
 if(p&&dist(f.xy,geo(p))<.3){delete vu.auto;if(!s.voiture||dist(s.voiture,geo(p))>.7)voitureSuit(f.xy)}
}
function voitureSuit(xy){
 const s=session();if(s.state!=='on')return
 s.voiture=xy;s.voitureSure=false;delete s.aPied;delete s.voitureDoute;routeCache=null;save()
}
// Le prochain arrêt se fait en voiture : retenu, pour ne pas la croire restée à l'arrêt précédent.
function noterRoute(){
 const c=session().state==='on'&&!locating()&&plan()?.result[0];if(!c||!vu)return
 if(c.mode==='voiture')vu.auto=c.p.id;else if(vu.auto&&vu.auto!==c.p.id)delete vu.auto
}
// ---- Arrivée à un établissement : signalée, jamais validée toute seule ----
// Plus aucun signal depuis quelques secondes : le téléphone ne bouge plus.
const surPlace=p=>!!(p&&fresh()&&fix.acc<=80&&(allure<3||Date.now()-fix.at>7000)&&geo(p)&&dist(fix.xy,geo(p))<=.08+Math.min(fix.acc,40)/1000)
const aFaireIci=()=>pts.filter(p=>p.day===shiftDay&&p.status==='À faire')
function presence(){
 vu??={};const l=vu.passes??={}
 const s=session();if(s.voiture&&!s.aPied&&pts.some(p=>p.day===shiftDay&&surPlace(p))){s.aPied=true;save()}
 for(const p of aFaireIci())if(surPlace(p)){const x=l[p.id];if(x&&Date.now()-x.fin<900000)x.fin=Date.now();else l[p.id]={debut:Date.now(),fin:Date.now()}}
 for(const id in l)if(Date.now()-l[id].fin>5400000||point(+id)?.status!=='À faire')delete l[id]
}
// Un autre établissement que l'arrêt affiché : celui où tu es, sinon celui où tu es resté au moins une minute sans valider.
function bandeauIci(){
 if(session().state!=='on'||!fresh())return ''
 const suite=pending()[0]?.id,l=aFaireIci(),ici=l.filter(p=>p.id!==suite&&surPlace(p)).sort((a,b)=>dist(fix.xy,geo(a))-dist(fix.xy,geo(b)))[0]
 const passe=ici?null:l.filter(p=>{const x=vu?.passes?.[p.id];return x&&!surPlace(p)&&x.fin-x.debut>=60000}).sort((a,b)=>vu.passes[b.id].fin-vu.passes[a.id].fin)[0],p=ici||passe
 return p?'<button class="proche" onclick="validatePoint('+p.id+')">'+I('ok')+'<span>'+(ici?'Tu es à : ':'Passé à '+hm(minuteDe(vu.passes[p.id].fin))+' : ')+'<b>'+esc(p.name)+'</b></span><b>Valider</b></button>':''
}
const minuteDe=t=>{const [h,m]=new Date(t).toLocaleTimeString('fr-BE',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Brussels'}).split(':');return h*60+ +m}
function gpsSwitch(){
 db.gpsEnabled=!db.gpsEnabled;save();connect();render()
}
const regles=source.regles||{}
const duree=p=>regles.durees?.[p.id]||(p.f2f?10:7+2*Math.max(0,(p.supports?.length||0)-1))
const nomJour=d=>(days[d]||'').split(' ')[0].toLowerCase()
// Heure de travail : jusqu'à 5h du matin, on est encore dans la journée commencée la veille.
const DEBUT_JOUR=300
const minute=t=>{const m=mins(t);return m<DEBUT_JOUR?m+1440:m}
// Avant 5h, la journée du jour même peut déjà être affichée : là, il est vraiment tôt le matin.
const maintenant=()=>DATES[shiftDay]===dateReelle()?mins(clock()):minute(clock())
const auMoteur=(p,d=p.day)=>{
 const h=Moteur.plages(p.hours,{jour:nomJour(d),note:p.note,prevu:p.time})
 const plages=p.until?h.plages.map(([a,b])=>[a,Math.min(b,minute(p.until))]).filter(([a,b])=>b>a):h.plages
 return {id:p.id,xy:geo(p),place:TR.noeuds['P:'+p.park]||null,plages,incertain:h.incertain,duree:duree(p),pasAvant:p.fixed?minute(p.time):0,rangMin:p.later||0,midi:/priorit[ée]\s+(au\s+)?midi/i.test(p.note||''),avance:!!p.avance,panier:p.facing!=='Non'}
}
// Premier passage possible pour un point à partir de t, visite complète comprise.
function slot(p,t){
 if(t<DEBUT_JOUR)t+=1440
 const c=Moteur.creneau(auMoteur(p,p.day??shiftDay),t)
 return c?{m:c.m,end:c.fin,wait:c.attente}:{m:t,end:0,wait:0}
}
// L'app ne cherche pas à savoir quand tu te gares : un arrêt sur la route peut être un embouteillage.
// La marche vers la voiture ne compte que si tu l'as enregistrée, ou si tu as été vu à un établissement depuis le dernier trajet rapide.
// À plus d'un quart d'heure de marche, l'estimation n'est plus crue : tu es revenu en voiture. L'app ne demande jamais.
const voitureConnue=(s,xy)=>!s.voiture||!(s.voitureSure||s.aPied)?null:!xy||Moteur.pied(xy,s.voiture)<=MARCHE_CREDIBLE?s.voiture:null
const MARCHE_CREDIBLE=15
function situation(d=shiftDay,points){
 const s=session(d),live=d===shiftDay&&s.state,ancre=point(s.anchor)
 const xy=d===shiftDay?positionConnue(s):(ancre&&geo(ancre))||null
 return {depart:live||d===shiftDay?maintenant():0,xy,engage:!!(live&&s.anchor),voiture:voitureConnue(s,xy),enMain:s.enMain??undefined,portes:s.portes||0,finMax:s.finMax||0,sansPanier:!!s.sansPanier,
  regles:{dernier:regles.dernier||[],avant:regles.avant||[]},
  points:(points||pts.filter(p=>p.day===d&&p.status==='À faire')).map(p=>{const q=auMoteur(p,d);if(!s.anchor&&regles.pasEnPremier?.[d]?.includes(p.id))q.rangMin=Math.max(q.rangMin,1);return q})}
}
// ---- Journées pas encore commencées ----
// Chaque journée garde son propre ordre optimisé. Dès que ses points, horaires ou consignes changent, elle est recalculée,
// quelle que soit l'action d'origine : report, avance, retrait, ajout, modification, annulation, restauration.
// Le premier élément change avec la méthode de calcul, pour que l'ordre déjà enregistré soit refait.
const cleJour=d=>JSON.stringify(['zones',pts.filter(p=>p.day===d&&p.status==='À faire').map(p=>[p.id,p.addr,p.hours,p.note,p.fixed?p.time:'',p.until||'',p.later||0,!!p.f2f,p.facing]).sort((a,b)=>a[0]-b[0]),session(d).finMax||0,!!session(d).sansPanier,session(d).portes||0])
function debutJour(d,l){
 const prevu=Math.min(540,...l.filter(p=>p.time&&!p.fixed).map(p=>mins(p.time)).filter(m=>m>=360))
 return DATES[d]===dateTravail()?Math.max(prevu,maintenant()):prevu
}
function situationPrevue(d,l=pts.filter(p=>p.day===d&&p.status==='À faire')){return {...situation(d,l),depart:debutJour(d,l),voiture:null,xy:null}}
function joursAJour(){
 const faits=[]
 for(const d of JOURS.filter(d=>d>=shiftDay)){
  const s=session(d),k=cleJour(d);if(s.optCle===k||s.state==='end')continue
  if(d===shiftDay&&s.state){
   if(s.state==='on'&&!locating()&&recalculer('Suite recalculée après un changement',{fort:true}))faits.push(d)
   if(!locating())s.optCle=k
   continue
  }
  const l=pts.filter(p=>p.day===d&&p.status==='À faire'),t=db.sessions[d]??={}
  if(!l.length){delete t.ordre;delete t.prevu;t.optCle=k;continue}
  const S=situationPrevue(d,l),ids=new Set(l.map(p=>p.id)),initial=(t.ordre||[]).filter(id=>ids.has(id))
  let sim=Moteur.simuler(S,Moteur.optimiser(S,{initial,essais:25000}))
  // Petite journée : partir plus tard si l'on finit à la même heure sans perdre un point, au lieu d'attendre devant des portes fermées.
  if(l.length<=12)for(let h=S.depart+30,fin=sim.fin,n=sim.manques.length;h<fin;h+=30){
   const S2={...S,index:null,depart:h},b=Moteur.simuler(S2,Moteur.optimiser(S2,{initial,essais:2500}))
   if(b.manques.length<=n&&b.fin<=fin+10)sim=b
  }
  t.ordre=[...sim.etapes.map(e=>e.id),...sim.manques];t.prevu=Object.fromEntries(sim.etapes.map(e=>[e.id,e.passage]));t.impossibles=sim.manques;t.finPrevue=sim.fin;t.optCle=k
  faits.push(d)
 }
 if(faits.length)localStorage.setItem(key,JSON.stringify(db))
 return faits
}
let joursTimer
function programmerJours(){clearTimeout(joursTimer);joursTimer=setTimeout(()=>{if(joursAJour().length&&!modal.open&&!swipe&&!document.activeElement?.matches('input,textarea,select')&&(page===3||page===0))render()},120)}
// L'ordre retenu est mémorisé : il ne change que sur un événement, jamais tout seul à chaque minute.
function ordreCourant(S){
 const s=session(),ids=new Set(S.points.map(p=>p.id))
 let o=(s.ordre||[]).filter(id=>ids.has(id))
 const nouveaux=S.points.map(p=>p.id).filter(id=>!o.includes(id))
 if(!o.length&&nouveaux.length>1)o=Moteur.optimiser(S)
 else for(const id of nouveaux){
  let mieux=null
  for(let k=s.enRoute&&o[0]===s.enRoute?1:0;k<=o.length;k++){const e=[...o.slice(0,k),id,...o.slice(k)],c=Moteur.simuler(S,e).cout;if(!mieux||c<mieux.c)mieux={e,c}}
  o=mieux.e
 }
 if(s.ordre?.join()!==o.join()){s.ordre=o;save()}
 return o
}
function plannedMinute(p){return Math.max(p.fixed?minute(p.time):0,session(day).baseline?.[p.id]??minute(p.time))}
function plan(){
 if(!liveDay()||locating()||day===3)return null
 const s=session(),S=situation(),ordre=ordreCourant(S)
 const key=JSON.stringify([S,ordre])
 if(routeCache?.key===key)return routeCache
 const sim=Moteur.simuler(S,ordre),calc={}
 const result=sim.etapes.map(e=>{
  const p=point(e.id)
  calc[p.id]={m:e.passage,delta:e.passage-plannedMinute(p),warn:e.attente?'Attendre l’ouverture':e.marge<20?'Fermeture proche':''}
  return {p,loc:geo(p),km:e.km,drive:e.trajet,arrival:e.arrivee,walk:e.mode==='pied',mode:e.mode,parking:e.parking,retour:e.retour,materiel:e.materiel,m:e.passage,end:e.ferme,wait:e.attente,marge:e.marge,fin:e.fin}
 })
 const missed=sim.manques.map(id=>{
  const p=point(id),v=Moteur.creneau(auMoteur(p),S.depart)
  calc[id]={m:S.depart,delta:0,warn:'Sans créneau',cause:v&&S.finMax?'Après ton heure de fin':'Plus de créneau aujourd’hui'}
  return {p}
 })
 return routeCache={key,S,ordre,sim,result,calc,missed,anchor:point(s.anchor)}
}
// Retenir un nouvel ordre : les heures prévues suivent, l'écart de la journée reste mesuré depuis le départ.
function adopter(ordre,raison,source='Virage'){
 const s=session(),avant=s.ordre||[]
 s.ordre=ordre;s.pin=ordre[0];routeCache=null
 const p=plan()
 if(p){s.baseline={...s.baseline,...Object.fromEntries(p.result.map(c=>[c.p.id,c.m]))};s.finVue=p.sim.fin;s.finRef??=p.sim.fin;routeCache=null}
 if(raison&&avant.join()!==ordre.join())(s.decisions??=[]).push({at:Date.now(),source,texte:raison}),s.decisions.splice(0,Math.max(0,s.decisions.length-30))
 save()
}
const tete=S=>{
 const s=session(),p=S.points.find(q=>q.id===s.enRoute)
 return p&&Moteur.simuler(S,[p.id]).etapes.length?p.id:null
}
// Recalcul local immédiat. Le parcours en place est gardé si le gain est faible.
// « fort » : événement marquant (hors ordre, fermeture, report), toute la suite est rejouée au moindre gain réel.
function recalculer(raison,{force=false,fort=false}={}){
 if(session().state!=='on'||locating())return false
 const s0=session(),S=situation(),ici=ordreCourant(S),t=tete(S)
 s0.optCle=cleJour(shiftDay)
 if(S.points.length<2)return false
 const o=Moteur.optimiser(S,{initial:ici,fixe:t!==null?[t]:[]}),a=Moteur.simuler(S,ici),b=Moteur.simuler(S,o),gain=a.cout-b.cout
 const bloque=a.manques.length>b.manques.length||(a.etapes[0]?.attente>Moteur.ATTENTE_MAX&&b.etapes[0]?.attente<=Moteur.ATTENTE_MAX)
 if(!force&&!bloque&&gain<(fort?1:o[0]===ici[0]?5:12))return false
 if(o.join()===ici.join())return false
 adopter(o,raison);return true
}
// Surveillance de la journée : à chaque minute, sans rien changer si tout va bien.
let surveille=''
function surveiller(){
 if(session().state!=='on'||day!==shiftDay||modal.open)return
 const s=session(),p=plan();if(!p)return
 // Au plus une fois par minute, sauf si un point vient de devenir impossible.
 if(surveille===clock()&&p.missed.every(c=>(s.manques||[]).includes(c.p.id)))return
 surveille=clock()
 const un=p.result[0],manques=p.missed.map(c=>c.p.id)
 const nouveaux=manques.filter(id=>!(s.manques||[]).includes(id)),perdu=s.enRoute&&manques.includes(s.enRoute)
 if(perdu)delete s.enRoute
 if(nouveaux.length||(un?.wait>Moteur.ATTENTE_MAX&&p.result.length>1)){
  recalculer('Ordre adapté aux fermetures')
  s.manques=(plan()?.missed||[]).map(c=>c.p.id);save()
  if(nouveaux.length)evenement('FERMETURE_PROCHE',{ids:nouveaux})
  return
 }
 const ecart=p.sim.fin-(s.finVue??=p.sim.fin)
 if(Math.abs(ecart)>=15){
  s.finVue=p.sim.fin;recalculer(ecart>0?'Retard absorbé au mieux':'Avance réutilisée')
  evenement(ecart>0?'RETARD':'AVANCE',{minutes:Math.round(Math.abs(ecart))})
 }
}
// Changement de position : seulement si l'on s'est nettement éloigné du prochain arrêt prévu.
let eloigne=0
function positionRecue(xy){
 const s=session();if(s.state!=='on')return
 if(!s.voiture&&!s.anchor){s.voiture=xy;save()}
 const p=point((s.ordre||[])[0]),k=p&&dist(xy,geo(p));if(k==null)return
 if(!s.repere||s.repere.id!==p.id){s.repere={id:p.id,k};return}
 s.repere.k=Math.min(s.repere.k,k)
 if(!s.enRoute&&k-s.repere.k>.8&&Date.now()-eloigne>300000){
  eloigne=Date.now();s.repere.k=k;routeCache=null
  recalculer('Recalculé depuis ta nouvelle position');evenement('POSITION')
 }
}
function partir(id){
 const s=session();if(s.state!=='on'||point(id)?.day!==shiftDay||point(id).status!=='À faire')return
 // Départ demandé vers un arrêt prévu en voiture : la voiture part avec toi.
 s.enRoute=id;s.enVoiture=plan()?.result.find(c=>c.p.id===id)?.mode==='voiture'&&(plan().result[0].p.id===id);save()
}
// Arrêts enchaînés à pied depuis le même stationnement.
function boucle(){
 const r=plan()?.result||[];let n=r.findIndex((c,i)=>i>0&&!c.walk);if(n<0)n=r.length
 return r.slice(0,n)
}
function materiel(l){
 const n=f=>l.filter(f).length,x=(k,t)=>k?k+' '+t+(k>1?'s':''):''
 return [x(n(c=>c.p.facing==='Oui'),'panier'),x(n(c=>c.p.facing==='À confirmer'),'panier')&&x(n(c=>c.p.facing==='À confirmer'),'panier')+' à vérifier',x(n(c=>!c.p.supports),'arrêt')&&'cartes pour '+x(n(c=>!c.p.supports),'arrêt'),...['OXY','HYDRO','SHOWER','LARGE'].map(t=>n(c=>c.p.supports?.includes(t))?n(c=>c.p.supports?.includes(t))+' '+t:''),n(c=>c.p.f2f)?'affiches F2F pour '+n(c=>c.p.f2f):''].filter(Boolean).join(' · ')
}
// Meilleure insertion dans une autre journée. Rien n'est inventé : null si aucun créneau connu.
function passageAutreJour(p,d){
 if(!JOURS.includes(d))return null
 const autres=pts.filter(q=>q.day===d&&q.status==='À faire'&&q.id!==p.id),live=d===shiftDay&&session().state==='on'
 const q={...p,day:d,fixed:false,until:'',later:0,time:seed.find(x=>x.id===p.id)?.time||p.time}
 const S=live?situation(d,[...autres,q]):situationPrevue(d,[...autres,q])
 const place=new Map((session(d).ordre||[]).map((id,i)=>[id,i])),base=autres.map(x=>x.id).sort((a,b)=>(place.get(a)??99)-(place.get(b)??99)),avant=Moteur.simuler(S,base)
 let mieux=null
 for(let k=0;k<=base.length;k++){
  const sim=Moteur.simuler(S,[...base.slice(0,k),p.id,...base.slice(k)]),e=sim.etapes.find(x=>x.id===p.id)
  if(e&&sim.manques.length<=avant.manques.length&&(!mieux||sim.cout<mieux.cout))mieux={ordre:[...base.slice(0,k),p.id,...base.slice(k)],cout:sim.cout,m:e.passage,plus:sim.fin-avant.fin}
 }
 return mieux&&{...mieux,incertain:auMoteur(q,d).incertain}
}
// Points des jours suivants, ouverts et proches, faisables sans perdre un point d'aujourd'hui.
function opportunites(){
 const r=plan();if(!r||session().state!=='on')return []
 const refus=session().refus||[],reperes=[r.S.xy,...r.result.slice(0,2).map(c=>c.loc)].filter(Boolean)
 const proches=pts.filter(p=>p.day>shiftDay&&p.day!==EXCLUS&&p.status==='À faire'&&!p.fixed&&!refus.includes(p.id)&&geo(p)&&reperes.some(x=>dist(x,geo(p))<.5))
 const pris=[]
 for(const p of proches){
  const q=auMoteur(p,shiftDay);if(q.incertain)continue
  const S={...r.S,index:null,points:[...r.S.points,...pris,q]}
  let mieux=null
  for(let k=0;k<=Math.min(3,r.ordre.length);k++){const sim=Moteur.simuler(S,[...r.ordre.slice(0,k),p.id,...pris.map(x=>x.id),...r.ordre.slice(k)]),e=sim.etapes.find(x=>x.id===p.id);if(e&&e.attente<=5&&(!mieux||sim.cout<mieux.cout))mieux=sim}
  if(mieux&&mieux.manques.length<=r.sim.manques.length&&mieux.fin-r.sim.fin<=20*(pris.length+1))pris.push(q)
 }
 return pris.map(q=>point(q.id))
}
function sourceLabel(){if(fix&&!fresh()&&day===shiftDay)gpsMsg='Signal GPS ancien';return fresh()?'GPS actif · ± '+fix.acc+' m':(gpsMsg?gpsMsg+' · ':'')+(vu&&day===shiftDay&&positionConnue(session())===vu.xy?'Position d’il y a '+dureeTexte(Math.max(1,(Date.now()-vu.at)/60000)):session(day).anchor?'Depuis '+esc(point(session(day).anchor)?.name):'Ordre prévu')}
const dureeTexte=n=>{n=Math.round(n);const h=Math.floor(n/60),m=n%60;return (h?h+' h ':'')+(m||!h?m+' min':'').trim()}
function travelText(c){return (c.walk?c.materiel?'À pied par la voiture':'À pied':c.mode==='inconnu'?'Trajet':'En voiture')+' · ≈ '+dureeTexte(c.drive)}
function tripSummary(p){
 const r=plan(),c=r?.result[0]
 if(surPlace(p))return '<b>'+I('ok')+'Tu es sur place</b><span>'+clock()+'</span>'
 if(!c||c.km===null)return '<b>'+esc(c&&r.S.xy?'Adresse à vérifier':gpsMsg||(!db.gpsEnabled?'GPS désactivé':'En attente du GPS'))+'</b>'+(c?'<span>passage vers '+hm(c.m)+'</span>':'')
 return '<b>'+dureeTexte(c.drive)+(c.walk?' à pied':c.mode==='inconnu'?'':' en voiture')+'</b><span>arrivée '+hm(c.arrival)+'</span>'+(c.wait?'<em>Ouvre à '+hm(c.m)+'</em>':c.marge<20?'<em class="late">Ferme à '+hm(c.end)+'</em>':c.materiel&&c.walk?'<em>Passe prendre un panier</em>':'')
}
function finTexte(){
 const r=plan();if(!r||!r.result.length)return ''
 const e=Math.round(r.sim.fin-(session().finRef??r.sim.fin))
 return 'Fin ≈ '+hm(r.sim.fin)+(Math.abs(e)>=5?' <span class="'+(e>0?'late':'early')+'">'+(e>0?'+':'−')+dureeTexte(Math.abs(e))+'</span>':'')
}
function pourquoi(c,r){
 const l=[]
 if(c.marge<40)l.push('Ferme à '+hm(c.end)+' : à faire en priorité.')
 if(c.wait)l.push('Ouvre à '+hm(c.m)+', aucun autre arrêt utile avant.')
 if(c.materiel&&c.walk)l.push('Il te faut un panier : passage par la voiture compté.')
 else if(c.walk&&c.km!==null)l.push('Accessible à pied, sans reprendre la voiture.')
 if(c.mode==='voiture'&&c.retour>1)l.push('Retour à la voiture : '+dureeTexte(c.retour)+' à pied, compté.')
 const b=boucle().length;if(b>1)l.push(b+' arrêts s’enchaînent à pied dans ce secteur.')
 if(!l.length)l.push('Meilleur départ pour la suite, trajets et horaires compris.')
 if(r.missed.length)l.push(r.missed.length+' point(s) sans créneau aujourd’hui.')
 return l.join(' ')
}
function route(){
 const s=session(),r=plan(),l=r?.result||[]
 if(!r||s.state!=='on'){poserEcran('<div class="home">'+fondCarte()+panneau('<h2 class="nom">Ta route</h2><p class="doux">'+(s.state==='pause'?'Reprends le shift pour voir la suite.':'Voici l’ordre prévu. Il sera recalculé depuis ta position au démarrage.')+'</p>')+'</div>');return}
 if(etape>l.length)etape=0
 poserEcran('<div class="home">'+fondCarte('<div class="legende"><span class="route">En voiture</span><span class="pied">À pied</span></div>')+panneau(l.length?poignee()+vueEtape(l,r):'<h2 class="nom">Plus d’arrêt aujourd’hui</h2><div class="cmd"><button class="calme" onclick="joursSuivants()">Voir les jours suivants</button></div>',l.length&&feuilleBasse?'basse':'')+'</div>')
}
// Trajets se lit étape par étape : la carte se place sur chacune, avec la raison d'un retour dans un secteur.
function vueEtape(l,r){
 const c=l[etape-1],pas='<button class="pasEtape" aria-label="Étape précédente" '+(etape?'':'disabled')+' onclick="voirEtape('+(etape-1)+')">'+I('gauche')+'</button>',suiv='<button class="pasEtape" aria-label="Étape suivante" '+(etape<l.length?'':'disabled')+' onclick="voirEtape('+(etape+1)+')">'+I('chev')+'</button>'
 const min=l.reduce((t,x)=>t+x.drive,0),ret=retours(l,r)
 const texte=c?'<button class="fiche" onclick="fullPoint('+c.p.id+')"><span class="doux">Étape '+etape+' sur '+l.length+' · '+hm(c.m)+'</span><b class="nom">'+esc(c.p.name)+'</b><span class="doux">'+dureeTexte(c.drive)+(c.walk?' à pied':' en voiture')+(ret.has(c.p.id)?' · '+ret.get(c.p.id):'')+'</span></button>'
 :'<div class="fiche"><span class="doux">Ta route, dans l’ordre</span><b class="nom">'+l.length+' arrêt'+(l.length>1?'s':'')+'</b><span class="doux">'+dureeTexte(min)+' de trajet · '+(ret.size?ret.size+' retour'+(ret.size>1?'s':'')+([...ret.values()].every(t=>t.includes('ouvre'))?', à cause des horaires':' dans un secteur déjà fait'):'aucun retour en arrière')+'</span></div>'
 return '<div class="etapes">'+pas+texte+suiv+'</div><div class="cmd deux"><button class="plein" onclick="'+(c||!l.length?'voirEtape(0)':'voirEtape(1)')+'">'+(c?'Voir toute la route':'Étape par étape')+'</button><button class="doublee court" onclick="plusRoute()">Plus</button></div>'
}
function voirEtape(n){etape=n;vueCarte=null;route();fitHome();peindreCarte()}
// Secteurs où l'on repasse, avec l'horaire qui l'explique quand il y en a un.
function retours(l,r){
 const z=r.S.zones,vues=new Map(),out=new Map();let avant=-1
 for(const c of l){
  const k=z?.get(c.p.id)??-1
  if(k>=0&&k!==avant&&vues.has(k)){const q=auMoteur(c.p).plages||[],h=q.find(([a,b])=>a<=c.m&&b>c.m);out.set(c.p.id,h&&h[0]>vues.get(k)?'retour, ouvre à '+hm(h[0]):'retour dans ce secteur')}
  if(k>=0)vues.set(k,c.m);avant=k
 }
 return out
}
function plusRoute(){
 const s=session(),r=plan(),c=r?.result[0],b=boucle(),dec=(s.decisions||[]).slice(-4).reverse()
 show('Ma route',(c?'<h3>Pourquoi '+esc(c.p.name)+'</h3><p class="doux">'+pourquoi(c,r)+'</p>':'')
 +(b.length?'<h3>'+(b.length>1?'Boucle à pied · '+b.length+' arrêts':'À préparer')+'</h3><p class="doux">'+(b.length>1?b.map(x=>esc(x.p.name)).join(' → ')+'<br>':'')+materiel(b)+'</p>':'')
 +(dec.length?'<h3>Derniers choix</h3>'+dec.map(d=>'<p class="logs">'+new Date(d.at).toLocaleTimeString('fr-BE',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Brussels'})+' · '+esc(d.texte)+'</p>').join(''):'')
 +'<div class="cmd"><button class="plein" onclick="modal.close();reorganiser()">Réorganiser ma route</button><button class="doublee" onclick="joursSuivants()">Jours suivants</button><button class="calme" onclick="gpsSwitch();modal.close()">'+(db.gpsEnabled?'Désactiver le GPS':'Activer le GPS')+'</button></div><p class="doux petit">'+sourceLabel()+' · '+finTexte()+'<br>'+(r?.sim.retourVoiture>1?'Dernier arrêt à '+dureeTexte(r.sim.retourVoiture)+' à pied de la voiture. ':'')+'Durées sans trafic en direct. Pause et fin coupent le GPS. Trajets © <a class="lien" target="_blank" rel="noopener" href="https://www.openstreetmap.org/fixthemap">OpenStreetMap</a>, FOSSGIS.</p>')
}
function reorganiser(){
 delete session().enRoute
 const change=recalculer('Journée réorganisée à ta demande',{force:true})
 evenement('REORGANISATION');render();toast(change?'Journée réorganisée':'Ton parcours est déjà le meilleur trouvé')
}
// Points qui ne passent pas là où ils sont prévus : proposition, jamais de déplacement automatique.
function propositionsJours(){
 joursAJour()
 const l=[]
 for(const d of JOURS.filter(d=>d>=shiftDay)){
  const live=d===shiftDay&&session().state==='on',autres=pts.filter(p=>p.day===d&&p.status==='À faire');if(!autres.length)continue
  let manques
  if(live)manques=(plan()?.missed||[]).map(c=>c.p.id)
  else manques=session(d).impossibles||[]
  for(const id of manques)for(const e of JOURS.filter(e=>e>=shiftDay))if(e!==d){const v=passageAutreJour(point(id),e);if(v){l.push({id,d:e,m:v.m});break}}
 }
 return l
}
function joursSuivants(){
 const l=propositionsJours()
 evenement('MULTI_JOURS')
 show('Jours suivants',l.length?'<p class="sheetPlace">Ces points ne passent pas à la date prévue.</p>'+l.map(x=>'<button class="wide" onclick="reporterJour('+x.id+','+x.d+')">'+esc(point(x.id).name)+' → '+nomJour(x.d)+' vers '+hm(x.m)+'</button>').join(''):'<p class="sheetPlace">Tous les points restants ont une place à leur date, d’après les horaires connus.</p>')
}
// L'accueil tient toujours sur un écran : les arrêts suivants s'effacent un à un si la place manque, jamais les boutons.
function fitHome(){
 const e=document.querySelector('.home>.panneau');if(!e)return
 const trop=()=>e.scrollHeight>e.clientHeight+1,l=[...e.querySelectorAll('.suite .pas')]
 for(const x of l)x.hidden=false
 e.classList.remove('serre')
 while(trop()&&l.length>1)l.pop().hidden=true
 if(trop())e.classList.add('serre')
 if(trop()&&l.length)l.pop().hidden=true
 const s=e.querySelector('.suite');if(s)s.hidden=!l.length
}
// L'écran peut changer de taille pendant le chargement, avant que la carte soit prête.
window.addEventListener('resize',()=>{if(typeof peindreCarte!=='function')return;fitHome();peindreCarte()})
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&session().state==='on'){if(db.gpsEnabled){gpsDemande=0;if(gpsMsg==='Accès GPS refusé'||watch===null)connect();else{ecouter();demanderPosition()}}refreshRoute()}
})
