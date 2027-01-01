// Temps de trajet réels à pied et en voiture entre tous les lieux de la tournée, calculés sur OpenStreetMap (OSRM, FOSSGIS).
// node outils/trajets.mjs → écrit trajets.js, embarqué dans l'app donc disponible sans réseau.
// N'envoie que les coordonnées des établissements, jamais une position personnelle. Deux requêtes, une par seconde au plus.
import fs from 'fs'
const l = Object.values(JSON.parse(fs.readFileSync(new URL('./adresses.json', import.meta.url)))).filter(v => v.xy)
const vus = new Map(l.map(v => [v.addr, v.xy])), noms = [...vus.keys()], xy = [...vus.values()]
const table = async (profil, mode, annotations) => {
  const u = `https://routing.openstreetmap.de/routed-${profil}/table/v1/${mode}/${xy.map(([a, b]) => b + ',' + a).join(';')}?annotations=${annotations}`
  const r = await (await fetch(u, { headers: { 'user-agent': 'tournee-perso/1.0' } })).json()
  if (r.code !== 'Ok') throw Error(r.code + ' ' + r.message)
  await new Promise(f => setTimeout(f, 1200)); return r
}
const pied = await table('foot', 'foot', 'duration'), auto = await table('car', 'driving', 'duration,distance')
const plat = (m, f) => m.map(r => r.map(v => v === null ? -1 : Math.round(v / f)))
const t = { source: 'OpenStreetMap, OSRM (FOSSGIS)', date: new Date().toISOString().slice(0, 10), noeuds: Object.fromEntries(noms.map((n, i) => [n, xy[i]])), pied: plat(pied.durations, 6), auto: plat(auto.durations, 6), km: plat(auto.distances, 100) }
fs.writeFileSync(new URL('../trajets.js', import.meta.url), `// Généré par outils/trajets.mjs : ne pas modifier à la main.\n// pied et auto : dixièmes de minute ; km : centaines de mètres. Sans trafic.\nconst TRAJETS=${JSON.stringify(t)}\nif(typeof module!=='undefined')module.exports=TRAJETS\n`)
const loin = Math.max(...pied.sources.map(s => s.distance)), loinA = auto.sources.map((s, i) => [noms[i], Math.round(s.distance)]).filter(x => x[1] > 80)
console.log(noms.length, 'lieux ; écart maximal au réseau piéton', Math.round(loin), 'm ; loin d’une route', loinA.join(' | '))
