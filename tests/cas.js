// Situations de référence, partagées par tests/scenarios.mjs et par la page comparer.html de la version de test.
// Chaque cas : nom, points, heure, position, options, événement transmis à l'IA.
function preparerCas(M, T, liege, reperes) {
const zones = Object.fromEntries(liege.points.map(p => [p.id, T.noeuds[p.addr] || reperes[p.id]]))
const J = ['lundi', 'mardi', 'mercredi'], fixes = { 49: '18:25', 22: '18:41', 2: '19:03' }
const tous = liege.points.map(p => ({ ...p, status: 'À faire', ...(fixes[p.id] ? { day: 1, time: fixes[p.id], fixed: true } : {}) })).filter(p => p.day !== 3)
const mardi = () => tous.filter(p => p.day === 1 && ![37, 38].includes(p.id)).map(p => ({ ...p }))
const guil = [50.6241, 5.5667], centre = [50.6395, 5.5725], minute = t => { const m = M.mins(t); return m < 300 ? m + 1440 : m }
const pt = (p, j) => ({ id: p.id, xy: zones[p.id], place: T.noeuds['P:' + p.park] || null, ...M.plages(p.hours, { jour: J[j], note: p.note, prevu: p.time }), duree: p.id === 1 ? 35 : p.id === 48 ? 20 : p.f2f ? 10 : 7, pasAvant: p.fixed ? minute(p.time) : 0, rangMin: p.later || 0, panier: p.facing !== 'Non' })
const S = (points, h, xy, o = {}) => ({ depart: minute(h), xy, voiture: o.voiture || xy, finMax: o.finMax ? minute(o.finMax) : 0, sansPanier: o.sansPanier, regles: { dernier: [1], avant: [[42, 43]] }, points: points.map(p => pt(p, o.jour ?? 1)) })
const sans = (l, ...ids) => l.filter(p => !ids.includes(p.id)), garder = (l, ...ids) => l.filter(p => ids.includes(p.id))
const matin = [14, 13, 15, 11, 12, 10, 8, 9], replan = (l, id, o = {}) => l.map(p => p.id === id ? { ...p, later: 3, ...o } : p)
const midi = () => sans(mardi(), ...matin)
const cas = [
  ['Validation avec 15 min d’avance', midi(), '11:15', centre, {}, { type: 'VALIDATION', id: 9 }],
  ['30 min de retard', midi(), '12:35', centre, {}, { type: 'RETARD', details: { minutes: 30 } }],
  ['Fermé sans information', sans(midi(), 25), '11:30', zones[25], {}, { type: 'FERMETURE', id: 25 }],
  ['Fermé jusqu’à une date', sans(midi(), 17), '11:30', zones[17], {}, { type: 'FERMETURE', id: 17, note: 'Fermé jusqu’au 3 janvier' }],
  ['Établissements à deux créneaux, 14h10', midi(), '14:10', centre, {}, { type: 'FERMETURE_PROCHE' }],
  ['Replanifier automatiquement, sans motif', replan(midi(), 20), '12:05', zones[20], { report: 20 }, { type: 'REPLANIF_AUTO', id: 20 }],
  ['Replanifier faute de place', replan(midi(), 19), '12:10', zones[19], { report: 19 }, { type: 'REPLANIF_AUTO', id: 19, motif: 'no_parking' }],
  ['Retour à la voiture (à 900 m)', midi(), '13:00', [50.6365, 5.558], { voiture: zones[24] }, { type: 'VOITURE' }],
  ['Point de demain validé en avance', sans(midi(), 20), '12:20', zones[26], {}, { type: 'ANTICIPE', id: 26 }],
  ['Plusieurs points proches', garder(mardi(), 17, 18, 19, 20, 21, 23, 24, 25, 27, 54), '11:40', centre, {}, { type: 'VALIDATION', id: 9 }],
  ['Fermetures imminentes, 13h30', midi(), '13:30', centre, {}, { type: 'FERMETURE_PROCHE' }],
  ['Fin demandée à 19h', mardi(), '10:00', guil, { finMax: '19:00' }, { type: 'FIN_MODIFIEE' }],
  ['Plus de paniers à 14h30', midi(), '14:30', centre, { sansPanier: true }, { type: 'MATERIEL' }],
  ['Cinéma en dernier', [...garder(mardi(), 28, 52, 29, 31, 45), { ...tous.find(p => p.id === 1), day: 1 }], '18:10', centre, {}, { type: 'VALIDATION', id: 24 }],
  ['Journée entière, départ 9h', mardi(), '09:00', guil, {}, { type: 'DEMARRAGE' }],
  ['Journée entière, départ 11h', mardi(), '11:00', guil, {}, { type: 'DEMARRAGE' }],
  ['Perte de réseau (calcul local)', midi(), '12:00', centre, {}, { type: 'HORS_ORDRE', id: 21 }],
  ['Retour du réseau après 3 validations', sans(midi(), 20, 21, 19), '12:50', zones[19], {}, { type: 'RESEAU' }],
]
return { cas, S, mardi, tous, garder, guil, zones }
}
if (typeof module !== 'undefined') module.exports = preparerCas
