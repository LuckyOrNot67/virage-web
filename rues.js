// Vraies routes : lues dans les morceaux de la carte du monde, puis raccordées au réseau embarqué (carte.js).
// Près du départ et de l'arrivée, toutes les rues (niveau 14) ; entre les deux, les routes (12), et les grands axes au-delà de 40 km (10).
// Tout le calcul reste sur le téléphone. Seuls des morceaux de carte sont demandés, jamais une position ni un trajet.
const RUES={vues:new Map(),bords:new Map(),cote:4096,morceaux:[],rang:[],cours:0,vide:0}
// Le dessin le plus précis est préféré : les autres comptent un peu plus long.
const DETOUR={14:1,12:1.12,10:1.25}
const TYPE_RUE={motorway:0,trunk:0,primary:1,secondary:2,tertiary:2,minor:3,busway:3,service:3,path:4,pedestrian:4,track:4}
// Lecture d'un morceau (format vectoriel public Mapbox) : seulement la couche des routes.
function lireRues(o){
 const texte=new TextDecoder(),entier=(b,q)=>{let v=0,m=1,c;do{c=b[q.i++];v+=(c&127)*m;m*=128}while(c>127);return v}
 const champs=(b,f)=>{const q={i:0};while(q.i<b.length){const k=entier(b,q),t=k&7;let v;if(t===0)v=entier(b,q);else if(t===2){const n=entier(b,q);v=b.subarray(q.i,q.i+=n)}else v=b.subarray(q.i,q.i+=t===5?4:8);f(k>>3,v)}}
 const suite=b=>{const q={i:0},l=[];while(q.i<b.length)l.push(entier(b,q));return l}
 const lignes=[]
 champs(o,(k,couche)=>{
  if(k!==3)return
  let nom='';const cles=[],vals=[],objets=[]
  champs(couche,(k,v)=>{if(k===1)nom=texte.decode(v);else if(k===2)objets.push(v);else if(k===3)cles.push(texte.decode(v));else if(k===4)champs(v,(t,x)=>vals.push(t===1?texte.decode(x):t===6?(x%2?-(x+1)/2:x/2):x))})
  if(nom!=='transportation')return
  for(const ob of objets){
   let genre=0,t=[],g=[];champs(ob,(k,v)=>{if(k===2)t=suite(v);else if(k===3)genre=v;else if(k===4)g=suite(v)})
   if(genre!==2)continue
   const a={};for(let i=0;i<t.length;i+=2)a[cles[t[i]]]=vals[t[i+1]]
   let c=TYPE_RUE[a.class];if(c===undefined||a.access==='no')continue
   if(!c&&a.ramp)c=1
   let x=0,y=0,l=null;const z=v=>v%2?-(v+1)/2:v/2
   for(let i=0;i<g.length;){const ordre=g[i]&7,n=g[i++]>>3;for(let j=0;j<n&&ordre<3;j++){x+=z(g[i++]);y+=z(g[i++]);if(ordre===1)lignes.push(l={c,sens:a.oneway===1?1:a.oneway===-1?-1:0,pont:a.brunnel||'',niveau:a.layer||0,p:[]});l.p.push([x,y])}}
  }
 })
 return lignes
}
// Garde ce qui est dans le morceau : les voisins se rejoignent exactement au bord.
function rogner(l){
 const M=RUES.cote,r=[];let cours=null
 for(let i=1;i<l.p.length;i++){
  const [x,y]=l.p[i-1],dx=l.p[i][0]-x,dy=l.p[i][1]-y;let a=0,b=1
  for(const [p,q] of [[-dx,x],[dx,M-x],[-dy,y],[dy,M-y]]){if(!p){if(q<0)b=-1}else if(p<0)a=Math.max(a,q/p);else b=Math.min(b,q/p)}
  if(a>=b){cours=null;continue}
  const en=t=>[Math.round(x+dx*t),Math.round(y+dy*t)]
  if(!cours||a>0)r.push(cours={...l,p:[en(a)]})
  cours.p.push(en(b));if(b<1)cours=null
 }
 return r
}
// Ajoute les routes d'un morceau au réseau. Carrefours : bouts et croisements de même niveau ; un pont ne touche pas la rue du dessous.
function ajouterRues(octets,z,tx,ty){
 const M=RUES.cote,N=FOND.noeuds,L=FOND.liens,n2=2**z,PAS=360/n2*UNITE/M,X0=(tx/n2*360-180-CARTE.o[0])*UNITE,Y0=HAUT-(180-ty/n2*360)*UNITE,debut=N.length
 const ici=new Map(),creer=(x,y)=>{N.push([X0+x*PAS,Y0+y*PAS]);RUES.rang.push(z);return L.push([])-1}
 const noeud=([x,y])=>{
  const k=x*5000+y;let i=ici.get(k);if(i!==undefined)return i
  const v=x===0||x===M,h=y===0||y===M
  if(v||h){
   const gx=tx*M+x,gy=ty*M+y;for(const e of [0,1,-1,2,-2,3,-3]){i=RUES.bords.get(z+(v?'_'+gx+'_'+(gy+e):'_'+(gx+e)+'_'+gy));if(i!==undefined)break}
   if(i===undefined)RUES.bords.set(z+'_'+gx+'_'+gy,i=creer(x,y))
  }else i=creer(x,y)
  ici.set(k,i);return i
 }
 const segs=[],grille=new Map(),G=64,lignes=lireRues(octets).flatMap(rogner)
 const cases=(x0,y0,x1,y1,f)=>{for(let i=Math.floor(x0/G);i<=Math.floor(x1/G);i++)for(let j=Math.floor(y0/G);j<=Math.floor(y1/G);j++)f(i*1000+j)}
 // Un long tronçon n'est rangé que dans les cases qu'il traverse.
 const ranger=s=>{const [x,y]=s.a,dx=s.b[0]-x,dy=s.b[1]-y,n=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/G)||1;let avant
  for(let i=0;i<n;i++){const p=x+dx*i/n,q=y+dy*i/n,r=x+dx*(i+1)/n,t=y+dy*(i+1)/n;cases(Math.min(p,r),Math.min(q,t),Math.max(p,r),Math.max(q,t),k=>{const l=grille.get(k);if(!l)grille.set(k,[s]);else if(l[l.length-1]!==s)l.push(s)})}}
 lignes.forEach((l,n)=>{for(let i=1;i<l.p.length;i++){const a=l.p[i-1],b=l.p[i];if(a[0]===b[0]&&a[1]===b[1])continue;const s={l,n,a,b,coupes:[]};segs.push(s);ranger(s)}})
 const pres=(x,y,r,f)=>{const vus=[];cases(x-r,y-r,x+r,y+r,k=>{for(const s of grille.get(k)||[])if(!vus.includes(s)){vus.push(s);const dx=s.b[0]-s.a[0],dy=s.b[1]-s.a[1],t=Math.max(0,Math.min(1,((x-s.a[0])*dx+(y-s.a[1])*dy)/(dx*dx+dy*dy))),d=Math.hypot(s.a[0]+dx*t-x,s.a[1]+dy*t-y);if(d<=r)f(s,t,d)}})}
 // Une voie rapide ne se rejoint que par ses bretelles.
 const niveau=(a,b)=>!a.pont&&!b.pont&&a.niveau===b.niveau&&!a.c===!b.c
 lignes.forEach((l,n)=>l.p.forEach((p,i)=>{const bout=!i||i===l.p.length-1;pres(p[0],p[1],3,(s,t)=>{if(s.n!==n&&(bout||niveau(l,s.l)))s.coupes.push([t,noeud(p)])})}))
 const croises=new Set()
 for(const l of grille.values())for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++){
  const s=l[i],u=l[j];if(s.n===u.n||!niveau(s.l,u.l))continue
  const ax=s.b[0]-s.a[0],ay=s.b[1]-s.a[1],bx=u.b[0]-u.a[0],by=u.b[1]-u.a[1],q=ax*by-ay*bx;if(!q)continue
  const cx=u.a[0]-s.a[0],cy=u.a[1]-s.a[1],t=(cx*by-cy*bx)/q,v=(cx*ay-cy*ax)/q;if(t<=0||t>=1||v<=0||v>=1)continue
  const k=noeud([Math.round(s.a[0]+ax*t),Math.round(s.a[1]+ay*t)]);s.coupes.push([t,k]);u.coupes.push([v,k])
 }
 const lier=(a,b,c,sens,f)=>{if(a===b)return;const d=Math.hypot(N[a][0]-N[b][0],N[a][1]-N[b][1]);L[a].push([b,d,c,sens<0?3*f:f]);L[b].push([a,d,c,sens>0?3*f:f])}
 for(const s of segs){s.bouts=[noeud(s.a),noeud(s.b)];let a=s.bouts[0];for(const [,k] of [...s.coupes.sort((p,q)=>p[0]-q[0]),[1,s.bouts[1]]]){lier(a,k,s.l.c,s.l.sens,DETOUR[z]);a=k}delete s.coupes}
 // Raccord d'un réseau moins précis (i) sur la route la plus proche de ce morceau.
 const m={z,raccorder(i){
  const x=(N[i][0]-X0)/PAS,y=(N[i][1]-Y0)/PAS;if(x<0||y<0||x>M||y>M||!L[i].length)return
  const auto=L[i].every(q=>!q[2]);let m=null
  pres(x,y,18/PAS,(s,t,d)=>{if(s.l.c<4&&auto===!s.l.c&&(!m||d<m.d))m={s,t,d}});if(!m)return
  const {s,t}=m,k=creer(s.a[0]+(s.b[0]-s.a[0])*t,s.a[1]+(s.b[1]-s.a[1])*t),c=auto?0:3
  lier(k,s.bouts[0],s.l.c,-s.l.sens,DETOUR[z]);lier(k,s.bouts[1],s.l.c,s.l.sens,DETOUR[z]);lier(i,k,c,0,1)
 }}
 const fin=N.length;for(let i=0;i<debut;i++)if((RUES.rang[i]||0)<z)m.raccorder(i)
 for(const q of RUES.morceaux)if(q.z>z)for(let i=debut;i<fin;i++)q.raccorder(i)
 RUES.morceaux.push(m)
}
// Tronçons utilisables en voiture et à pied : seulement ceux reliés au reste du réseau.
function relierRues(){
 const L=FOND.liens,n=L.length
 const morceau=ok=>{
  const g=new Int32Array(n);let k=0,mieux=0,taille=0
  for(let i=0;i<n;i++){if(g[i])continue;k++;let t=0;const pile=[i];g[i]=k;while(pile.length){t++;for(const q of L[pile.pop()])if(ok(q[2])&&!g[q[0]]){g[q[0]]=k;pile.push(q[0])}}if(t>taille){taille=t;mieux=k}}
  return i=>g[i]===mieux
 }
 // Écart accepté pour préférer un dessin plus précis de la même rue.
 const flou=i=>i<FOND.origine?20:RUES.rang[i]===14?0:12
 const auto=morceau(c=>c<4),pied=morceau(c=>c>0),A=[]
 L.forEach((l,i)=>{for(const [j,,c] of l)if(i<j){const f=(c<4&&auto(i)?1:0)+(c>0&&pied(i)?2:0);if(f)A.push(i,j,c,f,flou(i))}})
 FOND.aretes=Int32Array.from(A)
}
// Morceaux de carte utiles à un trajet : autour des deux bouts, puis une bande de l'un à l'autre.
function demanderRues(a,b,ea,eb){
 if(!MONDE.pret||!navigator.onLine)return
 const long=Math.hypot(a[0]-b[0],a[1]-b[1]),l=new Map();if(long>400000)return
 const autour=(p,r,z)=>{const c=360/2**z*UNITE,ox=(-180-CARTE.o[0])*UNITE,oy=HAUT-180*UNITE;for(let x=Math.floor((p[0]-r-ox)/c);x<=Math.floor((p[0]+r-ox)/c);x++)for(let y=Math.floor((p[1]-r-oy)/c);y<=Math.floor((p[1]+r-oy)/c);y++){const k=[z,x,y].join('/');if(!RUES.vues.has(k))l.set(k,[z,x,y])}}
 for(const [p,e] of [[a,ea],[b,eb]]){autour(p,Math.min(2500,Math.max(450,e>25?e+300:0)),14);if(long>36000)autour(p,5000,12)}
 const z=long>36000?10:long>3500?12:14,n=Math.ceil(long/(z===14?600:1500)),r=Math.min(z===12?2000:8000,long*.15);for(let i=0;i<=n;i++)autour([a[0]+(b[0]-a[0])*i/(n||1),a[1]+(b[1]-a[1])*i/(n||1)],r,z)
 if(!l.size)return
 for(const k of l.keys())RUES.vues.set(k,1)
 RUES.cours++
 Promise.all([...l].map(async([k,q])=>{
  try{
   const r=await fetch(MONDE.source.tiles[0].replace('{z}',q[0]).replace('{x}',q[1]).replace('{y}',q[2]),{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)})
   if(!r.ok&&r.status!==404)throw Error(r.status)
   return [q,r.ok?new Uint8Array(await r.arrayBuffer()):null]
  }catch{setTimeout(()=>{RUES.vues.delete(k);cheminsConnus.clear()},20000)}
 })).then(async t=>{
  let plus=false
  // Mémoire du téléphone : au-delà de 300 000 carrefours, repartir du réseau de l'app (au plus une fois toutes les dix minutes).
  if(FOND.noeuds.length>3e5){
   if(Date.now()-RUES.vide<600000){RUES.cours--;return}
   RUES.vide=Date.now();RUES.vues=new Map(t.filter(Boolean).map(q=>[q[0].join('/'),1]));RUES.bords.clear();RUES.morceaux=[];FOND.rues=null;preparerFond()
  }
  // Un morceau à la fois, entre deux images : la carte reste fluide.
  // Jamais pendant un geste.
  const calme=async()=>{do await new Promise(r=>setTimeout(r,doigts.size||elan?150:0));while(doigts.size||elan)}
  for(const q of t)if(q?.[1]?.length){await calme();try{ajouterRues(q[1],...q[0]);plus=true}catch{}}
  await calme();RUES.cours--;if(plus){relierRues();cheminsConnus.clear();repeindre()}
 })
}
