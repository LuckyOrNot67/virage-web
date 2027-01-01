// Résumé envoyé à l'IA. Même code dans l'app et dans le comparatif, pour mesurer ce qui est réellement utilisé.
// Numéros, minutes, horaires et consignes : ni nom, ni adresse, ni position GPS. Une ligne par arrêt pour limiter les tokens.
const Contexte=(()=>{
const M=typeof Moteur!=='undefined'?Moteur:null
// S : situation du moteur ; ordre : parcours en place ; infos(id) : {note, motif, f2f} ; bref : analyse légère.
function construire(S,ordre,{evt,situation,infos=()=>({}),version=0,verrou=null,proches=[],demain=null,bref=false},m=M){
 const pts=S.points,hm=m.hm,parId=new Map(pts.map(q=>[q.id,q]))
 const propre=(t,n)=>String(t||'').replace(/[|\s]+/g,' ').trim().slice(0,n)
 const stops=pts.map(q=>{
  const i=infos(q.id)||{},a=m.pied(S.xy,q.xy),drapeaux=[]
  if(q.incertain)drapeaux.push('uncertain')
  if(q.pasAvant>S.depart)drapeaux.push('from '+hm(q.pasAvant))
  if(q.rangMin)drapeaux.push('after '+q.rangMin+' others')
  if(i.motif)drapeaux.push(i.motif)
  if(q.panier)drapeaux.push('basket')
  if(i.f2f)drapeaux.push('f2f')
  return [q.id,q.plages.filter(x=>x[1]>S.depart).map(([x,y])=>(x>S.depart?hm(x):'now')+'-'+hm(y)).join(',')||'none',q.duree,S.xy&&q.xy&&a<=25?a:'-',S.xy&&q.xy?m.enVoiture(S.xy,S.voiture,q.xy,q.place):'?',drapeaux.join(','),propre(i.note,q.id===evt.id?160:70)].join('|')
 })
 const near=bref?undefined:pts.filter(q=>q.xy).map(q=>{
  const l=pts.filter(x=>x!==q&&x.xy).map(x=>[x.id,m.pied(q.xy,x.xy)]).filter(x=>x[1]<=15).sort((a,b)=>a[1]-b[1]).slice(0,5)
  return l.length?q.id+': '+l.map(x=>x.join('/')).join(' '):null
 }).filter(Boolean)
 const plans=m.strategies(S,ordre,{bref}).map(x=>({plan:x.nom,...(x.ordre.join()===ordre.join()?{order:'same as currentOrder'}:{order:x.ordre}),finish:hm(x.sim.fin),travel:x.sim.trajet,waiting:x.sim.attente,carMoves:x.sim.parkings,impossible:x.sim.manques}))
 const r={version,event:evt.type,targetStop:evt.id??null}
 if(evt.motif)r.reason=evt.motif
 if(evt.note)r.note=propre(evt.note,300)
 if(evt.details)r.details=evt.details
 Object.assign(r,{situation,currentOrder:ordre,stops})
 if(near)r.near=near
 r.plans=plans
 const last=S.regles.dernier.filter(id=>parId.has(id)),before=S.regles.avant.filter(x=>x.every(id=>parId.has(id)))
 if(last.length)r.lastIfPossible=last
 if(before.length)r.before=before
 if(verrou!=null)r.lockedFirstStop=verrou
 if(proches.length)r.futureOpportunities=proches
 if(demain)r.tomorrow=demain
 return r
}
const numeros=c=>new Set((c.stops||[]).map(x=>parseInt(x)))
return {construire,numeros}
})()
if(typeof module!=='undefined')module.exports=Contexte
