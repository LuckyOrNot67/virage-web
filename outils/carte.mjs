// Fabrique carte.js, le fond de carte de Liège embarqué dans l'app : aucune image, aucun réseau, aucun compte.
// node outils/carte.mjs dossier   où « dossier » contient les réponses Overpass (OpenStreetMap, « out geom ») :
//   sous-dossier « region » facultatif : routes, tertiaires, eau, bois, lieux autour de Liège, pour les arrêts éloignés
//   g1 autoroutes, g2 primaires, g3 secondaires, g4 tertiaires, petites et petites2 (rues), e1 e2 (eau), vert (parcs et bois), bati (zones construites), rail, batiments, lieux (noms des quartiers)
import fs from 'fs'
import path from 'path'
const D = process.argv[2], S = 50.565, O = 5.53, N = 50.70, E = 5.71, KX = Math.cos(50.63 * Math.PI / 180)
const lire = f => JSON.parse(fs.readFileSync(path.join(D, f + '.json'), 'utf8')).elements
const pt = g => [Math.round((g.lon - O) * 1e5), Math.round((N - g.lat) * 1e5)], W = Math.round((E - O) * 1e5), H = Math.round((N - S) * 1e5)
// Au-delà de Liège : seulement les grandes routes, l'eau, les grands bois et les localités.
const RS = 50.52, RO = 5.44, RN = 50.755, RE = 5.90, R = [Math.round((RO - O) * 1e5), Math.round((N - RN) * 1e5), Math.round((RE - O) * 1e5), Math.round((N - RS) * 1e5)]
const region = f => { const p = path.join(D, 'region', f + '.json'); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')).elements : [] }
const cle = p => p[0] + ',' + p[1]
// Simplification : on garde la forme à « tol » mètres près (1 unité ≈ 1,1 m).
function simplifier(l, tol) {
  if (l.length < 3) return l
  const [a, b] = [l[0], l.at(-1)], dx = (b[0] - a[0]) * KX, dy = b[1] - a[1], n = Math.hypot(dx, dy)
  let max = 0, k = 0
  for (let i = 1; i < l.length - 1; i++) {
    const x = (l[i][0] - a[0]) * KX, y = l[i][1] - a[1], d = n ? Math.abs(x * dy - y * dx) / n : Math.hypot(x, y)
    if (d > max) { max = d; k = i }
  }
  return max <= tol ? [a, b] : [...simplifier(l.slice(0, k + 1), tol).slice(0, -1), ...simplifier(l.slice(k), tol)]
}
// Codage compact : écarts successifs en base 64 (6 bits par caractère).
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
const coder = l => { let s = '', x = 0, y = 0; for (const [a, b] of l) { for (let v of [a - x, b - y]) { v = v < 0 ? -2 * v - 1 : 2 * v; while (v >= 32) { s += A[32 + v % 32]; v = Math.floor(v / 32) } s += A[v] } x = a; y = b } return s }
const dedans = p => p[0] >= 0 && p[1] >= 0 && p[0] <= W && p[1] <= H, dansRegion = p => p[0] >= R[0] && p[1] >= R[1] && p[0] <= R[2] && p[1] <= R[3]
const vus = new Set(), routes = [['g1', 0], ['g2', 1], ['g3', 2], ['g4', 2], ['petites', 3], ['petites2', 3]]
  .flatMap(([f, n]) => lire(f).filter(w => w.type === 'way' && !vus.has(w.id) && vus.add(w.id)).map(w => ({ n: f === 'g1' && /_link/.test(w.tags.highway) ? 1 : n, l: w.geometry.map(pt).filter((p, i, a) => !i || cle(p) !== cle(a[i - 1])) })))
const NIVEAU = { motorway: 0, trunk: 0, motorway_link: 1, trunk_link: 1, primary: 1, primary_link: 1, secondary: 2, secondary_link: 2, tertiary: 2 }
routes.push(...['routes', 'tertiaires'].flatMap(region).filter(w => !vus.has(w.id) && vus.add(w.id)).map(w => ({ n: NIVEAU[w.tags.highway], loin: true, l: w.geometry.map(pt).filter((p, i, a) => !i || cle(p) !== cle(a[i - 1])) })))
const passages = new Map(); for (const r of routes) r.l.forEach((p, i) => passages.set(cle(p), (passages.get(cle(p)) || 0) + (i && i < r.l.length - 1 ? 1 : 2)))
const sorties = [[], [], [], []]
for (const r of routes) {
  // Les carrefours restent des points exacts : l'app peut suivre les rues d'un arrêt à l'autre.
  let bout = [r.l[0]], l = []
  r.l.forEach((p, i) => { if (!i) return; bout.push(p); if (passages.get(cle(p)) > 1 || i === r.l.length - 1) { const s = simplifier(bout, r.loin ? 14 : 5); l.push(...(l.length ? s.slice(1) : s)); bout = [p] } })
  let suite = []; for (const p of [...l, null]) if (p && (r.n === 3 ? dedans : dansRegion)(p)) suite.push(p); else { if (suite.length > 1) sorties[r.n].push(suite); suite = [] }
}
function couper(l, [x0, y0, x1, y1] = [0, 0, W, H]) {
  for (const [i, v, s] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) {
    const o = []
    l.forEach((b, k) => { const a = l.at(k - 1), ia = (a[i] - v) * s >= 0, ib = (b[i] - v) * s >= 0; if (ia !== ib) { const t = (v - a[i]) / (b[i] - a[i]); o.push([Math.round(a[0] + t * (b[0] - a[0])), Math.round(a[1] + t * (b[1] - a[1]))]) } if (ib) o.push(b) })
    l = o; if (!l.length) break
  }
  return l
}
const aire = l => Math.abs(l.reduce((s, p, i) => s + (l.at(i - 1)[0] * p[1] - p[0] * l.at(i - 1)[1]), 0) / 2) * KX
function anneaux(e) {
  if (e.type === 'way') return [e.geometry.map(pt)]
  const m = e.members.filter(m => m.type === 'way' && m.geometry).map(m => m.geometry.filter(Boolean).map(pt)), r = []
  while (m.length) { let l = m.pop(); for (let ok = true; ok && cle(l[0]) !== cle(l.at(-1));) { ok = false; for (let i = 0; i < m.length; i++) { const a = m[i]; if (cle(a[0]) === cle(l.at(-1))) l = l.concat(a.slice(1)); else if (cle(a.at(-1)) === cle(l.at(-1))) l = l.concat(a.slice(0, -1).reverse()); else continue; m.splice(i, 1); ok = true; break } } if (cle(l[0]) === cle(l.at(-1))) r.push(l); else console.log('contour ouvert ignoré', e.tags?.name || e.id, l.length) }
  return r
}
const surfaces = (fs, min, tol, source = lire, bornes) => fs.flatMap(source).map(e => anneaux(e).map(l => couper(l.slice(0, -1), bornes)).filter(l => l.length > 2 && aire(l) > min).map(l => { const k = Math.floor(l.length / 2); return [...simplifier(l.slice(0, k + 1), tol).slice(0, -1), ...simplifier(l.slice(k).concat([l[0]]), tol).slice(0, -1)] }).filter(l => l.length > 2)).filter(l => l.length)
const eau = surfaces(['e1', 'e2'], 2500, 5), vert = surfaces(['vert'], 9000, 9)
const eauLoin = surfaces(['eau'], 9000, 15, region, R), vertLoin = surfaces(['bois'], 250000, 35, region, R)
const RANG = { city: 0, town: 1, suburb: 1, village: 2, quarter: 2 }
const lieux = lire('lieux').filter(e => e.tags.place in RANG && !/^(Le |Les |En )/.test(e.tags.name)).map(e => [...pt(e), RANG[e.tags.place], e.tags.name])
lieux.push(...region('lieux').filter(e => e.tags.place in RANG && dansRegion(pt(e)) && !dedans(pt(e))).map(e => [...pt(e), RANG[e.tags.place], e.tags.name]))
const bati = surfaces(['bati'], 9000, 9)
// Bâtiments du centre : seulement les plus grands, pour donner du relief sans alourdir l'app.
const batiments = surfaces(['batiments'], 170, 2.5)
const rail = lire('rail').map(w => simplifier(w.geometry.map(pt), 6)).filter(l => l.every(dedans) && l.length > 1)
// Noms des grands axes : un par rue, au milieu de son plus long tronçon droit.
const axes = new Map()
for (const f of ['g2', 'g3', 'g4']) for (const w of lire(f)) {
  const nom = w.tags.name; if (!nom || nom.length > 26) continue
  const l = simplifier(w.geometry.map(pt), 12)
  l.slice(1).forEach((p, i) => { const a = l[i], n = Math.hypot((p[0] - a[0]) * KX, p[1] - a[1]); if (n > 90 && dedans(p) && dedans(a)) { const v = axes.get(nom) || []; v.push([n, Math.round((a[0] + p[0]) / 2), Math.round((a[1] + p[1]) / 2), Math.round(Math.atan((p[1] - a[1]) / ((p[0] - a[0]) * KX || .01)) * 100) / 100]); axes.set(nom, v) } })
}
const noms = [...axes].flatMap(([nom, v]) => { const g = []; for (const x of v.sort((a, b) => b[0] - a[0])) if (g.length < 3 && g.every(y => Math.hypot(x[1] - y[1], x[2] - y[2]) > 700)) g.push(x); return g.map(x => [x[1], x[2], x[3], Math.round(x[0]), nom]) })
const plat = l => l.map(f => f.map(coder).join(' ')).join('|')
const CARTE = { o: [O, N], b: region('routes').length ? R : [0, 0, W, H], eauLoin: plat(eauLoin), vertLoin: plat(vertLoin), eau: eau.map(f => f.map(coder).join(' ')).join('|'), vert: plat(vert), bati: plat(bati), batiments: plat(batiments), rail: rail.map(coder).join(' '), noms, rues: sorties.map(c => c.map(coder).join(' ')), lieux }
const f = path.join(path.dirname(import.meta.dirname), 'carte.js')
fs.writeFileSync(f, '// Fond de carte de Liège, fabriqué par outils/carte.mjs. Données © les contributeurs OpenStreetMap (ODbL).\nconst CARTE=' + JSON.stringify(CARTE) + '\n')
console.log(Math.round(fs.statSync(f).size / 1024) + ' ko', 'eau', CARTE.eau.length, 'vert', CARTE.vert.length, 'bâti', CARTE.bati.length, 'bâtiments', CARTE.batiments.length, 'rail', CARTE.rail.length, 'noms', noms.length, 'rues', CARTE.rues.map(r => r.length).join(' '))
