// Carte dessinée sur le téléphone à partir de carte.js : ni réseau, ni compte, ni envoi de position.
// Le tracé suit les rues pour donner l'idée du chemin. Le vrai guidage reste celui de Waze.
const FOND={}
const KX=Math.cos(50.63*Math.PI/180),THEMES={
 clair:{sol:'#e3e7ed',bati:'#d6dce4',mur:'#a9b4c2',toit:'#c3ccd7',vert:'#bcd9b2',eau:'#9cc5e4',rive:'#7fb0d3',rail:'#aab4c0',rue:'#ffffff',bord:'#b3bdc9',trait:'#2a5bd0',plus:'#17223a',fait:'#8390a3',lisere:'#ffffff',texte:'#3f4c63',contour:'#ffffffd0',ombre:'#17223840'},
 sombre:{sol:'#181f2a',bati:'#1f2835',mur:'#0f141c',toit:'#2e3949',vert:'#203d30',eau:'#173f5f',rive:'#0f2f49',rail:'#354050',rue:'#434f63',bord:'#121821',trait:'#86abff',plus:'#e3eaf5',fait:'#6f7d92',lisere:'#0f141c',texte:'#b4c0d2',contour:'#0f141cd0',ombre:'#00000080'}}
let COULEURS=THEMES.clair
// Même projection que les cartes du web (Mercator) : le trajet tombe juste sur la carte du monde.
const UNITE=1e5*KX,mercator=lat=>Math.log(Math.tan(Math.PI/4+lat*Math.PI/360))*180/Math.PI*UNITE,HAUT=mercator(CARTE.o[1]),versY=y=>HAUT-mercator(CARTE.o[1]-y/1e5)
const surCarte=xy=>[(xy[1]-CARTE.o[0])*UNITE,HAUT-mercator(xy[0])]
const surTerre=(x,y)=>[Math.atan(Math.sinh((HAUT-y)/UNITE*Math.PI/180))*180/Math.PI,CARTE.o[0]+x/UNITE]
function decoder(t){
 const A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',l=[];let x=0,y=0,i=0
 const lire=()=>{let v=0,m=1,b;do{b=A.indexOf(t[i++]);v+=(b%32)*m;m*=32}while(b>=32);return v%2?-(v+1)/2:v/2}
 while(i<t.length){x+=lire();y+=lire();l.push([x,y])}
 return l
}
function preparerFond(){
 if(FOND.rues)return
 const trace=(c,l,ferme)=>{l.forEach((p,i)=>i?c.lineTo(p[0]*KX,versY(p[1])):c.moveTo(p[0]*KX,versY(p[1])));if(ferme)c.closePath()}
 const surface=t=>{const c=new Path2D();for(const f of t.split('|'))for(const a of f.split(' '))trace(c,decoder(a),true);return c}
 FOND.bati=surface(CARTE.bati);FOND.batiments=surface(CARTE.batiments);FOND.rail=new Path2D();for(const m of CARTE.rail.split(' '))trace(FOND.rail,decoder(m));FOND.vert=surface(CARTE.vert);FOND.eau=surface(CARTE.eau);FOND.vertLoin=surface(CARTE.vertLoin);FOND.eauLoin=surface(CARTE.eauLoin)
 // Réseau des rues : les carrefours partagés relient les morceaux entre eux.
 const index=new Map(),noeuds=[],liens=[]
 const noeud=p=>{const k=p[0]*100000+p[1];let i=index.get(k);if(i===undefined){i=noeuds.length;index.set(k,i);noeuds.push([p[0]*KX,versY(p[1])]);liens.push([])}return i}
 FOND.rues=CARTE.rues.map((t,n)=>{const c=new Path2D();for(const m of t.split(' ')){const l=decoder(m);trace(c,l);let a=noeud(l[0]);for(const p of l.slice(1)){const b=noeud(p),d=Math.hypot(noeuds[a][0]-noeuds[b][0],noeuds[a][1]-noeuds[b][1]);liens[a].push([b,d,n]);liens[b].push([a,d,n]);a=b}}return c})
 FOND.noeuds=noeuds;FOND.liens=liens;FOND.origine=noeuds.length;RUES.rang=new Array(noeuds.length).fill(0)
 // Le dessin de l'app est simplifié : secours sans réseau, les vraies routes passent devant dès qu'elles sont là.
 for(const l of liens)for(const q of l)q[3]=1.4
}
const VITESSES=[2.6,1.6,1.3,.8],cheminsConnus=new Map()
// Route la plus proche d'un endroit : le trajet part du bord de cette route, pas d'un carrefour lointain.
function surRoute(p,pied){
 const A=FOND.aretes,N=FOND.noeuds,f=pied?2:1;let m=null,d=1e9
 for(let i=0;i<A.length;i+=5){
  if(!(A[i+3]&f))continue
  const a=N[A[i]],b=N[A[i+1]],plus=(A[i+2]?0:25)+A[i+4],r=d-plus
  if(p[0]<Math.min(a[0],b[0])-r||p[0]>Math.max(a[0],b[0])+r||p[1]<Math.min(a[1],b[1])-r||p[1]>Math.max(a[1],b[1])+r)continue
  const x=b[0]-a[0],y=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1))),q=[a[0]+x*t,a[1]+y*t],e=Math.hypot(q[0]-p[0],q[1]-p[1])
  if(e<r){d=e+plus;m={q,e,bouts:[A[i],A[i+1]],c:A[i+2],i}}
 }
 return m
}
function raccourcir(l,p){
 if(l.hors[0]&&l.hors[0][1]===l[0])return null
 let m=null,d=12
 for(let i=1,k=0;i<l.length&&k<400;i++){
  const [a,b]=[l[i-1],l[i]],x=b[0]-a[0],y=b[1]-a[1],n=Math.hypot(x,y);k+=n;if(!n)continue
  const t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/n/n)),q=[a[0]+x*t,a[1]+y*t],e=Math.hypot(q[0]-p[0],q[1]-p[1]);if(e<d){d=e;m=[q,...l.slice(i)]}
 }
 if(m)m.hors=l.hors;return m
}
// Plus court chemin par les rues, entre deux positions [latitude, longitude]. hors : ce qui n'est sur aucune route connue, en pointillés.
function chemin(de,vers,pied){
 const cle=[...de,...vers].map(v=>v.toFixed(4)).join()+!!pied;if(cheminsConnus.has(cle))return cheminsConnus.get(cle)
 if(!FOND.aretes)relierRues()
 const a=surCarte(de),b=surCarte(vers),suivi='>'+vers.join()+!!pied,deja=cheminsConnus.get(suivi)
 // En avançant sur le trajet déjà tracé, seul le début raccourcit : rien à recalculer.
 if(deja){const l=raccourcir(deja,a);if(l){cheminsConnus.set(suivi,l);return l}}
 const N=FOND.noeuds,s=surRoute(a,pied),e=surRoute(b,pied),garder=l=>{if(cheminsConnus.size>250)cheminsConnus.clear();cheminsConnus.set(cle,l);if(l.length)cheminsConnus.set(suivi,l);return l}
 demanderRues(a,b,s.e,e.e)
 // Trop loin de toute route connue : pointillés directs, sans inventer de chemin.
 const direct=()=>{const l=[];l.hors=[[a,b]];return garder(l)}
 if(s.e>2500||e.e>2500)return direct()
 const loin=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]),allure=c=>pied?1:VITESSES[c],V=pied?1:VITESSES[0]
 const cout=new Map(),avant=new Map(),vus=new Set(),tas=[];let fin=s.i===e.i?-1:null,total=fin===-1?0:1e12
 const pousser=x=>{let k=tas.push(x)-1;while(k){const h=k-1>>1;if(tas[h][0]<=x[0])break;tas[k]=tas[h];k=h}tas[k]=x}
 const tirer=()=>{const r=tas[0],x=tas.pop();if(tas.length){let k=0;for(;;){let f=2*k+1;if(f>=tas.length)break;if(f+1<tas.length&&tas[f+1][0]<tas[f][0])f++;if(tas[f][0]>=x[0])break;tas[k]=tas[f];k=f}tas[k]=x}return r}
 if(fin===null)for(const n of s.bouts){const t=loin(s.q,N[n])/allure(s.c);if(t<(cout.get(n)??1e12)){cout.set(n,t);pousser([t+loin(N[n],e.q)/V,n])}}
 while(tas.length){
  const [f,n]=tirer();if(f>=total)break
  if(vus.has(n))continue;vus.add(n)
  if(e.bouts.includes(n)){const t=cout.get(n)+loin(N[n],e.q)/allure(e.c);if(t<total){total=t;fin=n}}
  for(const [m,d,c,contre] of FOND.liens[n]){if(pied?!c:c>3)continue;const t=cout.get(n)+d/allure(c)*(pied?1+(contre>1)*.1:contre||1);if(t<(cout.get(m)??1e12)){cout.set(m,t);avant.set(m,n);pousser([t+loin(N[m],e.q)/V,m])}}
 }
 if(fin===null)return direct()
 const l=[e.q];if(fin>=0)for(let n=fin;n!==undefined;n=avant.get(n))l.push(N[n])
 l.push(s.q);l.reverse();l.hors=[]
 if(s.e>25)l.hors.push([a,s.q]);else l.unshift(a)
 if(e.e>25)l.hors.push([e.q,b]);else l.push(b)
 return garder(l)
}
// Étapes à montrer : les arrêts déjà faits, puis d'où je suis jusqu'aux prochains, voiture comprise.
function etapesCarte(n){
 const r=plan(),s=session(),traits=[],arrets=[],faits=[]
 const l=r?r.result:s.state?[]:ordered().filter(p=>p.status==='À faire').map(p=>({p,loc:geo(p)}))
 let ici=r?r.S.xy||positionConnue(s):s.state?positionConnue(s):null
 // Le point bleu est la vraie position du téléphone, pendant le shift seulement : jamais l'adresse d'un établissement.
 const moi=maPosition(),voiture=r?.S.voiture
 l.slice(0,n).forEach((c,i)=>{
  if(!c.loc)return
  if(ici&&i===0&&voiture&&!c.walk&&c.retour>1)traits.push({de:ici,a:voiture,pied:true,k:i},{de:voiture,a:c.loc,k:i})
  else if(ici)traits.push({de:ici,a:c.loc,pied:!!c.walk,k:i})
  ici=c.loc;arrets.push({xy:c.loc,k:i,id:c.p.id})
 })
 if(page===1)for(const g of db.logs.filter(g=>g.result&&g.from===day)){const p=point(g.id);if(p?.status===g.result&&geo(p)&&!faits.some(f=>f.id===p.id))faits.push({id:p.id,xy:geo(p)})}
 return {moi,traits,arrets,faits}
}
// Ma position réelle : en bleu si elle est actuelle, en gris si elle date. Rien hors shift ni en pause.
const DATE_POSITION=1800000
function maPosition(){
 if(session().state!=='on'||day!==shiftDay)return null
 const p=fix||(vu&&Date.now()-vu.at<DATE_POSITION?vu:null)
 return p&&Date.now()-p.at<DATE_POSITION?p.xy:null
}
// Le point glisse d'une position à l'autre au lieu de sauter.
const MOI={vu:null,image:0}
function glisserMoi(xy){
 if(!xy){MOI.vu=null;return null}
 const n=MOI.vers?.join()
 if(!MOI.vu||dist(MOI.vu,xy)>.4){MOI.vu=MOI.de=MOI.vers=xy;MOI.t=0}
 else if(n!==xy.join()){MOI.de=MOI.vu;MOI.vers=xy;MOI.t=performance.now()}
 const f=MOI.t?Math.min(1,(performance.now()-MOI.t)/700):1,k=f*(2-f)
 MOI.vu=f===1?MOI.vers:[0,1].map(i=>MOI.de[i]+(MOI.vers[i]-MOI.de[i])*k)
 if(f<1){cancelAnimationFrame(MOI.image);MOI.image=requestAnimationFrame(peindreCarte)}
 return MOI.vu
}
// Cadrage : automatique, centré sur moi, ou tout le trajet.
let cadrage='',centreMoi=false
let vueCarte=null,etape=0,fixe=null
// Le décor (rues, eau, bâtiments) est gardé en image : un glissement du doigt ne redessine que le trajet.
function decor(w,h,k,z,cx,cy,geste){
 const f=decor.vu,cle=[w,h,z,cx,cy,COULEURS.sol].join()
 if(f&&(f.cle===cle||geste&&f.sol===COULEURS.sol&&z<f.z*2.5&&Math.abs(cx-f.cx)*f.z+w/2*f.z/z<=f.W/2+1&&Math.abs(cy-f.cy)*f.z+h/2*f.z/z<=f.H/2+1))return f
 const c=f?.c||document.createElement('canvas'),W=Math.round(w*1.5),H=Math.round(h*1.5);c.width=W*k;c.height=H*k
 const g=c.getContext('2d'),C=COULEURS;g.fillStyle=C.sol;g.fillRect(0,0,c.width,c.height)
 const placer=(dy=0)=>g.setTransform(k*z,0,0,k*z,k*(W/2-cx*z),k*(H/2-cy*z+dy))
 placer();g.lineCap=g.lineJoin='round'
 // Autour de Liège, un dessin plus simple : grands bois, rivières et routes principales.
 g.fillStyle=C.vert;g.fill(FOND.vertLoin,'evenodd');g.fillStyle=C.eau;g.fill(FOND.eauLoin,'evenodd')
 g.fillStyle=C.bati;g.fill(FOND.bati,'evenodd');g.fillStyle=C.vert;g.fill(FOND.vert,'evenodd')
 g.fillStyle=C.eau;g.fill(FOND.eau,'evenodd');g.strokeStyle=C.rive;g.lineWidth=1.4/z;g.stroke(FOND.eau)
 g.strokeStyle=C.rail;g.lineWidth=1.3/z;g.stroke(FOND.rail)
 const L=[[17,4],[14,3.2],[11,2.2],[6.5,.8]].map(([m,min])=>Math.max(min,Math.min(m*z,m*.8)))
 for(const passe of [1,0])for(const n of [3,2,1,0]){if(n===3&&z<(passe?.13:.05))continue;g.strokeStyle=passe?C.bord:C.rue;g.globalAlpha=n===3&&!passe?.8:1;g.lineWidth=(L[n]+(passe?1.8:0))/z;g.stroke(FOND.rues[n])}
 g.globalAlpha=1
 // Un peu de relief : l'ombre des murs, puis le toit décalé vers le haut.
 if(z>.1){const e=Math.min(5,z*11);g.fillStyle=C.mur;for(let i=0;i<=e;i++){placer(-i);g.fill(FOND.batiments,'evenodd')}g.fillStyle=C.toit;placer(-e);g.fill(FOND.batiments,'evenodd')}
 return decor.vu={c,cle,z,cx,cy,W,H,sol:C.sol}
}
function peindreCarte(){
 const c=document.getElementById('fond');if(!c||typeof CARTE==='undefined')return
 const w=c.clientWidth,h=c.clientHeight,k=Math.min(devicePixelRatio||1,3);if(!w||!h)return
 const deborde=document.querySelector('.home>.panneau');if(deborde&&!doigts.size&&!elan&&deborde.scrollHeight>deborde.clientHeight+1)fitHome()
 preparerFond();COULEURS=THEMES[document.documentElement.dataset.theme]||THEMES.clair
 const C=COULEURS,tout=page===1||!session().state,E=etapesCarte(tout?99:1),moi=E.moi=glisserMoi(E.moi),geste=doigts.size>0||!!elan,feuille=document.querySelector('.home>.panneau'),vh=feuille?feuille.offsetTop:h
 c.parentNode.style.setProperty('--feuille',h-vh+'px')
 const traits=E.traits.map(t=>({...t,l:chemin(t.de,t.a,t.pied)}))
 const choix=tout&&page===1&&etape>0?etape-1:-1,vus=choix>=0?traits.filter(t=>t.k===choix):traits
 const reperes=[...vus.flatMap(t=>[...t.l,...t.l.hors.flat()]),...E.arrets.filter(a=>choix<0||a.k===choix).map(a=>surCarte(a.xy)),...(E.moi&&choix<1?[surCarte(E.moi)]:[])]
 if(!reperes.length)reperes.push(surCarte([50.6405,5.5718]))
 // Vue d'ensemble : cadrer le gros de la tournée ; les points très éloignés restent signalés au bord.
 let vue=reperes
 if(tout&&choix<0&&E.arrets.length>4){
  const l=E.arrets.map(a=>a.xy),mil=i=>l.map(q=>q[i]).sort((a,b)=>a-b)[l.length>>1],c0=[mil(0),mil(1)],pres=l.filter(q=>dist(q,c0)<2.6)
  if(pres.length>l.length*.6)vue=pres.map(surCarte)
 }
 const xs=vue.map(p=>p[0]),ys=vue.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys)
 const haut=Math.min(84,vh*.36),bas=Math.min(38,vh*.18),cote=Math.min(56,w*.14)
 const caler=(droite,dessus)=>{const z=Math.min((w-cote-droite)/Math.max(x1-x0,1),(vh-dessus-bas)/Math.max(y1-y0,1),.42);return [z,(x0+x1)/2+(droite-cote)/2/z,(y0+y1)/2-((dessus+vh-bas)/2-h/2)/z]}
 let [z,cx,cy]=caler(cote,haut)
 // Le bouton lecture/pause ne doit jamais cacher l'arrivée.
 if(!tout&&reperes.some(p=>(p[0]-cx)*z+w/2>w-100&&(p[1]-cy)*z+h/2<125))[z,cx,cy]=caler(104,haut)
 // Prochain arrêt loin : rester au niveau des rues, sur moi, plutôt qu'une vue où l'on ne se voit plus.
 centreMoi=!!moi&&!etape&&(cadrage==='moi'||!cadrage&&!tout&&z<.22)
 if(centreMoi){const p=surCarte(moi);z=cadrage==='moi'?.9:.4;cx=p[0];cy=p[1]-((haut+vh-bas)/2-h/2)/z}
 if(vueCarte){fixe??={z,cx,cy};z=fixe.z*vueCarte.z;cx=fixe.cx+vueCarte.x;cy=fixe.cy+vueCarte.y}else fixe=null
 const demande=z
 // Rester sur la carte, le monde entier ou la région embarquée : jamais de vide au bord.
 const monde=MONDE.visible,[bx0,by0,bx1,by1]=monde?[(-180-CARTE.o[0])*1e5,HAUT-mercator(84),(180-CARTE.o[0])*1e5,HAUT-mercator(-84)]:[CARTE.b[0],versY(CARTE.b[1]),CARTE.b[2],versY(CARTE.b[3])],LX=bx0*KX,LW=(bx1-bx0)*KX,LH=by1-by0,bh=monde?h:vh;z=Math.min(monde?ZOOM_MONDE:ZOOM_MAX,Math.max(z,w/LW,bh/LH));cx=Math.max(LX+w/2/z,Math.min(LX+LW-w/2/z,cx));cy=Math.max(by0+h/2/z,Math.min(by1-(bh-h/2)/z,cy))
 if(vueCarte){vueCarte.x=cx-fixe.cx;vueCarte.y=cy-fixe.cy;if(z!==demande)vueCarte.z=z/fixe.z}
 c.echelle=z
 const [lat,lon]=surTerre(cx,cy);poserMonde(c,w,h,lon,lat,Math.log2(360*UNITE*z/512))
 const pw=Math.round(w*k),ph=Math.round(h*k);if(c.width!==pw)c.width=pw;if(c.height!==ph)c.height=ph
 const g=c.getContext('2d'),X=p=>(p[0]-cx)*z+w/2,Y=p=>(p[1]-cy)*z+h/2,D=monde?null:decor(w,h,k,z,cx,cy,geste),r=z/(D?.z||z)
 g.setTransform(k,0,0,k,0,0);g.clearRect(0,0,w,h)
 if(D){g.fillStyle=C.sol;g.fillRect(0,0,w,h);g.drawImage(D.c,w/2+(D.cx-cx)*z-D.W*r/2,h/2+(D.cy-cy)*z-D.H*r/2,D.W*r,D.H*r)}
 g.lineCap=g.lineJoin='round';g.textAlign='center';g.textBaseline='middle'
 const police=(t,n=600)=>g.font=n+' '+t+'px -apple-system,system-ui,sans-serif'
 const occupe=monde?[]:[...E.arrets.map(a=>surCarte(a.xy)),...(E.moi?[surCarte(E.moi)]:[])].map(p=>[X(p)-20,Y(p)-32,40,44]);occupe.push([0,0,tout?215:130,64]);if(!tout)occupe.push([w-84,0,84,84])
 if(!monde)for(const t of traits)t.l.forEach((p,i)=>{const q=t.l[i+1]||p,n=Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])*z/16)||1;for(let j=0;j<n;j++)occupe.push([X(p)+(X(q)-X(p))*j/n-7,Y(p)+(Y(q)-Y(p))*j/n-7,14,14])})
 const libre=b=>b[0]>4&&b[0]+b[2]<w-4&&b[1]>4&&b[1]+b[3]<vh-8&&!occupe.some(o=>o[0]<b[0]+b[2]&&b[0]<o[0]+o[2]&&o[1]<b[1]+b[3]&&b[1]<o[1]+o[3])
 const ecrire=nom=>{g.lineWidth=3;g.strokeStyle=C.contour;g.strokeText(nom,0,0);g.fillStyle=C.texte;g.fillText(nom,0,0)}
 if(!monde)for(const [x,y,rang,nom] of [...CARTE.lieux].sort((a,b)=>a[2]-b[2])){
  if(rang===2&&z<.07)continue
  const px=X([x*KX]),py=Y([0,versY(y)]);police(rang?13:15);const t=g.measureText(nom).width+10,b=[px-t/2,py-10,t,20]
  if(!libre(b))continue
  occupe.push(b);g.save();g.translate(px,py);ecrire(nom);g.restore()
 }
 if(!monde&&z>.11&&!geste)for(const [x,y,a,long,nom] of CARTE.noms){
  const px=X([x*KX]),py=Y([0,versY(y)]);if(px<0||py<0||px>w||py>h)continue
  police(11,500);const t=g.measureText(nom).width,b=[px-Math.abs(Math.cos(a))*t/2-5,py-Math.abs(Math.sin(a))*t/2-6,Math.abs(Math.cos(a))*t+10,Math.abs(Math.sin(a))*t+12]
  if(long*z<t*.8||!libre(b))continue
  occupe.push(b);g.save();g.translate(px,py);g.rotate(a);ecrire(nom);g.restore()
 }
 // Trajet : passé en gris, à venir en foncé, étape en cours en couleur. Pointillés : à pied.
 const tracer=(l,coul,larg,pied,lisere=3.5)=>{for(const passe of [1,0]){g.beginPath();l.forEach((p,j)=>j?g.lineTo(X(p),Y(p)):g.moveTo(X(p),Y(p)));g.setLineDash(pied?[.1,larg*1.85]:[]);g.strokeStyle=passe?C.lisere:coul;g.lineWidth=larg+(passe?lisere:0);g.stroke()}g.setLineDash([]);if(l.hors)for(const h of l.hors)tracer(h,coul,larg*.75,true,lisere*.7)}
 const vif=choix<0?0:choix
 if(E.faits.length>1)for(let i=1;i<E.faits.length;i++)tracer(chemin(E.faits[i-1].xy,E.faits[i].xy,dist(E.faits[i-1].xy,E.faits[i].xy)<1.2),C.fait,2.4,false,2)
 for(const t of traits)if(t.k!==vif||(tout&&page!==1)){g.globalAlpha=choix>=0?.35:1;tracer(t.l,C.plus,tout?3.2:4,t.pied,2.4)}
 g.globalAlpha=1
 if(page===1&&choix<0)for(const t of traits)if(t.k!==vif)fleches(g,t.l,X,Y,C)
 for(const t of traits)if(t.k===vif&&!(tout&&page!==1)){tracer(t.l,C.trait,5.5,t.pied,4.5)}
 const rondC=(x,y,r,f,b,e)=>{g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=f;g.fill();if(b){g.lineWidth=e;g.strokeStyle=b;g.stroke()}}
 for(const f of E.faits){const p=surCarte(f.xy);rondC(X(p),Y(p),5,C.fait,C.lisere,2)}
 const pris=[],cibles=[],points=[],ronds=[]
 if(tout)for(const a of [...E.arrets].sort((a,b)=>(b.k===vif)-(a.k===vif)||a.k-b.k)){
  const p=surCarte(a.xy),v=page===1&&a.k===vif,x=choix<0&&!vueCarte?Math.max(16,Math.min(w-16,X(p))):X(p),y=choix<0&&!vueCarte?Math.max(X(p)<225?72:16,Math.min(vh-34,Y(p))):Y(p),serre=!v&&(choix>=0&&Math.abs(a.k-choix)>1)||!v&&pris.some(q=>Math.hypot(q[0]-x,q[1]-y)<19);cibles.push([x,y,a.k])
  if(serre){points.unshift(()=>rondC(x,y,4.5,C.plus,C.lisere,1.8));continue}
  pris.push([x,y]);const R=v?14:10.5;ronds.unshift(()=>{rondC(x,y,R,v?C.trait:C.plus,C.lisere,2.2);g.fillStyle=C.lisere;police(v?14:11.5);g.fillText(a.k+1,x,y+.5)})
 }
 else for(const a of E.arrets){
  const p=surCarte(a.xy),x=X(p),y=Y(p);g.save();g.shadowColor=C.ombre;g.shadowBlur=8;g.shadowOffsetY=3
  g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x-5,y-10,x-15,y-16,x-15,y-27);g.arc(x,y-27,15,Math.PI,0);g.bezierCurveTo(x+15,y-16,x+5,y-10,x,y);g.fillStyle=C.trait;g.fill();g.restore();g.lineWidth=2.4;g.strokeStyle=C.lisere;g.stroke();rondC(x,y-27,5.4,C.lisere)
 }
 // Les petits points d'abord, l'étape en cours tout en haut.
 for(const f of [...points,...ronds])f()
 c.cibles=cibles
 if(E.moi){
  const p=surCarte(E.moi),vif=!!fresh(),coul=vif?C.trait:C.fait,flou=vif&&fix?.acc?Math.min(130,fix.acc/1.11*z):0
  rondC(X(p),Y(p),Math.max(19,flou),coul+'2e');g.save();g.shadowColor=C.ombre;g.shadowBlur=6;g.shadowOffsetY=2;rondC(X(p),Y(p),10,'#ffffff');g.restore();rondC(X(p),Y(p),6.5,coul)}
}
// Petites flèches de sens, pour voir d'un coup d'œil si on repasse au même endroit.
function fleches(g,l,X,Y,C){
 let reste=46
 for(let i=1;i<l.length;i++){
  const a=[X(l[i-1]),Y(l[i-1])],b=[X(l[i]),Y(l[i])],n=Math.hypot(b[0]-a[0],b[1]-a[1]);let d=reste
  for(;d<n;d+=92){g.save();g.translate(a[0]+(b[0]-a[0])*d/n,a[1]+(b[1]-a[1])*d/n);g.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]));g.beginPath();g.moveTo(6,0);g.lineTo(-4,-5);g.lineTo(-4,5);g.closePath();g.fillStyle=C.plus;g.strokeStyle=C.lisere;g.lineWidth=1.6;g.stroke();g.fill();g.restore()}
  reste=d-n
 }
}
// Gestes d'une carte habituelle : glisser avec élan, pincer sous les doigts, toucher deux fois pour agrandir.
const doigts=new Map(),ZOOM_MAX=1.6,ZOOM_MONDE=5
let elan=0
const repeindre=()=>{cancelAnimationFrame(repeindre.image);repeindre.image=requestAnimationFrame(peindreCarte)}
function deplacer(c,dx,dy){const v=vueCarte??={x:0,y:0,z:1};v.x-=dx/c.echelle;v.y-=dy/c.echelle;if($('recentrer'))$('recentrer').hidden=false}
// Le point sous les doigts reste sous les doigts.
function zoomer(c,f,x,y){
 const v=vueCarte??={x:0,y:0,z:1},b=c.getBoundingClientRect(),z=c.echelle,n=Math.min(MONDE.visible?ZOOM_MONDE:ZOOM_MAX,Math.max(z*f,(MONDE.visible?Math.max(b.width/360,b.height/300):b.width)/(MONDE.visible?UNITE:(CARTE.b[2]-CARTE.b[0])*KX)));f=n/z
 v.x+=(x-b.left-b.width/2)*(1/z-1/n);v.y+=(y-b.top-b.height/2)*(1/z-1/n);v.z*=f;c.echelle=n;if($('recentrer'))$('recentrer').hidden=false
}
function arreter(){cancelAnimationFrame(elan);elan=0}
function animer(pas){arreter();const suite=()=>{if(!$('fond')||pas()===false){elan=0;peindreCarte();return}peindreCarte();elan=requestAnimationFrame(suite)};elan=requestAnimationFrame(suite)}
function zoomDoux(c,f,x,y){let n=8;animer(()=>{if(!n--)return false;zoomer($('fond'),f**(1/8),x,y)})}
function bougerCarte(e){
 const c=e.target;if(c.id!=='fond')return
 if(e.type==='pointerdown'){
  arreter()
  // Premier doigt d'un nouveau geste : aucun ancien doigt ne peut encore être posé.
  if(e.isPrimary)doigts.clear()
  bougerCarte.touche=doigts.size?null:{x:e.clientX,y:e.clientY,vx:0,vy:0,t:e.timeStamp};doigts.set(e.pointerId,[e.clientX,e.clientY]);c.setPointerCapture?.(e.pointerId);return}
 const t=bougerCarte.touche
 if(e.type!=='pointermove'){
  if(!doigts.delete(e.pointerId))return
  if(e.type==='pointerup'&&t&&!t.bouge){
   const b=c.getBoundingClientRect(),m=page===1&&(c.cibles||[]).map(([x,y,k])=>[Math.hypot(x+b.left-e.clientX,y+b.top-e.clientY),k]).sort((a,b)=>a[0]-b[0])[0]
   if(m&&m[0]<26)return voirEtape(m[1]+1)
   const avant=bougerCarte.tape;bougerCarte.tape={x:e.clientX,y:e.clientY,t:e.timeStamp}
   if(avant&&e.timeStamp-avant.t<320&&Math.hypot(avant.x-e.clientX,avant.y-e.clientY)<30){bougerCarte.tape=null;return zoomDoux(c,2,e.clientX,e.clientY)}
  }
  let vx=t?.vx||0,vy=t?.vy||0
  if(!doigts.size&&t?.bouge&&e.timeStamp-t.t<60&&Math.hypot(vx,vy)>.15&&!matchMedia('(prefers-reduced-motion:reduce)').matches){let avant=performance.now();return animer(()=>{const n=performance.now(),dt=Math.min(40,n-avant),f=.94**(dt/16);avant=n;vx*=f;vy*=f;if(Math.hypot(vx,vy)<.03)return false;deplacer($('fond'),vx*dt,vy*dt)})}
  if(!doigts.size)peindreCarte();return
 }
 const a=doigts.get(e.pointerId);if(!a||t&&!t.bouge&&Math.hypot(e.clientX-t.x,e.clientY-t.y)<6)return
 const autre=[...doigts].find(([i])=>i!==e.pointerId)?.[1],n=doigts.size,dx=e.clientX-a[0],dy=e.clientY-a[1]
 if(t){const dt=Math.max(e.timeStamp-t.t,1);t.bouge=true;t.vx=t.vx*.5+dx/dt*.5;t.vy=t.vy*.5+dy/dt*.5;t.t=e.timeStamp}
 deplacer(c,dx/n,dy/n)
 if(autre){const d=(x,y)=>Math.max(1,Math.hypot(x-autre[0],y-autre[1]));zoomer(c,d(e.clientX,e.clientY)/d(a[0],a[1]),(e.clientX+autre[0])/2,(e.clientY+autre[1])/2)}
 doigts.set(e.pointerId,[e.clientX,e.clientY]);repeindre()
}
for(const t of ['pointerdown','pointermove','pointerup','pointercancel'])document.addEventListener(t,bougerCarte)
// L'iPhone perd parfois la fin d'un geste : un doigt « fantôme » faisait zoomer au lieu de glisser. Plus aucun doigt à l'écran : tout est oublié.
for(const t of ['touchend','touchcancel'])document.addEventListener(t,e=>{if(!e.touches.length&&doigts.size){doigts.clear();repeindre()}},{passive:true})
// Pincer avec un doigt sur la feuille agrandissait toute la page : sur l'écran de la carte, seule la carte zoome.
document.addEventListener('gesturestart',e=>{if($('fond')&&!modal.open)e.preventDefault()},{passive:false})
document.addEventListener('wheel',e=>{if(e.target.id!=='fond')return;e.preventDefault();arreter();zoomer(e.target,Math.exp(-e.deltaY*.002),e.clientX,e.clientY);repeindre()},{passive:false})
// Un toucher ramène la vue ; un autre alterne entre ma position et tout le trajet.
function recentrer(){
 arreter();if(etape){vueCarte=null;return voirEtape(0)}
 if(vueCarte)vueCarte=null;else if(maPosition())cadrage=centreMoi?'tout':'moi'
 else if(session().state==='on')chercherMoi()
 $('recentrer').hidden=session().state!=='on';peindreCarte()
}
// Pas de position : dire pourquoi, et redemander.
function chercherMoi(){
 toast(!db.gpsEnabled?'GPS coupé dans l’app : Plus, puis activer le GPS':gpsMsg==='Accès GPS refusé'?'Position bloquée par l’iPhone : Réglages, Confidentialité, Service de localisation, Safari':gpsMsg==='Signal imprécis'?'Position trop vague : active « Position exacte » pour Safari dans Réglages':'Recherche de ta position…')
 if(db.gpsEnabled)connect()
}
// L'écran change autour de la carte, jamais la carte elle-même : un geste en cours n'est pas coupé.
function poserEcran(html){
 const v=$('view'),t=document.createElement('template');t.innerHTML=html
 const neuf=t.content.firstElementChild,zone=neuf.querySelector('.fondZone'),garde=v.querySelector(':scope>.home>.fondZone')
 if(!garde||!zone||v.children.length!==1){v.replaceChildren(neuf);return}
 const home=garde.parentNode
 for(const e of [...garde.childNodes])if(e.id!=='fond'&&e.className!=='monde')e.remove()
 zone.querySelector('#fond').remove();garde.append(...zone.childNodes);zone.remove()
 for(const e of [...home.childNodes])if(e!==garde)e.remove()
 home.className=neuf.className;home.append(...neuf.childNodes)
}
// La feuille se baisse pour voir la carte, se relève pour voir la suite : d'un glissement ou d'un toucher.
let feuilleBasse=false
const poignee=()=>'<button class="poignee" aria-label="'+(feuilleBasse?'Agrandir':'Réduire')+' la feuille" aria-expanded="'+!feuilleBasse+'"></button>'
function poserFeuille(basse){feuilleBasse=basse;const f=document.querySelector('.home>.panneau');if(!f)return;f.style.transform='';f.classList.toggle('basse',basse);const p=f.querySelector('.poignee');p?.setAttribute('aria-expanded',String(!basse));p?.setAttribute('aria-label',(basse?'Agrandir':'Réduire')+' la feuille');fitHome();peindreCarte()}
let tireFeuille=null
document.addEventListener('pointerdown',e=>{if(e.target.className==='poignee'){tireFeuille=e.clientY;e.target.setPointerCapture?.(e.pointerId)}})
document.addEventListener('pointermove',e=>{if(tireFeuille!==null){const d=e.clientY-tireFeuille;e.target.closest?.('.panneau')?.style.setProperty('transform','translateY('+(d>0===!feuilleBasse?d*.6:d*.15)+'px)')}})
document.addEventListener('pointerup',e=>{if(tireFeuille===null)return;const d=e.clientY-tireFeuille;tireFeuille=null;poserFeuille(Math.abs(d)<8?!feuilleBasse:d>30?true:d<-30?false:feuilleBasse)})
document.addEventListener('pointercancel',()=>{if(tireFeuille!==null){tireFeuille=null;poserFeuille(feuilleBasse)}})
document.addEventListener('click',e=>{if(e.target.className==='poignee'&&e.detail===0)poserFeuille(!feuilleBasse)})
const fondCarte=(dessus='')=>'<div class="fondZone"><canvas id="fond" aria-hidden="true"></canvas>'+dessus+'<button id="recentrer" class="flottant" aria-label="Recentrer la carte" '+(vueCarte||etape||session().state==='on'?'':'hidden')+' onclick="recentrer()">'+I('gps')+'</button><a class="source" target="_blank" rel="noopener" href="https://openfreemap.org">OpenFreeMap © OpenMapTiles © OpenStreetMap</a></div>'
