// Repères de quartier approximatifs, remplacés par ICAR si l'adresse correspond.
const zones=source.zones||{}
let fix=null,gpsMsg='',lastWatch=0,routeCache=null
const geo=p=>db.places?.[p.addr]||(seed.find(q=>q.id===p.id)?.addr===p.addr?zones[p.id]:null)
const dist=(a,b)=>a&&b?Math.hypot((a[0]-b[0])*111.2,(a[1]-b[1])*70.6):null
const travel=k=>k===null?14:k<.42?Math.max(1,Math.ceil(k*16)):Math.ceil(5+Math.min(k,5)*3+Math.max(0,Math.min(k-5,15))*1.45+Math.max(0,k-20)*.77)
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
 gpsMsg=''
 if(Date.now()-lastWatch>6000){lastWatch=Date.now();refreshRoute()}
 },e=>{if(token!==generation)return;fix=null;gpsMsg=e.code===1?'Accès GPS refusé':'Signal GPS indisponible';refreshRoute()},{enableHighAccuracy:true,maximumAge:0,timeout:15000})}catch{gpsMsg="GPS indisponible"}
}
function gpsSwitch(){
 db.gpsEnabled=!db.gpsEnabled;save();connect();render()
}
function gpsButton(){return '<button class="light loc" onclick="gpsSwitch()">'+I('gps')+(db.gpsEnabled?'Désactiver le GPS':'Activer le GPS')+'</button>'}
function slot(p,t){
 let ranges=Array.from(p.hours.matchAll(/(\d{1,2})h(\d{2})?\s*–\s*(\d{1,2})h(\d{2})?/g),x=>[+x[1]*60+Number(x[2]||0),+x[3]*60+Number(x[4]||0)])
 let start=p.hours.match(/Dès (\d+)h(\d+)?/)
 if([1,48].includes(p.id)&&!ranges.length)ranges=[[0,1440]]
 if(!ranges.length)ranges=[[start?+start[1]*60+Number(start[2]||0):mins(p.time),1440]]
 if(p.id===51)ranges[0][0]=Math.max(1020,ranges[0][0])
 let floor=p.fixed?mins(p.time):0
 for(let [a,b] of ranges){
 if(b<=a)b+=1440
 if(p.until)b=Math.min(b,mins(p.until))
 let m=Math.max(t,a,floor)
 if(m+5<=b)return {m,end:b,wait:m-t}
 }
 return {m:t,end:0,wait:0}
}
function skipFirst(){
 return session(day).skipFirst??(day===0&&!list().some(p=>['Validé','Fermé'].includes(p.status))?[35]:[])
}
function startOrder(pool){
 const avoid=skipFirst()
 const pinned=pool.findIndex(p=>p.id===session(day).pin)
 const i=pinned>=0?pinned:pool.findIndex(p=>!avoid.includes(p.id))
 if(i>0)pool.unshift(...pool.splice(i,1))
 return pool
}
function plannedMinute(p){return Math.max(p.fixed?mins(p.time):0,session(day).baseline?.[p.id]??mins(p.time))}
function plan(){
 if(!liveDay()||locating())return null
 const s=session(day),anchor=point(s.anchor),origin=fresh()||(anchor&&geo(anchor))
 if(day===3||(!origin&&s.state!=='on'&&!s.pin))return null
 const pool=list().filter(p=>p.status==='À faire'&&!p.noSlot)
 const key=JSON.stringify([day,clock(),origin,s.anchor,s.pin,skipFirst(),pool.map(p=>[p.id,p.time,p.hours,p.fixed,p.later,p.until,p.park])])
 if(routeCache?.key===key)return routeCache
 let result=[],calc={},missed=[],t=mins(clock()),xy=origin,prev=anchor
 const dwell=p=>p.id===48?20:p.id===1?35:p.f2f?10:7
 while(pool.length){
  const first=result.length===0
  let opts=pool.map((p,i)=>{
   const loc=geo(p),km=dist(xy,loc)
   const walk=km!=null&&km<.85
   const gear=first&&p.id===48&&s.anchor===47?Math.max(0,Math.ceil((s.gearUntil-Date.now())/60000)||0):0
   const parking=!walk&&km!=null?10:0
   const drive=(walk?Math.max(2,Math.ceil(km*19)):travel(km))+parking+gear
   const arrival=t+drive
   const v=slot(p,arrival)
   return {p,loc,km,drive,arrival,walk,gear,parking,...v,i}
  })
  const locked=first&&opts.find(c=>c.p.id===s.pin&&!deferred(c.p))
  if(!locked){
   for(const c of opts)if(!c.end){
    missed.push(c);pool.splice(pool.indexOf(c.p),1)
    calc[c.p.id]={m:c.m,delta:0,warn:'Sans créneau'}
   }
   opts=opts.filter(c=>c.end)
   if(!opts.length)break
  }
  const prefer=test=>{let sub=opts.filter(test);if(sub.length)opts=sub}
  if(locked)opts=[locked]
  else{
   prefer(c=>c.p.id!==1)
   if(opts.some(c=>c.p.id===42))prefer(c=>c.p.id!==43)
   if(first)prefer(c=>!skipFirst().includes(c.p.id))
   // Keep Herstal and Housse on the outbound leg if the centre can be finished first.
   const north=c=>[2,53].includes(c.p.id)
   const central=opts.filter(c=>!north(c))
   if(day===0&&central.length&&prev&&![2,53].includes(prev.id)&&
      central.some(c=>c.m-t<65)&&opts.filter(north).every(c=>c.end-t>central.length*16+95)){
    prefer(c=>!north(c))
   }
   prefer(c=>!c.wait&&(!first||!deferred(c.p)))
   prefer(c=>!(c.p.later>result.length))
   if(day===0&&opts.length===2&&opts.every(north)&&opts.every(c=>c.end-t>75))prefer(c=>c.p.id===53)
  }
  for(const c of opts){
   const risk=opts.some(b=>b!==c&&b.end-t<90&&c.m+dwell(c.p)+travel(dist(c.loc,b.loc))+10>b.end)
   const local=prev?.park&&prev.park===c.p.park&&c.walk
   c.score=(risk?180:0)+c.drive+c.wait*1.6+(local?-5:0)+Math.min(c.i,10)*.4-(c.end-c.m<40?18:0)
  }
  const c=opts.sort((a,b)=>a.score-b.score||a.end-b.end)[0]
  result.push(c);calc[c.p.id]={m:c.m,delta:c.m-plannedMinute(c.p),warn:!c.end?'Créneau dépassé':c.wait?'Attendre l’ouverture':c.end-c.m<30?'Fermeture proche':''}
  pool.splice(pool.indexOf(c.p),1);xy=c.loc||xy;t=c.m+dwell(c.p);prev=c.p
 }
 return routeCache={key,result,calc,anchor,missed}
}
function sourceLabel(){if(fix&&!fresh()&&day===shiftDay)gpsMsg='Signal GPS ancien';return fresh()?'GPS actif · ± '+fix.acc+' m':(gpsMsg?gpsMsg+' · ':'')+(session(day).anchor?'Depuis '+esc(point(session(day).anchor)?.name):'Ordre prévu')}
function travelText(c){
 const h=Math.floor(c.drive/60),m=c.drive%60
 return (c.walk?'À pied':'En voiture')+' · ≈ '+(h?h+' h ':'')+(m?m+' min':'')
}
function tripSummary(p){
 const c=plan()?.result[0]
 if(!c||c.km===null){
  let msg=c?'Adresse à vérifier':gpsMsg||(!db.gpsEnabled?'GPS désactivé':'En attente du GPS')
  return '<b>'+esc(msg)+'</b><small>Passage prévu à '+esc(p.time)+' · durée indisponible</small>'
 }
 const delta=c.m-plannedMinute(p)
 const note=c.gear?'Matériel inclus · '+c.gear+' min':c.parking?'Stationnement inclus · 10 min':!c.end?'Créneau dépassé':c.wait?'Passage à '+hm(c.m):p.id===48?'Palace · selon séances':'Prévu à '+hm(plannedMinute(p))
 return '<div class="row"><b>'+travelText(c)+'</b><strong class="'+(!c.end||delta>0?'late':delta<0?'early':'')+'">Arrivée '+hm(c.arrival)+'</strong></div><small>'+note+(delta?' · '+Math.abs(delta)+' min '+(delta>0?'de retard':'d’avance'):' · à l’heure')+'</small>'
}
function route(){
 if(!pending().length&&waiting().length){$('view').innerHTML=waitingView();return}
 let c=plan()?.result[0],p=c?.p||pending()[0]
 let why=c?(!c.end?'Créneau dépassé. Vérifie avant de partir.':c.p.id===42?'Passe avant Rock’n Roses.':c.end-c.m<40?'Prioritaire · fermeture à '+hm(c.end):c.wait?'Ouverture ou passage prévu à '+hm(c.m):'Proximité et horaires pris en compte.'):'Démarre le shift et active le GPS, ou valide un point pour recalculer.'
 $('view').innerHTML='<section class="card home pad"><h2>Prochain trajet</h2><p class="thin">'+sourceLabel()+'</p>'+(p?'<div class="next"><h3>'+esc(p.name)+'</h3><p>'+esc(p.addr)+'</p><b>'+eta(p)+'</b>'+(c?'<p>'+ (c.km===null?'Position à confirmer':(c.walk?'À pied':'En voiture')+' · environ '+c.drive+' min')+'</p>':'')+'</div><p>'+why+'</p>'+links(p.addr):'<p>Plus de points à faire.</p>')+'<div class="actions">'+gpsButton()+'</div><small>La position reste dans ce navigateur pendant le shift. Pause et fin coupent le GPS. Le téléphone peut interrompre le suivi en arrière-plan. Estimations par distance, sans trafic. Adresses publiques via ICAR Wallonie, sinon repères de quartier.</small></section>'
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
