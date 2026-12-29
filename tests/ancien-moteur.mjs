// L'ancien moteur, repris tel quel de la version en ligne avant refonte, pour comparaison.
import vm from 'vm'
import { execFileSync } from 'child_process'
import path from 'path'
import { fileURLToPath } from 'url'
const racine = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const lire = f => execFileSync('git', ['show', '54f7ef8:' + f], { cwd: racine, encoding: 'utf8' })
export function charger() {
  const ctx = vm.createContext({ localStorage: { getItem: () => null, setItem() {} }, navigator: {}, document: { addEventListener() {} }, window: { addEventListener() {} }, console, Date, Math, JSON, setTimeout, clearTimeout })
  vm.runInContext(lire('data.js') + `
    let db={places:{},sessions:{}},pts=[],day=1,shiftDay=1,page=0,watch=null,HEURE='09:00',SESSION={state:'on'}
    const mins=t=>Number(t.slice(0,2))*60+Number(t.slice(3)),clock=()=>HEURE,hm=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
    const session=()=>SESSION,point=id=>pts.find(p=>p.id===id),list=()=>pts.filter(p=>p.day===day).sort((a,b)=>a.time.localeCompare(b.time))
    const deferred=p=>p.status==='À faire'&&p.fixed===true&&mins(p.time)>mins(clock()),available=p=>p.status==='À faire'&&!p.noSlot&&!deferred(p)
    const liveDay=()=>true,locating=()=>false\n` + lire('routing.js') + `
    fresh=()=>POS
    var POS=null
    function ancien(o){pts=o.points;day=shiftDay=o.jour;HEURE=o.heure;SESSION={state:'on',pin:o.pin,anchor:o.ancre};POS=o.xy;routeCache=null;return plan().result.map(c=>c.p.id)}`, ctx)
  return { ancien: o => ctx.ancien(o), donnees: vm.runInContext('({liege,zones})', ctx) }
}
