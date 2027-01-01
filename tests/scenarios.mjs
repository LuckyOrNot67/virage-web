// 20 situations de référence : ancien moteur contre nouveau. Lancer : node tests/scenarios.mjs [--markdown]
// Les deux ordres sont évalués par le même simulateur (mêmes trajets estimés, visite complète exigée).
// Aucun résultat d'IA n'est inventé : colonne « non mesuré » tant qu'aucune API n'est reliée.
import { createRequire } from 'module'
import { charger } from './ancien-moteur.mjs'
const charge = createRequire(import.meta.url), M = charge('../moteur.js'), T = charge('../trajets.js')
M.charger(T)
const { ancien, donnees: { liege, zones: reperes } } = charger()
// L'ancien moteur décide avec ses repères approximatifs ; les deux ordres sont évalués sur les vrais trajets.
const { cas, S, mardi, tous, garder, guil } = charge('./cas.js')(M, T, liege, reperes)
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
