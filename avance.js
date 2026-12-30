// Un trou dans la journée : le remplir avec des points des jours suivants, sans toucher à ce qui reste à faire aujourd'hui.
// L'app propose, rien ne change de jour sans l'accord de l'utilisateur. Un point avancé et non fait retrouve sa date.
const AVANCE={dans:0,sans:new Set(),cle:'',vu:null}
const RETARD_ADMIS=10
// Heure de fermeture inconnue : ne pas y envoyer l'utilisateur en soirée.
const TARD_SI_DOUTE=1200
const horaireDoute=p=>!!auMoteur(p,shiftDay).incertain
const heureLue=id=>!Moteur.plages(point(id).hours,{jour:nomJour(shiftDay),note:point(id).note}).finInconnue
const depuisDemain=p=>p.avance&&p.day===shiftDay?p.plannedDay:p.day
const avancables=()=>pts.filter(p=>p.status==='À faire'&&depuisDemain(p)>shiftDay&&depuisDemain(p)!==EXCLUS&&!p.fixed&&geo(p))
// Meilleur remplissage à partir de maintenant + dans minutes. sans : points gardés pour leur jour.
function calculerAvance(dans=0,sans=new Set()){
 const s=session();if(day!==shiftDay||!['on','pause'].includes(s.state)||jourSuivant(shiftDay)<0)return null
 const S0=situation(),depart=maintenant()+dans
 // En pause le GPS est coupé : partir de la dernière position vue aujourd'hui.
 const xy=s.state==='pause'&&vu&&Date.now()-vu.at<12*3600000?vu.xy:S0.xy;if(!xy)return null
 const cle=JSON.stringify([depart,xy,S0.finMax,S0.points.map(p=>p.id),s.ordre,[...sans],avancables().map(p=>[p.id,p.hours,p.addr])]);if(AVANCE.cle===cle)return AVANCE.vu
 const l=avancables(),pris=new Set(l.map(p=>p.id)),moteur=l.map(p=>({...auMoteur({...p,later:0},shiftDay),avance:true}))
 const S={...S0,depart,xy,voiture:voitureConnue(s,xy),index:null,points:[...S0.points.filter(p=>!pris.has(p.id)),...moteur]}
 const ids=S.points.filter(p=>!pris.has(p.id)).map(p=>p.id)
 let ordre=[...(s.ordre||[]).filter(id=>ids.includes(id))];ordre.push(...ids.filter(id=>!ordre.includes(id)))
 const base=Moteur.simuler(S,ordre),prevu=new Map(base.etapes.map(e=>[e.id,e.passage])),manques=new Set(base.manques)
 // Rien d'aujourd'hui n'est perdu ni retardé, et la journée ne finit pas plus tard.
 const tient=sim=>{let n=0;for(const e of sim.etapes){const m=prevu.get(e.id);if(m===undefined)continue;n++;if(e.passage>m+RETARD_ADMIS)return false}return n===prevu.size&&(!prevu.size||sim.fin<=base.fin+RETARD_ADMIS)}
 const mis=[],reste=[];let sim=base
 // Les horaires sûrs se placent d'abord ; les incertains ne prennent que le temps qui reste, jamais la place d'un point sûr.
 for(const doute of [false,true]){
  const libres=moteur.filter(q=>!!q.incertain===doute&&!sans.has(q.id)).map(q=>q.id)
  while(libres.length){
   let mieux=null
   for(const id of libres)for(let k=0;k<=ordre.length;k++){
    const o=[...ordre.slice(0,k),id,...ordre.slice(k)],r=Moteur.simuler(S,o),e=r.etapes.find(x=>x.id===id)
    if(!e||e.attente>10||e.marge<5||doute&&e.passage>TARD_SI_DOUTE&&!heureLue(id)||!tient(r)||r.etapes.length!==sim.etapes.length+1)continue
    const cout=r.trajet-sim.trajet+e.attente+k*.01;if(!mieux||cout<mieux.cout)mieux={cout,o,r,id}
   }
   if(!mieux)break
   ordre=mieux.o;sim=mieux.r;mis.push(mieux.id);libres.splice(libres.indexOf(mieux.id),1)
  }
  reste.push(...libres)
 }
 const dedans=new Set(mis),etapes=sim.etapes.filter(e=>dedans.has(e.id)),der=etapes.length?sim.etapes.indexOf(etapes.at(-1)):-1,suite=sim.etapes.slice(der+1).find(e=>prevu.has(e.id))
 AVANCE.cle=cle;return AVANCE.vu={depart,ordre,etapes,suite,deroule:sim.etapes.slice(0,der+1),manques,reste,
  repars:sim.etapes[0]?Math.max(depart,sim.etapes[0].passage-sim.etapes[0].trajet):depart,premier:sim.etapes[0]?.id}
}
const deQuand=l=>l.every(p=>depuisDemain(p)===jourSuivant(shiftDay))?'demain':'la suite'
// Bouton des écrans d'attente, de pause et de fin de tournée.
function boutonAvance(classe='doublee'){
 const deja=pts.filter(p=>p.avance&&p.day===shiftDay&&p.status==='À faire');if(deja.length)return '<button class="calme" onclick="voirAvance()">Modifier les '+deja.length+' point'+(deja.length>1?'s':'')+' avancé'+(deja.length>1?'s':'')+'</button>'
 const n=calculerAvance()?.etapes.length;return n?'<button class="'+classe+'" onclick="voirAvance()">Avancer '+n+' point'+(n>1?'s':'')+' de '+deQuand(calculerAvance().etapes.map(e=>point(e.id)))+'</button>':''
}
// Prochain arrêt encore fermé pour longtemps : le temps libre est dit, avec de quoi le remplir.
function bandeauAvance(){
 const a=attente();if(!a||a.c.wait<20||a.libre<PAUSE_MIN)return ''
 const n=calculerAvance()?.etapes.length;return n?'<button class="proche" onclick="voirAvance()">'+I('pin')+'<span>'+dureeTexte(a.libre)+' de libre · avancer '+n+' point'+(n>1?'s':'')+'</span>'+I('chev')+'</button>':''
}
function voirAvance(){
 const deja=pts.some(p=>p.avance&&p.day===shiftDay&&p.status==='À faire')
 AVANCE.dans=0;AVANCE.sans=new Set(deja?avancables().filter(p=>!p.avance).map(p=>p.id):[]);dessinerAvance()
}
function dessinerAvance(){
 const a=calculerAvance(AVANCE.dans,AVANCE.sans),pause=session().state==='pause',n=a?.etapes.length||0,haut=$('listeAvance')?.scrollTop||0
 const ligne=(id,coche,texte)=>{const p=point(id);return '<label><input type="checkbox" '+(coche?'checked':'')+' onchange="basculerAvance('+id+')"><span><b>'+esc(p.name)+'</b><small>'+texte+'</small></span></label>'}
 const prevuAuj=e=>a.etapes.includes(e)?'':'<p class="cale"><b>'+esc(point(e.id).name)+'</b><small>'+hm(e.passage)+' · prévu aujourd’hui</small></p>'
 const deja=pts.some(p=>p.avance&&p.day===shiftDay&&p.status==='À faire')
 show('Prendre de l’avance',(pause?'<p class="doux">Tu repars quand ?</p><div class="puces">'+[0,10,20,30,60,90].map(m=>'<button type="button" aria-pressed="'+(m===AVANCE.dans)+'" onclick="AVANCE.dans='+m+';dessinerAvance()">'+(m?dureeTexte(m):'Maintenant')+'</button>').join('')+'</div>':'')
 +(n?'<p class="sheetPlace">'+(a.suite?'Ensuite, '+esc(point(a.suite.id).name)+' à '+hm(a.suite.passage)+'. La tournée d’aujourd’hui tient toujours.':'Dernier passage vers '+hm(a.etapes.at(-1).passage)+'.')+'</p>':'<p class="sheetPlace">'+(AVANCE.sans.size?'Aucun point choisi.':'Aucun point ne tient dans ce temps sans retarder la suite d’aujourd’hui.')+'</p>')
 +'<div class="restes" id="listeAvance">'+(a?a.deroule.map(e=>prevuAuj(e)||ligne(e.id,true,hm(e.passage)+' · '+dureeTexte(e.trajet)+(e.mode==='pied'?' à pied':' en voiture')+' · prévu '+nomJour(depuisDemain(point(e.id)))+(horaireDoute(point(e.id))?'<br><b class="doute">Horaire pas sûr</b> '+esc(point(e.id).hours):''))).join('')+[...AVANCE.sans].filter(id=>point(id)?.status==='À faire').map(id=>ligne(id,false,'Gardé pour '+nomJour(depuisDemain(point(id))))).join(''):'')+'</div>'
 +(a?.reste.length?'<p class="doux petit">'+a.reste.length+' autre'+(a.reste.length>1?'s':'')+' ne tien'+(a.reste.length>1?'nent':'t')+' pas dans ce temps.</p>':'')
 +(n||deja?'<button class="wide primary" onclick="lancerAvance()">'+(!n?'Tout remettre à son jour':pause?AVANCE.dans?'Préparer · départ '+hm(a.repars):'C’est parti':'Ajouter à ma suite')+'</button>':''))
 if($('listeAvance'))$('listeAvance').scrollTop=haut
}
function basculerAvance(id){AVANCE.sans.has(id)?AVANCE.sans.delete(id):AVANCE.sans.add(id);dessinerAvance()}
function lancerAvance(){
 const s=session(),a=calculerAvance(AVANCE.dans,AVANCE.sans),dans=AVANCE.dans;if(!a)return
 const ids=new Set(a.etapes.map(e=>e.id)),l=[...ids].map(point)
 rendreEmprunts(p=>!ids.has(p.id))
 for(const p of l)if(!p.avance){p.plannedDay=p.day;p.day=shiftDay;p.avance=true;delete p.later;log(p,'Avancé à '+days[shiftDay],p.plannedDay)}
 routeCache=null;AVANCE.cle='';proches=[];prochesCle=''
 const texte=l.length?'Points avancés : '+l.map(p=>p.name).join(', '):'Points remis à leur jour'
 if(s.state==='on')adopter(a.ordre,texte);else{s.ordre=a.ordre;if(a.premier)s.repars={m:a.repars,id:a.premier};else delete s.repars}
 // L'ordre choisi reste en place : le recalcul automatique ne le repousse pas.
 s.optCle=cleJour(shiftDay);save();joursAJour()
 if(s.state==='on'&&l.length)evenement('ANTICIPE',{ids:l.map(p=>p.id)})
 if(l.length&&s.state==='pause'&&!dans){modal.close();shift('on');return toast(l.length+' point'+(l.length>1?'s':'')+' avancé'+(l.length>1?'s':''))}
 finish(l.length?l.length+' point'+(l.length>1?'s':'')+' avancé'+(l.length>1?'s':'')+(s.state==='pause'?' · départ '+hm(a.repars):''):'Remis à leur jour')
}
