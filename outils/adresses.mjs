// Coordonnées officielles des adresses de la tournée (registre public ICAR, Wallonie).
// node outils/adresses.mjs → écrit outils/adresses.json. À vérifier avant de lancer outils/trajets.mjs.
import fs from 'fs'
import { charger } from '../tests/ancien-moteur.mjs'
const { donnees: { liege, zones } } = charger()
const net = x => x.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '')
const km = (a, b) => a && b ? Math.hypot((a[0] - b[0]) * 111.2, (a[1] - b[1]) * 70.6) : null
const icar = async where => {
  const q = new URLSearchParams({ where, outFields: 'RUE_NM,ADR_NUMERO,CODE_POSTAL', returnGeometry: 'true', outSR: '4326', f: 'json', resultRecordCount: '400' })
  const r = await (await fetch('https://geoservices.wallonie.be/arcgis/rest/services/DONNEES_BASE/ICAR_ADR_PT/MapServer/1/query?' + q)).json()
  return (r.features || []).map(f => ({ rue: f.attributes.RUE_NM, num: f.attributes.ADR_NUMERO, xy: [+f.geometry.y.toFixed(6), +f.geometry.x.toFixed(6)] }))
}
const res = {}
const chercher = async (cle, addr, zone) => {
  const [voie, zip] = addr.split(', '), m = voie.match(/^(.*?)\s+(\d+)\s*([A-Za-z])?\b/)
  if (!m) return res[cle] = { addr, pb: 'pas de numéro' }
  const mots = m[1].split(/[ ’'-]/).sort((a, b) => b.length - a.length)[0], n = m[2], suff = (m[3] || '').toUpperCase()
  const l = (await icar(`CODE_POSTAL='${zip.slice(0, 4)}' AND UPPER(RUE_NM) LIKE '%${mots.toUpperCase()}%'`)).filter(f => net(f.rue) === net(m[1]))
  const exact = l.find(f => f.num.toUpperCase() === n + suff) || l.find(f => f.num === n) || l.find(f => f.num.match(/^\d+/)?.[0] === n)
  const pres = l.sort((a, b) => Math.abs(parseInt(a.num) - n) - Math.abs(parseInt(b.num) - n))[0]
  const f = exact || pres
  res[cle] = f ? { addr, xy: f.xy, trouve: f.rue + ' ' + f.num, exact: !!exact, ecartKm: km(f.xy, zone) && +km(f.xy, zone).toFixed(2) } : { addr, pb: 'rue absente du registre' }
}
await Promise.all([...liege.points.filter(p => p.day !== 3).map(p => chercher(p.id, p.addr, zones[p.id])), ...Object.entries(liege.parks).map(([k, a]) => chercher('P' + k, a.replace(', Liège', ', 4000 Liège'), null))])
// Vérifiés à la main (ICAR sous une autre orthographe, sinon OpenStreetMap). approx = numéro exact introuvable.
Object.assign(res, {
  5: { addr: 'Allée des Sports 4, 4031 Angleur', xy: [50.5778, 5.5689], trouve: 'entre les n° 2 et 6 du registre', approx: true },
  6: { addr: 'Allée des Sports 6, 4031 Angleur', xy: [50.57791, 5.56735], trouve: 'Allée des Sports 6' },
  22: { addr: 'Rue Saint-Paul 39, 4000 Liège', xy: [50.63969, 5.57335], trouve: 'Rue Saint-Paul 39' },
  23: { addr: 'Rue des Sœurs-de-Hasque 12, 4000 Liège', xy: [50.64036, 5.57295], trouve: 'Rue Soeurs-de-Hasque, à côté du 14', approx: true },
  36: { addr: 'Rue Georges Clemenceau 15, 4000 Liège', xy: [50.643, 5.569], trouve: 'repère de quartier', approx: true },
  53: { addr: 'Rue Champ de Tignée 14, 4671 Housse', xy: [50.66187, 5.69306], trouve: 'Champs de Tignée 14' },
  PB: { addr: 'P:B', xy: [50.6457, 5.5796], trouve: 'Quai de la Batte, secteur', approx: true },
  PS: { addr: 'P:S', xy: [50.64094, 5.56799], trouve: 'Boulevard de la Sauvenière, secteur', approx: true },
  PC: { addr: 'P:C', xy: [50.63992, 5.57439], trouve: 'Rue des Carmes, secteur', approx: true },
  PP: { addr: 'P:P', xy: [50.63969, 5.57079], trouve: 'Place Saint-Paul, secteur', approx: true },
  PU: { addr: 'P:U', xy: [50.57739, 5.56961], trouve: 'Parking P63', approx: true },
  201: { addr: 'Allée Verte 101, 4600 Visé', xy: [50.733656, 5.678604], trouve: 'relevé le 30 décembre 2026 (ICAR ou OpenStreetMap)' },
  203: { addr: 'Visé Voie 204, 4041 Vottem', xy: [50.66951, 5.57489], trouve: 'relevé le 30 décembre 2026 (ICAR ou OpenStreetMap)' },
  204: { addr: 'Rue d’Abhooz 31, 4040 Herstal', xy: [50.692695, 5.620518], trouve: 'relevé le 30 décembre 2026 (ICAR ou OpenStreetMap)' },
  210: { addr: 'Chaussée de Tongres 292, 4000 Liège', xy: [50.669736, 5.550568], trouve: 'relevé le 30 décembre 2026 (ICAR ou OpenStreetMap)' },
  213: { addr: 'Route du Condroz 105/1, 4120 Neupré', xy: [50.542172, 5.480854], trouve: 'relevé le 30 décembre 2026 (ICAR ou OpenStreetMap)' },
  214: { addr: 'Rue du Vieux-Frêne 9, 4031 Angleur', xy: [50.567263, 5.552618], trouve: 'relevé le 30 décembre 2026 (ICAR ou OpenStreetMap)' },
  217: { addr: 'Rue de Sauheid 10, 4032 Chênée', xy: [50.605642, 5.614115], trouve: 'relevé le 30 décembre 2026 (ICAR ou OpenStreetMap)' },
  220: { addr: 'Avenue de Péville 176, 4030 Grivegnée', xy: [50.628165, 5.596959], trouve: 'relevé le 30 décembre 2026 (ICAR ou OpenStreetMap)' },
  221: { addr: 'Voie de Liège 150, 4053 Embourg', xy: [50.589264, 5.616807], trouve: 'relevé le 30 décembre 2026 (ICAR ou OpenStreetMap)' },
  223: { addr: 'Avenue Albert Ier 89, 4030 Grivegnée', xy: [50.622739, 5.596655], trouve: 'relevé le 30 décembre 2026 (ICAR ou OpenStreetMap)' },
  224: { addr: 'Rue de Spa 1, 4020 Liège', xy: [50.623276, 5.588745], trouve: 'relevé le 30 décembre 2026 (ICAR ou OpenStreetMap)' },
  225: { addr: 'Avenue Albert Ier 111, 4030 Grivegnée', xy: [50.623452, 5.595525], trouve: 'relevé le 30 décembre 2026 (ICAR ou OpenStreetMap)' },
  226: { addr: 'Rue de la Scierie 16, 4000 Liège', xy: [50.608465, 5.553159], trouve: 'relevé le 30 décembre 2026 (ICAR ou OpenStreetMap)' },
  230: { addr: 'Esplanade de l’Europe 2, 4020 Liège', xy: [50.631231, 5.574649], trouve: 'relevé le 30 décembre 2026 (ICAR ou OpenStreetMap)' },
  234: { addr: 'Rue des Bayards 35, 4000 Liège', xy: [50.652024, 5.601055], trouve: 'relevé le 30 décembre 2026 (ICAR ou OpenStreetMap)' },
  236: { addr: 'Rue du Crucifix 61, 4040 Herstal', xy: [50.675788, 5.639092], trouve: 'relevé le 30 décembre 2026 (ICAR ou OpenStreetMap)' },
  237: { addr: 'Haute Chaineux 36, 4650 Chaineux', xy: [50.633828, 5.823722], trouve: 'relevé le 30 décembre 2026 (ICAR ou OpenStreetMap)' },
  239: { addr: 'Drève de Maison Bois 6, 4802 Heusy', xy: [50.562528, 5.862668], trouve: 'relevé le 30 décembre 2026 (ICAR ou OpenStreetMap)' },
  242: { addr: 'Rue Légipont 11, 4671 Barchon', xy: [50.667284, 5.687951], trouve: 'relevé le 30 décembre 2026 (ICAR ou OpenStreetMap)' }
})
for (const k of ['PG', 'PH', 'PL', 'PF']) res[k].addr = 'P:' + k[1]
fs.writeFileSync(new URL('./adresses.json', import.meta.url), JSON.stringify(res, null, 1) + '\n')
for (const [k, v] of Object.entries(res)) console.log(k, v.pb || `${v.exact ? '' : 'APPROCHÉ '}${v.trouve} écart ${v.ecartKm}`, '|', v.addr)
