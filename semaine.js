// Récap de la semaine et notes courtes. Le texte complet d'une note reste dans l'historique ; le récap n'en garde que l'essentiel.
const majuscule=t=>t?t[0].toUpperCase()+t.slice(1):t
const REPASSER=/(?:repass|reven|retourn)[a-zéè]*\s+((?:(?:demain|matin|midi|soir|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|ce|le|après|apres|dès|des|vers|à|a|\d[\d:h]*)(?:\s+|$))+)/i
// Version immédiate, sans réseau : elle ne reprend que des mots de la note.
function noteLocale(texte){
 const n=String(texte||'').replace(/\s+/g,' ').trim().replace(/[.\s]+$/,'')
 if(/^(?:c['’]est |tout est |tout )?(?:ok|okay|bon|nickel|parfait|ras|rien à signaler|fait|validé)$/i.test(n))return 'OK'
 if(n.length<=45)return majuscule(n)
 const l=[],ferme=/ferm[ée]/i.test(n)&&!/(?:pas|plus|jamais) ferm/i.test(n)
 if(ferme){const m=n.match(/ferm[ée]e?s?\s+((?:jusqu['’]|depuis|dès|à partir|à\s+\d|le\s|du\s)[^.,;·]{1,28}?)(?=[.,;·]|\s(?:et|donc|mais|parce|car|il|elle|on|je|j['’])\s|$)/i);l.push('Fermé'+(m?' '+m[1].trim():''))}
 const r=n.match(REPASSER);if(r)l.push('Repasser '+r[1].trim())
 else{const p=n.match(/pass[ée]*(?:age)?\s+(?:à|vers)\s+(\d{1,2}\s*[h:]\s*\d{0,2})/i);if(p)l.push('Passage à '+p[1].replace(/\s/g,''))}
 if(l.length)return l.join(' · ')
 const phrase=n.split(/[.;!?]\s/)[0]
 return majuscule(phrase.length<=60?phrase:phrase.slice(0,57).replace(/\s+\S*$/,'')+'…')
}
const noteCourte=t=>t?db.resumes?.[t]||noteLocale(t):''
const dernierStatut=p=>db.logs.filter(l=>l.id===p.id&&(l.result||l.text.includes('Statut ·'))).at(-1)
const memoDe=l=>l?.memo??l?.text.split(' — ').slice(1).join(' — ')??''
const notesDe=p=>[memoDe(dernierStatut(p)),...db.logs.filter(l=>l.id===p.id&&!l.result&&l.text.startsWith('Note · ')).map(l=>l.text.slice(7))].filter(Boolean)
// L'IA raccourcit les notes, elle ne décide de rien. Une heure, une date ou une fermeture absente de la note : version du téléphone gardée.
function noteValable(court,note){
 const chiffres=t=>t.match(/\d+/g)||[],permis=new Set(chiffres(note).map(Number))
 return !!court&&court.length<=70&&!/[\n<>]/.test(court)&&chiffres(court).every(x=>permis.has(+x))&&(!/ferm/i.test(court)||/ferm|clos/i.test(note))&&(!/repass|reven/i.test(court)||/repass|reven|retourn/i.test(note))
}
let resumeEssai=0,resumeAttente
function programmerResumes(delai=2500){clearTimeout(resumeAttente);resumeAttente=setTimeout(resumerNotes,delai)}
async function resumerNotes(){
 if(!serveurActif()||!navigator.onLine||Date.now()-resumeEssai<60000)return
 const vues=new Set(),l=[]
 for(const p of pts)for(const t of notesDe(p))if(t.length>20&&!db.resumes?.[t]&&!vues.has(t)&&l.length<40){vues.add(t);l.push({t,etat:p.status==='Fermé'?'closed':p.status==='Validé'?'done':'to do'})}
 if(!l.length)return
 if(enCours)return programmerResumes(6000) // Une décision de route passe avant.
 resumeEssai=Date.now()
 const r=await demander('note-summary',1,{event:'RESUME',version:0,notes:l.map((x,i)=>({n:i+1,status:x.etat,text:x.t.slice(0,400)}))}),items=r?.decision?.items
 if(!Array.isArray(items))return
 const faits=db.resumes??={};let gardes=0
 l.forEach((x,i)=>{const c=String(items.find(y=>y?.n===i+1)?.short||'').trim().replace(/[.\s]+$/,''),ok=noteValable(c,x.t);faits[x.t]=ok?majuscule(c):noteLocale(x.t);gardes+=ok})
 r.journal.resultat=gardes?'appliqué':'refusé';resumeEssai=0;save()
 const e=$('report');if(page===2&&!modal.open&&(!e||e!==document.activeElement&&e.textContent===recapAffiche))render()
}
window.addEventListener('online',()=>programmerResumes())
// « OK », « Fermé », « Passage à 14h05 »… : une ligne par point.
function etatCourt(p){
 const notes=notesDe(p).map(noteCourte).filter(t=>t!=='OK'),l=dernierStatut(p)
 if(p.status==='Validé')return [p.reste?.length?'fait en partie, reste : '+(p.supports?p.reste.join(', '):p.reste.join(', ').toLowerCase()):'OK',...notes].join(' · ')
 if(p.status==='À revoir')return ['Passé, à revoir',...notes].join(' · ')
 if(p.status!=='Fermé')return ['Non fait',...notes].join(' · ')
 if(/^\d\d:\d\d$/.test(l?.time||'')&&!notes.some(t=>/\d\s*[h:]/.test(t)))notes.push('passage à '+l.time.replace(':','h'))
 return (/^ferm/i.test(notes[0]||'')?notes:['Fermé',...notes]).join(' · ')
}
const semainePoints=()=>pts.filter(p=>p.day!==EXCLUS)
// Finie quand tout est traité, ou quand le shift du dernier jour est terminé.
const semaineFinie=()=>semainePoints().length>0&&(!semainePoints().some(p=>p.status==='À faire')||session(JOURS.at(-1)).state==='end')
function texteSemaine(){
 const l=semainePoints(),fini=semaineFinie(),de=s=>l.filter(p=>p.status===s),oui=de('Validé'),reste=de('À faire'),non=l.filter(p=>!['Validé','À faire'].includes(p.status)),n=(k,t)=>k+' '+t+(k>1?'s':'')
 if(oui.length+non.length===0)return ''
 const quandFait=new Map(l.map((p,i)=>[p.id,[dernierStatut(p)?.at||0,i]])),ordre=(a,b)=>{const x=quandFait.get(a.id),y=quandFait.get(b.id);return x[0]-y[0]||x[1]-y[1]}
 const ligne=p=>'• '+p.name+' · '+etatCourt(p),t=[SALUT+(fini?'voici mon récap de la semaine.':'voici mon récap de la semaine, en cours.'),'']
 t.push([n(oui.length,'point')+' validé'+(oui.length>1?'s':''),de('Fermé').length&&n(de('Fermé').length,'fermé'),reste.length&&reste.length+(fini?' non fait'+(reste.length>1?'s':''):' à faire')].filter(Boolean).join(', ')+', sur '+l.length+'.')
 const pas=[...non.sort(ordre),...(fini?reste:[])];if(pas.length)t.push('','Pas validés',...pas.map(ligne))
 for(const d of JOURS){const k=oui.filter(p=>p.day===d).sort(ordre);if(k.length)t.push('',days[d]+' · '+n(k.length,'validé'),...k.map(ligne))}
 return t.join('\n')
}
function ouvrirSemaine(){db.semaineVue=true;aEnvoyer='semaine';save();go(shiftDay,2)}
function voirRecapJour(d=day){aEnvoyer='recap';go(d,2)}
// Dernier point traité : le récap s'affiche seul, une fois, dès que l'écran est libre.
let guetSemaine
function guetterSemaine(delai=1500){
 clearTimeout(guetSemaine);if(db.semaineVue||!semaineFinie())return
 guetSemaine=setTimeout(()=>{
  if(db.semaineVue||!semaineFinie()||page!==0||document.hidden)return
  if(modal.open||$('toast').querySelector('button'))return guetterSemaine(1000)
  ouvrirSemaine()
 },delai)
}
// ---- Jeudi 31 : deux fermetures à 14h, communiquées par l'utilisateur ----
// Condroz Fit est nommé. Pour le Kineo, seul celui qui n'est pas validé peut convenir ; s'il y en a plusieurs, l'app demande.
const FERME_31='Fermé à 14h, pas d’info sur le site'
const kineos31=()=>{const l=pts.filter(p=>/^Kineo /.test(p.name)&&p.day!==EXCLUS);return l.some(p=>p.status==='Fermé'&&memoDe(dernierStatut(p)))?[]:l.filter(p=>p.status!=='Validé')}
function noterFerme31(p){
 const d=4,avant=p.status
 if(avant==='À faire'){if(p.day!==d){p.plannedDay=p.day;p.day=d}p.status='Fermé';delete p.avance;const s=session(d);if(s.ordre)s.ordre=s.ordre.filter(x=>x!==p.id)}
 log(p,'Statut · '+(avant==='À faire'?'À faire → ':'')+'Fermé — '+FERME_31,d);Object.assign(db.logs.at(-1),{result:'Fermé',memo:FERME_31,time:'14:00'})
}
function fermetures31(){
 const fait=t=>db.applied.includes(t);if(source!==liege||fait('ferme-31-kineo')||!session(4).begin||Date.now()<Date.parse('2026-12-31T14:00:00+01:00'))return
 const notes=[]
 if(!fait('ferme-31-condroz')){const p=point(213);if(p&&(p.status==='À faire'||p.status==='Fermé'&&!memoDe(dernierStatut(p)))){noterFerme31(p);notes.push(p)}db.applied.push('ferme-31-condroz')}
 const k=kineos31();if(k.length===1){noterFerme31(k[0]);notes.push(k[0])}
 if(k.length<2)db.applied.push('ferme-31-kineo')
 routeCache=null;save()
 if(notes.length)setTimeout(()=>toast(notes.map(p=>p.name).join(' et ')+' : fermé à 14h, noté'),1200)
 return notes.length>0
}
function questionKineo(){
 if(!db.applied.includes('ferme-31-condroz')||db.applied.includes('ferme-31-kineo'))return ''
 return '<section class="bloc question"><p>Quel Kineo était fermé à 14h ?</p><div class="puces">'+kineos31().map(p=>'<button onclick="choisirKineo('+p.id+')">'+esc(p.name.replace('Kineo ',''))+'</button>').join('')+'<button onclick="choisirKineo(0)">Aucun</button></div></section>'
}
function choisirKineo(id){if(id)noterFerme31(point(id));db.applied.push('ferme-31-kineo');routeCache=null;save();render();toast(id?point(id).name+' : fermé à 14h, noté':'Rien changé')}
