const $=id=>document.getElementById(id), modal=$('modal'), esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll('>','&gt;')
const paths={bas:'M6 9l6 6 6-6',gauche:'M15 6l-6 6 6 6',copie:'M8 8h12v12H8zM16 8V4H4v12h4',nav:'M4 11.5L21 3l-8.5 17-2-6.5z',pause:'M9 5v14M15 5v14',plan:'M5 5h.1M5 12h.1M5 19h.1M10 5h11M10 12h11M10 19h11',track:'M5 6a3 3 0 1 0 .01 0M19 12a3 3 0 1 0 .01 0M8 9h8a3 3 0 0 0 0-6h-3M16 15H8a3 3 0 0 0 0 6h3',recap:'M4 20V4m0 16h17M9 16v-5m5 5V5m5 11V9',gps:'M12 4a8 8 0 1 0 .01 0M12 9a3 3 0 1 0 .01 0M12 1v3m0 16v3M1 12h3m16 0h3',time:'M12 2a10 10 0 1 0 .01 0M12 6v6l4 2',pin:'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13M12 6a3 3 0 1 0 .01 0',ok:'M4 12l5 5L20 6',more:'M5 12h.1m6.9 0h.1m6.9 0h.1',chev:'M9 6l6 6-6 6',edit:'M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4',close:'M5 5l14 14M19 5L5 19',plus:'M12 4v16M4 12h16',search:'M10 3a7 7 0 1 0 .01 0M15 15l6 6',waze:'M3 14q2 0 2-4a8 8 0 1 1 8 8H9q-4 0-6-4M10 9h.1m5 0h.1M10 12q3 3 6 0M9 18v2m7-2v2',note:'M5 3h14v14l-4 4H5zM9 8h6M9 12h5'}
const I=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'
const clock=()=>new Date().toLocaleTimeString('fr-BE',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Brussels'}),key='virage-liege-20261228'
// Date de travail : la nuit appartient à la journée commencée la veille, jusqu'à 5h.
const dateTravail=(t=Date.now())=>new Date(t-5*3600000).toLocaleDateString('sv-SE',{timeZone:'Europe/Brussels'})
const DATES=source.dates||['2026-12-28','2026-12-29','2026-12-30','','2026-12-31']
const dateReelle=()=>dateTravail(Date.now()+5*3600000)
// Shift terminé : la journée suivante prend la place dès le lendemain, ou trois heures après la fin. Une heure reste toujours pour envoyer le récap.
function journeeFinie(i){
 const s=db.sessions?.[i],depuis=s?.finA?Date.now()-s.finA:null
 return s?.state==='end'&&(depuis===null?dateReelle()>DATES[i]:depuis>=3*3600000||depuis>=3600000&&dateReelle()>DATES[i])
}
function jourCalendaire(){
 const d=dateTravail(),i=DATES.indexOf(d),j=i>=0?i:d>DATES.at(-1)?DATES.length-1:0
 return journeeFinie(j)&&jourSuivant(j)>0?jourSuivant(j):j
}
let db=chargerDb()||{points:seed.map(p=>({...p})),logs:[],tracks:[[],[],[],[]],applied:[],sessions:{}},pts=db.points,day=jourCalendaire(),page=0,watch=null,tracking=-1,timer,filter='',lastFix=null
if(db.gpsEnabled===undefined)db.gpsEnabled=true
const point=id=>pts.find(p=>p.id===id),list=()=>pts.filter(p=>p.day===day).sort((a,b)=>a.time.localeCompare(b.time)),pending=()=>{
 const r=plan()
 if(!r)return list().filter(available).sort((a,b)=>(a.later||0)-(b.later||0))
 const c=r.result[0]
 if(c&&deferred(c.p)&&c.wait>Moteur.ATTENTE_MAX)return []
 return r.result.map(c=>c.p)
}
function ordered(){
 const r=plan(),all=list(),o=liveDay()?[]:(session(day).ordre||[]).map(point).filter(p=>p?.day===day&&p.status==='À faire')
 return [...new Set([...(r?r.result.map(c=>c.p):o.length?o:pending()),...all.filter(p=>p.status==='À faire'),...all])]
}
function deferred(p){return p.status==='À faire'&&p.fixed===true&&(p.day!==shiftDay||minute(p.time)>maintenant())}
function available(p){return p.status==='À faire'&&!deferred(p)}
const sansCreneau=p=>plan()?.calc[p.id]?.warn==='Sans créneau'
function waiting(){return ordered().filter(p=>p.status==='À faire'&&(deferred(p)||sansCreneau(p)))}
// Plus rien d'ouvert pour l'instant : proposer une pause, avec l'heure du départ.
function attente(){
 const r=plan(),c=r?.result[0];if(!c)return null
 const depart=c.km===null?c.m:Math.max(maintenant(),c.m-Math.max(0,c.arrival-maintenant()))
 return {c,depart,libre:depart-maintenant()}
}
function prendrePause(){const a=attente();if(a)session().repars={m:a.depart,id:a.c.p.id};shift('pause')}
function waitingView(){
 const r=plan(),a=attente()
 if(!a)return '<h2 class="nom">Plus de créneau aujourd’hui</h2><p class="doux">'+(r?.missed.length||0)+' point(s) restent à faire'+(r?.missed.length?' · '+esc(r.calc[r.missed[0].p.id].cause.toLowerCase()):'')+'.</p><div class="cmd"><button class="plein" onclick="joursSuivants()">Trouver une autre date</button>'+boutonAvance()+'<button class="calme" onclick="endShift()">Finir ici</button></div>'
 const vraie=a.libre>=PAUSE_MIN,avance=boutonAvance('plein'),n=avance?[]:opportunites()
 return '<p class="trajet">Rien d’ouvert avant '+hm(a.c.m)+'</p><h2 class="nom">'+(vraie?dureeTexte(a.libre)+' de libre':'Prochain départ à '+hm(a.depart))+'</h2><p class="doux">'+(vraie?avance?'Avance sur la suite, ou prends ta pause. ':'C’est le bon moment pour une pause. ':'')+'Repars à '+hm(a.depart)+' pour '+esc(a.c.p.name)+'.</p><div class="cmd">'+avance+(vraie?'<button class="'+(avance?'doublee':'plein')+'" onclick="prendrePause()">Prendre ma pause</button>':'')+(n.length?'<button class="calme" onclick="proches=opportunites();voirProches()">Avancer '+n.length+' arrêt'+(n.length>1?'s':'')+' proche'+(n.length>1?'s':'')+'</button>':'')+'<button class="calme" onclick="endShift()">Finir ici</button></div>'+suite(0)
}
// Les prochains arrêts, sous l'arrêt en cours. Le rond valide directement.
function suite(depuis){
 const l=(plan()?.result||[]).slice(depuis,depuis+3)
 return l.length?'<div class="suite">'+l.map(c=>'<div class="pas"><time>'+hm(c.m)+'</time><button class="pasNom" onclick="fullPoint('+c.p.id+')">'+esc(c.p.name)+'</button>'+rond(c.p)+'</div>').join('')+'</div>':''
}
const rond=p=>'<button class="rond" aria-label="Valider '+esc(p.name)+'" onclick="validatePoint('+p.id+')"><i></i></button>'
function toast(msg,annuler){$('toast').innerHTML=esc(msg)+(annuler?'<button onclick="annulerDernier('+annuler+')">Annuler</button>':'');clearTimeout(timer);timer=setTimeout(()=>$('toast').textContent='',annuler?7000:3500)}
function save(){try{localStorage.setItem(key,JSON.stringify(db));copier();programmerCopie();programmerJours()}catch{alert('Stockage indisponible. Copie ton récap avant de fermer.')}}
function log(p,text,from=day){db.logs.push({id:p?.id,name:p?.name,from,to:p?.day??from,time:clock(),text,at:Date.now()})}
function patch(p,change,reason){let before=p.day,fields={day:'Jour',time:'Passage',addr:'Adresse',name:'Nom',note:'Note',hours:'Ouverture',status:'Statut',park:'Parking',facing:'Full facing'},diff=[]
for(let k in change)if(change[k]!==p[k]){let fmt=v=>k==='day'?days[v]:k==='park'?parks[v]||'Aucun':v||'—';diff.push(fields[k]+' · '+fmt(p[k])+' → '+fmt(change[k]))}
if(!diff.length&&!reason)return
Object.assign(p,change);log(p,diff.join(' / ')+(reason?' — '+reason:''),before);save()}
// Reprise unique du récap communiqué pour le lundi 28 décembre.
function restoreMonday(){
 const tag='liege-28-recap-v1'
 if(db.applied.includes(tag))return
 const closed={38:'Du 23 au 3 janvier.',51:'Aucune information sur place.',50:'Aucune information sur place. Passage à 19h.'}
 const moved={49:'18:25',22:'18:41',2:'19:03'}
 const done=[53,34,33,32,36,44,39,46,47,35,48,1,37]
 const ids=[...done,38,51,50,49,22,2]
 if(!ids.every(id=>point(id)&&point(id).addr===liege.points.find(x=>x.id===id)?.addr))return
 const add=(q,text,extra={})=>db.logs.push({id:q.id,name:q.name,from:0,to:0,time:'Récap',text,...extra})
 for(const id of ids){
  const q=point(id)
  if(q.status!=='À faire'||q.day!==(id===37||id===38?1:0)||db.logs.some(l=>l.id===id&&(l.result||l.moved||l.from!==l.to||l.text.startsWith('Statut ·'))))continue
  if(moved[id]){
   if(q.fixed&&!liege.points.find(x=>x.id===id).fixed)continue
   const targetTime=moved[id]
   Object.assign(q,{day:1,time:targetTime,fixed:true,auto:false,noSlot:false,later:0})
   delete q.until
   add(q,'Déplacé à mardi 29 à '+targetTime,{moved:true,to:1,targetTime})
  }else{
   if(q.day===1)q.plannedDay=1
   q.day=0
   q.status=closed[id]?'Fermé':'Validé'
   const memo=closed[id]||''
   add(q,'Statut · À faire → '+q.status+(memo?' — '+memo:''),{result:q.status,memo})
  }
 }
 for(const [id,time] of [[34,'15:36'],[33,'15:36'],[32,'15:36'],[2,'15:49'],[53,'15:54'],[53,'auto'],[53,'17:00'],[36,'15:45']]){
  const msg=id===36?'Déplacé à lundi 28 à 15:45 — Passage réservé à cette heure':time==='auto'?'Replanifié automatiquement · vers 20:08':'Replanifié à partir de '+time
  if(!db.logs.some(l=>l.id===id&&l.text===msg))add(point(id),msg)
 }
 const s=db.sessions[0]??={}
 if(!s.state&&!pts.some(q=>q.day===0&&q.status==='À faire'))s.state='end'
 db.applied.push(tag)
 save()
}
restoreMonday()

function kit(p,short=false){
 if(p.day===3)return ''
 if(p.supports)return '<p class="besoin">'+supports(p)+'</p>'
 const no=p.facing==='Non',maybe=p.facing==='À confirmer'
 return '<span class="kit '+(no?'cards':maybe?'checkkit':'')+'">'+(short?'':'Full facing · '+esc(p.facing)+' · ')+(no?'Cartes seules':maybe?'Panier à vérifier':'Panier + cartes')+'</span>'
}
function links(addr,id){let q=encodeURIComponent(addr+', Belgique'),v=id?' onclick="partir('+id+')"':'';return '<div class="actions"><a'+v+' target="_blank" rel="noopener" href="https://www.waze.com/ul?q='+q+'&navigate=yes">'+I('waze')+'Waze</a><a'+v+' target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query='+q+'">'+I('pin')+'Google Maps</a></div>'}
// Une feuille ouverte depuis une autre garde un retour vers la précédente, telle qu'elle était.
let pile=[]
function show(title,html){
 if(!modal.open)pile=[]
 else if($('sheetTitle')&&$('sheetTitle').textContent!==title){const f=document.createDocumentFragment(),y=modal.scrollTop;f.append(...modal.childNodes);pile.push({f,y})}
 modal.innerHTML='<div class="row sheetHead">'+(pile.length?'<button class="flat retour" aria-label="Retour" onclick="reculer()">'+I('gauche')+'</button>':'')+'<h2 id="sheetTitle" tabindex="-1">'+esc(title)+'</h2><button class="flat" aria-label="Fermer" onclick="modal.close()">'+I('close')+'</button></div>'+html;if(!modal.open)modal.showModal();modal.scrollTop=0;$('sheetTitle').focus({preventScroll:true})}
// Retour, comme dans une app : feuille précédente, puis fermeture, puis toute la route, puis Accueil.
function reculer(){
 if(modal.open){const p=pile.pop();if(p){modal.replaceChildren(p.f);modal.scrollTop=p.y}else modal.close();return true}
 if(page===1&&etape){voirEtape(0);return true}
 if(page!==0){go(shiftDay,0);return true}
 return false
}
const garderRetour=()=>{if(!history.state?.virage)history.pushState({virage:1},'')}
document.addEventListener('click',garderRetour)
window.addEventListener('popstate',()=>{if(reculer())garderRetour()})
modal.addEventListener('cancel',e=>{if(pile.length){e.preventDefault();reculer()}})
let dragY=null
modal.addEventListener('touchstart',e=>{dragY=e.target.closest('.sheetHead')&&modal.scrollTop===0?e.touches[0].clientY:null},{passive:true})
modal.addEventListener('touchend',e=>{if(dragY!==null&&e.changedTouches[0].clientY-dragY>65)modal.close();dragY=null},{passive:true})
modal.addEventListener('click',e=>{if(e.target===modal&&e.clientY<modal.getBoundingClientRect().top)modal.close()})
function parking(k){show('Stationnement','<h3 class="thin">'+parks[k]+'</h3><p class="thin">'+(k==='P'?'Prévois plus de 30 min pour cette boucle. Vérifie la gratuité de la voirie sur le panneau, évite les places limitées à 30 min.':k==='U'?'Vérifie l’accès au campus avant le détour.':'Secteur conseillé. Cherche une place Shop & Drive signalée, 30 min gratuites. En voirie payante classique, privilégie 12h30–13h30 ou après 18h. Vérifie le panneau sur place.')+'</p>'+links(parks[k]))}
function park(k){return k?'<button class="park" onclick="parking(\''+k+'\')"><b>P</b>'+parks[k]+I('chev')+'</button>':''}
// Mention gardée telle quelle : le rattrapage F2F n'est pas décidé, donc jamais compté comme une mission.
const f2fDoute=p=>!p.f2f&&!!seed.find(q=>q.id===p.id&&q.addr===p.addr)?.f2fDoute
function posters(p){
 if(f2fDoute(p))return '<div class="posters doute"><strong>F2F noir</strong><span>Rattrapage à confirmer</span></div>'
 return p.f2f?'<div class="posters"><strong>F2F</strong><span>Affiches à poser aux toilettes</span></div>':''
}
let shiftDay=db.activeDay??day
day=shiftDay
let jourVu=jourCalendaire()
const session=(d=shiftDay)=>db.sessions[d]||{},pad=x=>String(x).padStart(2,'0'),mins=t=>Number(t.slice(0,2))*60+Number(t.slice(3)),hm=m=>pad(Math.floor(m/60)%24)+':'+pad(m%60)
function liveDay(){return day===shiftDay&&session().state==='on'}
function workDay(){return db.activeDay??shiftDay}
function locating(){return liveDay()&&gpsMsg==='Position en cours…'&&!fresh()&&!session().baseline}
function suggestion(){
 const tasks=list().filter(x=>x.status==='À faire'&&x.time&&!x.noSlot)
 if(!tasks.length)return ''
 const s=session(day),h=Object.values(s.prevu||{});if(!h.length)return ''
 const first=Math.min(...h),finish=s.finPrevue
 return '<div class="doux">Premier arrêt conseillé à <b>'+hm(first).replace(':','h')+'</b> · Fin vers <b>'+hm(Math.ceil(finish/15)*15).replace(':','h')+'</b></div>'
}
// Feuille des 30 et 31 décembre : ajoutée une seule fois, sans toucher aux points déjà présents.
if(source===liege&&!db.applied.includes('feuille-30-31-v1')){
 for(const q of feuille30)if(!point(q.id))pts.push({...q})
 // Horaires vérifiés le 30 décembre : seulement si l'ancien horaire d'origine n'a pas été modifié à la main.
 for(const [id,avant,change] of horaires30){const p=point(id);if(p&&p.status==='À faire'&&p.hours===avant){const {note,...reste}=change;Object.assign(p,reste);if(note&&!(p.note||'').includes(note))p.note=[p.note,note].filter(Boolean).join(' · ')}}
 db.applied.push('feuille-30-31-v1');save()
}
// Repair only recorded field actions from this tour, never infer visits from the plan.
if(!db.applied.includes('workday-r9')){
 for(const p of pts){
  if(!['Validé','Fermé'].includes(p.status)||p.day===3)continue
  const entry=db.logs.filter(l=>l.id===p.id&&l.result).at(-1)
  if(!entry||entry.result!==p.status||entry.time==='confirmé'||!entry.at||entry.from!==p.day)continue
  const date=new Date(entry.at).toLocaleDateString('sv-SE',{timeZone:'Europe/Brussels'})
  const d=['2026-12-28','2026-12-29','2026-12-30'].indexOf(date)
  if(d<0||d>=p.day)continue
  p.plannedDay=p.day
  const old=session(p.day)
  if(old.anchor===p.id){delete old.anchor;delete old.delta}
  for(const l of db.logs)if(l.id===p.id&&l.at>=entry.at&&l.from===p.day&&!l.moved)l.from=l.to=d
  p.day=d
 }
 db.applied.push('workday-r9');save()
}
setTimeout(()=>{if(fermetures31())render()},0)
// Une vraie pause dure au moins 15 minutes. Plus courte (mise à jour, app relancée), elle compte comme du travail.
// Calculé à l'affichage : les heures enregistrées restent telles quelles.
const PAUSE_MIN=15
function horaires(s){
 const l=[];let courtes=0
 for(const v of s.spans||[]){
  const p=l.at(-1),trou=p?.end?(mins(v.start)-mins(p.end)+1440)%1440:null
  if(trou!=null&&trou<PAUSE_MIN){p.end=v.end;courtes+=trou}else l.push({...v})
 }
 return {l,courtes}
}
function duration(s){let n=Math.floor(((s.total||0)+horaires(s).courtes*60000+(s.state==='on'?Math.max(0,Date.now()-s.start):0))/1000);return pad(Math.floor(n/3600))+':'+pad(Math.floor(n/60)%60)+':'+pad(n%60)}
function shift(state){
 let s=db.sessions[shiftDay]??={}
 const debut=state==='on'&&!s.state,reprise=state==='on'&&!!s.state
 if(state==='on'&&!s.state)db.gpsEnabled=true
 if(state==='on'){s.date=DATES[shiftDay]===dateReelle()?dateReelle():dateTravail();delete s.enRoute;delete s.repars}
 if(state==='end')rendreEmprunts()
 s.spans??=[]
 if(s.state==='on'){
  let last=s.spans.at(-1)
  if(!last||last.end){last={start:new Date(s.start).toLocaleTimeString('fr-BE',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Brussels'})};s.spans.push(last)}
  last.end=clock()
 }
 if(state==='on')s.spans.push({start:clock()})
 if(s.state==='on')s.total=(s.total||0)+Date.now()-s.start
 if(state==='on'){vueCarte=null;cadrage='';s.start=Date.now();s.begin??=clock();delete s.end;delete s.finA;db.activeDay=shiftDay}
 if(state==='end'){s.end=clock();s.finA=Date.now();delete db.activeDay}
 s.state=state;save();connect();if(state==='on')lookup(shiftDay);modal.close();go(shiftDay,0);if(state==='end'&&semaineFinie())ouvrirSemaine()
 if(state==='on')setTimeout(()=>quandPret(()=>{recalculer(debut?'Départ calculé depuis ta position':'Suite recalculée à la reprise',{fort:true});evenement(debut?'DEMARRAGE':'REPRISE');refreshRoute()}),60)
}
// Attendre la première position, au plus une douzaine de secondes.
function quandPret(f){if(session().state!=='on')return;if(locating())setTimeout(()=>quandPret(f),600);else f()}
// Un point avancé depuis un autre jour et finalement non fait retrouve sa date d'origine.
function rendreEmprunts(ok=()=>true){
 for(const p of pts)if(ok(p)&&p.day===shiftDay&&p.status==='À faire'&&p.avance&&p.plannedDay!=null){const d=p.plannedDay;p.day=d;delete p.plannedDay;delete p.avance;log(p,'Rendu à '+days[d],shiftDay)}
}
// Shift oublié : ouvert sur une date de travail déjà passée.
function oublie(){const s=session();return db.activeDay!=null&&s.state==='on'&&(s.date||dateTravail(s.start))<dateTravail()}
function cloreOubli(t){
 const s=session(),d=new Date(t)
 s.total=(s.total||0)+Math.max(0,t-s.start)
 const h=d.toLocaleTimeString('fr-BE',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Brussels'})
 const l=s.spans?.at(-1);if(l&&!l.end)l.end=h
 rendreEmprunts();s.end=h;s.state='end';delete db.activeDay;shiftDay=day=jourCalendaire();save();connect();modal.close();render()
}
function vueOubli(){
 const s=session(),der=Math.max(s.start,...db.logs.filter(l=>l.at>=s.start).map(l=>l.at)),h=t=>new Date(t).toLocaleTimeString('fr-BE',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Brussels'})
 return '<section class="panneau"><h2 class="nom">Shift de '+nomJour(shiftDay)+' toujours ouvert</h2><p class="thin">Il n’a pas été terminé. Dernière action à '+h(der)+'.</p><button class="wide primary" onclick="cloreOubli('+der+')">Terminer à '+h(der)+'</button><form onsubmit="event.preventDefault();cloreHeure(this.h.value)"><label>Ou à une autre heure<input name="h" type="time" required></label><button class="wide">Terminer à cette heure</button></form><button class="flat wide" onclick="session().date=dateTravail();save();render()">Je travaille encore</button></section>'
}
function cloreHeure(v){
 const s=session(),d=new Date(s.start),depuis=(mins(v)-(mins(d.toLocaleTimeString('fr-BE',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Brussels'})))+1440)%1440
 cloreOubli(s.start+depuis*60000)
}
function endShift(){show('Terminer le shift ?','<p class="thin">Le chrono s’arrêtera et ton récap restera disponible. Tu pourras reprendre ce shift.</p><button class="wide primary" onclick="shift(\'end\')">Terminer maintenant</button><button class="wide" onclick="modal.close()">Annuler</button>')}
// Le récap de la journée qui vient de se terminer reste à portée de main.
function boutonVeille(){const d=JOURS.filter(i=>i<shiftDay).at(-1);return d!=null&&session(d).state==='end'?'<button class="calme" onclick="voirRecapJour('+d+')">Voir le récap de '+nomJour(d)+'</button>':''}
function ouvrirJour(d){shiftDay=d;go(d,0)}
function pickDay(){show('Choisir la tournée',JOURS.map(i=>'<button class="wide" onclick="shiftDay='+i+';modal.close();go('+i+',0)">'+days[i]+' décembre</button>').join(''))}
function forecasts(){return liveDay()?plan()?.calc||{}:{}}
function eta(p){if(!liveDay()){const s=session(p.day),m=s.state?null:s.prevu?.[p.id];return m!=null?hm(m):p.fixed?p.time:''}return '<span data-eta="'+p.id+'">'+p.time+'</span>'}
let lastMinute=clock(),guetMinute=clock()
function tick(){
 if(clock()!==lastMinute&&!modal.open&&!swipe){
 lastMinute=clock()
 if(page!==2&&!(page===3&&document.querySelector('.entry [aria-expanded=true]'))&&!document.activeElement?.matches('input,textarea,select')){routeCache=null;render();return}
 }
 if($('elapsed')&&day===shiftDay)$('elapsed').textContent=duration(session()).slice(0,5).replace(':',' h ')
 const calc=forecasts()
 const band=$('tripStart')
 if(band&&page===0){
  const next=pending()[0]
  if(next&&band.dataset.point&&+band.dataset.point!==next.id&&!modal.open&&!swipe){render();return}
  if(next){
   const h=tripSummary(next);band.dataset.point=next.id;if(band.dataset.ici!==String(surPlace(next))&&!modal.open&&!swipe){render();return}
   if(band.innerHTML!==h&&band.dataset.h!==h){band.dataset.h=h;band.innerHTML=h;fitHome()}
  }
 }
 document.querySelectorAll('[data-eta]').forEach(el=>{
  const v=calc[el.dataset.eta];if(!v)return
  el.className=v.warn.includes('Fermeture')?'late':''
  el.textContent=hm(v.m)
 })
}
// Enregistre un passage réel. Instantané et local : le recalcul et l'IA viennent après.
function conclure(id,state,memo='',{reste=[]}={}){
 const p=point(id),d=workDay(),s=db.sessions[d]??={},at=clock()
 if(!p||p.status!=='À faire')return false
 const cross=p.day!==d,prevu=(s.ordre||[])[0],hors=s.state==='on'&&prevu!=null&&prevu!==id
 const ici=d===shiftDay&&fresh(),xy=d===shiftDay?positionConnue(s):geo(point(s.anchor)||{})||null
 s.avant={id,anchor:s.anchor,voiture:s.voiture,voitureSure:s.voitureSure,voitureDoute:s.voitureDoute,aPied:s.aPied,enMain:s.enMain,ordre:s.ordre?.slice(),later:Object.fromEntries(pts.filter(q=>q.later>0).map(q=>[q.id,q.later])),avance:p.avance}
 if(cross){p.plannedDay=p.day;p.day=d}
 for(const o of pts)if(o.day===d&&o.later>0)o.later--
 const place=TR.noeuds['P:'+p.park]||null,plein=s.portes||Moteur.SANS_LIMITE,panier=p.facing!=='Non'&&!s.sansPanier,main=s.enMain??plein
 const j=Moteur.trajet(xy,voitureConnue(s,xy),geo(p),{place,panier:panier&&main<1})
 // Validé après coup, déjà loin de l'établissement : la voiture n'y est pas restée.
 if(j.mode==='voiture'&&ici&&dist(ici,geo(p))>.4&&!(s.enVoiture&&s.enRoute===id)){if(s.voiture&&dist(ici,s.voiture)>.4){s.voitureAvant=s.voiture;delete s.voiture}}
 else if(j.mode==='voiture'){s.voitureAvant=s.voiture;s.voiture=j.voiture;s.voitureSure=false;delete s.voitureDoute}
 else if(j.mode==='pied'&&!voitureConnue(s,xy)&&j.voiture){s.voiture=j.voiture;s.voitureSure=false}
 if(!ici||dist(ici,geo(p))<=.4)s.aPied=true
 if(panier&&state!=='Fermé'){const n=(j.mode==='voiture'||j.materiel?plein:main)-1;if(s.portes)s.enMain=Math.max(0,n);else delete s.enMain}
 delete s.enRoute;delete s.enVoiture;delete s.repere;delete p.avance;delete p.motif
 s.ordre=(s.ordre||[]).filter(x=>x!==id);s.pin=s.ordre[0];s.anchor=id;lastWatch=0;routeCache=null
 // La position en cours reste le point de départ ; trop ancienne, elle est redemandée aussitôt.
 if(!fix||Date.now()-fix.at>45000){fix=null;s.anchorA=Date.now();setTimeout(demanderPosition,0)}else delete s.anchorA
 p.status=state
 if(reste.length)p.reste=reste
 log(p,'Statut · À faire → '+state+(memo?' — '+memo:''),d)
 Object.assign(db.logs.at(-1),{result:state,memo,time:at,...(reste.length?{reste}:{})});save()
 const type=state==='Fermé'?'FERMETURE':cross?'ANTICIPE':hors?'HORS_ORDRE':'VALIDATION'
 if(memo)programmerResumes()
 if(s.state==='on')setTimeout(()=>{
  recalculer({FERMETURE:'Suite recalculée après une fermeture',ANTICIPE:'Suite recalculée, point d’un autre jour fait',HORS_ORDRE:'Suite recalculée depuis '+p.name,VALIDATION:'Suite ajustée'}[type],{fort:type!=='VALIDATION'})
  evenement(type,{id,note:memo});if(memo&&type==='VALIDATION'&&/ferm|revenir|repasser|\d ?h/i.test(memo))evenement('NOTE',{id,note:memo})
  refreshRoute();guetterAvance();guetterSemaine()
 },30)
 return true
}
function annulerDernier(id){
 const s=session(),v=s.avant,p=point(id)
 if(!v||v.id!==id||p.status==='À faire')return toast('Annulation impossible · utilise la liste')
 remettre(p,'Annulation')
 s.anchor=v.anchor;for(const k of ['voiture','voitureSure','voitureDoute','aPied','enMain'])if(v[k]===undefined)delete s[k];else s[k]=v[k];s.ordre=v.ordre;if(v.avance)p.avance=true
 for(const [k,n] of Object.entries(v.later))point(+k).later=n
 delete s.avant;save();finish(p.name+' · remis à faire');evenement('VALIDATION')
}
function decide(id,state){
 const p=point(id),early=p.day===workDay()&&deferred(p)&&state==='Validé'
 const missions=state==='Validé'?[...(p.facing!=='Non'?['Panier']:[]),'Cartes',...(p.f2f?['Affiches F2F']:[])]:[],aFaire=p.supports&&state==='Validé'?p.supports:missions
 show(state==='Fermé'?'Marquer comme fermé':early?'Valider en avance ?':'Valider le passage','<p class="sheetPlace">'+esc(p.name)+(p.day!==workDay()?' · Compté sur '+days[workDay()].toLowerCase():'')+(early?' · prévu dès '+p.time:'')+'</p>'+posters(p)+'<form id="withNote"><label for="memo">Ajouter une note <span>(facultatif)</span></label><textarea id="memo" rows="3" placeholder="'+(state==='Fermé'?'Ex. fermé jusqu’au 3 janvier':'Une précision pour le récap…')+'"></textarea>'+(aFaire.length>1?'<details class="partiel"><summary>Fait en partie seulement</summary><div class="puces">'+aFaire.map(m=>'<label><input type="checkbox" name="reste" value="'+m+'">'+m+' non fait</label>').join('')+'</div></details>':'')+'<button class="primary wide">Continuer</button></form>')
 $('withNote').onsubmit=e=>{
  e.preventDefault()
  const cross=p.day!==workDay(),reste=[...new FormData(e.target).getAll('reste')]
  if(!conclure(id,state,$('memo').value.trim(),{reste}))return
  finish(p.name+' · '+(reste.length?'fait en partie':state)+(cross?' · '+days[workDay()]:''),id)
  if(page===0)$('view').animate?.([{opacity:.4,transform:'translateX(32px)'},{opacity:1,transform:'none'}],{duration:220})
 }
}
const MOTIFS={no_parking:'Pas de place',busy:'Trop de monde',come_back:'On me demande de repasser',material:'Matériel manquant'}
let motif=''
function move(id){
 const p=point(id),d=jourSuivant(p.day);motif=''
 const choice=(icon,title,sub,action)=>'<button class="sheetOption" '+(action?'onclick="'+action+'"':'disabled')+'><span>'+I(icon)+'</span><span><b>'+title+'</b><small>'+sub+'</small></span>'+I('chev')+'</button>'
 show('Replanifier','<p class="sheetPlace">'+esc(p.name)+'</p><div class="puces" role="group" aria-label="Motif facultatif">'+Object.entries(MOTIFS).map(([k,t])=>'<button type="button" aria-pressed="false" onclick="choisirMotif(this,\''+k+'\')">'+t+'</button>').join('')+'</div><div class="sheetChoices">'+
 choice('track','Automatiquement','Toute la suite est réorganisée','reschedule('+id+')')+
 choice('time','À partir de…','Choisir une heure par demi-heure','chooseHour('+id+')')+
 choice('plan',d>0?nomJour(d)[0].toUpperCase()+nomJour(d).slice(1):'Le lendemain',d>0?'Inséré au meilleur moment de la journée':'Fin de la tournée',d>0?'tomorrow('+id+')':'')+
 '</div><p id="laterError" role="alert"></p>')
}
function choisirMotif(b,k){const actif=motif===k;for(const x of b.parentElement.children)x.setAttribute('aria-pressed','false');motif=actif?'':k;b.setAttribute('aria-pressed',String(!actif))}
function chooseHour(id){
 const p=point(id),d=p.day
 const start=d===shiftDay?30*(Math.floor(maintenant()/30)+1):480
 let options=''
 for(let m=start;m<=1560;m+=30)if(slot({...p,fixed:false,until:''},m).end)options+='<button onclick="reschedule('+id+',hm('+m+'))">'+hm(m).replace(':','h')+'</button>'
 show('À partir de…','<button class="flat sheetBack" onclick="move('+id+')">‹ Replanifier</button><p class="sheetPlace">'+esc(p.name)+' · '+esc(p.hours)+'</p><p class="thin">'+(options?'L’heure la plus tôt possible. Le passage suivra les ouvertures et le trajet.':'Plus de créneau disponible ce jour-là. Reviens en arrière pour choisir un autre jour.')+'</p><p id="laterError" role="alert"></p><div class="slotGrid">'+options+'</div>')
}
function tomorrow(id){
 const p=point(id),d=jourSuivant(p.day)
 if(d<0||p.status!=='À faire')return
 if(passageAutreJour(p,d))return reporterJour(id,d)
 // Impossible demain : dire pourquoi et chercher une autre possibilité.
 const ferme=Moteur.plages(p.hours,{jour:nomJour(d),note:p.note}).ferme,autres=[]
 for(const e of joursApres(d)){const v=passageAutreJour(p,e);if(v)autres.push('<button class="wide" onclick="reporterJour('+id+','+e+')">'+nomJour(e)+' vers '+hm(v.m)+'</button>')}
 const soir=p.day===shiftDay&&slot({...p,fixed:false,until:''},maintenant()+60)
 if(soir&&soir.end)autres.push('<button class="wide" onclick="chooseHour('+id+')">Plus tard aujourd’hui, dès '+hm(soir.m)+'</button>')
 show(ferme?'Fermé '+nomJour(d):'Pas de place '+nomJour(d),'<p class="sheetPlace">'+esc(p.name)+' '+(ferme?'est signalé fermé ce jour-là.':'n’a pas de créneau compatible ce jour-là.')+'</p>'+(autres.length?autres.join(''):'<p>Aucune autre date connue ne convient. Le point reste où il est.</p>')+'<button class="flat wide" onclick="modal.close()">Ne rien changer</button>')
}
function changerDeJour(p,d,v){
 oublierArret(p.id)
 Object.assign(p,{auto:true,fixed:false,noSlot:false,later:0,until:'',checkDay:v.incertain,...(motif?{motif}:{})});delete p.avance;if(p.plannedDay!=null&&p.plannedDay===d)delete p.plannedDay
 patch(p,{day:d,time:hm(v.m)},'Report automatique')
 Object.assign(db.logs.at(-1),{moved:true,targetTime:hm(v.m),memo:MOTIFS[motif]||''})
}
function reporterJour(id,d){
 const p=point(id),v=passageAutreJour(p,d),de=p.day
 if(!v||p.status!=='À faire')return toast('Aucun passage compatible')
 changerDeJour(p,d,v)
 save();if(de===shiftDay){recalculer('Suite recalculée après un report à '+nomJour(d),{fort:true});evenement('REPLANIF_DEMAIN',{id,motif})}
 joursAJour();const m=session(d).prevu?.[id]??v.m
 finish(p.name+' · '+nomJour(d)+' vers '+hm(m)+(v.incertain?' · horaires à confirmer':''))
}
// Points des jours passés encore à faire : repris en un geste, jamais tout seuls.
const restes=()=>pts.filter(p=>p.day<shiftDay&&p.day!==EXCLUS&&p.status==='À faire')
const boutonRestes=()=>{const n=restes().length;return n?'<button class="calme" onclick="voirRestes()">Reprendre '+n+' point'+(n>1?'s':'')+' en retard</button>':''}
function voirRestes(){
 const l=restes()
 show('Points en retard','<p class="sheetPlace">Pas encore faits les jours précédents. Décoche ceux que tu ne veux pas reprendre.</p><form id="formRestes"><div class="restes">'+l.map(p=>'<label><input type="checkbox" name="id" value="'+p.id+'" checked><span><b>'+esc(p.name)+'</b><small>'+nomJour(p.day)+' · '+esc(p.hours)+(p.note?' · '+esc(p.note):'')+'</small></span></label>').join('')+'</div><button class="wide primary">Reprendre dès '+nomJour(shiftDay)+'</button></form>')
 $('formRestes').onsubmit=e=>{e.preventDefault();reprendreRestes([...new FormData(e.target).getAll('id')].map(Number))}
}
function reprendreRestes(ids){
 const place=new Map(),sans=[];motif=''
 // D'abord ceux qui ont le moins d'heures d'ouverture : ils sont les plus difficiles à placer.
 const large=p=>auMoteur(p,shiftDay).plages.reduce((t,[a,b])=>t+b-a,0)
 for(const p of ids.map(point).filter(p=>p?.status==='À faire'&&p.day<shiftDay).sort((a,b)=>large(a)-large(b))){
  let ok=false
  for(const d of [shiftDay,...joursApres(shiftDay)]){
   const v=passageAutreJour(p,d);if(!v)continue
   changerDeJour(p,d,v);(db.sessions[d]??={}).ordre=v.ordre
   place.set(d,[...(place.get(d)||[]),p]);ok=true;break
  }
  if(!ok)sans.push(p)
 }
 save();if(session().state==='on'){recalculer('Points en retard repris',{fort:true});evenement('AJOUT')}
 joursAJour();finish([...place].sort((a,b)=>a[0]-b[0]).map(([d,l])=>l.length+' point'+(l.length>1?'s':'')+' '+nomJour(d)).join(' · ')||'Aucun point déplacé')
 const m=(d,p)=>session(d).prevu?.[p.id]
 show('Points repris',[...place].sort((a,b)=>a[0]-b[0]).map(([d,l])=>'<h3>'+days[d]+'</h3>'+l.sort((a,b)=>(m(d,a)??9999)-(m(d,b)??9999)).map(p=>'<p class="logs">'+(m(d,p)!=null?hm(m(d,p))+' · ':'')+esc(p.name)+'</p>').join('')).join('')+(sans.length?'<h3>Sans place</h3>'+sans.map(p=>'<p class="logs">'+esc(p.name)+' · '+esc(p.hours)+(p.note?' · '+esc(p.note):'')+'</p>').join('')+'<p class="doux">Laissés à leur date : aucun créneau compatible avec leurs horaires.</p>':'')+'<button class="wide primary" onclick="modal.close()">OK</button>')
}
function oublierArret(id){const s=session();if(s.enRoute===id)delete s.enRoute;if(s.pin===id)delete s.pin;delete s.repere}
function reschedule(id,from=''){
 const p=point(id),live=p?.day===shiftDay,s=db.sessions[p?.day]??={}
 if(!p||p.status!=='À faire')return
 if(from){
  if(mins(from)%30!==0||(live&&minute(from)<=maintenant()))return chooseHour(id)
  if(!slot({...p,until:'',fixed:true,time:from},minute(from)).end){$('laterError').textContent='Ce créneau ne correspond pas aux horaires connus. Essaie une autre heure ou un autre jour.';return}
 }
 oublierArret(id)
 const autres=pts.filter(q=>q.day===p.day&&q.status==='À faire'&&q!==p).length
 delete p.noSlot;delete p.until
 p.auto=true;if(motif)p.motif=motif;else delete p.motif
 if(from){p.fixed=true;p.time=from;p.later=0}
 else{p.fixed=!!p.fixed&&minute(p.time)>maintenant();p.later=Math.min(motif==='no_parking'?4:3,autres)}
 if(motif==='material')s.sansPanier=true
 routeCache=null
 if(live&&s.state==='on'){
  recalculer((from?'Passage dès '+from+' : ':'Reporté'+(motif?' ('+MOTIFS[motif].toLowerCase()+')':'')+' : ')+p.name,{force:true})
  evenement(from?'REPLANIF_HEURE':'REPLANIF_AUTO',{id,motif})
 }
 const c=plan()?.calc[id]
 const message=c?.warn==='Sans créneau'?'Sans créneau disponible':(from?'Replanifié à partir de '+from:'Replanifié automatiquement')+(c?' · vers '+hm(c.m):'')
 log(p,message+(motif?' ('+MOTIFS[motif].toLowerCase()+')':''));save();filter='';finish(p.name+' · '+message);window.scrollTo(0,0)
 $('view').animate?.([{opacity:.35,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:320})
}
function changeTime(id){
 let p=point(id)
 show('Modifier le jour ou l’heure','<p class="thin">'+esc(p.name)+' · Change le jour ou l’heure. L’accueil passera au prochain arrêt. Ce point restera dans la liste jusqu’à l’heure choisie.</p><form id="moveForm"><label>Jour<select name="dest">'+JOURS.map(i=>'<option value="'+i+'" '+(i===day?'selected':'')+'>'+days[i]+'</option>').join('')+'</select></label><label>Passage<input name="time" type="time" value="'+p.time+'" required></label><label>Note facultative<textarea name="note"></textarea></label><button class="primary wide">Enregistrer</button></form>')
 $('moveForm').onsubmit=e=>{e.preventDefault();let f=new FormData(e.target),d=+f.get('dest'),t=f.get('time'),note=f.get('note').trim()
 if(d===shiftDay&&minute(t)<=maintenant()){
 let input=e.target.querySelector('input[type=time]')
 input.setCustomValidity('Choisis une heure plus tardive pour reporter cet arrêt.')
 input.oninput=()=>input.setCustomValidity('')
 e.target.querySelector('select').onchange=()=>input.setCustomValidity('')
 input.reportValidity();return
 }
 if(p.day===d&&p.time===t&&!note)note='Passage réservé à cette heure'
 delete p.later;delete p.until;delete p.auto;delete p.noSlot;oublierArret(id);p.fixed=true;const de=p.day;patch(p,{day:d,time:t},note)
 Object.assign(db.logs.at(-1),{moved:true,memo:note,targetTime:t});save();if([de,d].includes(shiftDay)){recalculer('Suite recalculée après un changement de jour ou d’heure',{fort:true});evenement('REPLANIF_HEURE',{id})}finish('Déplacé · '+days[d]+' à '+t)}
}
function noteFor(id){
 show('Ajouter une note','<form id="addNote"><textarea id="newNote" required rows="3"></textarea><button class="wide primary">Enregistrer</button></form>')
 $('addNote').onsubmit=e=>{e.preventDefault();log(point(id),'Note · '+$('newNote').value.trim());save();programmerResumes();evenement('NOTE',{id,note:$('newNote').value});finish('Note enregistrée')}
}
let swipe=null
$('view').addEventListener('touchstart',e=>{
 swipe=null
 if(page!==0||session().state!=='on'||!pending().length||e.touches.length!==1||!e.target.closest('.panneau')||e.target.closest('button,a'))return
 let {clientX:x,clientY:y}=e.touches[0]
 if(x>30&&x<innerWidth-30)swipe={x,y,id:pending()[0].id}
},{passive:true})
$('view').addEventListener('touchend',e=>{
 let start=swipe;swipe=null
 if(!start||page!==0||modal.open||pending()[0]?.id!==start.id)return
 let t=e.changedTouches[0]
 if(start.x-t.clientX>95&&Math.abs(start.y-t.clientY)<38)validatePoint(start.id)
},{passive:true})
// Le bouton de l'app : lecture ou pause, entouré de l'avancement de la journée.
function maitre(part=0){
 const on=session().state==='on',t=2*Math.PI*27
 return '<button class="maitre'+(on?'':' lecture')+'" aria-label="'+(on?'Mettre en pause':'Reprendre le shift')+'" onclick="shift(\''+(on?'pause':'on')+'\')"><svg class="anneau" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="27"/><circle class="fait" cx="30" cy="30" r="27" stroke-dasharray="'+(t*part).toFixed(1)+' '+t.toFixed(1)+'"/></svg>'+(on?PAUSE:LECTURE)+'</button>'
}
const PAUSE='<svg class="signe" viewBox="0 0 24 24" aria-hidden="true"><rect x="5.5" y="4" width="4.6" height="16" rx="1.6"/><rect x="13.9" y="4" width="4.6" height="16" rx="1.6"/></svg>',LECTURE='<svg class="signe" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5.2v13.6a1.4 1.4 0 0 0 2.1 1.2l11.2-6.8a1.4 1.4 0 0 0 0-2.4L9.1 4A1.4 1.4 0 0 0 7 5.2z"/></svg>'
const panneau=(html,classe='')=>'<section class="panneau '+classe+'">'+html+'</section>'
function welcome(){
 const l=list().filter(p=>p.status==='À faire'),s=session(day),h=Object.values(s.prevu||{}),jour=days[day].split(' ')
 poserEcran('<div class="home">'+fondCarte('<button class="pastille" onclick="pickDay()"><b>'+days[day]+' décembre</b>'+I('bas')+'</button>')
 +panneau('<div class="chiffres"><p><b>'+l.length+'</b>arrêt'+(l.length>1?'s':'')+'</p>'+(h.length?'<p><b>'+hm(Math.min(...h))+'</b>premier arrêt</p><p><b>'+hm(Math.ceil(s.finPrevue/15)*15)+'</b>fin estimée</p>':'')+'</div><button class="depart" onclick="shift(\'on\')">'+LECTURE+'<span>Démarrer le shift</span></button>'+boutonRestes()+boutonVeille()+bandeauVersion(),'pose')+'</div>')
}
function home(a,p,n){
 if(!pts.length){$('view').innerHTML='<div class="home">'+panneau('<h2 class="nom">Ta tournée</h2><p class="doux">Importe ton fichier JSON sur cet appareil.</p><div class="cmd"><button class="plein" onclick="$(\'tripfile\').click()">Importer ma tournée</button><input id="tripfile" type="file" hidden accept=".json,application/json" onchange="loadTrip(this.files[0])"><button class="calme" onclick="edit()">Ajouter un point</button></div>')+'</div>';return}
 if(!session().state)return welcome()
 if(oublie()){$('view').innerHTML='<div class="home">'+vueOubli()+'</div>';return}
 const s=session(),running=s.state==='on',pause=s.state==='pause',traites=a.filter(x=>x.status!=='À faire').length,reste0=a.length>traites
 const dessus='<button class="pastille" aria-label="'+traites+' arrêts traités sur '+a.length+'" onclick="go(day,3)"><b>'+traites+'</b>&nbsp;sur '+a.length+'<span id="reflexion" '+(reflexion?'':'hidden')+'>Optimisation…</span></button>'+(s.state!=='end'&&(p||reste0||pause)?maitre(traites/(a.length||1)):'')
 let html
 if(locating())html='<div role="status"><div class="spinner"></div><h2 class="nom">Calcul du premier arrêt…</h2><p class="doux">Recherche de ta position</p></div>'
 else if(running&&p){
  const ici=surPlace(p)
  html=poignee()+'<div class="bandeau'+(ici?' ici':'')+'" id="tripStart" data-ici="'+ici+'">'+tripSummary(p)+'</div>'+bandeauIci()+(bandeauAvance()||bandeauProche()||bandeauPlus())+brief(p,ici)+suite(1)
 }
 else if(running&&waiting().length)html=bandeauIci()+waitingView()
 else{
  const reste=a.filter(x=>x.status==='À faire').length,q=pause&&s.repars&&point(s.repars.id)
  html='<h2 class="nom">'+(pause?'En pause':running?'Tournée parcourue':'Shift terminé')+'</h2><p class="doux">'+(q?'Repars à '+hm(s.repars.m)+' pour '+esc(q.name)+'.':reste?reste+' arrêt'+(reste>1?'s':'')+' à faire':'Tout est traité.')+'</p>'+bandeauVersion()+'<div class="cmd">'+(running||pause?(running?'':'<button class="depart" onclick="shift(\'on\')">'+LECTURE+'<span>Reprendre le shift</span></button>')+boutonAvance()+(pause?boutonRestes():'<button class="calme" onclick="'+(semaineFinie()?'ouvrirSemaine()':'voirRecapJour()')+'">Voir le récap'+(semaineFinie()?' de la semaine':'')+'</button>')+'<button class="calme" onclick="endShift()">Terminer le shift</button>'
   // Shift terminé : la suite logique est la journée d'après, reprendre n'est plus qu'un recours.
   :(jourSuivant(shiftDay)>0?'<button class="depart" onclick="ouvrirJour('+jourSuivant(shiftDay)+')"><span>Préparer '+nomJour(jourSuivant(shiftDay))+'</span></button><button class="calme" onclick="voirRecapJour()">Voir le récap</button>':'<button class="depart" onclick="ouvrirSemaine()"><span>Voir le récap de la semaine</span></button>')+'<button class="calme petit" onclick="shift(\'on\')">Reprendre le shift de '+nomJour(shiftDay)+'</button><button class="calme petit" onclick="pickDay()">Changer de journée</button>')+'</div>'
 }
 poserEcran('<div class="home">'+fondCarte(dessus)+panneau(html,running&&p?'arret'+(feuilleBasse?' basse':''):'')+'</div>')
}
function reprendreVoiture(){const s=session();s.voitureAvant=s.voiture;delete s.voiture;delete s.aPied;delete s.voitureDoute;s.voitureSure=false;delete s.enMain;save();recalculer('Voiture reprise',{fort:true});evenement('VOITURE');finish('Voiture reprise · suite recalculée')}
// Le matériel est dans la voiture : le prochain arrêt avec panier passe par elle.
function allerMateriel(){session().enMain=0;save();recalculer('Passage par la voiture pour les paniers',{fort:true});evenement('MATERIEL');finish('Passage par la voiture ajouté avant le prochain panier')}
let proches=[],prochesCle=''
function bandeauProche(){
 const k=clock()+(session().ordre||[]).join()
 if(k!==prochesCle){
  prochesCle=k;const vus=proches.map(p=>p.id).join();proches=opportunites()
  if(proches.length&&proches.map(p=>p.id).join()!==vus)setTimeout(()=>evenement('PROXIMITE',{ids:proches.map(p=>p.id)}),0)
 }
 const n=proches.length;if(!n)return ''
 return '<button class="proche" onclick="voirProches()">'+I('pin')+'<span>'+n+' établissement'+(n>1?'s':'')+' prévu'+(n>1?'s':'')+' '+(proches.every(p=>p.day===jourSuivant(shiftDay))?'demain':'plus tard')+' '+(n>1?'sont':'est')+' à proximité</span>'+I('chev')+'</button>'
}
function voirProches(){
 show('À proximité','<p class="sheetPlace">Ouvert'+(proches.length>1?'s':'')+' maintenant, sans retarder la suite de plus de 20 minutes chacun.</p>'+proches.map(p=>'<p class="leg"><b>'+esc(p.name)+'</b> · '+nomJour(p.day)+' · '+esc(p.hours)+'</p>').join('')+'<button class="wide primary" onclick="avancer(true)">Les faire maintenant</button><button class="wide" onclick="avancer(false)">Garder pour '+(proches.every(p=>p.day===jourSuivant(shiftDay))?'demain':'plus tard')+'</button>')
}
function avancer(oui){
 const s=session(),l=proches;proches=[];prochesCle=''
 if(!oui){s.refus=[...(s.refus||[]),...l.map(p=>p.id)];save();modal.close();render();return}
 for(const p of l){p.plannedDay=p.day;p.day=shiftDay;p.avance=true;log(p,'Avancé à '+days[shiftDay],p.plannedDay)}
 const t=s.enRoute?[s.enRoute]:[]
 routeCache=null;const S=situation()
 adopter(Moteur.optimiser(S,{fixe:[...t,...l.map(p=>p.id)],initial:s.ordre||[]}),'Points proches avancés : '+l.map(p=>p.name).join(', '))
 // Ton choix reste en tête : le recalcul automatique de la journée ne le repousse pas.
 s.optCle=cleJour(shiftDay)
 evenement('ANTICIPE',{ids:l.map(p=>p.id)});finish(l.length>1?l.length+' arrêts ajoutés à la suite':l[0].name+' ajouté à la suite')
}
function maSituation(){
 const s=session(),xy=fresh(),v=voitureConnue(s,xy),min=v&&xy?Moteur.pied(xy,v):null,b=boucle()
 const o=(icon,t,sub,a)=>'<button class="sheetOption" onclick="'+a+'"><span>'+I(icon)+'</span><span><b>'+t+'</b><small>'+sub+'</small></span>'+I('chev')+'</button>'
 show('Ma situation','<div class="sheetChoices">'+(v?'<a class="sheetOption" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&travelmode=walking&destination='+s.voiture.join(',')+'"><span>'+I('gps')+'</span><span><b>Retour à la voiture</b><small>'+(s.voitureSure?'Place confirmée'+(s.voitureA?' à '+s.voitureA:''):'Place supposée')+(min!=null?' · ≈ '+min+' min à pied':'')+'</small></span>'+I('chev')+'</a>':'')
 +o('pin','Je suis garé ici',xy?'Enregistrer cette position':'Position GPS nécessaire',xy?'gareIci()':'toast(\'Position GPS indisponible\')')
 +(v?o('gps','Je reprends la voiture','Elle est avec moi, jusqu’au prochain stationnement','reprendreVoiture()'):'')
 +(v&&!s.sansPanier&&s.enMain!==0?o('plus','Passer chercher des paniers','Dans la voiture, avant le prochain arrêt qui en demande','allerMateriel()'):'')
 +(s.enMain===0?o('ok','J’ai repris des paniers dans la voiture','Plus de détour à prévoir','paniers(true)'):'')
 +(s.sansPanier?o('ok','J’ai repris des paniers','Les arrêts avec panier redeviennent normaux','paniers(true)'):o('close','Je n’ai plus de paniers','Les arrêts sans panier passent d’abord','paniers(false)'))
 +'</div>'+(b.length?'<p class="supplies">'+(b.length>1?'Prochaine boucle à pied, '+b.length+' arrêts : ':'Prochain arrêt : ')+materiel(b)+'</p>':'')
 +'<label>Paniers portés à la fois<select onchange="session().portes=+this.value;delete session().enMain;save();recalculer(\'Matériel mis à jour\',{fort:true});toast(\'Enregistré\')">'+[0,1,2,3,4,5,6,8,10].map(n=>'<option value="'+n+'" '+(n===(s.portes||0)?'selected':'')+'>'+(n||'Sans limite')+'</option>').join('')+'</select></label><form id="finForm"><label>Heure maximale de fin<input name="fin" type="time" value="'+(s.finMax?hm(s.finMax):'')+'"></label><button class="wide">Appliquer</button></form>')
 $('finForm').onsubmit=e=>{
  e.preventDefault();const v=e.target.fin.value
  if(v&&minute(v)<=maintenant()){const i=e.target.fin;i.setCustomValidity('Choisis une heure à venir.');i.oninput=()=>i.setCustomValidity('');i.reportValidity();return}
  s.finMax=v?minute(v):0;recalculer(v?'Journée adaptée pour finir à '+v:'Heure de fin retirée',{fort:true});evenement('FIN_MODIFIEE')
  const n=plan()?.missed.length||0;finish(v?(n?n+' point(s) ne tiennent pas avant '+v:'Tout tient avant '+v):'Heure de fin retirée')
 }
}
function gareIci(){const s=session();s.voiture=fresh();s.voitureSure=true;s.voitureA=clock();delete s.voitureDoute;delete s.enMain;save();recalculer('Recalculé depuis la voiture',{fort:true});evenement('VOITURE');finish('Voiture enregistrée')}
function paniers(ok){session().sansPanier=!ok;delete session().enMain;save();recalculer(ok?'Paniers repris':'Arrêts sans panier d’abord',{fort:true});evenement('MATERIEL');finish(ok?'Paniers repris':'Arrêts sans panier placés d’abord')}
const aPrendre=p=>p.supports?supports(p):p.facing==='Non'?'Cartes seules':p.facing==='À confirmer'?'Cartes · panier à vérifier':'1 panier + cartes'
const supports=p=>(p.supports||[]).map(x=>'<b class="etiquette sup'+x+'">'+esc(x)+'</b>').join('')
function brief(p,ici){
 const q=encodeURIComponent(p.addr+', Belgique'),note=p.note||(p.park?'Stationnement · '+parks[p.park]:'')
 return '<div class="infos"><button class="fiche" onclick="fullPoint('+p.id+')"><b class="nom">'+esc(p.name)+'</b><span class="doux adresse">'+esc(p.addr)+'</span></button><p class="besoin">'+(p.f2f?'<b class="etiquette">F2F</b>':f2fDoute(p)?'<b class="etiquette">F2F noir ?</b>':'')+aPrendre(p)+(p.avance&&horaireDoute(p)?' <b class="etiquette doute">Horaire pas sûr</b>':'')+'</p>'+(note?'<p class="note">'+esc(note)+'</p>':'')+'</div>'
 +(ici?'<div class="cmd"><button class="plein vert" onclick="validatePoint('+p.id+')">'+I('ok')+'Valider ce passage</button></div>':'<div class="cmd deux"><a class="plein" onclick="partir('+p.id+')" target="_blank" rel="noopener" href="https://www.waze.com/ul?q='+q+'&navigate=yes">'+I('nav')+'Waze</a><button class="doublee" onclick="validatePoint('+p.id+')">'+I('ok')+'Valider</button></div>')
 +'<div class="cmd trois"><button onclick="closedForm('+p.id+')">Fermé</button><button onclick="move('+p.id+')">Replanifier</button><button onclick="plus('+p.id+')">Plus</button></div>'
}
function plus(id){
 const p=point(id),o=(icon,t,sub,a)=>'<button class="sheetOption" onclick="'+a+'"><span>'+I(icon)+'</span><span><b>'+t+'</b><small>'+sub+'</small></span>'+I('chev')+'</button>'
 show('Plus','<div class="sheetChoices">'
 +'<a class="sheetOption" onclick="partir('+id+')" target="_blank" rel="noopener" href="https://www.waze.com/ul?q='+encodeURIComponent(p.addr+', Belgique')+'&navigate=yes"><span>'+I('nav')+'</span><span><b>Waze</b><small>'+esc(p.addr)+'</small></span>'+I('chev')+'</a>'
 +'<a class="sheetOption" onclick="partir('+id+')" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(p.addr+', Belgique')+'"><span>'+I('pin')+'</span><span><b>Google Maps</b><small>'+esc(p.addr)+'</small></span>'+I('chev')+'</a>'
 +(resteAvance()?o('plus','Avancer des points de demain','Choisir ceux à faire aujourd’hui','voirComplement()'):'')
 +o('note','Fiche de l’établissement','Horaires, consignes, historique','fullPoint('+id+')')
 +o('track','Voiture, matériel, heure de fin',sourceLabel(),'maSituation()')
 +o('time','Terminer le shift',finTexte().replace(/<[^>]+>/g,''),'endShift()')+'</div>')
}
function fullPoint(id){show('Fiche du point',detail(point(id))+historyFor(id))}
// Les heures s'ajoutent jour après jour, avec le total de la semaine.
function timesCard(){
 let lines=[],total=0,cours=false,manque=[]
 const h=n=>Math.floor(n/60)+'h'+pad(n%60)
 for(const i of JOURS){
 let s=session(i),spans=s.spans?.length?horaires(s).l:s.begin?[{start:s.begin,end:s.end||(s.state==='pause'?'pause en cours':null)}]:[]
 const nom=days[i].split(' ')[0]
 if(spans.length){
  const n=spans.reduce((t,v)=>/^\d/.test(v.end||'')?t+(mins(v.end)-mins(v.start)+1440)%1440:t,0);total+=n;if(s.state==='on'||s.state==='pause')cours=true
  lines.push(nom+' : '+spans.map(v=>v.start.replace(':','h')+' – '+(v.end?v.end.replace(':','h'):'en cours')).join(' / ')+(n?' ('+h(n)+')':''))
 }else if(i<shiftDay&&pts.some(p=>p.day===i&&p.status!=='À faire')){lines.push(nom+' : à compléter');manque.push(nom.toLowerCase())}
 }
 return (lines.length?'<pre id="hoursText" contenteditable="plaintext-only" spellcheck="false">'+esc('Hello, voici mes heures.\n\n'+lines.join('\n')+(total?'\n\nTotal'+(cours?' pour le moment':'')+(manque.length?(cours?',':'')+' sans '+manque.join(' ni '):'')+' : '+h(total):''))+'</pre>':'<p class="doux">Aucun shift démarré.</p>')
}
const SALUT='Hello Greg, '
let recapAffiche=''
function recap(){
 fermetures31();resumerNotes()
 if(aEnvoyer==='semaine'){
  const t=texteSemaine();recapAffiche=t
  $('view').innerHTML=vueRecap(semainePoints(),t?'<pre id="report" contenteditable="plaintext-only" spellcheck="false" aria-label="Récap de la semaine modifiable">'+esc(t)+'</pre>':'<p class="doux">Il se remplira au fil de tes validations.</p>',[],[]);return
 }
 let a=list(),s=session(day),logs=db.logs.filter(l=>l.id&&l.from===day&&!l.text.startsWith('Planning ·')),valid=a.filter(p=>p.status==='Validé'),exceptions=[],notes=[]
 for(let p of a){
  let l=logs.filter(l=>l.id===p.id&&(l.result||l.text.includes('Statut ·'))).at(-1)
  let memo=noteCourte(l?.memo??l?.text.split(' — ').slice(1).join(' — '));if(memo==='OK')memo=''
  if(p.status==='Fermé'||p.status==='À revoir'||(s.state==='end'&&p.status==='À faire'))exceptions.push(p.name+' · '+(p.status==='Fermé'?etatCourt(p):({'À revoir':'Passé, à revoir','À faire':'Non visité'})[p.status]+(memo?' — '+memo:'')))
  if(p.status==='Validé'&&p.reste?.length)exceptions.push(p.name+' · fait en partie, reste : '+(p.supports?p.reste.join(', '):p.reste.join(', ').toLowerCase())+(memo?' — '+memo:''))
  else if(p.status==='Validé'&&(memo||p.plannedDay!=null))notes.push(p.name+(p.plannedDay!=null?(p.plannedDay>day?' · validé en avance':' · rattrapé'):'')+(memo?' — '+memo:''))
 }
 let moved=new Map()
 for(let l of logs){
  if(l.moved||l.to!==day)moved.set(l.id,l)
  else if(!l.result&&/^(Note|Ajout) /.test(l.text)){const t=/^Note · /.test(l.text)?noteCourte(l.text.slice(7)):l.text;if(t!=='OK'&&!(/^Note/.test(l.text)&&point(l.id)?.status==='Fermé'))notes.push(l.name+' — '+t)}
 }
 for(let l of moved.values()){
  let p=point(l.id),txt=l.name+' · Déplacé à '+days[l.to].toLowerCase()+' à '+(l.targetTime||p.time)+(l.memo?' — '+l.memo:'')
  if(p.day!==day&&p.status==='À faire')exceptions.push(txt)
 }
 let content=logs.length||valid.length||exceptions.length
 if(!content){$('view').innerHTML=vueRecap(a,'<p class="doux">Il se remplira au fil de tes validations.</p>',[],[]);return}
 let lines=[SALUT+'voici mon récap du routing de '+days[day].split(' ')[0].toLowerCase()+'.']

 let complete=!a.some(p=>p.status==='À faire')||s.state==='end'
 lines.push('',complete?(exceptions.length?'Tout est validé sauf':'Tout est validé.'):(valid.length+(valid.length===1?' point validé pour le moment.':' points validés pour le moment.')))
 if(exceptions.length)lines.push(...exceptions.map(x=>'• '+x))
 if(notes.length)lines.push('','Notes',...notes.map(x=>'• '+x))
 recapAffiche=lines.join('\n')
 $('view').innerHTML=vueRecap(a,'<pre id="report" contenteditable="plaintext-only" spellcheck="false" aria-label="Récap modifiable">'+esc(lines.join('\n'))+'</pre>',valid,logs)
}
// Un seul message à la fois, tel qu'il partira, et un seul bouton pour l'envoyer.
let aEnvoyer='recap'
function vueRecap(a,texte,valid,logs){
 const h=aEnvoyer==='heures',w=aEnvoyer==='semaine',onglet=(k,t)=>'<button aria-pressed="'+(aEnvoyer===k)+'" onclick="aEnvoyer=\''+k+'\';recap()">'+t+'</button>',message=h?timesCard():texte,pret=/<pre/.test(message)
 // La semaine est longue : le bouton d'envoi reste en haut.
 const boutons=pret?'<div class="cmd envoi"><button class="plein" onclick="shareText('+(h?1:'')+')">'+I('nav')+(h?'Envoyer mes heures':w?'Envoyer ma semaine':'Envoyer mon récap')+'</button><button class="doublee" aria-label="Copier" onclick="copyText('+(h?1:'')+')">'+I('copie')+'</button></div><p class="doux petit centre">Touche le texte pour le corriger.'+(!h&&!w&&serveurActif()?' <button class="lien" onclick="reformuler()">Reformuler</button>':'')+'</p>':''
 return questionKineo()+bilanHaut(a)+'<div class="choix" role="group" aria-label="Message à envoyer">'+onglet('recap','Journée')+onglet('semaine','Semaine')+onglet('heures','Heures')+'</div>'+(w?boutons:'')+'<section class="message">'+message+'</section>'+(w?'':boutons)+bilan(valid,logs)
}
const bilanHaut=a=>{const n=x=>a.filter(p=>p.status===x).length,t=a.filter(p=>p.status!=='À faire').length;return '<section class="bilan"><h2>'+t+' <span>sur '+a.length+'</span></h2><div class="barre"><i style="width:'+100*t/(a.length||1)+'%"></i></div><p><span class="point vert"></span>'+n('Validé')+' validé'+(n('Validé')>1?'s':'')+'<span class="point rouge"></span>'+n('Fermé')+' fermé'+(n('Fermé')>1?'s':'')+'</p></section>'}
function choisirTheme(t){try{t?localStorage.setItem('virage-theme',t):localStorage.removeItem('virage-theme')}catch{}appliquerTheme();for(const b of document.querySelectorAll('.petitChoix button'))b.setAttribute('aria-pressed',String(b.textContent===({'':'Auto',clair:'Clair',sombre:'Sombre'})[t]))}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{appliquerTheme();peindreCarte()})
// Historique complet, personnel : jamais dans le récap.
function bilan(valid=[],logs=[]){
 const s=session(day),l=db.logs.filter(l=>l.from===day||l.to===day)
 let theme='';try{theme=localStorage.getItem('virage-theme')||''}catch{}
 return '<section class="bloc menu"><div class="ligne">Apparence<div class="choix petitChoix" role="group" aria-label="Apparence">'+[['','Auto'],['clair','Clair'],['sombre','Sombre']].map(([k,t])=>'<button aria-pressed="'+(theme===k)+'" onclick="choisirTheme(\''+k+'\')">'+t+'</button>').join('')+'</div></div>'+(s.begin?'<p class="ligne">Temps travaillé<span id="elapsed">'+duration(s).slice(0,5).replace(':',' h ')+'</span></p>':'')+(valid.length?'<details><summary>Points validés</summary>'+valid.map(p=>'<p class="logs">'+esc(logs.filter(l=>l.id===p.id&&l.text.includes('→ Validé')).at(-1)?.time||'')+' · '+esc(p.name)+'</p>').join('')+'</details>':'')+'<details><summary>Historique</summary>'+l.slice().reverse().map(x=>'<div class="logs">'+esc(x.time)+' · '+esc(x.name)+' · '+esc(x.text)+'</div>').join('')+'</details><button class="ligne" onclick="sauvegardes()">Sauvegardes'+I('chev')+'</button><button class="ligne" onclick="reglageIA()">Assistance'+I('chev')+'</button></section>'
}
function detail(p){let phone=p.tel;return '<div class="row"><span class="eyebrow">POINT N° '+p.id+'</span><button aria-label="Modifier" class="flat" style="padding:4px" onclick="edit('+p.id+')">'+I('edit')+'Modifier</button></div>'+((p.status==='À faire'&&p.day!==3)?'<button class="flat thin" onclick="changeTime('+p.id+')">Modifier le jour ou l’heure</button>':'')+'<h2 class="big">'+esc(p.name)+'</h2>'+posters(p)+kit(p)+'<div class="info">'+I('pin')+esc(p.addr)+'</div><div class="info">'+I('time')+esc(p.hours)+(p.checkDay?' · Horaires du jour à confirmer':'')+'</div>'+(p.note?'<div class="info">'+I('note')+esc(p.note)+'</div>':'')+(phone?'<a class="call" href="tel:'+phone+'">Appeler · '+phone+'</a>':'')+(p.park?'<div class="thin">'+park(p.park)+'</div>':'')+(p.day===3?'<p class="notice">Fermé · Ne pas visiter</p>':links(p.addr,p.id)+(p.status==='À faire'?'<button class="wide primary" onclick="validatePoint('+p.id+')">'+I('ok')+'Valider et continuer</button><div class="actions thin"><button onclick="closedForm('+p.id+')">Fermé</button><button onclick="move('+p.id+')">Replanifier</button></div>':'<button class="wide" onclick="resetPoint('+p.id+')">Remettre à faire</button><button class="wide" onclick="noteFor('+p.id+')">Ajouter une note</button>'))}
function historyFor(id){return db.logs.filter(l=>l.id===id).reverse().map(l=>'<div class="logs">'+days[l.from]+' · '+l.time+' '+esc(l.text)+'</div>').join('')}
function finish(msg,annuler){if(page===3){filter='';document.querySelector('main')?.scrollTo?.(0,0);window.scrollTo(0,0)}modal.close();routeCache=null;render();if(page===0)window.scrollTo(0,0);toast(msg,annuler)}
function remettre(p,raison){
 const id=p.id
 if(p.plannedDay!=null&&!p.avance){p.day=p.plannedDay;delete p.plannedDay}
 for(const s of Object.values(db.sessions))if(s.anchor===id)delete s.anchor
 delete p.reste;delete p.later;routeCache=null
 patch(p,{status:'À faire'},raison)
}
function resetPoint(id){
 const p=point(id);remettre(p,'Correction')
 if(p.day===shiftDay){recalculer('Point remis à faire : '+p.name,{fort:true});evenement('AJOUT',{id})}
 finish('Point réactivé')}

function validatePoint(id){decide(id,'Validé')}
function closedForm(id){decide(id,'Fermé')}

function edit(id){let p=point(id)||{id:Math.max(100,...pts.map(x=>x.id))+1,day:day===3?0:day,status:'À faire',time:clock(),hours:'À confirmer',park:''}
let input=(k,t,req=true)=>'<label>'+t+'<input '+(req?'required ':'')+'name="'+k+'" type="'+(k==='time'?'time':'text')+'" value="'+esc(p[k])+'"></label>'
show(id?'Modifier le n° '+id:'Ajouter un point','<form id="editform"><div class="row"><label class="grow">Jour<select name="day">'+[...JOURS,...(p.day===3?[3]:[])].map(i=>'<option value="'+i+'" '+(i===p.day?'selected':'')+'>'+days[i]+'</option>').join('')+'</select></label>'+input('time','Passage')+'</div>'+input('name','Établissement')+input('addr','Adresse complète')+input('hours','Ouverture')+(p.supports?'<p class="info">'+supports(p)+'</p>':'<label>Full facing<select name="facing">'+['Oui','Non','À confirmer'].map(x=>'<option value="'+x+'" '+(x===(p.facing||'Oui')?'selected':'')+'>'+x+(x==='Oui'?' · Panier + cartes':x==='Non'?' · Cartes seules':'')+'</option>').join('')+'</select></label>')+input('note','Consigne',false)+'<label>Stationnement<select name="park"><option value="">Aucun</option>'+Object.entries(parks).map(([k,v])=>'<option value="'+k+'" '+(p.park===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label><label>Statut<select name="status">'+[...(p.day===3?['Exclu']:[]),'À faire','Validé','Fermé','À revoir'].map(s=>'<option '+(s===p.status?'selected':'')+'>'+s+'</option>').join('')+'</select></label><label>Motif pour le récap<input name="why" required placeholder="Ex. Ouverture décalée"></label><button class="wide primary">Enregistrer</button></form>')
$('editform').onsubmit=e=>{e.preventDefault();let {why,...v}=Object.fromEntries(new FormData(e.target));v.day=+v.day;const jour=p.day
 if(v.day===3)v.status='Exclu';else if(v.status==='Exclu')v.status='À faire'
 const passage=p.status==='À faire'&&['Validé','Fermé'].includes(v.status)?v.status:'';if(passage)v.status='À faire'
 if(!id){Object.assign(p,v);pts.push(p);log(p,'Ajout à '+v.time+' — '+why,v.day);save()}else {
 if(v.day!==p.day||v.time!==p.time||v.hours!==p.hours){delete p.later;delete p.until;delete p.auto;delete p.noSlot;p.fixed=v.day!==p.day||v.time!==p.time;oublierArret(id)}
 patch(p,v,why)
}
 if(passage)conclure(p.id,passage,why)
 else if(session().state==='on'&&(jour===shiftDay||p.day===shiftDay)){recalculer('Suite recalculée après une modification',{fort:true});evenement('AJOUT',{id:p.id})}
 finish('Enregistré · '+days[p.day]+' à '+p.time)}}
function go(d,v){if(page===3&&day!==EXCLUS&&v===0&&db.activeDay==null)shiftDay=day;day=v===0||v===1?shiftDay:d;page=v;vueCarte=null;cadrage='';etape=0;filter='';render();window.scrollTo(0,0)}
function rows(){
 let s=''
 const current=liveDay()?pending()[0]:null,calc=plan()?.calc||{}
 const visible=ordered().filter(p=>(p.id+' '+(p.f2f?'f2f face to face affiches toilettes ':'')+p.name+' '+p.addr+' '+p.status+' '+(p.supports?p.supports.join(' '):p.facing==='Non'?'cartes seules':'panier')).toLowerCase().includes(filter.toLowerCase()))
 const ligne=p=>{
  const fait=p.status!=='À faire',c=calc[p.id],sans=c?.warn==='Sans créneau'
  const heure=fait?db.logs.filter(l=>l.id===p.id&&l.result===p.status).at(-1)?.time:sans||p.day===3?'':eta(p)
  const etat=p===current?'Maintenant':p.day===3?'Exclu':fait?(p.reste?.length?'Fait en partie':p.status):sans?c.cause:deferred(p)?'Replanifié dès '+p.time+(p.until?' – '+p.until:''):p.auto?'Replanifié':''
  return '<div class="entry'+(p===current?' encours':'')+(fait?' fait':'')+'"><div class="pas"><time>'+(/^\d\d:\d\d$|^</.test(heure||'')?heure:'')+'</time><button class="pasNom stop" aria-expanded="false" onclick="expandStop(this,'+p.id+')"><span>'+esc(p.name)+(p.f2f?' <b class="etiquette">F2F</b>':'')+(p.supports?' <span class="sups">'+supports(p)+'</span>':'')+'</span>'+(etat?'<small'+(p.status==='Fermé'?' class="late"':'')+'>'+esc(etat)+'</small>':'')+'</button>'+(p.status==='À faire'?rond(p):'<span class="rond '+(p.status==='Validé'?'valide':'')+'">'+(p.status==='Validé'?I('ok'):p.day===3||p.status==='Fermé'?I('close'):'')+'</span>')+'</div><div class="depli" hidden></div></div>'
 }
 const parmi=f=>visible.filter(f),afaire=parmi(p=>p.status==='À faire'),revoir=parmi(p=>p.status==='À revoir'),finis=parmi(p=>['Validé','Fermé'].includes(p.status))
 if(day===3)s=visible.map(ligne).join('')
 else{
  s=afaire.map(ligne).join('')+(revoir.length?'<h3 class="groupe">À revoir</h3>'+revoir.map(ligne).join(''):'')
  if(finis.length){const v=finis.filter(p=>p.status==='Validé').length;s+='<details class="finis" '+(filter||finisOuverts?'open':'')+' ontoggle="if(!filter)finisOuverts=this.open"><summary>'+finis.length+' terminé'+(finis.length>1?'s':'')+'<small>'+v+' validé'+(v>1?'s':'')+' · '+(finis.length-v)+' fermé'+(finis.length-v>1?'s':'')+'</small></summary>'+finis.map(ligne).join('')+'</details>'}
 }
$('rows').innerHTML=s||'<p class="doux vide">Aucun point trouvé.</p>';tick()}
let finisOuverts=false
function expandStop(button,id){let box=button.parentElement.nextElementSibling;box.hidden=!box.hidden;button.setAttribute('aria-expanded',String(!box.hidden));box.innerHTML=box.hidden?'':detail(point(id))+historyFor(id)}
function rememberNext(){
 // Nouvelle journée : l'app restée ouverte change de jour si aucun shift n'est en cours.
 const j=jourCalendaire()
 if(j!==jourVu){jourVu=j;if(db.activeDay==null){if(day===shiftDay)day=j;shiftDay=j}}
 if(day!==shiftDay||session().state!=='on'||locating()||oublie())return
 const s=session()
 if(!s.baseline){
  const r=plan();s.baseline=Object.fromEntries((r?.result||[]).map(c=>[c.p.id,c.m]));s.finRef=s.finVue=r?.sim.fin;s.manques=(r?.missed||[]).map(c=>c.p.id)
  routeCache=null;save()
 }
 surveiller()
 if(clock()!==guetMinute){guetMinute=clock();guetterAvance()}
 const id=pending()[0]?.id
 if(s.pin!==id){s.pin=id;save()}
}
function render(){rememberNext();document.body.className=['ecranAccueil','ecranTrajets','','ecranListe'][page];paint();tick();fitHome();peindreCarte()}
function paint(){
$('nav').innerHTML=[['Accueil',0,'pin'],['Liste',3,'plan'],['Trajets',1,'track'],['Récap',2,'recap']].map(([t,i,k])=>'<button class="'+(page===i?'active':'')+'" onclick="go('+(day===3&&i!==3?0:day)+','+i+')">'+I(k)+t+'</button>').join('')
$('tabs').innerHTML=[...JOURS,EXCLUS].map(i=>'<button class="'+(day===i?'active':'')+'" onclick="go('+i+','+(i===3?3:page)+')"><small>'+days[i].replace(/ .*/,'').slice(0,i===3?9:3)+'</small>'+(days[i].split(' ')[1]||pts.filter(p=>p.day===i).length)+'</button>').join('')
let a=list(),p=pending()[0],n=a.filter(x=>x.status==='Validé').length

document.querySelector('.title').hidden=page===0||page===1
if(page===2)return recap()
if(page===1)return route()
if(page===3){
 const reste=a.filter(x=>x.status==='À faire').length
 $('view').innerHTML='<section class="liste"><div class="tete"><h2>'+(day===3?a.length+' exclus':reste?reste+' arrêt'+(reste>1?'s':'')+' restant'+(reste>1?'s':''):'Tout est fait')+'</h2><button aria-label="Rechercher" onclick="$(\'find\').hidden=!$(\'find\').hidden;$(\'find\').focus();filter=$(\'find\').value=\'\';rows()">'+I('search')+'</button><button aria-label="Ajouter un point" onclick="edit()">'+I('plus')+'</button></div><input id="find" type="search" placeholder="Nom, numéro ou adresse" '+(!filter?'hidden':'')+' value="'+esc(filter)+'" oninput="filter=this.value;rows()">'+(day<3&&!session(day).state?suggestion():'')+'<div id="rows"></div></section>';rows();return}
home(a,p,n)}
setInterval(tick,1000);setInterval(()=>{if(session().state==='on')refreshRoute()},30000)
async function copyText(hours=false){try{await navigator.clipboard.writeText($(hours?'hoursText':'report').innerText);toast(hours?'Heures copiées':'Récap copié')}catch{let r=document.createRange();r.selectNodeContents($(hours?'hoursText':'report'));getSelection().removeAllRanges();getSelection().addRange(r);toast('Texte sélectionné · utilise Copier')}}
async function shareText(hours=false){if(!navigator.share)return copyText(hours);try{await navigator.share({text:$(hours?'hoursText':'report').innerText})}catch(e){if(e.name!=='AbortError')copyText(hours)}}
window.addEventListener('storage',e=>{if(e.key===key&&e.newValue){try{db=JSON.parse(e.newValue)}catch{return};pts=db.points;routeCache=null;render()}})
connect()
if(session().state==='on')lookup(shiftDay)
render()
installer()
verifierCopies()
programmerJours()
