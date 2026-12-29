// 20 situations de référence : ancien moteur contre nouveau. Lancer : node tests/scenarios.mjs [--markdown]
// Les deux ordres sont évalués par le même simulateur (mêmes trajets estimés, visite complète exigée).
// Aucun résultat d'IA n'est inventé : colonne « non mesuré » tant qu'aucune API n'est reliée.
import { createRequire } from 'module'
import { charger } from './ancien-moteur.mjs'
const M = createRequire(import.meta.url)('../moteur.js')
const { ancien, donnees: { liege, zones } } = charger()
const J = ['lundi', 'mardi', 'mercredi'], fixes = { 49: '18:25', 22: '18:41', 2: '19:03' }
const tous = liege.points.map(p => ({ ...p, status: 'À faire', ...(fixes[p.id] ? { day: 1, time: fixes[p.id], fixed: true } : {}) })).filter(p => p.day !== 3)
const mardi = () => tous.filter(p => p.day === 1 && ![37, 38].includes(p.id)).map(p => ({ ...p }))
const guil = [50.6241, 5.5667], centre = [50.6395, 5.5725], minute = t => { const m = M.mins(t); return m < 300 ? m + 1440 : m }
const pt = (p, j) => ({ id: p.id, xy: zones[p.id], ...M.plages(p.hours, { jour: J[j], note: p.note, prevu: p.time }), duree: p.id === 1 ? 35 : p.id === 48 ? 20 : p.f2f ? 10 : 7, pasAvant: p.fixed ? minute(p.time) : 0, rangMin: p.later || 0, panier: p.facing !== 'Non' })
const S = (points, h, xy, o = {}) => ({ depart: minute(h), xy, voiture: o.voiture || xy, finMax: o.finMax ? minute(o.finMax) : 0, sansPanier: o.sansPanier, regles: { dernier: [1], avant: [[42, 43]] }, points: points.map(p => pt(p, o.jour ?? 1)) })
const sans = (l, ...ids) => l.filter(p => !ids.includes(p.id)), garder = (l, ...ids) => l.filter(p => ids.includes(p.id))
const matin = [14, 13, 15, 11, 12, 10, 8, 9], replan = (l, id, o = {}) => l.map(p => p.id === id ? { ...p, later: 3, ...o } : p)
const midi = () => sans(mardi(), ...matin)
const cas = [
  ['Validation avec 15 min d’avance', midi(), '11:15', centre],
  ['30 min de retard', midi(), '12:35', centre],
  ['Fermé sans information', sans(midi(), 25), '11:30', zones[25]],
  ['Fermé jusqu’à une date', sans(midi(), 17), '11:30', zones[17]],
  ['Établissements à deux créneaux, 14h10', midi(), '14:10', centre],
  ['Replanifier automatiquement, sans motif', replan(midi(), 20), '12:05', zones[20], { report: 20 }],
  ['Replanifier faute de place', replan(midi(), 19), '12:10', zones[19], { report: 19 }],
  ['Retour à la voiture (à 900 m)', midi(), '13:00', [50.6365, 5.558], { voiture: zones[24] }],
  ['Point de demain validé en avance', sans(midi(), 20), '12:20', zones[26]],
  ['Plusieurs points proches', garder(mardi(), 17, 18, 19, 20, 21, 23, 24, 25, 27, 54), '11:40', centre],
  ['Fermetures imminentes, 13h30', midi(), '13:30', centre],
  ['Fin demandée à 19h', mardi(), '10:00', guil, { finMax: '19:00' }],
  ['Plus de paniers à 14h30', midi(), '14:30', centre, { sansPanier: true }],
  ['Cinéma en dernier', [...garder(mardi(), 28, 52, 29, 31, 45), { ...tous.find(p => p.id === 1), day: 1 }], '18:10', centre],
  ['Journée entière, départ 9h', mardi(), '09:00', guil],
  ['Journée entière, départ 11h', mardi(), '11:00', guil],
  ['Perte de réseau (calcul local)', midi(), '12:00', centre],
  ['Retour du réseau après 3 validations', sans(midi(), 20, 21, 19), '12:50', zones[19]],
]
const lignes = [], hm = M.hm
for (const [nom, l, h, xy, o = {}] of cas) {
  const s = S(l, h, xy, o), a = M.simuler(s, [...ancien({ points: l.map(p => ({ ...p })), jour: 1, heure: h, xy })])
  const t = performance.now(), ordre = M.optimiser(s), ms = performance.now() - t, b = M.simuler(s, ordre)
  lignes.push({ nom, n: l.length, a, b, ms, report: o.report, rang: o.report ? ordre.indexOf(o.report) + 1 : 0, S: s, ordre })
}
// 16. Plusieurs journées : mardi démarré à 14h, points impossibles redistribués sur mercredi selon les horaires.
{
  const m = mardi(), me = tous.filter(p => p.day === 2), s1 = S(m, '14:00', guil), o1 = M.optimiser(s1), r1 = M.simuler(s1, o1)
  const avant = M.simuler(S(me, '09:00', guil, { jour: 2 }), M.optimiser(S(me, '09:00', guil, { jour: 2 })))
  const suite = [...me, ...garder(m, ...r1.manques).map(p => ({ ...p, day: 2, fixed: false }))], s2 = S(suite, '09:00', guil, { jour: 2 }), r2 = M.simuler(s2, M.optimiser(s2))
  lignes.jours = `Mardi démarré à 14h : ${r1.manques.length} point(s) impossibles ; ${suite.length - me.length - r2.manques.length + avant.manques.length} replacés mercredi, ${r2.manques.length} sans date.`
}
// 19 et 20. Contrôle des propositions extérieures.
const base = lignes[0], mauvaises = [
  ['point déjà traité', { proposedOrder: [14, ...base.ordre] }], ['point en double', { proposedOrder: [20, 20] }],
  ['attente du soir en premier', { proposedOrder: [28] }], ['heure inventée', { proposedOrder: [20], deferredStops: [{ id: 20, day: 'today', earliest: '25:99' }] }],
  ['réponse vide', null], ['ordre inversé', { proposedOrder: [...base.ordre].reverse() }]
].map(([n, p]) => [n, M.verifier(base.S, p, base.ordre)])
const partielle = M.verifier(base.S, { proposedOrder: base.ordre.slice(0, 3) }, base.ordre)

const x = r => `${r.etapes.length} / ${hm(r.fin)} / ${r.trajet} / ${r.attente} / ${r.parkings}`
if (process.argv.includes('--markdown')) console.log('| Situation | Points | Ancien moteur | Nouveau moteur | IA |\n|---|---|---|---|---|')
for (const l of lignes) console.log(process.argv.includes('--markdown') ? `| ${l.nom} | ${l.n} | ${x(l.a)} | ${x(l.b)}${l.rang ? ` · reporté au rang ${l.rang}` : ''} | non mesuré |` : `${l.nom.padEnd(42)} ${String(l.n).padStart(2)}  ancien ${x(l.a).padEnd(26)} nouveau ${x(l.b).padEnd(26)} ${l.ms.toFixed()} ms${l.rang ? ' rang ' + l.rang : ''}`)
console.log('\nRéalisés / fin / trajet min / attente min / stationnements\n' + lignes.jours)
console.log('Propositions impossibles : ' + mauvaises.map(([n, v]) => `${n} → ${v.ok ? 'ACCEPTÉE' : 'refusée (' + v.motif + ')'}`).join(' ; '))
console.log('Proposition partielle (3 points sur ' + base.n + ') : ' + (partielle.ok && partielle.ordre.length === base.n ? 'complétée, aucun point perdu' : 'PROBLÈME ' + partielle.motif))
const pire = lignes.filter(l => l.b.etapes.length < l.a.etapes.length || (l.rang === 1))
const ko = pire.length || mauvaises.some(([, v]) => v.ok) || !partielle.ok
console.log(ko ? 'RÉGRESSION : ' + pire.map(l => l.nom).join(', ') : 'Aucun scénario avec plus de points perdus qu’avant')
process.exit(ko ? 1 : 0)
