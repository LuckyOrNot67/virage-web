const days=['Lundi 28','Mardi 29','Mercredi 30','Exclus']
const source=JSON.parse(localStorage.getItem('virage-import')||'{}'),seed=source.points||[],parks=source.parks||{}
async function loadTrip(file){
 if(!file)return
 try{
 const v=JSON.parse(await file.text()),ids=new Set()
 if(!v.points?.length||!Array.isArray(v.points))throw Error()
 for(const q of v.points){
 if(!Number.isSafeInteger(q.id)||ids.has(q.id)||![0,1,2,3].includes(q.day)||!q.name||!q.addr||!/^([0-2]\d:[0-5]\d)?$/.test(q.time)||!/^[a-zA-Z0-9]*$/.test(q.park||'')||!/^\+?\d*$/.test(q.tel||'')||Object.values(q).some(x=>/[<>"\\]/.test(String(x))))throw Error()
 ids.add(q.id)
 }
 if(Object.values(v.parks||{}).some(s=>/[<>"\\]/.test(String(s))))throw Error()
 localStorage.setItem('virage-import',JSON.stringify(v))
 localStorage.removeItem(key)
 location.reload()
 }catch{alert('Import impossible. Vérifie le fichier de tournée Virage et le stockage local.')}
}
