// Scénarios de terrain rejoués dans un vrai navigateur, horloge et GPS simulés.
// Lancer : node tests/terrain.mjs   (nécessite le paquet « playwright » et Chromium)
// ok    = comportement attendu
// CONNU = bug documenté dans ROADMAP.md, pas encore corrigé : ne fait pas échouer la commande
// CASSÉ = régression, ou bug connu désormais corrigé (retirer alors son identifiant de l'appel)
import { createRequire } from 'module'
import http from 'http'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
const { chromium } = createRequire(import.meta.url)('playwright')

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' }
const server = http.createServer((q, r) => {
  const rel = decodeURIComponent(q.url.split('?')[0]).replace('/virage-web/', '') || 'index.html'
  try { const body = fs.readFileSync(path.join(root, rel)); r.setHeader('content-type', types[path.extname(rel)] || 'text/plain'); r.end(body) } catch { r.statusCode = 404; r.end() }
})
await new Promise(r => server.listen(0, r))
const url = `http://localhost:${server.address().port}/virage-web/`
const browser = await chromium.launch()

async function open(time, { gps = true, saved } = {}) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'fr-BE', timezoneId: 'Europe/Brussels' })
  await c.route(/geoservices/, r => r.abort())
  await c.addInitScript(gps => {
    const pos = () => ({ coords: { latitude: 50.6451, longitude: 5.5734, accuracy: 10 }, timestamp: Date.now() })
    const watchPosition = (ok, ko) => { if (!gps) { setTimeout(() => ko({ code: 1 }), 50); return 0 } setTimeout(() => ok(pos()), 50); return setInterval(() => ok(pos()), 5000) }
    Object.defineProperty(navigator, 'geolocation', { value: { watchPosition, clearWatch: id => clearInterval(id) } })
  }, gps)
  if (saved) await c.addInitScript(v => localStorage.setItem('virage-liege-20261228', v), saved)
  const p = await c.newPage()
  await p.clock.install({ time: new Date(time) })
  await p.goto(url)
  return p
}
const start = async p => { await p.click('text=Démarrer le shift'); await p.clock.runFor(3000) }
const validate = (p, id) => p.evaluate(id => { validatePoint(id); const f = document.querySelector('#withNote'); f.requestSubmit(); f.requestSubmit() }, id)
const get = (p, id) => p.evaluate(id => ({ ...point(id) }), id)

let broken = 0
async function check(name, run, bug) {
  let pass = false, detail = ''
  try { pass = await run() } catch (e) { detail = ' · ' + e.message.split('\n')[0] }
  const label = pass ? (bug ? 'CASSÉ' : 'ok') : bug ? 'CONNU' : 'CASSÉ'
  if (label === 'CASSÉ') broken++
  console.log(label.padEnd(6), name + (bug ? ` [${bug}]` : '') + detail)
}
const T10 = '2026-12-29T10:00:00+01:00'

await Promise.all([
  check('Bilan du lundi restauré : 13 validés, 3 fermés, 3 reports', async () => {
    const p = await open(T10)
    return p.evaluate(() => { const n = (d, s) => pts.filter(q => q.day === d && q.status === s).length
      return n(0, 'Validé') === 13 && n(0, 'Fermé') === 3 && n(1, 'À faire') === 31 && n(2, 'À faire') === 4 && n(3, 'Exclu') === 4 && [49, 22, 2].every(id => point(id).day === 1) })
  }),
  check('La progression survit à un rechargement', async () => {
    const p = await open(T10); await start(p); await validate(p, 14); await p.reload()
    return (await get(p, 14)).status === 'Validé' && await p.evaluate(() => session().state === 'on')
  }),
  check('Double clic : une seule validation', async () => {
    const p = await open(T10); await start(p); await validate(p, 14)
    return p.evaluate(() => db.logs.filter(l => l.id === 14 && l.result).length === 1)
  }),
  check('Point du lendemain validé en avance : compté aujourd’hui, jour prévu conservé', async () => {
    const p = await open(T10); await start(p); await validate(p, 30); const q = await get(p, 30)
    return q.day === 1 && q.plannedDay === 2 && q.status === 'Validé'
  }),
  check('Replanifier automatiquement change le prochain arrêt et garde le point', async () => {
    const p = await open(T10); await start(p)
    return p.evaluate(() => { const id = pending()[0].id; reschedule(id); return pending()[0].id !== id && point(id).status === 'À faire' })
  }),
  check('Pause : le chrono ne compte pas', async () => {
    const p = await open(T10); await start(p); await p.evaluate(() => shift('pause')); await p.clock.fastForward(3600000)
    return p.evaluate(() => duration(session()) < '00:01:00')
  }),
  check('Après minuit, un bar ouvert jusqu’à 2h reste ouvert', async () => {
    const p = await open('2026-12-30T23:50:00+01:00'); await start(p); await p.clock.fastForward(35 * 60000)
    return p.evaluate(() => slot(point(42), mins(clock())).wait === 0)
  }, 'B1'),
  check('Un arrêt fermé jusqu’au soir ne reste pas prochain arrêt', async () => {
    const p = await open('2026-12-29T13:30:00+01:00'); await start(p)
    await p.evaluate(() => { session().pin = 19; save(); routeCache = null; render() }); await p.clock.runFor(3600000)
    return p.evaluate(() => pending()[0].id !== 19)
  }, 'B2'),
  check('App laissée ouverte la nuit : elle passe au jour suivant', async () => {
    const p = await open('2026-12-28T23:30:00+01:00'); await p.clock.fastForward(9 * 3600000)
    return p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); render(); return shiftDay === 1 })
  }, 'B3'),
  check('Relance sans réseau', async () => {
    const p = await open(T10); await p.context().setOffline(true); await p.reload(); return true
  }, 'B4'),
  check('Récap sans détail technique de replanification', async () => {
    const p = await open(T10); return p.evaluate(() => { go(0, 2); return !/Replanifié/.test($('report').innerText) })
  }, 'B5'),
  check('Horaire saisi avec un tiret simple (12h-14h) compris', async () => {
    const p = await open(T10); return p.evaluate(() => !slot({ id: 999, hours: '12h-14h', time: '12:00' }, 1200).end)
  }, 'B6'),
  check('Visite plus longue que le temps restant avant fermeture refusée', async () => {
    const p = await open(T10); return p.evaluate(() => !slot({ id: 999, f2f: true, hours: '12h–14h', time: '12:00' }, 835).end)
  }, 'B7'),
  check('Sauvegarde illisible : l’app s’ouvre quand même', async () => {
    const p = await open(T10, { saved: '{"points":[' }); return (await p.innerText('#view')).length > 0
  }, 'B8'),
  check('Modifier un point exclu ne le remet pas à faire', async () => {
    const p = await open(T10); await p.evaluate(() => { go(3, 3); edit(3) }); await p.fill('[name=time]', '10:00'); await p.fill('[name=why]', 'x')
    await p.evaluate(() => document.querySelector('#editform .primary').click()); return (await get(p, 3)).status === 'Exclu'
  }, 'B9'),
  check('GPS refusé : le message parle du GPS, pas de l’adresse', async () => {
    const p = await open(T10, { gps: false }); await start(p); return !/Adresse à vérifier/.test(await p.innerText('#view'))
  }, 'B10')
])
await browser.close(); server.close()
console.log(broken ? `\n${broken} résultat(s) inattendu(s)` : '\nAucune régression')
process.exit(broken ? 1 : 0)
