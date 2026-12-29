// Carte dessinée sur le téléphone à partir de carte.js : ni réseau, ni compte, ni envoi de position.
// Le tracé suit les rues pour donner l'idée du chemin. Le vrai guidage reste celui de Waze.
const FOND={}
const KX=Math.cos(50.63*Math.PI/180),COULEURS={sol:'#f3f5f8',vert:'#dff0dc',eau:'#aed6f4',rue:'#ffffff',bord:'#dce1ea',trait:'#1f4fef',texte:'#6b7893'}
const surCarte=xy=>[(xy[1]-CARTE.o[0])*1e5*KX,(CARTE.o[1]-xy[0])*1e5]
function decoder(t){
 const A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',l=[];let x=0,y=0,i=0
 const lire=()=>{let v=0,m=1,b;do{b=A.indexOf(t[i++]);v+=(b%32)*m;m*=32}while(b>=32);return v%2?-(v+1)/2:v/2}
 while(i<t.length){x+=lire();y+=lire();l.push([x,y])}
 return l
}
function preparerFond(){
 if(FOND.rues)return
 const trace=(c,l,ferme)=>{l.forEach((p,i)=>i?c.lineTo(p[0]*KX,p[1]):c.moveTo(p[0]*KX,p[1]));if(ferme)c.closePath()}
 const surface=t=>{const c=new Path2D();for(const f of t.split('|'))for(const a of f.split(' '))trace(c,decoder(a),true);return c}
 FOND.vert=surface(CARTE.vert);FOND.eau=surface(CARTE.eau)
 // Réseau des rues : les carrefours partagés relient les morceaux entre eux.
 const index=new Map(),noeuds=[],liens=[]
 const noeud=p=>{const k=p[0]*100000+p[1];let i=index.get(k);if(i===undefined){i=noeuds.length;index.set(k,i);noeuds.push([p[0]*KX,p[1]]);liens.push([])}return i}
 FOND.rues=CARTE.rues.map((t,n)=>{const c=new Path2D();for(const m of t.split(' ')){const l=decoder(m);trace(c,l);let a=noeud(l[0]);for(const p of l.slice(1)){const b=noeud(p),d=Math.hypot(noeuds[a][0]-noeuds[b][0],noeuds[a][1]-noeuds[b][1]);liens[a].push([b,d,n]);liens[b].push([a,d,n]);a=b}}return c})
 // Seul le plus grand morceau relié sert aux tracés : pas de cul-de-sac isolé.
 const groupe=new Int32Array(noeuds.length);let g=0,mieux=0,taille=0
 noeuds.forEach((_,i)=>{if(groupe[i])return;g++;let n=0;const pile=[i];groupe[i]=g;while(pile.length){const a=pile.pop();n++;for(const [b] of liens[a])if(!groupe[b]){groupe[b]=g;pile.push(b)}}if(n>taille){taille=n;mieux=g}})
 FOND.noeuds=noeuds;FOND.liens=liens;FOND.utile=noeuds.map((_,i)=>i).filter(i=>groupe[i]===mieux)
}
const VITESSES=[2.6,1.6,1.3,.8],cheminsConnus=new Map()
// Plus court chemin par les rues, entre deux positions [latitude, longitude].
function chemin(de,vers,pied){
 const cle=[...de,...vers].map(v=>v.toFixed(4)).join()+!!pied;if(cheminsConnus.has(cle))return cheminsConnus.get(cle)
 const a=surCarte(de),b=surCarte(vers),N=FOND.noeuds
 const proche=p=>{let m=-1,d=1e9;for(const i of FOND.utile){const e=Math.hypot(N[i][0]-p[0],N[i][1]-p[1]);if(e<d){d=e;m=i}}return m}
 const i=proche(a),j=proche(b),cout=new Map([[i,0]]),avant=new Map(),vus=new Set(),tas=[[0,i]],V=pied?1:VITESSES[0]
 const pousser=x=>{let k=tas.push(x)-1;while(k){const h=k-1>>1;if(tas[h][0]<=x[0])break;tas[k]=tas[h];k=h}tas[k]=x}
 const tirer=()=>{const r=tas[0],x=tas.pop();if(tas.length){let k=0;for(;;){let f=2*k+1;if(f>=tas.length)break;if(f+1<tas.length&&tas[f+1][0]<tas[f][0])f++;if(tas[f][0]>=x[0])break;tas[k]=tas[f];k=f}tas[k]=x}return r}
 while(tas.length){
  const n=tirer()[1];if(n===j)break
  if(vus.has(n))continue;vus.add(n)
  for(const [m,d,c] of FOND.liens[n]){if(pied&&!c)continue;const t=cout.get(n)+d/(pied?1:VITESSES[c]);if(t<(cout.get(m)??1e12)){cout.set(m,t);avant.set(m,n);pousser([t+Math.hypot(N[m][0]-N[j][0],N[m][1]-N[j][1])/V,m])}}
 }
 let l=[b];if(cout.has(j))for(let n=j;n!==undefined;n=avant.get(n))l.push(N[n]);l.push(a);l=l.reverse()
 if(cheminsConnus.size>60)cheminsConnus.clear()
 cheminsConnus.set(cle,l);return l
}
// Étapes à montrer : d'où je suis jusqu'aux « n » prochains arrêts, voiture comprise.
function etapesCarte(n){
 const r=plan(),l=(r?.result||[]).slice(0,n),traits=[],arrets=[];let ici=r?.S.xy||positionConnue(session())
 const moi=ici,voiture=r?.S.voiture
 l.forEach((c,i)=>{
  if(!c.loc)return
  if(ici&&i===0&&voiture&&!c.walk&&c.retour>1){traits.push([ici,voiture,true],[voiture,c.loc,false])}
  else if(ici)traits.push([ici,c.loc,!!c.walk])
  ici=c.loc;arrets.push({xy:c.loc,n:i+1,id:c.p.id})
 })
 return {moi,traits,arrets}
}
let vueCarte=null
function peindreCarte(){
 const c=document.getElementById('fond');if(!c||typeof CARTE==='undefined')return
 const w=c.clientWidth,h=c.clientHeight,k=Math.min(devicePixelRatio||1,3);if(!w||!h)return
 preparerFond()
 const tout=page===1,E=etapesCarte(tout?5:1)
 const traits=E.traits.map(([a,b,pied])=>({l:chemin(a,b,pied),pied})),reperes=[...traits.flatMap(t=>t.l),...E.arrets.map(a=>surCarte(a.xy)),...(E.moi?[surCarte(E.moi)]:[])]
 if(!reperes.length)reperes.push(surCarte([50.6405,5.5718]))
 const xs=reperes.map(p=>p[0]),ys=reperes.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys)
 const haut=Math.min(74,h*.3),bas=Math.min(48,h*.2),cote=Math.min(52,w*.14)
 let z=Math.min((w-2*cote)/Math.max(x1-x0,1),(h-haut-bas)/Math.max(y1-y0,1),.42),cx=(x0+x1)/2,cy=(y0+y1)/2-(haut-bas)/2/z
 if(tout&&vueCarte){z*=vueCarte.z;cx+=vueCarte.x;cy+=vueCarte.y}
 c.echelle=z
 const pw=Math.round(w*k),ph=Math.round(h*k);if(c.width!==pw)c.width=pw;if(c.height!==ph)c.height=ph
 const g=c.getContext('2d'),X=p=>(p[0]-cx)*z+w/2,Y=p=>(p[1]-cy)*z+h/2
 g.setTransform(k,0,0,k,0,0);g.fillStyle=COULEURS.sol;g.fillRect(0,0,w,h)
 g.setTransform(k*z,0,0,k*z,k*(w/2-cx*z),k*(h/2-cy*z));g.lineCap=g.lineJoin='round'
 g.fillStyle=COULEURS.vert;g.fill(FOND.vert,'evenodd');g.fillStyle=COULEURS.eau;g.fill(FOND.eau,'evenodd')
 const L=[[16,3.6],[13,2.8],[10,1.9],[6,.7]].map(([m,min])=>Math.max(min,Math.min(m*z,m*.75)))
 for(const passe of [1,0])for(const n of [3,2,1,0]){if(n===3&&(passe||z<.05))continue;g.strokeStyle=passe?COULEURS.bord:COULEURS.rue;g.lineWidth=(L[n]+(passe?1.6:0))/z;g.stroke(FOND.rues[n])}
 g.setTransform(k,0,0,k,0,0)
 const occupe=[...E.arrets.map(a=>surCarte(a.xy)),...(E.moi?[surCarte(E.moi)]:[])].map(p=>[X(p)-22,Y(p)-34,44,48]);occupe.push([0,0,96,58],[w-66,0,66,66])
 for(const t of traits)t.l.forEach((p,i)=>{const q=t.l[i+1]||p,n=Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])*z/16)||1;for(let j=0;j<n;j++)occupe.push([X(p)+(X(q)-X(p))*j/n-7,Y(p)+(Y(q)-Y(p))*j/n-7,14,14])})
 g.textAlign='center';g.textBaseline='middle'
 for(const [x,y,rang,nom] of [...CARTE.lieux].sort((a,b)=>a[2]-b[2])){
  if(rang===2&&z<.07)continue
  const px=X([x*KX]),py=Y([0,y]);g.font=(rang?'500 12px':'600 14px')+' -apple-system,system-ui,sans-serif';const t=g.measureText(nom).width+10,b=[px-t/2,py-10,t,20]
  if(b[0]<4||b[0]+t>w-4||b[1]<4||b[1]>h-44||occupe.some(o=>o[0]<b[0]+b[2]&&b[0]<o[0]+o[2]&&o[1]<b[1]+b[3]&&b[1]<o[1]+o[3]))continue
  occupe.push(b);g.lineWidth=3.5;g.strokeStyle='#ffffffd9';g.strokeText(nom,px,py);g.fillStyle=COULEURS.texte;g.fillText(nom,px,py)
 }
 for(const passe of [1,0])traits.forEach((t,i)=>{
  g.beginPath();t.l.forEach((p,j)=>j?g.lineTo(X(p),Y(p)):g.moveTo(X(p),Y(p)))
  g.setLineDash(t.pied?[.1,8.5]:[]);g.strokeStyle=passe?'#ffffff':COULEURS.trait;g.lineWidth=(t.pied?5:4.5)+(passe?4:0);g.globalAlpha=tout&&i>(traits.length>E.arrets.length?1:0)?.55:1;if(passe)g.globalAlpha=1;g.stroke()
 })
 g.globalAlpha=1;g.setLineDash([])
 const rond=(x,y,r,f,b,e)=>{g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=f;g.fill();if(b){g.lineWidth=e;g.strokeStyle=b;g.stroke()}}
 for(const a of [...E.arrets].reverse()){
  const p=surCarte(a.xy),x=X(p),y=Y(p)
  if(tout){rond(x,y,12,a.n===1?COULEURS.trait:'#fff',a.n===1?'#fff':COULEURS.trait,2);g.fillStyle=a.n===1?'#fff':COULEURS.trait;g.font='600 13px -apple-system,system-ui,sans-serif';g.fillText(a.n,x,y+.5)}
  else{g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x-4,y-9,x-12,y-13,x-12,y-22);g.arc(x,y-22,12,Math.PI,0);g.bezierCurveTo(x+12,y-13,x+4,y-9,x,y);g.fillStyle=COULEURS.trait;g.fill();g.lineWidth=2;g.strokeStyle='#fff';g.stroke();rond(x,y-22,4.2,'#fff')}
 }
 if(E.moi){const p=surCarte(E.moi);rond(X(p),Y(p),17,'#1f4fef24');rond(X(p),Y(p),7.5,COULEURS.trait,'#fff',2.6)}
}
// Trajets : déplacer d'un doigt, zoomer à deux doigts, recentrer d'un toucher sur le bouton.
const doigts=new Map()
function bougerCarte(e){
 if(page!==1||e.target.id!=='fond')return
 if(e.type==='pointerdown'){doigts.set(e.pointerId,[e.clientX,e.clientY]);e.target.setPointerCapture?.(e.pointerId);return}
 if(e.type!=='pointermove'){doigts.delete(e.pointerId);return}
 const a=doigts.get(e.pointerId);if(!a)return
 const v=vueCarte??={x:0,y:0,z:1},autre=[...doigts].find(([i])=>i!==e.pointerId)?.[1],n=doigts.size
 if(autre){const d=p=>Math.hypot(p[0]-autre[0],p[1]-autre[1]);v.z=Math.min(12,Math.max(.4,v.z*d([e.clientX,e.clientY])/Math.max(d(a),1)))}
 v.x-=(e.clientX-a[0])/n/e.target.echelle;v.y-=(e.clientY-a[1])/n/e.target.echelle
 doigts.set(e.pointerId,[e.clientX,e.clientY]);if($('recentrer'))$('recentrer').hidden=false
 cancelAnimationFrame(bougerCarte.image);bougerCarte.image=requestAnimationFrame(peindreCarte)
}
for(const t of ['pointerdown','pointermove','pointerup','pointercancel'])document.addEventListener(t,bougerCarte)
function recentrer(){vueCarte=null;$('recentrer').hidden=true;peindreCarte()}
const fondCarte=(dessus='')=>'<div class="fondZone"><canvas id="fond" aria-hidden="true"></canvas>'+dessus+'<a class="source" target="_blank" rel="noopener" href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a></div>'
