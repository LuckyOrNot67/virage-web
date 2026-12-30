// node tests/journee.mjs : une journée complète avec imprévus, et la compatibilité des données avec la version en ligne.
import { createRequire } from 'module'
import http from 'http'
import fs from 'fs'
import path from 'path'
import { execFileSync } from 'child_process'
import { fileURLToPath } from 'url'
const { chromium } = createRequire(import.meta.url)('playwright')
const racine = path.dirname(path.dirname(fileURLToPath(import.meta.url))), types = { html: 'text/html', js: 'text/javascript', css: 'text/css' }
const serveur = http.createServer((q, r) => {
  const [, v, f] = q.url.split('?')[0].match(/^\/(ancien|nouveau)\/(.*)$/) || []
  try { r.setHeader('content-type', types[(f || 'index.html').split('.').pop()] || 'text/plain'); r.end(v === 'ancien' ? execFileSync('git', ['show', '54f7ef8:' + (f || 'index.html')], { cwd: racine, stdio: ['ignore', 'pipe', 'ignore'] }) : fs.readFileSync(path.join(racine, f || 'index.html'))) } catch { r.statusCode = 404; r.end() }
})
await new Promise(r => serveur.listen(0, r))
const url = v => `http://localhost:${serveur.address().port}/${v}/`, nav = await chromium.launch()
async function ouvrir(v, h) {
  const c = await nav.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Brussels', serviceWorkers: 'block' })
  await c.route(/geoservices|openfreemap/, r => r.abort())
  await c.addInitScript(() => { window.ICI = [50.6241, 5.5667]; const pos = () => ({ coords: { latitude: ICI[0], longitude: ICI[1], accuracy: 9 }, timestamp: Date.now() }); Object.defineProperty(navigator, 'geolocation', { value: { watchPosition: ok => { setTimeout(() => ok(pos()), 20); return setInterval(() => ok(pos()), 4000) }, clearWatch: clearInterval } }) })
  const p = await c.newPage(); p.erreurs = []; p.on('pageerror', e => p.erreurs.push(e.message))
  await p.clock.install({ time: new Date(h) }); await p.goto(url(v)); return p
}
let ko = 0
const dire = (ok, t) => { if (!ok) ko++; console.log((ok ? 'ok     ' : 'CASSÉ  ') + t) }

async function journee() {
  const p = await ouvrir('nouveau', '2026-12-29T09:00:00+01:00')
  await p.click('text=Démarrer le shift'); await p.clock.runFor(3000)
  const trace = []; let n = 0
  while (n++ < 45) {
    const e = await p.evaluate(() => { const r = plan(), c = r?.result[0]; return c && { id: c.p.id, m: c.fin - r.S.depart, xy: c.loc, t: clock(), manques: r.missed.length } })
    if (!e) break
    await p.clock.fastForward(Math.max(1, e.m + (n % 4 === 0 ? 6 : 0)) * 60000); await p.clock.runFor(300)
    const fait = await p.evaluate(({ e, n }) => {
      if (point(e.id).status !== 'À faire') return 'déjà'
      ICI = e.xy; fix = { xy: e.xy, at: Date.now(), acc: 9 }; routeCache = null
      if (n === 5 || n === 14) { motif = 'no_parking'; reschedule(e.id); return 'sans place' }
      if (n === 9) { conclure(e.id, 'Fermé', 'fermé'); return 'fermé' }
      if (n === 12) { const x = session().ordre[3]; conclure(x, 'Validé'); return 'hors ordre' }
      const v = slot(point(e.id), maintenant() - duree(point(e.id))); conclure(e.id, 'Validé'); return v.wait > 3 || !v.end ? 'PORTE FERMÉE' : 'ok'
    }, { e, n })
    await p.clock.runFor(4500); trace.push(e.t + ' ' + e.id + (fait === 'ok' ? '' : ' ' + fait))
  }
  const f = await p.evaluate(() => ({ reste: pts.filter(q => q.day === 1 && q.status === 'À faire').map(q => q.id), t: clock(), taille: JSON.stringify(db).length }))
  console.log(trace.join(' | '))
  // Zinc et Histoire Sans Faim sont fermés le mardi : ils restent à faire, jamais visités.
  dire(f.reste.sort().join() === '31,49' && !p.erreurs.length, `Journée de 31 points avec 4 imprévus et des retards : terminée à ${f.t}, fermés le mardi et gardés : ${f.reste} (${Math.round(f.taille / 1000)} ko) ${p.erreurs[0] || ''}`)
  dire(!trace.some(x => /PORTE/.test(x)), 'Aucun passage devant une porte fermée selon les horaires connus')
}
async function compat() {
  const etat = () => JSON.stringify([db.points.filter(p => p.id < 200).map(p => [p.id, p.day, p.status, p.plannedDay ?? null]).sort((a, b) => a[0] - b[0]), db.logs.filter(l => l.result).map(l => [l.id, l.result, l.time])])
  const p = await ouvrir('ancien', '2026-12-29T10:00:00+01:00')
  await p.click('text=Démarrer le shift'); await p.clock.runFor(3000)
  const lire = () => p.evaluate(etat), valider = id => p.evaluate(id => { validatePoint(id); document.querySelector('#memo').value = 'note ' + id; document.querySelector('#withNote').requestSubmit() }, id)
  await valider(14); await valider(30); await p.evaluate(() => { reschedule(11); reschedule(28, '19:00') }); const a = await lire()
  await p.goto(url('nouveau')); await p.clock.runFor(3000)
  dire(a === await lire() && await p.evaluate(() => session().state === 'on' && plan().result.length === 28 && point(28).time === '19:00'), 'Version en ligne → nouvelle version en plein shift : tout est repris')
  await valider(13); await p.evaluate(() => reschedule(pending()[0].id)); const b = await lire()
  await p.goto(url('ancien')); await p.clock.runFor(3000)
  dire(b === await lire() && await p.evaluate(() => point(13).status === 'Validé' && pending().length > 0) && !p.erreurs.length, 'Retour à la version en ligne : progression toujours lisible')
}
await Promise.all([journee(), compat()])
await nav.close(); serveur.close(); process.exit(ko ? 1 : 0)
