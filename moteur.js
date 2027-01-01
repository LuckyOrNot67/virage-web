// Moteur de calcul : horaires, trajets, simulation, optimisation, vérification.
// Aucune dépendance à l'écran ni au stockage : utilisable dans l'app et dans les tests.
// Les heures sont des minutes depuis minuit du jour de travail : 1h du matin après le shift vaut 1500.
const Moteur=(()=>{
const JOUR=1440,PARKING=10,ATTENTE_MAX=20,
 ZONE=18,REVENIR=12,        // zone : minutes à pied en moyenne ; coût, en minutes, d'un retour dans une zone quittée
 REPASSER=7,ICI=5,AILLEURS=9, // coût, en minutes, de repasser à moins de ICI minutes d'un arrêt déjà fait après être parti à AILLEURS
 MIDI=40, // coût, en minutes, d'un point « Priorité midi » fait après 15h
 AVANCE=150,PRUDENCE=.05,   // marge souhaitée avant une fermeture
 PETIT_PAS=8,LOIN_MAX=30,   // un voisin tout proche reste à pied même si la voiture est un peu loin
 MARCHE_MAX=18,LOIN_VOITURE=22, // minutes à pied au plus : un trajet, puis l'éloignement de la voiture
 CHARGE=1.2,VILLE=1.4,DEPART=2,  // hypothèses : marche avec le bac, circulation et feux, reprise de la voiture
 SANS_LIMITE=99
const hm=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(Math.round(m)%60).padStart(2,'0')
const mins=t=>Number(t.slice(0,2))*60+Number(t.slice(3))
const sansAccent=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')

// ---- Horaires ----
// Ne devine rien : ce qui n'est pas lisible est marqué incertain.
function plages(texte,{jour='',note='',prevu=''}={}){
 const t=sansAccent(texte),n=sansAccent(note),j=sansAccent(jour)
 const fermeLe=s=>j&&Array.from(s.matchAll(/ferme[es]*\s([^.·;\n]*)/g)).some(m=>m[1].includes(j))
 if(fermeLe(t)||fermeLe(n))return {plages:[],incertain:false,ferme:true}
 const incertain=/confirmer|verifier|selon|vacances| ou /.test(t)
 const liste=Array.from(t.matchAll(/(\d{1,2})\s*[h:]\s*(\d{2})?\s*(?:-|–|—|a|jusqu'a)\s*(\d{1,2})\s*[h:]\s*(\d{2})?/g),m=>[+m[1]*60+Number(m[2]||0),+m[3]*60+Number(m[4]||0)])
  .filter(([a,b])=>a<=JOUR&&b<=JOUR&&a!==b).map(([a,b])=>[a,b<=a?b+JOUR:b]).sort((a,b)=>a[0]-b[0])
 if(liste.length)return {plages:liste,incertain,ferme:false}
 if(/^\s*ferme[es]*\s*$/.test(t))return {plages:[],incertain:false,ferme:true}
 const lire=r=>{const m=t.match(r);return m?+m[1]*60+Number(m[2]||0):null}
 const debut=lire(/des\s*(\d{1,2})\s*[h:]\s*(\d{2})?/),fin=lire(/(?:fin|jusqu'a)\s*(\d{1,2})\s*[h:]\s*(\d{2})?/)
 if(/seance/.test(t))return {plages:[[0,JOUR+120]],incertain:true,ferme:false}
 const a=debut??(prevu?mins(prevu):0)
 return {plages:[[a,fin!==null&&fin>a?fin:JOUR]],incertain:true,ferme:false,finInconnue:fin===null}
}
function decrire(texte){
 const r=plages(texte)
 if(r.ferme)return 'Fermé'
 if(!/\d/.test(texte))return 'Horaires inconnus · à confirmer'
 return r.plages.map(([a,b])=>hm(a).replace(':','h')+(r.finInconnue?' · fin inconnue':'–'+hm(b).replace(':','h'))).join(' puis ')+(r.incertain?' · à confirmer':'')
}
// Premier passage possible à partir de t, visite complète comprise.
function creneau(p,t){
 const des=Math.max(t,p.pasAvant||0)
 for(const [a,b] of p.plages){
  const m=Math.max(des,a)
  if(m+p.duree<=b)return {m,fin:b,attente:m-t}
 }
 return null
}

// ---- Trajets ----
// Durées réelles sur le réseau de rues (trajets.js) entre les lieux connus. Une position libre (GPS, voiture)
// est rattachée aux lieux connus voisins ; à défaut seulement, estimation à vol d'oiseau.
let T=null,rang=new Map(),coords=[],generation=0
const L=Symbol('lieu')
const cle=xy=>xy[0]+','+xy[1]
function charger(t){
 T=t;coords=Object.values(t.noeuds);rang=new Map();generation++
 coords.forEach((xy,i)=>{if(!rang.has(cle(xy)))rang.set(cle(xy),i)})
}
const dist=(a,b)=>a&&b?Math.hypot((a[0]-b[0])*111.2,(a[1]-b[1])*70.6):null
const volPied=k=>k*1.3*12,volAuto=k=>1+Math.min(k,5)*1.9+Math.max(0,k-5)*1.05
// Rattachement d'une position : son lieu connu, ou ses voisins avec le temps pour les rejoindre.
function lieu(xy){
 let l=xy[L];if(l&&l.g===generation)return l
 const n=rang.get(cle(xy))??-1
 l={n,g:generation,pres:null}
 if(n<0&&T){
  const p=coords.map((c,i)=>[i,dist(xy,c)]).sort((a,b)=>a[1]-b[1])
  l.pres=p.filter(([,k],i)=>i<4&&k<.6)
 }
 Object.defineProperty(xy,L,{value:l,configurable:true,enumerable:false});return l
}
function brut(a,b,m,vol,fois){
 const x=lieu(a),y=lieu(b)
 if(x.n>=0&&y.n>=0)return T[m][x.n][y.n]*fois
 const k=dist(a,b)
 if(k<.15||!T)return vol(k)
 let mieux=Infinity
 for(const [i,ki] of x.n>=0?[[x.n,0]]:x.pres)for(const [j,kj] of y.n>=0?[[y.n,0]]:y.pres)mieux=Math.min(mieux,vol(ki)-vol(0)+T[m][i][j]*fois+vol(kj)-vol(0))
 // Jamais plus rapide que la ligne droite, jamais un détour absurde faute de voisin.
 return mieux===Infinity?vol(k):Math.max(k*(m==='pied'?12:.6),mieux)
}
const pied=(a,b)=>{if(!a||!b||a===b)return 0;const m=brut(a,b,'pied',volPied,.1)*CHARGE;return m<.3?0:Math.max(1,Math.ceil(m))}
const auto=(a,b)=>!a||!b||a===b?0:Math.ceil(DEPART+brut(a,b,'auto',volAuto,.1)*VILLE)
const kmAuto=(a,b)=>{const x=lieu(a),y=lieu(b);return x.n>=0&&y.n>=0&&T.km?T.km[x.n][y.n]/10:dist(a,b)*1.35}
const reel=(a,b)=>!!(T&&a&&b&&(lieu(a).n>=0||lieu(a).pres?.length)&&(lieu(b).n>=0||lieu(b).pres?.length))
// Aller jusqu'à une cible. voiture : où elle est garée (null = avec toi). place : secteur de stationnement conseillé.
// panier : la cible en demande un et il n'y en a plus en main → passage par la voiture.
function trajet(xy,voiture,cible,{place=null,panier=false}={}){
 if(!xy||!cible)return {minutes:14,mode:'inconnu',km:null,parking:0,retour:0,voiture:cible||voiture,materiel:false}
 const v=voiture||xy,direct=pied(xy,cible),retour=pied(xy,v),loin=pied(v,cible)
 const marche=panier&&voiture?retour+loin:direct
 // Se garer dans le secteur conseillé s'il est assez près, sinon devant.
 const ici=place&&pied(place,cible)<=8?place:cible,fin=pied(ici,cible)
 const route=retour+auto(v,ici)+PARKING+fin
 // À pied : on compte aussi ce que cela ajoute au retour vers la voiture.
 if(marche<=MARCHE_MAX+(panier?6:0)&&loin<=(marche<=PETIT_PAS?LOIN_MAX:LOIN_VOITURE)&&marche+Math.max(0,loin-retour)*.6<=route+3)
  return {minutes:marche,mode:'pied',km:marche/CHARGE/12,parking:0,retour:panier&&voiture?retour:0,voiture:v,materiel:!!(panier&&voiture)}
 return {minutes:route,mode:'voiture',km:kmAuto(v,ici),parking:PARKING,retour,marche:fin,voiture:ici,materiel:panier}
}

// Zones : établissements proches à pied les uns des autres (distance moyenne entre groupes).
function zones(points){
 let g=points.filter(p=>p.xy).map(p=>[p])
 const d=new Map(),k=(a,b)=>a.id<b.id?a.id+'/'+b.id:b.id+'/'+a.id
 const entre=(a,b)=>{const c=k(a,b);if(!d.has(c))d.set(c,Math.min(60,pied(a.xy,b.xy)));return d.get(c)}
 for(;;){
  let m=null
  for(let i=0;i<g.length;i++)for(let j=i+1;j<g.length;j++){
   let t=0;for(const a of g[i])for(const b of g[j])t+=entre(a,b)
   t/=g[i].length*g[j].length;if(t<=ZONE&&(!m||t<m.t))m={t,i,j}
  }
  if(!m)break
  g[m.i].push(...g[m.j]);g.splice(m.j,1)
 }
 return new Map(g.flatMap((l,i)=>l.map(p=>[p.id,i])))
}

// Pour chaque paire : 1 = au même endroit, 2 = nettement ailleurs, 0 = entre les deux.
function voisinage(points){
 const n=points.length,m=new Uint8Array(n*n);points.forEach((p,i)=>p.rangPoint=i)
 for(const a of points)for(const b of points)if(a!==b&&a.xy&&b.xy){const k=pied(a.xy,b.xy);m[a.rangPoint*n+b.rangPoint]=k<=ICI?1:k>=AILLEURS?2:0}
 return m
}

// ---- Simulation d'un ordre de passage ----
// enMain : paniers portés maintenant ; portes : nombre emporté à chaque passage à la voiture (sans limite par défaut).
// S : {depart, xy, voiture, finMax, sansPanier, enMain, portes, points:[{id,xy,place,plages,duree,pasAvant,rangMin,panier}], regles:{dernier,avant}}
// engage : la tournée a commencé, on termine la zone où l'on se trouve.
function simuler(S,ordre){
 if(!S.index){S.index=new Map(S.points.map(p=>[p.id,p]));S.zones=zones(S.points);S.pres=voisinage(S.points)}
 const par=S.index
 const plein=S.portes||SANS_LIMITE,zone=S.zones,vues=new Map()
 let derniere=-1;const taille=S.points.length,faitsRang=[]
 // Déjà au travail ici : partir puis revenir compte comme un retour.
 if(S.engage&&S.xy){if(S.iciDe!==S.index){S.iciDe=S.index;let m=ZONE;S.ici=-1;for(const p of S.points){const k=p.xy?pied(S.xy,p.xy):99;if(k<m){m=k;S.ici=zone.get(p.id)}}}if(S.ici>=0){derniere=S.ici;vues.set(derniere,S.depart)}}
 let t=S.depart,xy=S.xy,v=S.voiture,main=S.enMain??plein,cout=0
 const r={etapes:[],manques:[],attente:0,trajet:0,marche:0,parkings:0,recharges:0,km:0,repasses:0,fin:t}
 const rang=new Map()
 for(const id of ordre){
  const p=par.get(id)
  if(!p)continue
  const besoin=p.panier&&!S.sansPanier,j=trajet(xy,v,p.xy,{place:p.place,panier:besoin&&main<1}),arrivee=t+j.minutes,c=creneau(p,arrivee)
  if(!c||(S.finMax&&c.m+p.duree>S.finMax)){r.manques.push(id);continue}
  const n=r.etapes.length,marge=c.fin-c.m-p.duree
  r.etapes.push({id,trajet:j.minutes,mode:j.mode,km:j.km,parking:j.parking,retour:j.retour,materiel:j.materiel,arrivee,passage:c.m,attente:c.attente,ferme:c.fin,marge,fin:c.m+p.duree})
  rang.set(id,n)
  r.attente+=c.attente;r.trajet+=j.minutes;r.km+=j.km||0
  if(j.mode==='pied')r.marche+=j.minutes
  if(j.parking)r.parkings++
  if(j.materiel){r.recharges++;cout+=3}
  if(j.mode==='voiture'||j.materiel)main=plein
  if(besoin&&main<SANS_LIMITE)main=Math.max(0,main-1)
  if(marge<15)cout+=(15-marge)*.5
  // Ce qui ferme bientôt passe avant ce qui peut attendre : un imprévu ne coûte alors aucun point.
  if(marge<AVANCE)cout+=(AVANCE-marge)*PRUDENCE
  if(p.rangMin&&n<p.rangMin)cout+=150*(p.rangMin-n)
  // Consigne « Priorité midi » : passer avant 15h tant que c'est faisable.
  if(p.midi&&S.depart<840&&c.m>=900)cout+=MIDI
  if(S.sansPanier&&p.panier&&n<4)cout+=30*(4-n)
  if(n===0&&c.attente>ATTENTE_MAX)cout+=60
  // Repasser au même endroit alors que ce point y était déjà faisable : c'est tourner en rond.
  let boucle=0
  for(let i=n-1,parti=false;i>=0;i--){
   const q=S.pres[p.rangPoint*taille+faitsRang[i]]
   if(q===2)parti=true
   else if(q===1){if(parti){const f=r.etapes[i].fin;if((p.pasAvant||0)<=f&&p.plages.some(([a,b])=>a<=f&&b>=f+p.duree)){boucle=REPASSER;r.repasses++}}break}
  }
  faitsRang.push(p.rangPoint)
  // Revenir dans une zone quittée pour un point qui y était déjà ouvert. Revenir le soir pour un point du soir est normal.
  const z=zone.get(id)??-1
  if(z>=0){if(z!==derniere&&vues.has(z)&&!((p.pasAvant||0)>vues.get(z))&&p.plages.some(([a,b])=>a<=vues.get(z)&&b>=vues.get(z)+p.duree))boucle=Math.max(boucle,REVENIR);vues.set(z,c.m)}
  cout+=boucle
  derniere=z
  t=c.m+p.duree;xy=p.xy||xy;v=j.voiture
 }
 r.fin=t;r.voiture=v;r.retourVoiture=pied(xy,v)
 const faits=r.etapes.length
 for(const id of S.regles?.dernier||[])if(rang.has(id))cout+=80*(faits-1-rang.get(id)>0?1:0)+(faits-1-rang.get(id))*4
 for(const [a,b] of S.regles?.avant||[])if(rang.has(a)&&rang.has(b)&&rang.get(a)>rang.get(b))cout+=300
 // Un point avancé depuis un autre jour passe après ceux d'aujourd'hui : il pourra toujours se faire à sa date.
 r.cout=cout+r.manques.reduce((t,id)=>t+(par.get(id).avance?200:600),0)+(t-S.depart)+r.attente*.3+(r.trajet+r.retourVoiture)*.7+r.parkings*5
 return r
}

// ---- Optimisation : constructions variées, puis retraits et réinsertions. Résultat reproductible. ----
function optimiser(S,{initial=[],fixe=[],essais=80000}={}){
 // Un point fermé toute la journée reste signalé, mais ne doit pas brouiller l'ordre des autres.
 const morts=S.points.filter(p=>p.plages&&!p.plages.length&&!fixe.includes(p.id))
 if(morts.length)return [...optimiser({...S,index:null,points:S.points.filter(p=>!morts.includes(p))},{initial,fixe,essais}),...morts.map(p=>p.id)]
 const tete=fixe.filter(id=>S.points.some(p=>p.id===id)),reste=S.points.filter(p=>!tete.includes(p.id))
 if(reste.length<2)return [...tete,...reste.map(p=>p.id)]
 let n=0,g=7
 const hasard=()=>(g=(g*1103515245+12345)%2147483648)/2147483648
 const note=o=>{n++;return simuler(S,[...tete,...o]).cout}
 const base=simuler(S,tete),ou=base.etapes.length?S.points.find(p=>p.id===base.etapes.at(-1).id).xy:S.xy,ov=base.voiture||null
 const connus=initial.filter(id=>reste.some(p=>p.id===id))
 const pool=[]
 const garder=o=>pool.push({o,cout:note(o)})
 garder([...connus,...reste.map(p=>p.id).filter(id=>!connus.includes(id))])
 function construire(urgence,attente,bruit){
  const libres=[...reste],o=[];let t=base.fin,xy=ou,v=ov
  while(libres.length){
   let choix=null
   for(const p of libres){
    const j=trajet(xy,v,p.xy,{place:p.place}),c=creneau(p,t+j.minutes)
    const s=c?j.minutes+c.attente*attente+urgence*Math.min(300,c.fin-c.m)+hasard()*bruit:9999
    if(!choix||s<choix.s)choix={s,p,j,c}
   }
   libres.splice(libres.indexOf(choix.p),1);o.push(choix.p.id)
   if(choix.c){t=choix.c.m+choix.p.duree;xy=choix.p.xy||xy;v=choix.j.voiture}
  }
  return o
 }
 for(const u of [0,.03,.08,.15,.3])for(const a of [.7,1.6])garder(construire(u,a,0))
 for(let i=0;i<Math.min(40,essais/500);i++)garder(construire(hasard()*.25,.5+hasard()*1.5,8))
 // Parcours zone par zone : zones dans un ordre varié, le plus pressé ou le plus proche d'abord à l'intérieur.
 const groupes=[...reste.reduce((m,p)=>{const z=S.zones.get(p.id)??-p.id-1;m.set(z,[...(m.get(z)||[]),p]);return m},new Map()).values()]
 function parZones(){
  const g=groupes.map(l=>({l:[...l],k:Math.min(...l.map(p=>(p.plages?.at(-1)?.[1]??JOUR)))*hasard()+400*hasard()})).sort((a,b)=>a.k-b.k),o=[],apres=[];let t=base.fin,xy=ou,v=ov
  for(const {l} of g)while(l.length){
   let choix=null
   for(const p of l){const j=trajet(xy,v,p.xy,{place:p.place}),c=creneau(p,t+j.minutes),s=c?j.minutes+c.attente+.05*Math.min(300,c.fin-c.m)+hasard()*4:9999;if(!choix||s<choix.s)choix={s,p,j,c}}
   l.splice(l.indexOf(choix.p),1)
   if(!choix.c||choix.c.attente>25){apres.push(choix.p.id);continue}
   o.push(choix.p.id);t=choix.c.m+choix.p.duree;xy=choix.p.xy||xy;v=choix.j.voiture
  }
  return [...o,...apres]
 }
 if(groupes.length>1)for(let i=0;i<Math.min(150,essais/150);i++)garder(parZones())
 pool.sort((x,y)=>x.cout-y.cout)
 // Retirer quelques points et remettre chacun à sa meilleure place.
 function secouer(o,taille){
  const debut=Math.floor(hasard()*o.length),ote=[]
  let r=[...o]
  // Déplacer d'un bloc une suite d'arrêts voisins, sans la défaire.
  if(hasard()<.25&&o.length>4){
   const n=2+Math.floor(hasard()*Math.min(8,o.length-3)),bloc=r.splice(Math.min(debut,r.length-n),n)
   let m=null
   for(let k=0;k<=r.length;k++)for(const b of n<4?[bloc,[...bloc].reverse()]:[bloc]){const e=[...r.slice(0,k),...b,...r.slice(k)],c=note(e);if(c!==undefined&&(!m||c<m.cout)&&e.join()!==o.join())m={o:e,cout:c}}
   return m
  }
  if(hasard()<.5)ote.push(...r.splice(Math.min(debut,r.length-taille),taille))
  else for(let i=0;i<taille;i++)ote.push(...r.splice(Math.floor(hasard()*r.length),1))
  for(let i=ote.length-1;i>0;i--){const k=Math.floor(hasard()*(i+1));[ote[i],ote[k]]=[ote[k],ote[i]]}
  let cout=Infinity
  for(const id of ote){
   let place=0;cout=Infinity
   for(let k=0;k<=r.length;k++){const c=note([...r.slice(0,k),id,...r.slice(k)]);if(c<cout){cout=c;place=k}}
   r.splice(place,0,id)
  }
  return {o:r,cout}
 }
 let meilleur=pool[0]
 const pistes=pool.slice(0,3),part=(essais-n)/(pistes.length+1)
 for(const [i,p] of [...pistes,null].entries()){
  let ici=p||meilleur;const limite=n+part
  while(n<limite&&n<essais){
   const r=secouer(ici.o,Math.min(ici.o.length,1+Math.floor(hasard()*5)))
   const chaleur=(i<3?6:3)*Math.max(0,(limite-n)/part)
   if(r.cout<ici.cout+chaleur*hasard()*hasard())ici=r
   if(r.cout<meilleur.cout-.01)meilleur=r
  }
 }
 // Finition : chaque point à sa meilleure place, jusqu'à ne plus rien gagner.
 let mieux=true,tours=0
 while(mieux&&tours++<4){
  mieux=false
  for(const id of [...meilleur.o]){
   const r=meilleur.o.filter(x=>x!==id)
   for(let k=0;k<=r.length;k++){const o=[...r.slice(0,k),id,...r.slice(k)],c=note(o);if(c<meilleur.cout-.01){meilleur={o,cout:c};mieux=true}}
  }
 }
 return [...tete,...meilleur.o]
}

// ---- Stratégies comparables, données à l'IA avec leurs résultats calculés ----
// Durée totale en reprenant la voiture, retour à pied et stationnement compris.
function enVoiture(xy,voiture,cible,place){const v=voiture||xy,ici=place&&pied(place,cible)<=8?place:cible;return pied(xy,v)+auto(v,ici)+PARKING+pied(ici,cible)}
function strategies(S,courant=[],{bref=false}={}){
 const liste=[['parcours actuel',courant]]
 liste.push(['optimum calculé',optimiser(S,{initial:courant,essais:20000})])
 const sim=simuler(S,liste[1][1])
 if(!bref){const proches=S.points.map(p=>({p,j:trajet(S.xy,S.voiture,p.xy,{place:p.place})})).filter(x=>x.j.mode==='pied'&&creneau(x.p,S.depart+x.j.minutes)?.attente<=5&&!x.p.rangMin).sort((a,b)=>a.j.minutes-b.j.minutes)
 if(proches.length>1)liste.push(['finir la zone à pied',optimiser(S,{fixe:proches.slice(0,6).map(x=>x.p.id),initial:courant,essais:12000})])
 const presses=S.points.map(p=>({p,c:creneau(p,S.depart+trajet(S.xy,S.voiture,p.xy,{place:p.place}).minutes)})).filter(x=>x.c&&x.c.attente<=5&&x.c.fin-S.depart<100&&!x.p.rangMin).sort((a,b)=>a.c.fin-b.c.fin)
 if(presses.length)liste.push(['fermetures proches d’abord',optimiser(S,{fixe:[presses[0].p.id],initial:courant,essais:12000})])}
 const vus=new Set()
 if(liste[0][1].join()===liste[1][1].join())liste[0][0]='parcours actuel, déjà l’optimum calculé'
 return liste.map(([nom,ordre])=>({nom,ordre,sim:nom==='optimum calculé'?sim:simuler(S,ordre)})).filter(x=>{const k=x.ordre.join();if(!x.ordre.length||vus.has(k))return false;vus.add(k);return true})
}

// ---- Contrôle d'une proposition extérieure ----
// Un point oublié par la proposition n'est jamais perdu : le moteur le replace.
// Un report au lendemain n'est jamais appliqué ici : il est rendu à part, pour confirmation.
function verifier(S,prop,reference,{premier=null}={}){
 const non=motif=>({ok:false,motif})
 if(!prop||!Array.isArray(prop.proposedOrder))return non('réponse illisible')
 const par=new Map(S.points.map(p=>[p.id,p])),ids=prop.proposedOrder
 const inconnu=ids.find(id=>!par.has(id))
 if(inconnu!==undefined)return non('point inconnu ou déjà traité : '+inconnu)
 if(new Set(ids).size!==ids.length)return non('point en double')
 if(prop.nextStopId!=null&&ids.length&&prop.nextStopId!==ids[0])return non('prochain arrêt différent du début de l’ordre')
 if(premier!==null&&ids.length&&ids[0]!==premier&&par.has(premier))return non('trajet déjà commencé vers '+premier)
 const reports=[],demain=[]
 for(const d of prop.deferredStops||[]){
  if(!par.has(d.id))return non('report d’un point inconnu : '+d.id)
  if(d.day==='tomorrow'){demain.push(d.id);continue}
  if(d.earliest){
   if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.earliest))return non('heure illisible')
   let m=mins(d.earliest);if(m<300)m+=JOUR
   reports.push([d.id,m])
  }
 }
 const T={...S,index:null,points:S.points.map(p=>{const r=reports.find(x=>x[0]===p.id);return r?{...p,pasAvant:Math.max(p.pasAvant||0,r[1])}:p})}
 const tete=ids.filter(id=>!demain.includes(id)),ref=simuler(S,reference)
 let ordre=optimiser(T,{fixe:tete,initial:reference,essais:12000}),sim=simuler(T,ordre)
 // Un point que la proposition rend impossible est replacé s'il existe une meilleure place.
 const casses=sim.manques.filter(id=>!ref.manques.includes(id))
 if(casses.length&&casses.length<=2){
  let o=ordre.filter(id=>!casses.includes(id))
  for(const id of casses){let mieux=null;for(let k=premier!==null?1:0;k<=o.length;k++){const e=[...o.slice(0,k),id,...o.slice(k)],c=simuler(T,e).cout;if(!mieux||c<mieux.c)mieux={e,c}}o=mieux.e}
  const essai=simuler(T,o);if(essai.cout<sim.cout){ordre=o;sim=essai}
 }
 const perdus=sim.manques.filter(id=>!ref.manques.includes(id))
 if(sim.manques.length>ref.manques.length)return non(perdus.length+' point(s) perdu(s) : '+perdus.join(', '))
 const un=sim.etapes[0],unRef=ref.etapes[0]
 if(un&&un.attente>ATTENTE_MAX&&unRef&&unRef.attente<=ATTENTE_MAX)return non('attente de '+un.attente+' min devant le premier arrêt')
 if(par.get(un?.id)?.rangMin&&sim.etapes.length>1&&unRef?.id!==un.id)return non('point tout juste reporté remis en premier')
 for(const [a,b] of S.regles?.avant||[]){const i=ordre.indexOf(a),k=ordre.indexOf(b);if(i>=0&&k>=0&&i>k)return non('ordre imposé non respecté : '+a+' avant '+b)}
 const gagnes=ref.manques.length-sim.manques.length
 if(gagnes<=0&&sim.fin>ref.fin+20)return non('fin plus tardive de '+(sim.fin-ref.fin)+' min')
 if(gagnes<=0&&sim.trajet+sim.attente>ref.trajet+ref.attente+25)return non('trajets et attente plus longs de '+(sim.trajet+sim.attente-ref.trajet-ref.attente)+' min')
 return {ok:true,ordre,sim,ref,reports,demain,identique:ordre.join()===reference.join()}
}
return {JOUR,ATTENTE_MAX,SANS_LIMITE,hm,mins,plages,decrire,creneau,charger,dist,pied,auto,enVoiture,reel,trajet,simuler,optimiser,strategies,verifier}
})()
if(typeof TRAJETS!=='undefined')Moteur.charger(TRAJETS)
if(typeof module!=='undefined')module.exports=Moteur
