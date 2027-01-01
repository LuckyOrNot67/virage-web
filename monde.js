// Carte du monde entier : tuiles gratuites d'OpenFreeMap (données OpenStreetMap), dessinées aux couleurs de l'app par MapLibre (licence BSD).
// Sans réseau, ou tant qu'elle n'est pas prête, la carte embarquée (carte.js) reste affichée. Seules les zones regardées sont demandées.
const MONDE={map:null,visible:false,boite:null,essai:0}
const SOURCE_MONDE='https://tiles.openfreemap.org/'
function styleMonde(C,sombre){
 const src=(id,type,couche,filtre,paint,plus={})=>({id,type,source:'monde','source-layer':couche,...(filtre?{filter:filtre}:{}),paint,...plus})
 const est=(...v)=>['match',['get','class'],v,true,false],surface=['match',['geometry-type'],['Polygon','MultiPolygon'],true,false],ligne=['match',['geometry-type'],['LineString','MultiLineString'],true,false]
 const larg=(...p)=>['interpolate',['exponential',1.5],['zoom'],...p],nom=['coalesce',['get','name:fr'],['get','name']]
 // Classe, zoom d'apparition, largeurs selon le zoom.
 const axe=sombre?'#5a6a86':'#fdfefe',grand=sombre?'#6b7ea0':'#c3d2ea'
 const routes=[['chemin',['path','pedestrian','track'],14.5,[14,.6,18,5],C.rue],['service',['service'],14.5,[14,.8,18,9],C.rue],['petite',['minor','busway','raceway'],12,[12,.7,14,2.4,18,20],C.rue],['tertiaire',['tertiary'],10,[10,.7,14,4.2,18,26],C.rue],['secondaire',['secondary'],8.5,[8,.6,14,5.4,18,30],axe],['principale',['primary'],7,[7,.7,14,6.4,18,34],axe],['express',['trunk'],5.5,[5,.6,10,2,14,7,18,38],grand],['autoroute',['motorway'],4.5,[5,.8,10,2.6,14,8,18,42],grand]]
 const texte=(id,couche,filtre,layout,taille,plus={})=>src(id,'symbol',couche,filtre,{'text-color':plus.couleur||C.texte,'text-halo-color':C.contour,'text-halo-width':1.5},{...(plus.min?{minzoom:plus.min}:{}),...(plus.max?{maxzoom:plus.max}:{}),layout:{'text-field':nom,'text-font':[plus.gras?'Noto Sans Bold':'Noto Sans Regular'],'text-size':taille,'text-max-width':8,...layout}})
 return {version:8,light:{anchor:'map',intensity:.22,position:[1.3,210,35]},glyphs:SOURCE_MONDE+'fonts/{fontstack}/{range}.pbf',sources:{monde:MONDE.source},layers:[
  {id:'sol',type:'background',paint:{'background-color':C.sol}},
  src('habite','fill','landuse',est('residential','commercial','industrial','retail'),{'fill-color':C.bati,'fill-opacity':.55}),
  src('bois','fill','landcover',est('wood','grass'),{'fill-color':C.vert,'fill-opacity':['match',['get','class'],'wood',.85,.6]}),
  src('parc','fill','park',surface,{'fill-color':C.vert,'fill-opacity':.45}),
  src('cimetiere','fill','landuse',est('cemetery','pitch','stadium'),{'fill-color':C.vert,'fill-opacity':.7}),
  src('ruisseau','line','waterway',null,{'line-color':C.eau,'line-width':larg(9,.6,14,2,18,10)}),
  src('eau','fill','water',['!=',['get','brunnel'],'tunnel'],{'fill-color':C.eau}),
  src('rive','line','water',['!=',['get','brunnel'],'tunnel'],{'line-color':C.rive,'line-width':.8},{minzoom:11}),
  src('piste','line','aeroway',ligne,{'line-color':C.rue,'line-width':larg(10,1,16,40)}),
  src('rail','line','transportation',est('rail','transit'),{'line-color':C.rail,'line-width':larg(9,.5,16,2.2)},{minzoom:9}),
  ...routes.filter(r=>r[0]!=='chemin').map(([id,l,min,w])=>src(id+'Bord','line','transportation',['all',ligne,est(...l)],{'line-color':C.bord,'line-width':larg(...w.map((v,i)=>i%2?v+1.8:v)),'line-opacity':['interpolate',['linear'],['zoom'],min,0,min+1.5,1]},{minzoom:min,layout:{'line-cap':'round','line-join':'round'}})),
  ...routes.map(([id,l,min,w,c])=>src(id,'line','transportation',['all',ligne,est(...l)],{'line-color':c,'line-width':larg(...w),...(id==='chemin'?{'line-opacity':.7}:{})},{minzoom:min,layout:{'line-cap':'round','line-join':'round'}})),
  src('batiment','fill','building',null,{'fill-color':C.toit,'fill-opacity':.6},{minzoom:13,maxzoom:16}),
  src('relief','fill-extrusion','building',['!',['has','hide_3d']],{'fill-extrusion-color':C.toit,'fill-extrusion-height':['coalesce',['get','render_height'],6],'fill-extrusion-base':['coalesce',['get','render_min_height'],0],'fill-extrusion-opacity':.9},{minzoom:16}),
  src('frontiere','line','boundary',['all',['<=',['get','admin_level'],4],['!=',['get','maritime'],1]],{'line-color':C.fait,'line-width':['match',['get','admin_level'],2,1.4,.7],'line-dasharray':[3,2],'line-opacity':.7}),
  texte('nomEau','water_name',null,{'text-max-width':6},12,{couleur:C.rive}),
  texte('nomFleuve','waterway',['has','name'],{'symbol-placement':'line'},12,{couleur:C.rive,min:12}),
  texte('nomRue','transportation_name',est('minor','service','tertiary','pedestrian','path'),{'symbol-placement':'line','symbol-spacing':320},['interpolate',['linear'],['zoom'],14,11,18,14],{min:14.5}),
  texte('nomAxe','transportation_name',est('primary','secondary','trunk'),{'symbol-placement':'line','symbol-spacing':360},['interpolate',['linear'],['zoom'],12,11,18,15],{min:12.5}),
  texte('numero','transportation_name',['all',est('motorway','trunk'),['has','ref']],{'symbol-placement':'line','symbol-spacing':420,'text-field':['get','ref'],'text-rotation-alignment':'viewport'},11,{min:8,gras:true}),
  texte('lieu','poi',['all',['has','name'],['<=',['get','rank'],['step',['zoom'],3,16,12,17,60]]],{'text-padding':12},11.5,{min:15,couleur:C.fait}),
  texte('quartier','place',est('suburb','neighbourhood','quarter','hamlet'),{},12,{min:12.5}),
  texte('village','place',est('village'),{},13,{min:10}),
  texte('commune','place',est('town'),{},['interpolate',['linear'],['zoom'],8,12,14,16],{min:7.5}),
  texte('ville','place',est('city'),{},['interpolate',['linear'],['zoom'],4,11,12,19],{min:3.5,gras:true}),
  texte('pays','place',est('country'),{},['interpolate',['linear'],['zoom'],2,11,6,18],{max:7,gras:true})
 ]}
}
// Le moteur de carte n'est chargé qu'une fois le réseau confirmé : le démarrage de l'app reste immédiat.
async function ouvrirMonde(){
 if(MONDE.map||MONDE.cours||Date.now()-MONDE.essai<15000)return
 MONDE.cours=true;MONDE.essai=Date.now()
 try{
  const r=await fetch(SOURCE_MONDE+'planet',{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error(r.status)
  const {tiles,maxzoom,minzoom}=await r.json();MONDE.source={type:'vector',tiles,minzoom:minzoom||0,maxzoom:maxzoom||14}
  if(typeof maplibregl==='undefined')await new Promise((ok,ko)=>{const s=document.createElement('script');s.src=$('moteurCarte').getAttribute('href');s.onload=ok;s.onerror=ko;document.head.append(s)})
  MONDE.pret=true;cheminsConnus.clear()
 }catch{}
 MONDE.cours=false;if(MONDE.pret)peindreCarte()
}
// Place la carte du monde exactement sous le trajet dessiné par l'app. Renvoie vrai si elle est affichée.
function poserMonde(c,w,h,lon,lat,zoom){
 if(!MONDE.pret){ouvrirMonde();return}
 const sombre=COULEURS===THEMES.sombre
 if(!MONDE.boite){MONDE.boite=document.createElement('div');MONDE.boite.className='monde'}
 if(MONDE.boite.nextSibling!==c){c.before(MONDE.boite);MONDE.cle=''}
 if(!MONDE.map){
  try{
   MONDE.sombre=sombre
   const m=MONDE.map=new maplibregl.Map({container:MONDE.boite,style:styleMonde(COULEURS,sombre),center:[lon,lat],zoom,interactive:false,attributionControl:false,trackResize:false,renderWorldCopies:false,fadeDuration:120,maxZoom:20,pixelRatio:Math.min(devicePixelRatio||1,2),transformRequest:url=>({url,referrerPolicy:'no-referrer'})})
   m.once('load',()=>{MONDE.visible=true;peindreCarte()})
   m.on('error',()=>{if(!navigator.onLine&&MONDE.visible){MONDE.visible=false;peindreCarte()}})
   m.on('webglcontextlost',()=>{MONDE.visible=false;peindreCarte()});m.on('webglcontextrestored',()=>{MONDE.visible=true;peindreCarte()})
  }catch{MONDE.pret=false;MONDE.map=null;MONDE.essai=Infinity;return}
 }
 const m=MONDE.map,cle=[lon,lat,zoom].join(),taille=w+'x'+h
 if(MONDE.sombre!==sombre){MONDE.sombre=sombre;m.setStyle(styleMonde(COULEURS,sombre))}
 if(MONDE.taille!==taille){MONDE.taille=taille;MONDE.cle='';m.resize()}
 if(MONDE.cle!==cle){MONDE.cle=cle;m.jumpTo({center:[lon,lat],zoom});if(MONDE.visible)m.redraw()}
}
addEventListener('online',()=>{cheminsConnus.clear();MONDE.essai=0;if(MONDE.map){MONDE.visible=MONDE.map.isStyleLoaded();MONDE.map.refreshTiles('monde')}peindreCarte()})
