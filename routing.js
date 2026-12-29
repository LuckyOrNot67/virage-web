// Repères de quartier approximatifs, remplacés par ICAR si l'adresse correspond.
const zones=source.zones||{}
let fix=null,gpsMsg='',lastWatch=0,routeCache=null
const geo=p=>db.places?.[p.addr]||(seed.find(q=>q.id===p.id)?.addr===p.addr?zones[p.id]:null)
const dist=Moteur.dist
async function lookup(d){
 const targets=pts.filter(p=>p.day===d&&!db.places?.[p.addr]&&seed.find(x=>x.id===p.id)?.addr===p.addr)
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
 if(k&&g&&dist([g.y,g.x],zones[k.p.id])<8){db.places??={};db.places[k.p.addr]=[g.y,g.x]}
 }
 save();refreshRoute()
 }catch{break}
 }
}
function fresh(){return fix&&Date.now()-fix.at<90000&&day===shiftDay?fix.xy:null}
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
 if(!db.gpsEnabled||session().state!=='on')return;lastWatch=0
 if(!navigator.geolocation){gpsMsg='GPS indisponible';return}
 gpsMsg='Position en cours…'
 const token=generation
 setTimeout(()=>{if(token===generation&&gpsMsg==='Position en cours…'){gpsMsg='Position indisponible';refreshRoute()}},12000)
 try{watch=navigator.geolocation.watchPosition(r=>{
 if(token!==generation)return
 if(r.coords.accuracy>160){gpsMsg='Signal imprécis';refreshRoute();return}
 fix={xy:[r.coords.latitude,r.coords.longitude],at:r.timestamp,acc:Math.round(r.coords.accuracy)}
 gpsMsg='';positionRecue(fix.xy)
 if(Date.now()-lastWatch>6000){lastWatch=Date.now();refreshRoute()}
 },e=>{if(token!==generation)return;fix=null;gpsMsg=e.code===1?'Accès GPS refusé':'Signal GPS indisponible';refreshRoute()},{enableHighAccuracy:true,maximumAge:0,timeout:15000})}catch{gpsMsg="GPS indisponible"}
}
function gpsSwitch(){
 db.gpsEnabled=!db.gpsEnabled;save();connect();render()
}
function gpsButton(){return '<button class="light loc" onclick="gpsSwitch()">'+I('gps')+(db.gpsEnabled?'Désactiver le GPS':'Activer le GPS')+'</button>'}
const regles=source.regles||{}
const duree=p=>regles.durees?.[p.id]||(p.f2f?10:7)
const nomJour=d=>(days[d]||'').split(' ')[0].toLowerCase()
// Heure de travail : jusqu'à 5h du matin, on est encore dans la journée commencée la veille.
const DEBUT_JOUR=300
const minute=t=>{const m=mins(t);return m<DEBUT_JOUR?m+1440:m}
const maintenant=()=>minute(clock())
const auMoteur=(p,d=p.day)=>{
 const h=Moteur.plages(p.hours,{jour:nomJour(d),note:p.note,prevu:p.time})
 const plages=p.until?h.plages.map(([a,b])=>[a,Math.min(b,minute(p.until))]).filter(([a,b])=>b>a):h.plages
 return {id:p.id,xy:geo(p),plages,incertain:h.incertain,duree:duree(p),pasAvant:p.fixed?minute(p.time):0,rangMin:p.later||0,panier:p.facing!=='Non'}
}
// Premier passage possible pour un point à partir de t, visite complète comprise.
function slot(p,t){
 if(t<DEBUT_JOUR)t+=1440
 const c=Moteur.creneau(auMoteur(p,p.day??shiftDay),t)
 return c?{m:c.m,end:c.fin,wait:c.attente}:{m:t,end:0,wait:0}
}
// Voiture supposée à plus de 1,2 km de toi : tu l'as reprise, elle est donc avec toi.
const voitureProche=(v,xy)=>v&&xy&&dist(v,xy)>1.2?null:v||null
function situation(d=shiftDay,points){
 const s=session(d),ancre=point(s.anchor),live=d===shiftDay&&s.state
 const xy=(d===shiftDay&&fresh())||(ancre&&geo(ancre))||null
 return {depart:live||d===shiftDay?maintenant():0,xy,voiture:voitureProche(s.voiture,xy),finMax:s.finMax||0,sansPanier:!!s.sansPanier,
  regles:{dernier:regles.dernier||[],avant:regles.avant||[]},
  points:(points||pts.filter(p=>p.day===d&&p.status==='À faire')).map(p=>{const q=auMoteur(p,d);if(!s.anchor&&regles.pasEnPremier?.[d]?.includes(p.id))q.rangMin=Math.max(q.rangMin,1);return q})}
}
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
  return {p,loc:geo(p),km:e.km,drive:e.trajet,arrival:e.arrivee,walk:e.mode==='pied',mode:e.mode,parking:e.parking,m:e.passage,end:e.ferme,wait:e.attente,marge:e.marge,fin:e.fin}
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
 const S=situation(),ici=ordreCourant(S),t=tete(S)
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
function partir(id){const s=session();if(s.state==='on'&&point(id)?.day===shiftDay&&point(id).status==='À faire'){s.enRoute=id;save()}}
// Arrêts enchaînés à pied depuis le même stationnement.
function boucle(){
 const r=plan()?.result||[];let n=r.findIndex((c,i)=>i>0&&!c.walk);if(n<0)n=r.length
 return r.slice(0,n)
}
function materiel(l){
 const n=f=>l.filter(f).length,x=(k,t)=>k?k+' '+t+(k>1?'s':''):''
 return [x(n(c=>c.p.facing==='Oui'),'panier'),x(n(c=>c.p.facing==='À confirmer'),'panier')&&x(n(c=>c.p.facing==='À confirmer'),'panier')+' à vérifier','cartes pour '+l.length+(l.length>1?' arrêts':' arrêt'),n(c=>c.p.f2f)?'affiches F2F pour '+n(c=>c.p.f2f):''].filter(Boolean).join(' · ')
}
// Meilleure insertion dans une autre journée. Rien n'est inventé : null si aucun créneau connu.
function passageAutreJour(p,d){
 if(d>2||!days[d]||/exclus/i.test(days[d]))return null
 const autres=pts.filter(q=>q.day===d&&q.status==='À faire'),debut=Math.min(...autres.map(q=>mins(q.time)),540)
 const q={...p,day:d,fixed:false,until:'',later:0,time:seed.find(x=>x.id===p.id)?.time||p.time}
 const S={...situation(d,[...autres,q]),depart:d===shiftDay?maintenant():debut,voiture:null}
 const base=autres.map(x=>x.id),avant=Moteur.simuler(S,base)
 let mieux=null
 for(let k=0;k<=base.length;k++){
  const sim=Moteur.simuler(S,[...base.slice(0,k),p.id,...base.slice(k)]),e=sim.etapes.find(x=>x.id===p.id)
  if(e&&sim.manques.length<=avant.manques.length&&(!mieux||sim.cout<mieux.cout))mieux={cout:sim.cout,m:e.passage,plus:sim.fin-avant.fin}
 }
 return mieux&&{...mieux,incertain:auMoteur(q,d).incertain}
}
// Points des jours suivants, ouverts et proches, faisables sans perdre un point d'aujourd'hui.
function opportunites(){
 const r=plan();if(!r||session().state!=='on')return []
 const refus=session().refus||[],reperes=[r.S.xy,...r.result.slice(0,2).map(c=>c.loc)].filter(Boolean)
 const proches=pts.filter(p=>p.day>shiftDay&&p.day<3&&p.status==='À faire'&&!p.fixed&&!refus.includes(p.id)&&geo(p)&&reperes.some(x=>dist(x,geo(p))<.5))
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
function sourceLabel(){if(fix&&!fresh()&&day===shiftDay)gpsMsg='Signal GPS ancien';return fresh()?'GPS actif · ± '+fix.acc+' m':(gpsMsg?gpsMsg+' · ':'')+(session(day).anchor?'Depuis '+esc(point(session(day).anchor)?.name):'Ordre prévu')}
const dureeTexte=n=>{n=Math.round(n);const h=Math.floor(n/60),m=n%60;return (h?h+' h ':'')+(m||!h?m+' min':'').trim()}
function travelText(c){return (c.walk?'À pied':c.mode==='inconnu'?'Trajet':'En voiture')+' · ≈ '+dureeTexte(c.drive)}
function tripSummary(p){
 const r=plan(),c=r?.result[0]
 if(!c||c.km===null){
  const msg=c&&r.S.xy?'Adresse à vérifier':gpsMsg||(!db.gpsEnabled?'GPS désactivé':'En attente du GPS')
  return '<b>'+esc(msg)+'</b><small>Passage prévu vers '+(c?hm(c.m):esc(p.time))+' · durée du trajet indisponible</small>'
 }
 const delta=c.m-plannedMinute(p)
 const note=c.wait?'Passage à '+hm(c.m):c.marge<20?'Ferme à '+hm(c.end):c.parking?'Stationnement inclus · 10 min':'Prévu à '+hm(plannedMinute(p))
 return '<div class="row"><b>'+travelText(c)+'</b><strong class="'+(delta>0?'late':delta<0?'early':'')+'">Arrivée '+hm(c.arrival)+'</strong></div><small>'+note+(delta?' · '+dureeTexte(Math.abs(delta))+' '+(delta>0?'de retard':'d’avance'):' · à l’heure')+'</small>'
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
 if(c.walk&&c.km!==null)l.push('Accessible à pied, sans reprendre la voiture.')
 const b=boucle().length;if(b>1)l.push(b+' arrêts s’enchaînent à pied dans ce secteur.')
 if(!l.length)l.push('Meilleur départ pour la suite, trajets et horaires compris.')
 if(r.missed.length)l.push(r.missed.length+' point(s) sans créneau aujourd’hui.')
 return l.join(' ')
}
function route(){
 const s=session(),r=plan(),c=r?.result[0]
 if(!r||s.state!=='on'){$('view').innerHTML='<section class="card home pad"><h2>Prochain trajet</h2><p>Démarre le shift : le parcours se calcule depuis ta position et l’heure réelle.</p><div class="actions">'+gpsButton()+'</div></section>';return}
 const b=boucle(),dec=(s.decisions||[]).slice(-4).reverse()
 $('view').innerHTML='<section class="card home pad"><h2>Prochain trajet</h2><p class="thin">'+sourceLabel()+' · '+finTexte()+'</p>'+(c?'<div class="next"><h3>'+esc(c.p.name)+'</h3><p>'+esc(c.p.addr)+'</p><b>'+(c.km===null?'Position à confirmer':travelText(c)+(c.km?' · '+c.km.toFixed(1).replace('.',',')+' km':''))+'</b></div><p>'+pourquoi(c,r)+'</p>'+links(c.p.addr,c.p.id):'<p>Plus de point à faire aujourd’hui.</p>')
 +(b.length?'<div class="next"><b>'+(b.length>1?'Boucle à pied · '+b.length+' arrêts':'À préparer')+'</b><p>'+(b.length>1?b.map(x=>esc(x.p.name)).join(' → '):'')+'</p><p>'+materiel(b)+'</p></div>':'')
 +(dec.length?'<h3 style="margin:14px 0 4px">Derniers choix</h3>'+dec.map(d=>'<p class="logs">'+new Date(d.at).toLocaleTimeString('fr-BE',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Brussels'})+' · '+esc(d.texte)+'</p>').join(''):'')
 +'<div class="actions"><button onclick="reorganiser()">Réorganiser la journée</button><button onclick="joursSuivants()">Jours suivants</button></div><div class="actions">'+gpsButton()+'</div><small>Temps estimés à vol d’oiseau, sans trafic. Pause et fin coupent le GPS.</small></section>'
}
function reorganiser(){
 delete session().enRoute
 const change=recalculer('Journée réorganisée à ta demande',{force:true})
 evenement('REORGANISATION');render();toast(change?'Journée réorganisée':'Ton parcours est déjà le meilleur trouvé')
}
// Points qui ne passent pas là où ils sont prévus : proposition, jamais de déplacement automatique.
function propositionsJours(){
 const l=[]
 for(let d=shiftDay;d<3;d++){
  const live=d===shiftDay&&session().state==='on',autres=pts.filter(p=>p.day===d&&p.status==='À faire');if(!autres.length)continue
  let manques
  if(live)manques=(plan()?.missed||[]).map(c=>c.p.id)
  else{const S={...situation(d),depart:d===shiftDay?maintenant():Math.min(...autres.map(p=>mins(p.time)))};manques=Moteur.simuler(S,Moteur.optimiser(S,{essais:12000})).manques}
  for(const id of manques)for(let e=shiftDay;e<3;e++)if(e!==d){const v=passageAutreJour(point(id),e);if(v){l.push({id,d:e,m:v.m});break}}
 }
 return l
}
function joursSuivants(){
 const l=propositionsJours()
 evenement('MULTI_JOURS')
 show('Jours suivants',l.length?'<p class="sheetPlace">Ces points ne passent pas à la date prévue.</p>'+l.map(x=>'<button class="wide" onclick="reporterJour('+x.id+','+x.d+')">'+esc(point(x.id).name)+' → '+nomJour(x.d)+' vers '+hm(x.m)+'</button>').join(''):'<p class="sheetPlace">Tous les points restants ont une place à leur date, d’après les horaires connus.</p>')
}
function fitHome(){
 let el=document.querySelector('#view>.home'),main=document.querySelector('main')
 if(!el||page!==0)return
 let available=main.clientHeight-parseFloat(getComputedStyle(main).paddingTop)-parseFloat(getComputedStyle(main).paddingBottom)-4
 el.style.transform='scale('+Math.min(1,Math.max(.35,available/el.offsetHeight))+')'
}
window.addEventListener('resize',fitHome)
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&session().state==='on'){if(db.gpsEnabled&&!fresh())connect();refreshRoute()}
})
