// Scénarios de terrain rejoués dans un vrai navigateur, horloge et GPS simulés.
// Plus vite, en deux moitiés côte à côte : node tests/terrain.mjs 1/2 & node tests/terrain.mjs 2/2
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

async function open(time, { gps = true, saved, ia, xy = [50.6451, 5.5734] } = {}) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'fr-BE', timezoneId: 'Europe/Brussels' })
  await c.route(/geoservices|openstreetmap|openfreemap/, r => r.abort())
  await c.addInitScript(({ gps, xy }) => {
    const pos = () => ({ coords: { latitude: xy[0], longitude: xy[1], accuracy: 10 }, timestamp: Date.now() })
    const watchPosition = (ok, ko) => { if (!gps) { setTimeout(() => ko({ code: 1 }), 50); return 0 } setTimeout(() => ok(pos()), 50); return setInterval(() => ok(pos()), 5000) }
    window.gpsDemandes = 0; window.gpsXY = null
    const watchUne = (ok, ko) => { window.gpsDemandes++; setTimeout(() => gps ? ok({ ...pos(), ...(window.gpsXY ? { coords: { latitude: window.gpsXY[0], longitude: window.gpsXY[1], accuracy: 10 } } : {}) }) : ko({ code: 1 }), 50) }
    Object.defineProperty(navigator, 'geolocation', { value: { watchPosition, getCurrentPosition: (ok, ko) => watchUne(ok, ko), clearWatch: id => clearInterval(id) } })
  }, { gps, xy })
  if (ia) {
    await c.addInitScript(() => localStorage.setItem('virage-serveur', JSON.stringify({ url: 'https://ia.test', jeton: 'x' })))
    await c.route(/ia\.test/, async r => {
      const h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
      if (r.request().method() !== 'POST') return r.fulfill({ headers: h, body: '{}' })
      const q = r.request().postDataJSON(), decision = await ia(q)
      return r.fulfill(decision ? { headers: h, json: { decision, mesure: { modele: 'simulé', cout: 0 } } } : { status: 500, headers: h, json: { erreur: 'panne' } }).catch(() => {})
    })
  }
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
// Huit situations à la fois : au-delà, le navigateur s'étouffe et des clics expirent sans raison.
const [, part, parts] = (process.argv[2] || '').match(/^(\d)\/(\d)$/) || []
let libres = parts ? 4 : 8, rang = 0
const attente = []
async function check(name, run, bug) {
  if (parts ? rang++ % parts !== part - 1 : process.argv[2] && !name.includes(process.argv[2])) return // un mot en argument : ne lancer que ces situations
  let pass = false, detail = ''
  if (libres > 0) libres--; else await new Promise(f => attente.push(f))
  try { pass = await run(); if (typeof pass === 'string') { detail = ' · ' + pass; pass = false } } catch (e) { detail = ' · ' + e.message.split('\n')[0] }
  const suivant = attente.shift(); suivant ? suivant() : libres++
  const label = pass ? (bug ? 'CASSÉ' : 'ok') : bug ? 'CONNU' : 'CASSÉ'
  if (label === 'CASSÉ') broken++
  console.log(label.padEnd(6), name + (bug ? ` [${bug}]` : '') + detail)
}
const T10 = '2026-12-29T10:00:00+01:00'
// Zinc et Histoire Sans Faim : fermés le mardi, donc signalés sans créneau ce jour-là.
const FERMES = '31,49'

await Promise.all([
  check('Bilan du lundi restauré : 13 validés, 3 fermés, 3 reports', async () => {
    const p = await open(T10)
    return p.evaluate(() => { const n = (d, s) => pts.filter(q => q.day === d && q.status === s).length
      return n(0, 'Validé') === 13 && n(0, 'Fermé') === 3 && n(1, 'À faire') === 31 && n(2, 'À faire') === 16 && n(4, 'À faire') === 10 && n(3, 'Exclu') === 4 && [49, 22, 2].every(id => point(id).day === 1) })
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
  check('Pause de 2 minutes : pas une pause ; de 20 minutes : une pause', async () => {
    const p = await open(T10); await start(p); const pause = async m => { await p.evaluate(() => shift('pause')); await p.clock.fastForward(m * 60000); await p.evaluate(() => shift('on')); await p.clock.runFor(2000) }
    await p.clock.fastForward(600000); await pause(2); const brut = await p.evaluate(() => [duration(session()), horaires(session()).l.length])
    await p.clock.fastForward(600000); await pause(20); const r = await p.evaluate(() => [duration(session()), horaires(session()).l.length, session().spans.length, timesCard().split(' / ').length])
    return brut[0] >= '00:11:59' && brut[0] < '00:13:30' && brut[1] === 1 && r[0] >= '00:21:59' && r[0] < '00:24:00' && r[1] === 2 && r[2] === 3 && r[3] === 2
  }),
  check('Après minuit, un bar ouvert jusqu’à 2h reste ouvert', async () => {
    const p = await open('2026-12-30T23:50:00+01:00'); await start(p); await p.clock.fastForward(35 * 60000)
    if (await p.evaluate(() => oublie() || maintenant() < 1440)) return 'nuit mal comptée'
    return p.evaluate(() => slot(point(42), mins(clock())).wait === 0)
  }),
  check('Un arrêt fermé jusqu’au soir ne reste pas prochain arrêt', async () => {
    const p = await open('2026-12-29T13:30:00+01:00'); await start(p)
    await p.evaluate(() => { session().ordre = [19, ...session().ordre.filter(x => x !== 19)]; save(); routeCache = null; render() }); await p.clock.runFor(3600000)
    return p.evaluate(() => pending()[0].id !== 19)
  }),
  check('App laissée ouverte la nuit : elle passe au jour suivant', async () => {
    const p = await open('2026-12-28T23:30:00+01:00'); await p.clock.fastForward(9 * 3600000)
    return p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); render(); return shiftDay === 1 })
  }),
  check('Shift terminé puis minuit passé : place au jour suivant, reprise possible', async () => {
    const o = await open('2026-12-29T17:00:00+01:00'); await start(o); await o.evaluate(() => shift('end')); const t = await o.innerText('#view')
    if (!/Préparer mercredi/.test(t) || !/Reprendre le shift de mardi/.test(t)) return t
    // Ancienne fin sans heure exacte, comme sur le téléphone avant cette version.
    const saved = await o.evaluate(() => { const d = JSON.parse(JSON.stringify(db)); delete d.sessions[1].finA; return JSON.stringify(d) })
    const p = await open('2026-12-30T01:27:00+01:00', { saved }); const v = await p.innerText('#view')
    if (!/Mercredi 30/.test(v) || /Reprendre le shift/.test(v) || !/récap de mardi/.test(v)) return v
    await p.evaluate(() => { shiftDay = 1; go(1, 0); shift('on') }); await p.clock.runFor(2000)
    if (!await p.evaluate(() => shiftDay === 1 && session().state === 'on' && !oublie())) return 'reprise de mardi'
    await p.evaluate(() => shift('end')); if (!await p.evaluate(() => shiftDay === 1)) return 'récap de mardi trop vite caché'
    await p.clock.fastForward(61 * 60000); return p.evaluate(() => { render(); return shiftDay === 2 })
  }),
  check('Shift terminé dans l’après-midi : jour suivant après trois heures, aucun oubli signalé', async () => {
    const p = await open('2026-12-29T15:00:00+01:00'); await start(p); await p.evaluate(() => shift('end')); await p.clock.fastForward(2 * 3600000)
    if (!await p.evaluate(() => { render(); return shiftDay === 1 })) return 'trop tôt'
    await p.clock.fastForward(61 * 60000); return p.evaluate(() => { render(); return shiftDay === 2 && day === 2 && !oublie() && db.sessions[1].state === 'end' })
  }),
  check('Relance sans réseau', async () => {
    const p = await open(T10); await p.evaluate(() => navigator.serviceWorker.ready); await p.context().setOffline(true); await p.reload(); await start(p); return (await p.innerText('#view')).includes('Valider')
  }),
  check('Récap sans détail technique de replanification', async () => {
    const p = await open(T10); return p.evaluate(() => { go(0, 2); return !/Replanifié/.test($('report').innerText) })
  }),
  check('Horaire saisi avec un tiret simple (12h-14h) compris', async () => {
    const p = await open(T10); return p.evaluate(() => !slot({ id: 999, hours: '12h-14h', time: '12:00' }, 1200).end)
  }),
  check('Visite plus longue que le temps restant avant fermeture refusée', async () => {
    const p = await open(T10); return p.evaluate(() => !slot({ id: 999, f2f: true, hours: '12h–14h', time: '12:00' }, 835).end)
  }),
  check('Sauvegarde illisible : l’app s’ouvre quand même', async () => {
    const p = await open(T10, { saved: '{"points":[' }); return (await p.innerText('#view')).length > 0
  }),
  check('Modifier un point exclu ne le remet pas à faire', async () => {
    const p = await open(T10); await p.evaluate(() => { go(3, 3); edit(3) }); await p.fill('[name=time]', '10:00'); await p.fill('[name=why]', 'x')
    await p.evaluate(() => document.querySelector('#editform .primary').click()); return (await get(p, 3)).status === 'Exclu'
  }),
  check('GPS refusé : le message parle du GPS, pas de l’adresse', async () => {
    const p = await open(T10, { gps: false }); await start(p); return !/Adresse à vérifier/.test(await p.innerText('#view'))
  }),
  // ---- La journée en cours : c'est ici que tout se joue ----
  check('Point fait hors ordre : la suite repart de ce point', async () => {
    const p = await open(T10); await start(p); const ordre = await p.evaluate(() => session().ordre.slice())
    const id = ordre[7]; await validate(p, id); await p.clock.runFor(500)
    return p.evaluate(({ id, ordre, F }) => { const o = session().ordre; return !o.includes(id) && o.length === ordre.length - 1 && session().anchor === id && session().evts.some(e => e.type === 'HORS_ORDRE' && e.id === id) && plan().S.xy && plan().missed.map(c => c.p.id).sort().join() === F }, { id, ordre, F: FERMES })
  }),
  check('Fermeture constatée : note gardée, suite recalculée', async () => {
    const p = await open(T10); await start(p); const id = await p.evaluate(() => pending()[0].id)
    await p.evaluate(id => { closedForm(id); $('memo').value = 'Fermé jusqu’au 3 janvier'; $('withNote').requestSubmit() }, id); await p.clock.runFor(500)
    return p.evaluate(id => point(id).status === 'Fermé' && db.logs.at(-1).memo.includes('3 janvier') && pending()[0].id !== id && session().evts.some(e => e.type === 'FERMETURE'), id)
  }),
  check('Replanifier faute de place : liste réorganisée, point pas en tête, conservé après rechargement', async () => {
    const p = await open(T10); await start(p); const id = await p.evaluate(() => pending()[0].id)
    await p.evaluate(id => { move(id); document.querySelector('.puces button').click(); reschedule(id) }, id)
    const un = await p.evaluate(id => ({ i: session().ordre.indexOf(id), o: session().ordre.join(), m: point(id).motif }), id)
    await p.reload(); await p.clock.runFor(3000)
    return un.i >= 3 && un.m === 'no_parking' && await p.evaluate(({ id, o }) => session().ordre.join() === o && pending()[0].id !== id, { id, o: un.o })
  }),
  check('À partir de 17h30 pour un service du soir à 19h : passage à 19h au plus tôt', async () => {
    const p = await open('2026-12-29T15:00:00+01:00'); await start(p); await p.evaluate(() => reschedule(19, '17:30'))
    return p.evaluate(() => { const c = plan().result.find(c => c.p.id === 19); return c.m >= 1140 && c.m + 10 <= 1320 })
  }),
  check('Demain : point fermé ce jour-là, l’app l’explique et ne déplace rien', async () => {
    const p = await open(T10); await start(p); await p.evaluate(() => tomorrow(55))
    return /Fermé mercredi/.test(await p.innerText('#modal')) && (await get(p, 55)).day === 1
  }),
  check('Demain : inséré à une heure où il est ouvert, retiré de la suite du jour', async () => {
    const p = await open(T10); await start(p); await p.evaluate(() => tomorrow(20))
    return p.evaluate(() => { const q = point(20); return q.day === 2 && mins(q.time) >= 720 && mins(q.time) <= 870 && !session().ordre.includes(20) })
  }),
  check('Annuler une validation remet exactement la situation d’avant', async () => {
    const p = await open(T10); await start(p); const a = await p.evaluate(() => [pending()[0].id, session().ordre.join()])
    await validate(p, a[0]); await p.evaluate(() => document.querySelector('#toast button').click())
    return p.evaluate(a => point(a[0]).status === 'À faire' && session().ordre.join() === a[1] && session().anchor === undefined, a)
  }),
  check('Fait en partie : signalé dans le récap', async () => {
    const p = await open(T10); await start(p); await p.evaluate(() => { validatePoint(11); document.querySelector('[value="Panier"]').checked = true; $('withNote').requestSubmit() })
    return p.evaluate(() => { go(1, 2); return /fait en partie, reste : panier/.test($('report').innerText) && !/avance|Ordre|recalcul/i.test($('report').innerText) })
  }),
  check('Trou de trois heures : points de demain avancés pendant la pause, rien d’aujourd’hui perdu', async () => {
    const p = await open('2026-12-30T13:30:00+01:00', { xy: [50.6421, 5.5684] })
    await p.evaluate(() => { for (const q of pts) if (q.day < 2 || q.day === 2 && ![42, 43, 210].includes(q.id)) q.status = 'Validé'; for (const id of [42, 43]) point(id).hours = '18h–02h'; save(); render() })
    await start(p); if (!/de libre · avancer/.test(await p.innerText('#view'))) return 'pas proposé'
    await p.evaluate(() => shift('pause')); await p.click('text=/^Avancer/'); await p.click('text=/^20 min/')
    const garde = await p.evaluate(() => { const id = calculerAvance(20, AVANCE.sans).etapes[0].id; basculerAvance(id); return id })
    await p.click('text=/^Préparer/'); if (!/Repars à 1[34]:/.test(await p.innerText('#view'))) return 'départ'
    if (await p.evaluate(id => point(id).day !== 4 || pts.filter(q => q.avance).length < 2, garde)) return 'choix'
    await p.clock.fastForward(20 * 60000); await p.click('.depart'); await p.clock.runFor(3000)
    if (await p.evaluate(() => { const r = plan(), h = id => r.result.find(c => c.p.id === id); return !r.result[0].p.avance || r.missed.length || !h(210) || !h(42) || !h(43) })) return 'suite'
    const fait = await p.evaluate(() => pending()[0].id); await validate(p, fait)
    return p.evaluate(fait => { shift('end'); return point(fait).day === 2 && point(fait).plannedDay === 4 && !pts.some(q => q.avance) && pts.filter(q => q.day === 4 && q.status === 'À faire').length === 9 || 'fin' }, fait)
  }),
  check('En avance sur le plan : la proposition s’ouvre seule après une validation, sans perdre un point du jour', async () => {
    const p = await open('2026-12-30T14:00:00+01:00', { xy: [50.6421, 5.5684] })
    await p.evaluate(() => { for (const q of pts) if (q.day < 2 || q.day === 2 && ![42, 43, 210].includes(q.id)) q.status = 'Validé'; for (const id of [42, 43]) point(id).hours = '18h–02h'; for (const id of [217, 242]) Object.assign(point(id), { plannedDay: 4, day: 2, avance: true }); save(); render() })
    await start(p); await p.evaluate(() => { modal.close(); for (const id of [217, 242]) conclure(id, 'Validé'); render(); toast('Validé', 242) })
    await p.clock.runFor(4000); if (await p.evaluate(() => modal.open)) return 'cache Annuler'
    await p.clock.runFor(6000); if (!await p.evaluate(() => modal.open && $('sheetTitle').textContent === 'Du temps pour avancer')) return 'pas ouverte'
    if (await p.evaluate(() => pts.some(q => q.avance))) return 'déplacé sans accord'
    if (!/d’attente avant .* à 17:00/.test(await p.innerText('#modal'))) return 'texte'
    const avant = await p.evaluate(() => Object.fromEntries(plan().result.map(c => [c.p.id, c.m])))
    await p.click('text=/^Ajouter \\d point/')
    if (!await p.evaluate(a => { const r = plan(), h = id => r.result.find(c => c.p.id === +id); return !r.missed.length && r.result[0].p.avance && Object.keys(a).every(id => h(id) && h(id).marge >= 0) }, avant)) return 'retard'
    // Refusée : elle ne revient pas toute seule.
    const q = await open('2026-12-30T14:30:00+01:00', { xy: [50.6421, 5.5684] })
    await q.evaluate(() => { for (const x of pts) if (x.day < 2 || x.day === 2 && x.id !== 210) x.status = 'Validé'; save(); render() })
    await start(q); await q.clock.runFor(62000); if (!await q.evaluate(() => modal.open)) return 'minute'
    await q.click('text=/^Non, garder/'); await q.clock.runFor(130000)
    return q.evaluate(() => !modal.open && !pts.some(x => x.avance) && pts.filter(x => x.day === 4 && x.status === 'À faire').length === 10 || 'insiste')
  }),
  check('Fin de tournée, arrêt suivant pas encore ouvert : points de demain proposés, quitte à finir plus tard', async () => {
    const p = await open('2026-12-30T17:13:00+01:00', { xy: [50.6933, 5.5627] })
    await p.evaluate(() => { for (const q of pts) { if (q.day < 3) q.status = 'Validé'; if ([42, 43, 49, 52].includes(q.id)) Object.assign(q, { day: 2, status: 'À faire' }) } point(52).hours = '18h–00h'; save(); render() })
    await start(p); await p.evaluate(() => { modal.close(); render() }); if (!/avancer \d points/i.test(await p.innerText('#view'))) return 'ligne absente'
    // Waze déjà lancé vers un arrêt encore fermé : la proposition vient quand même.
    await p.evaluate(() => { partir(pending()[0].id); delete session().popAvance; guetterAvance(0) }); await p.clock.runFor(300)
    if (!await p.evaluate(() => modal.open)) return 'pas ouverte'
    await p.click('text=/^Ajouter \\d points?/'); if (!await p.evaluate(() => { const r = plan(); return !r.missed.length && r.result[0].p.avance && [42, 43, 49, 52].every(id => r.result.some(c => c.p.id === id && c.marge >= 0)) })) return 'suite'
    // Une heure de fin choisie reste respectée, et le menu Plus permet d'en ajouter à la main.
    await p.evaluate(() => { for (const q of pts) if (q.avance) { q.day = q.plannedDay; delete q.avance; delete q.plannedDay } session().finMax = 1150; save(); render(); voirComplement() })
    if (await p.evaluate(() => (calculerAvance(0, new Set(), true)?.fin || 0) > 1150)) return 'heure de fin'
    await p.evaluate(() => { modal.close(); plus(52) }); return /Avancer des points de demain/.test(await p.innerText('#modal')) || 'menu'
  }),
  check('Prendre de l’avance : horaire incertain proposé, signalé, jamais à la place d’un point sûr', async () => {
    const p = await open('2026-12-29T11:00:00+01:00', { xy: [50.6421, 5.5684] })
    await p.evaluate(() => { for (const q of pts) if (q.day < 2) q.status = 'Validé'; else if (![220, 230, 234].includes(q.id)) q.status = 'Validé'; save(); render() })
    await start(p); await p.click('text=/^Avancer 3/')
    if (!/Promosport\s+\d\d:\d\d[^\n]*\n+Horaire pas sûr À confirmer/.test(await p.innerText('#modal'))) return 'mention'
    if ((await p.innerText('#modal')).match(/Horaire pas sûr/g).length !== 1) return 'mention en trop'
    if (process.env.CAPTURE) await p.screenshot({ path: process.env.CAPTURE })
    await p.click('text=Ajouter à ma suite')
    return p.evaluate(() => { const b = brief(point(220), false).includes('Horaire pas sûr') && !brief(point(230), false).includes('Horaire pas sûr'); return b && point(220).day === 1 && point(220).plannedDay === 2 || 'arrêt' })
  }),
  check('Prendre de l’avance : tout remettre à demain, et rien de proposé si la journée est pleine', async () => {
    const p = await open(T10); await start(p); if (await p.evaluate(() => { const a = calculerAvance(); return a.etapes.some(e => e.passage > a.depart + 1440) || pts.some(q => q.avance) })) return 'plein'
    const q = await open('2026-12-30T14:00:00+01:00', { xy: [50.6421, 5.5684] }); await q.evaluate(() => { for (const x of pts) if (x.day <= 2) x.status = 'Validé'; save(); render() })
    await start(q); await q.click('text=/^Avancer/'); await q.click('text=Ajouter à ma suite'); const n = await q.evaluate(() => pts.filter(x => x.avance).length)
    return n > 2 && await q.evaluate(() => { voirAvance(); for (const e of [...calculerAvance(0, AVANCE.sans).etapes]) AVANCE.sans.add(e.id); for (const x of avancables()) AVANCE.sans.add(x.id); lancerAvance(); return !pts.some(x => x.avance) && pts.filter(x => x.day === 4 && x.status === 'À faire').length === 10 && !pts.some(x => x.day === 4 && x.plannedDay != null) }) || n
  }),
  check('Point de demain à côté : proposé, puis fait maintenant et compté aujourd’hui', async () => {
    const p = await open('2026-12-29T16:30:00+01:00', { xy: [50.6421, 5.5684] }); await start(p)
    // Fin d'après-midi réaliste : il ne reste que quelques arrêts, donc du temps pour un voisin.
    await p.evaluate(() => { for (const q of pts) if (q.day === 1 && ![25, 27, 54, 49, 22, 2].includes(q.id)) q.status = 'Validé'; save(); recalculer('test', { force: true }); render() }); await p.clock.runFor(500)
    if (await p.evaluate(() => opportunites().some(q => q.id === 30))) return false // 30 est fermé le mardi
    if (!/prévu.? demain/.test(await p.innerText('#view'))) return false
    await p.evaluate(() => { voirProches(); avancer(true) })
    return p.evaluate(() => point(42).day === 1 && point(42).plannedDay === 2 && [42, 43].includes(pending()[0].id))
  }),
  check('Heure de fin : les points qui ne tiennent plus sont annoncés, aucun n’est perdu', async () => {
    const p = await open(T10); await start(p); await p.evaluate(() => { maSituation(); $('finForm').fin.value = '16:00'; $('finForm').requestSubmit() })
    return p.evaluate(() => { const r = plan(); return r.missed.length > 0 && r.sim.fin <= 960 && r.result.length + r.missed.length === 31 && r.missed.some(c => r.calc[c.p.id].cause === 'Après ton heure de fin') })
  }),
  check('Navigation lancée : le prochain arrêt ne change plus sur une simple validation', async () => {
    const p = await open(T10); await start(p)
    return p.evaluate(() => { const o = session().ordre, but = o[3]; partir(but); session().ordre = [but, ...o.filter(x => x !== but)]; routeCache = null; recalculer('test', { fort: true }); return pending()[0].id === but })
  }),
  check('Shift oublié la veille : clôture proposée à la dernière action', async () => {
    const p = await open('2026-12-29T17:00:00+01:00'); await start(p); await validate(p, 11); await p.clock.fastForward(15 * 3600000)
    await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); render() })
    if (!/toujours ouvert/.test(await p.innerText('#view'))) return false
    await p.click('text=Terminer à 17:00')
    return p.evaluate(() => shiftDay === 2 && db.sessions[1].state === 'end' && duration(db.sessions[1]) < '00:01:00')
  }),
  check('Point « Modifié » en Validé : compté comme un vrai passage', async () => {
    const p = await open(T10); await start(p); await p.evaluate(() => { edit(14); $('editform').status.value = 'Validé'; $('editform').why.value = 'x'; $('editform').requestSubmit() })
    return p.evaluate(() => point(14).status === 'Validé' && session().anchor === 14 && db.logs.at(-1).result === 'Validé')
  }),
  check('Copie de secours : une sauvegarde abîmée est récupérée', async () => {
    const p = await open(T10); await start(p); await validate(p, 14); await p.clock.runFor(2000)
    await p.evaluate(() => localStorage.setItem('virage-liege-20261228', '{"points":[')); await p.reload()
    return (await get(p, 14)).status === 'Validé' && await p.evaluate(() => localStorage.getItem('virage-illisible') !== null)
  }),
  check('Validé depuis la liste alors que le GPS est à 3 km : aucun point perdu à tort', async () => {
    const p = await open(T10); await start(p); await validate(p, 8); await p.clock.runFor(8000)
    return p.evaluate(F => !!fresh() && plan().missed.map(c => c.p.id).sort().join() === F, FERMES)
  }),
  // ---- Voiture, trajets, matériel ----
  check('Écoute GPS figée : l’app redemande la position toutes les 5 secondes', async () => {
    const p = await open(T10); await start(p)
    await p.evaluate(() => { navigator.geolocation.clearWatch(watch); navigator.geolocation.watchPosition = () => 0; window.gpsXY = [50.6241, 5.5667]; window.gpsDemandes = 0 })
    await p.clock.runFor(21000)
    return p.evaluate(() => gpsDemandes >= 3 && dist(plan().S.xy, [50.6241, 5.5667]) < .05 && Date.now() - fix.at < 11000)
  }),
  check('Après validation : la suite part de ta position, pas de l’établissement', async () => {
    const p = await open(T10); await start(p); await validate(p, 8); await p.clock.runFor(200)
    return p.evaluate(() => dist(plan().S.xy, [50.6451, 5.5734]) < .05 && plan().S.voiture !== undefined && !(session().voiture && dist(session().voiture, geo(point(8))) < .6))
  }),
  check('Signal perdu : la dernière position vue est gardée', async () => {
    const p = await open(T10); await start(p)
    return p.evaluate(() => { positionRatee({ code: 3 }, generation); if (!fresh()) return false; fix = { ...fix, at: Date.now() - 200000 }; vu = { xy: [50.63, 5.57], at: Date.now() - 200000 }; session().anchor = 14; session().anchorA = Date.now() - 600000; routeCache = null
      const garde = plan().S.xy.join() === '50.63,5.57'; session().anchorA = Date.now(); routeCache = null; return garde && plan().S.xy.join() === geo(point(14)).join() && !JSON.stringify(db).includes('50.63,5.57') })
  }),
  check('Retour de Waze : la voiture a roulé avec toi ; à pied, elle reste', async () => {
    const p = await open(T10); await start(p)
    return p.evaluate(() => { const s = session(), t = Date.now(), A = [50.6451, 5.5734], B = [50.6241, 5.5667], C = [50.6286, 5.5667]
      s.voiture = A; s.voitureSure = false; jalon = { xy: A, at: t - 600000 }; mouvement({ xy: B, at: t, acc: 10 }); if (dist(s.voiture, B) > .01) return false
      jalon = { xy: B, at: t }; mouvement({ xy: C, at: t + 480000, acc: 10 }); return dist(s.voiture, B) < .01 })
  }),
  check('Aucune question sur la voiture : à plus de 15 min à pied, elle est avec toi', async () => {
    const p = await open(T10); await start(p)
    await p.evaluate(() => { const s = session(); s.voiture = [50.6241, 5.5667]; s.voitureSure = true; s.voitureDoute = { id: 24 }; routeCache = null; render() })
    if (await p.locator('.question').count() || /J’y suis déjà|à pied \?/.test(await p.innerText('#view'))) return false
    return p.evaluate(() => plan().S.voiture === null && plan().result[0].retour === 0)
  }),
  check('À pied entre deux voisins : la voiture reste où elle est garée', async () => {
    const p = await open(T10); await start(p)
    return p.evaluate(() => { const s = session(), t = Date.now(), A = [50.6451, 5.5734]; s.voiture = A; s.voitureSure = false; s.aPied = true; jalon = { xy: A, at: t }
      for (let i = 1; i <= 60; i++) mouvement({ xy: [A[0] - i * .00006, A[1]], at: t + i * 5000, acc: 8 }, 1.3)
      const B = [A[0] - .0036, A[1]]; fix = { xy: B, at: Date.now(), acc: 8 }; routeCache = null; return s.voiture === A && plan().S.voiture === A && Moteur.pied(B, A) > 2 })
  }),
  check('Embouteillage : arrêté cinq minutes puis au pas, la voiture reste avec toi', async () => {
    const p = await open(T10); await start(p)
    return p.evaluate(() => { const s = session(), t = Date.now(), A = [50.6330, 5.6100]; delete s.aPied; voitureSuit(A); jalon = { xy: A, at: t }
      const f = (i, x) => { fix = { xy: [A[0] + x, A[1]], at: t + i * 5000, acc: 8 }; allure = x ? 1 : 0; mouvement(fix, allure); presence() }
      for (let i = 1; i <= 60; i++) f(i, 0); for (let i = 1; i <= 60; i++) f(60 + i, i * .00006)
      fix.at = Date.now(); routeCache = null; return !s.aPied && plan().S.voiture === null && plan().result[0].retour === 0 })
  }),
  check('Garé, vu à un établissement, puis à pied : la marche de retour est estimée', async () => {
    const p = await open(T10); await start(p)
    return p.evaluate(() => { const s = session(), q = geo(point(8)), A = [q[0] + .002, q[1]]; voitureSuit(A); if (voitureConnue(s, q)) return false; fix = { xy: q, at: Date.now(), acc: 8 }; allure = 0; presence(); return s.aPied && voitureConnue(s, q) === A })
  }),
  check('App fermée pendant la route : à l’arrivée, la voiture est garée là', async () => {
    const p = await open(T10); await start(p)
    return p.evaluate(() => { const s = session(), q = geo(point(8)), pres = [q[0] + .0008, q[1]]; s.voiture = [q[0] + .008, q[1]]; vu.auto = 8; jalon = { xy: s.voiture, at: Date.now() - 900000 }; mouvement({ xy: pres, at: Date.now(), acc: 10 }); return s.voiture === pres && !vu.auto })
  }),
  check('Arrivée : « Tu es sur place », sans rien valider', async () => {
    const p = await open(T10); await start(p)
    await p.evaluate(() => { window.gpsXY = geo(point(pending()[0].id)); navigator.geolocation.clearWatch(watch); navigator.geolocation.watchPosition = () => 0 }); await p.clock.runFor(22000)
    return /Tu es sur place/.test(await p.innerText('#tripStart')) && p.evaluate(() => pts.every(q => q.day !== 1 || q.status === 'À faire'))
  }),
  check('À un autre établissement : proposé ; quitté sans valider : rappelé ; en voiture : rien', async () => {
    const p = await open(T10); await start(p)
    const r = await p.evaluate(() => { const s = session(), a = 8; s.ordre = [2, ...s.ordre.filter(x => x !== 2)]; const f = (xy, at) => { fix = { xy, at, acc: 8 }; routeCache = null; presence(); return bandeauIci() }
      allure = 10; const roule = f(geo(point(a)), Date.now()); allure = 0; const la = f(geo(point(a)), Date.now()); vu.passes[a].debut -= 90000
      const loin = f([geo(point(a))[0] + .004, geo(point(a))[1] + .004], Date.now()); return [roule, la, loin] })
    return !/n° ?8|Switch/.test(r[0]) && /Tu es à.*validatePoint|validatePoint\(8\).*Tu es à/.test(r[1]) && /validatePoint\(8\).*Passé à/.test(r[2])
  }),
  check('Plusieurs points validés d’un coup : aucun point perdu, voiture cohérente', async () => {
    const p = await open(T10); await start(p); const l = await p.evaluate(() => session().ordre.slice(0, 4)); for (const id of l) await validate(p, id); await p.clock.runFor(2000)
    return p.evaluate(([l, F]) => l.every(id => point(id).status === 'Validé') && dist(plan().S.xy, fresh()) < .01 && plan().missed.map(c => c.p.id).sort().join() === F && plan().result[0].retour <= 15, [l, FERMES])
  }),
  check('Suivi GPS : aucun appel à l’IA quand seule la position change', async () => {
    let n = 0; const p = await open(T10, { ia: () => { n++; return null } }); await start(p); await p.clock.runFor(5000); const avant = n; await p.clock.runFor(50000); return n === avant
  }),
  check('Place supposée : oubliée si tu es loin', async () => {
    const p = await open(T10); await start(p)
    return p.evaluate(() => { const s = session(); s.voiture = [50.6241, 5.5667]; s.voitureSure = false; routeCache = null; return plan().S.voiture === null })
  }),
  check('Waze vers un arrêt en voiture : la voiture suit, sans question', async () => {
    const p = await open(T10, { xy: [50.6457, 5.5796] }); await start(p)
    return p.evaluate(() => { gareIci(); const s = session(); s.ordre = [8, ...s.ordre.filter(x => x !== 8)]; routeCache = null; if (plan().result[0].mode !== 'voiture') return false
      partir(8); conclure(8, 'Validé'); return !s.voitureDoute && dist(s.voiture, geo(point(8))) < .6 })
  }),
  check('Retour à la voiture compté dans le trajet suivant', async () => {
    const p = await open(T10); await start(p)
    return p.evaluate(() => { const T = a => TR.noeuds[a], q = geo(point(1)), a = Moteur.trajet(geo(point(24)), T('P:B'), q), b = Moteur.trajet(geo(point(24)), geo(point(24)), q); return a.mode === 'voiture' && a.retour >= 8 && a.minutes > b.minutes })
  }),
  check('Paniers portés par deux : repasser à la voiture au troisième', async () => {
    const p = await open(T10); await start(p)
    return p.evaluate(() => { const S = situation(), l = [18, 54, 21].map(id => S.points.find(q => q.id === id)), X = n => Moteur.simuler({ ...S, index: null, depart: 740, xy: geo(point(18)), voiture: TR.noeuds['P:C'], portes: n, points: l.map(q => ({ ...q, panier: true })) }, [18, 54, 21]).etapes.map(e => e.materiel).join()
      return X(2) === 'false,false,true' && X(0) === 'false,false,false' })
  }),
  check('Ponts et rues comptés : traverser la Meuse prend plus que la ligne droite', async () => {
    const p = await open(T10)
    return p.evaluate(() => { const a = geo(point(31)), b = geo(point(28)); return Moteur.pied(a, b) >= 14 && dist(a, b) < .85 && Object.keys(TR.noeuds).filter(k => pts.some(q => q.addr === k)).length >= 50 })
  }),
  check('Adresse ajoutée : vraies durées demandées sans envoyer ta position', async () => {
    const p = await open(T10); const vus = []
    await p.context().route(/openstreetmap\.de/, r => { vus.push(r.request().url()); const n = r.request().url().split(';').length, m = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i === j ? 0 : 300)); return r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { code: 'Ok', durations: m, distances: m } }) })
    await start(p); await p.evaluate(() => { pts.push({ id: 101, day: 1, name: 'Neuf', addr: 'Rue Neuve 1, 4000 Liège', hours: '10h–20h', time: '12:00', status: 'À faire', facing: 'Oui' }); db.places = { 'Rue Neuve 1, 4000 Liège': [50.6333, 5.5777] }; window.fini = completerTrajets() })
    await p.clock.runFor(2000); await p.evaluate(() => window.fini)
    return vus.length === 2 && !vus.some(u => u.includes('5.5734,50.6451')) && await p.evaluate(() => Moteur.pied(geo(point(101)), geo(point(18))) === 6 && !!JSON.parse(localStorage.getItem('virage-trajets')))
  }),
  check('N° 11 : mention F2F noir et Full Facing gardés, rattrapage à confirmer', async () => {
    const p = await open(T10)
    return p.evaluate(() => { const h = detail(point(11)); return point(11).note === 'F2F noir' && point(11).facing === 'Oui' && /Rattrapage à confirmer/.test(h) && !point(11).f2f && duree(point(11)) === 7 })
  }),
  check('Zone par zone : tout le secteur Guillemins, puis Liège', async () => {
    const p = await open(T10); await start(p)
    return p.evaluate(() => { const sud = [14, 13, 11, 12, 10, 8, 9, 15], S0 = { ...situation(), index: null, voiture: null }
      for (const [xy, h] of [[[50.6421, 5.5684], 540], [[50.6421, 5.5684], 650], [[50.6241, 5.5667], 540], [[50.6241, 5.5667], 650]]) {
        const o = Moteur.optimiser({ ...S0, index: null, xy, depart: h, points: S0.points.filter(q => ![37, 38].includes(q.id)) })
        if (o.slice(0, 9).filter(id => sud.includes(id)).length !== 8) throw Error(h + ' ' + o.join())
      } return true })
  }),
  check('Voisin à 4 min : à pied, sans retour à la voiture', async () => {
    const p = await open(T10)
    return p.evaluate(() => Moteur.trajet(geo(point(10)), geo(point(14)), geo(point(8)), { place: TR.noeuds['P:F'] }).mode === 'pied')
  }),
  // ---- Plusieurs journées ----
  check('Chaque changement réoptimise toutes les journées concernées', async () => {
    const p = await open(T10); await start(p); await p.clock.runFor(500)
    const etapes = {
      'report au lendemain': () => reporterJour(31, 2),
      'point de demain fait aujourd’hui': () => conclure(26, 'Validé'),
      'annulation': () => annulerDernier(26),
      'avance': () => { proches = [point(30)]; avancer(true) },
      'changement de jour et d’heure': () => { changeTime(52); $('moveForm').dest.value = '2'; $('moveForm').time.value = '18:00'; $('moveForm').requestSubmit() },
      'horaires modifiés demain': () => { edit(42); $('editform').hours.value = '19h–23h'; $('editform').why.value = 'x'; $('editform').requestSubmit() },
      'point ajouté demain': () => { edit(); const f = $('editform'); f.day.value = '2'; f.name.value = 'Neuf'; f.addr.value = 'Rue des Clarisses 48, 4000 Liège'; f.hours.value = '10h–20h'; f.why.value = 'x'; f.requestSubmit() },
      'fermeture': () => conclure(pending()[0].id, 'Fermé'),
      'exclusion': () => { point(43).day = 3; point(43).status = 'Exclu'; save() }
    }
    for (const [nom, f] of Object.entries(etapes)) {
      await p.evaluate(f); await p.clock.runFor(1500)
      const r = await p.evaluate(() => [1, 2].map(d => {
        const s = session(d), l = pts.filter(q => q.day === d && q.status === 'À faire').map(q => q.id), S = d === shiftDay ? situation() : situationPrevue(d), a = Moteur.simuler(S, s.ordre), b = Moteur.simuler(S, Moteur.optimiser(S))
        return { d, cle: s.optCle === cleJour(d), memes: [...s.ordre].sort().join() === [...l].sort().join(), perte: a.manques.length - b.manques.length, retard: a.fin - b.fin }
      }))
      const mal = r.find(x => !x.cle || !x.memes || x.perte > 0 || x.retard > 15); if (mal) throw Error(nom + ' ' + JSON.stringify(mal))
    }
    return true
  }),
  check('Journée suivante recalculée même quand le shift n’est pas lancé', async () => {
    const p = await open(T10); await p.clock.runFor(1000); const a = await p.evaluate(() => session(2).ordre.join())
    await p.evaluate(() => reporterJour(28, 2)); await p.clock.runFor(1000)
    return p.evaluate(a => session(2).ordre.includes(28) && !session(1).ordre.includes(28) && session(2).ordre.join() !== a && (session(2).prevu[28] >= 1080 || session(2).prevu[28] < 870), a)
  }),
  check('Carte : dessinée sans réseau, tracé jusqu’à l’arrêt, rapide', async () => {
    const p = await open(T10); await start(p)
    const r = await p.evaluate(() => { const c = $('fond'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; const t = [1, 3, 5].map(i => parseInt(COULEURS.trait.slice(i, i + 2), 16)); let bleu = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === t[0] && d[i + 1] === t[1] && d[i + 2] === t[2]) bleu++
      const l = chemin([50.633, 5.57], geo(point(6))), but = surCarte(geo(point(6))), fin = [l.at(-1), ...l.hors.map(h => h[1])].find(q => Math.hypot(q[0] - but[0], q[1] - but[1]) < 1) || [0, 0]; return { bleu, n: l.length, bon: Math.hypot(fin[0] - but[0], fin[1] - but[1]) < 1 } })
    return r.bleu > 200 && r.n > 20 && r.bon
  }),
  check('Clair et sombre : choix gardé après fermeture, automatique par défaut, données intactes', async () => {
    const p = await open(T10); await start(p)
    const etat = () => p.evaluate(() => [document.documentElement.dataset.theme, getComputedStyle(document.body).backgroundColor, COULEURS === THEMES[document.documentElement.dataset.theme]])
    const a = await etat(); await p.emulateMedia({ colorScheme: 'dark' }); await p.waitForFunction(() => document.documentElement.dataset.theme === 'sombre' && COULEURS === THEMES.sombre); const b = await etat()
    const avant = await p.evaluate(() => { choisirTheme('clair'); return localStorage.getItem('virage-liege-20261228').length }); await p.reload(); await p.waitForFunction(() => typeof COULEURS !== 'undefined' && document.getElementById('fond') && decor.vu); const c = await etat()
    return a[0] === 'clair' && b[0] === 'sombre' && c[0] === 'clair' && a[1] === c[1] && a[1] !== b[1] && a[2] && b[2] && c[2] && await p.evaluate(n => localStorage.getItem('virage-liege-20261228').length >= n * .9 && session().state === 'on', avant)
  }),
  check('Trajets : carte déplacée au doigt, arrêt touché, étapes, retour à toute la route', async () => {
    const p = await open(T10); await start(p); await p.evaluate(() => go(1, 1))
    await p.mouse.move(200, 300); await p.mouse.down(); await p.mouse.move(120, 240, { steps: 4 }); await p.mouse.up()
    if (!await p.evaluate(() => vueCarte && !$('recentrer').hidden && etape === 0)) return 'glissement'
    await p.click('#recentrer'); if (await p.evaluate(() => vueCarte)) return 'recentrer'
    const [x, y] = await p.evaluate(() => { const c = $('fond').cibles.find(c => c[2] === 0), b = $('fond').getBoundingClientRect(); return [c[0] + b.left, c[1] + b.top] })
    await p.mouse.click(x, y); const e = await p.evaluate(() => etape); if (e < 1) return 'arrêt touché'
    await p.click('[aria-label="Étape suivante"]'); if (await p.evaluate(() => etape) !== e + 1) return 'suivante'
    const nom = await p.evaluate(() => plan().result[etape - 1].p.name); if (!(await p.innerText('.fiche')).includes(nom)) return 'nom'
    await p.click('text=Voir toute la route'); return p.evaluate(() => etape === 0)
  }),
  check('Carte : ma vraie position pendant le shift seulement, la carte survit aux redessins', async () => {
    const p = await open(T10); const avant = await p.evaluate(() => [maPosition(), watch, gpsDemandes].join())
    await start(p); const vu = await p.evaluate(() => maPosition()?.join())
    const garde = await p.evaluate(() => { const c = $('fond'); render(); refreshRoute(); const un = $('fond') === c; go(shiftDay, 1); return un && $('fond') === c && document.querySelectorAll('#fond,#recentrer,.home>.panneau').length === 3 })
    await p.evaluate(() => shift('pause')); const pause = await p.evaluate(() => maPosition())
    const q = await open(T10, { gps: false }); await start(q); const sans = await q.evaluate(() => { const m = maPosition(); recentrer(); return m === null && /Position bloquée/.test($('toast').textContent) })
    return avant === ',,0' && vu === '50.6451,5.5734' && garde && pause === null && sans || [avant, vu, garde, pause, sans].join(' | ')
  }),
  check('Carte : une fin de geste perdue ne dérègle ni le glissement ni le zoom', async () => {
    const p = await open(T10); await start(p)
    return p.evaluate(() => {
      const c = $('fond'), ev = (type, id, x, y, isPrimary) => { const e = new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, isPrimary, bubbles: true }); c.dispatchEvent(e) }
      c.setPointerCapture = () => {}
      ev('pointerdown', 1, 100, 100, true); ev('pointermove', 1, 120, 120, true) // aucune fin reçue
      const z = c.echelle; ev('pointerdown', 2, 200, 150, true); const x = vueCarte.x
      ev('pointermove', 2, 240, 150, true); const bien = Math.abs((x - vueCarte.x) * z - 40) < .5 && c.echelle === z
      document.dispatchEvent(new TouchEvent('touchend', { touches: [] })); return bien && !doigts.size || [(x - vueCarte.x) * z, c.echelle / z, doigts.size].join()
    })
  }),
  check('Tracé : suit les petites rues hors de Liège, pointillés là où aucune route n’est connue', async () => {
    const p = await open(T10); return p.evaluate(() => {
      preparerFond(); relierRues(); cheminsConnus.clear()
      // Une grande route de l'app, loin de Liège, et un morceau de carte fabriqué autour : la même route, plus une rue en équerre.
      const L = FOND.liens, N = FOND.noeuds, place = q => { const [lat, lon] = surTerre(...q), n = 2 ** 14, gx = (lon + 180) / 360 * n, gy = (180 - mercator(lat) / UNITE) / 360 * n, tx = Math.floor(gx), ty = Math.floor(gy), x = Math.round((gx - tx) * 4096), y = Math.round((gy - ty) * 4096); return { tx, ty, x, y, sx: x > 2048 ? -1 : 1, sy: y > 2048 ? -1 : 1 } }
      const n = 2 ** 14, c = 360 / n * UNITE / 4096, i = L.findIndex((l, i) => { const o = place(N[i]); return l.length === 2 && l.every(q => q[2] === 1) && surRoute([N[i][0] + o.sx * 900 * c, N[i][1] + o.sy * 900 * c]).e > 80 }), { tx, ty, x, y, sx, sy } = place(N[i])
      const v = n => { const o = []; while (n > 127) { o.push(n % 128 + 128); n = Math.floor(n / 128) } return [...o, n] }, b = (k, o) => [k * 8 + 2, ...v(o.length), ...o], t = s => [...new TextEncoder().encode(s)], z = n => n < 0 ? -2 * n - 1 : 2 * n
      const objet = (c, l) => { let a = 0, d = 0; const g = []; l.forEach((q, j) => { if (j < 2) g.push(j ? (l.length - 1) * 8 + 2 : 9); g.push(z(q[0] - a), z(q[1] - d)); [a, d] = q }); return b(2, [...b(2, [0, c]), 24, 2, ...b(4, g.flatMap(v))]) }
      const coin = [x + sx * 900, y], bout = [x + sx * 900, y + sy * 900]
      const tuile = b(3, [...b(1, t('transportation')), ...objet(0, [[x, y], coin]), ...objet(1, [coin, bout]), ...b(3, t('class')), ...b(4, b(1, t('primary'))), ...b(4, b(1, t('minor')))])
      const de = surTerre(N[i][0] + sx * 900 * c, N[i][1] + sy * 900 * c), but = [50.6451, 5.5734]
      const avant = chemin(de, but), pointille = avant.hors.length > 0
      ajouterRues(new Uint8Array(tuile), 14, tx, ty); relierRues(); cheminsConnus.clear()
      const l = chemin(de, but), tour = l.some(q => Math.hypot(q[0] - N[i][0] - sx * 900 * c, q[1] - N[i][1]) < 3), loin = chemin([48.85, 2.35], but)
      return pointille && tour && !l.hors.some(h => Math.hypot(h[0][0] - l[0][0], h[0][1] - l[0][1]) < 1) && !loin.length && loin.hors.length === 1 || [i, pointille, tour, l.length, JSON.stringify(l.hors), loin.length].join(' ')
    })
  }),
  check('Carte : pincer garde l’endroit sous les doigts, deux touches agrandissent, partout', async () => {
    const p = await open(T10); await start(p)
    for (const onglet of [0, 1]) {
      const r = await p.evaluate(async v => { go(1, v); const c = $('fond'), att = ms => new Promise(f => setTimeout(f, ms)), ev = (t, id, x, y) => c.dispatchEvent(new PointerEvent(t, { pointerId: id, clientX: x, clientY: y, bubbles: true })); c.setPointerCapture = () => {}
        const vu = () => decor.vu, monde = () => [fixe.cx + vueCarte.x + (150 - c.clientWidth / 2) / c.echelle, fixe.cy + vueCarte.y + (200 - c.clientHeight / 2) / c.echelle]
        zoomer(c, 1, 150, 200); peindreCarte(); const z = c.echelle, a = monde()
        ev('pointerdown', 1, 110, 200); ev('pointerdown', 2, 190, 200); for (let i = 1; i <= 10; i++) { ev('pointermove', 1, 110 - i * 3, 200); ev('pointermove', 2, 190 + i * 3, 200) } peindreCarte()
        const b = monde(), z2 = c.echelle; ev('pointerup', 1, 80, 200); ev('pointerup', 2, 220, 200)
        zoomDoux(c, .4, 150, 200); await att(900); return { gros: z2 / z, ecart: Math.hypot(a[0] - b[0], a[1] - b[1]) * z2, petit: $('fond').echelle / z2, bouton: !$('recentrer').hidden } }, onglet)
      if (!(r.gros > 1.5 && r.gros < 2 && r.ecart < 6 && r.petit < .7 && r.bouton)) return JSON.stringify([onglet, r])
    }
    await p.click('#recentrer'); return p.evaluate(() => !vueCarte)
  }),
  check('Retour : feuille précédente, fermeture, toute la route, puis Accueil ; feuille repliable', async () => {
    const p = await open(T10); await start(p); const titre = () => p.evaluate(() => modal.open ? $('sheetTitle').textContent : '')
    await p.click('.trois >> text=Plus'); const un = await titre(); await p.click('text=Fiche de l’établissement'); const deux = await titre()
    if (!un || !deux || un === deux) return 'feuilles ' + un + deux
    await p.goBack(); if (await titre() !== un) return 'première'; await p.click('text=Fiche de l’établissement'); await p.click('[aria-label="Retour"]'); if (await titre() !== un) return 'bouton'
    await p.goBack(); if (await titre()) return 'fermeture'
    await p.click('nav >> text=Trajets'); await p.click('text=Étape par étape'); await p.goBack(); if (await p.evaluate(() => page !== 1 || etape !== 0)) return 'route'
    await p.goBack(); if (await p.evaluate(() => page !== 0)) return 'accueil'
    const haut = () => p.evaluate(() => document.querySelector('.panneau').offsetHeight), h = await haut(); await p.click('.poignee'); const h2 = await haut(); if (h2 > h - 60 || !await p.isVisible('text=Waze')) return 'repli'
    const b = await p.locator('.poignee').boundingBox(); await p.mouse.move(b.x + 100, b.y + 9); await p.mouse.down(); await p.mouse.move(b.x + 100, b.y - 70, { steps: 4 }); await p.mouse.up(); return await haut() === h
  }),
  check('Priorité midi : passé le midi, jamais repoussé au soir quand c’est faisable', async () => {
    const p = await open(T10); await start(p); return p.evaluate(() => { const c = plan().result.find(c => c.p.id === 19); return !!c && c.m < 840 })
  }),
  check('Rien d’ouvert avant longtemps : pause proposée avec l’heure du départ, gardée pendant la pause', async () => {
    const p = await open(T10); await start(p)
    await p.evaluate(() => { for (const q of pts) if (q.day === 1 && q.status === 'À faire') q.id === 52 ? Object.assign(q, { fixed: true, time: '17:00' }) : q.status = 'Fermé'; session().ordre = [52]; routeCache = null; render() })
    const avant = await p.innerText('#view'), h = await p.evaluate(() => attente().depart)
    if (!/Rien d’ouvert avant 17:00/.test(avant) || !(h > 960 && h < 1020)) return false
    await p.click('text=Prendre ma pause'); return (await p.innerText('#view')).includes('Repars à ' + await p.evaluate(h => hm(h), h)) && p.evaluate(() => session().state === 'pause')
  }),
  check('Petits écrans : aucun bouton rétréci, actions toujours visibles', async () => {
    for (const [width, height] of [[320, 454], [320, 568], [375, 553], [375, 667], [390, 664], [390, 844]]) {
      const p = await open(T10); await p.setViewportSize({ width, height }); await start(p); await p.evaluate(() => { const s = session(); s.ordre = [18, ...s.ordre.filter(x => x !== 18)]; s.voitureSure = true; s.voiture = [50.6457, 5.5796]; s.voitureDoute = { id: 24 }; vu = { ...vu, passes: { 24: { debut: Date.now() - 200000, fin: Date.now() - 60000 } } }; save(); render() })
      const pb = await p.evaluate(() => { const nav = document.querySelector('nav').getBoundingClientRect().top, l = [...document.querySelectorAll('.cmd button,.cmd a,.proche')].map(e => [e.textContent.trim(), e.getBoundingClientRect()]); if (l.length < 6 || !document.querySelector('.proche')) return 'manque'
        const x = l.find(([, r]) => r.height < 43.5 || r.width < 44 || r.bottom > nav + 1 || r.right > innerWidth); if (x) return x[0] + ' ' + Math.round(x[1].height) + ' ' + Math.round(x[1].bottom) + '/' + nav
        return document.documentElement.scrollWidth > innerWidth ? 'déborde' : '' })
      await p.context().close(); if (pb) throw Error(width + '×' + height + ' ' + pb)
    }
    return true
  }),
  // ---- IA simulée : on teste la mécanique, pas la qualité d'un modèle ----
  check('IA : ordre proposé, contrôlé, puis réellement appliqué dans la liste', async () => {
    let vu; const p = await open(T10, { ia: q => { if (q.prompt !== 'automatic-reschedule') return null; vu = q.contexte; const o = q.contexte.currentOrder.filter(x => x !== q.contexte.targetStop); return { version: q.contexte.version, decision: 'REORDER', nextStopId: o[1], proposedOrder: [o[1], o[0], ...o.slice(2, 6)], deferredStops: [], warnings: [], explanation: 'Test IA', escalate: false } } })
    await start(p); await p.evaluate(() => { motif = 'no_parking'; reschedule(pending()[0].id) }); await p.clock.runFor(1000); await p.waitForFunction(() => db.ia?.some(x => x.prompt === 'automatic-reschedule'))
    const r = await p.evaluate(() => ({ j: db.ia.at(-1), n: session().ordre.length, un: pending()[0].id, d: session().decisions.at(-1) }))
    return vu.reason === 'no_parking' && r.n === 31 && (r.j.resultat === 'appliqué' ? r.d.source === 'IA' && r.d.texte === 'Test IA' : r.j.resultat === 'refusé' && !!r.j.motif)
  }),
  check('IA : proposition impossible refusée, moteur local gardé', async () => {
    const p = await open(T10, { ia: q => ({ version: q.contexte.version, decision: 'REORDER', nextStopId: 3, proposedOrder: [3, 14], deferredStops: [], warnings: [], explanation: 'x', escalate: false }) })
    await start(p); const avant = await p.evaluate(() => { reschedule(pending()[0].id); return session().ordre.join() }); await p.clock.runFor(1000); await p.waitForFunction(() => db.ia?.at(-1)?.resultat === 'refusé')
    return p.evaluate(a => session().ordre.join() === a && /inconnu/.test(db.ia.at(-1).motif) && point(3).status === 'Exclu', avant)
  }),
  check('IA : réponse tardive, le point validé entre-temps ne revient pas', async () => {
    let go; const attente = new Promise(r => go = r), p = await open(T10, { ia: async q => { if (q.prompt !== 'automatic-reschedule') return null; await attente; return { version: q.contexte.version, decision: 'REORDER', nextStopId: q.contexte.currentOrder[0], proposedOrder: q.contexte.currentOrder, deferredStops: [], warnings: [], explanation: 'tard', escalate: false } } })
    await start(p); await p.evaluate(() => reschedule(pending()[0].id)); await p.clock.runFor(1000); const id = await p.evaluate(() => pending()[0].id); await validate(p, id); await p.clock.runFor(200); go()
    await p.waitForFunction(() => db.ia?.some(x => x.prompt === 'automatic-reschedule'))
    return p.evaluate(id => point(id).status === 'Validé' && !session().ordre.includes(id) && session().ordre.length === 30, id)
  }),
  check('IA : trois validations rapprochées, une seule analyse', async () => {
    let n = 0; const p = await open(T10, { ia: q => { if (q.prompt === 'validation-review') n++; return null } })
    await start(p); await p.clock.runFor(2000); for (let i = 0; i < 3; i++) { await validate(p, await p.evaluate(() => pending()[0].id)); await p.clock.runFor(4000) }
    const avant = n; await p.clock.runFor(30000); await p.waitForFunction(() => db.ia?.some(x => x.type === 'VALIDATION')); return avant === 0 && n === 1
  }),
  check('IA : hors connexion rien ne bloque, un seul résumé au retour du réseau', async () => {
    const vus = []; const p = await open(T10, { ia: q => { vus.push(q.prompt); return null } })
    await start(p); await p.clock.runFor(2000); await p.waitForTimeout(200); vus.length = 0; await p.context().setOffline(true)
    for (let i = 0; i < 3; i++) { await validate(p, await p.evaluate(() => pending()[0].id)); await p.clock.runFor(500) }
    const horsLigne = vus.length; await p.context().setOffline(false); await p.clock.runFor(2000); await p.waitForTimeout(300)
    return horsLigne === 0 && vus.join() === 'late-route-recovery' && await p.evaluate(() => db.points.filter(q => q.day === 1 && q.status === 'Validé').length === 3)
  }),
  // ---- Feuille des 30 et 31 décembre ----
  check('Feuille ajoutée une seule fois à un téléphone déjà en service, sans rien changer d’autre', async () => {
    const o = await open(T10); await start(o); await validate(o, 14)
    const avant = await o.evaluate(() => { const d = JSON.parse(JSON.stringify(db)); d.points = d.points.filter(q => q.id < 200 && q.id !== 31).concat({ ...d.points.find(q => q.id === 31), hours: '9h–20h' }); d.applied = d.applied.filter(x => x !== 'feuille-30-31-v1'); return JSON.stringify(d) })
    const p = await open(T10, { saved: avant }); const lire = () => p.evaluate(() => [pts.length, pts.filter(q => q.id > 200).length, point(31).hours, point(14).status, db.logs.length, session().state].join())
    const un = await lire(); await p.evaluate(() => { pts.splice(pts.findIndex(q => q.id === 242), 1); save() })
    return un === [77, 22, '9h–20h', 'Validé', JSON.parse(avant).logs.length, 'on'].join() && await p.evaluate(() => { const v = localStorage.getItem(key); return db.applied.filter(x => x === 'feuille-30-31-v1').length === 1 && JSON.parse(v).points.length === 76 })
  }),
  check('Mercredi et jeudi : tout passe, chaque support est affiché', async () => {
    const p = await open('2026-12-30T08:30:00+01:00'); await p.evaluate(() => joursAJour()); await p.evaluate(() => go(4, 3)); const t = await p.innerText('#view')
    return /OXY/.test(t) && /HYDRO/.test(t) && /SHOWER/.test(t) && !/Cartes/.test(t) && await p.evaluate(() => [2, 4].every(d => !session(d).impossibles.length) && session(4).finPrevue < 960)
  }),
  check('Points en retard repris en un geste, jamais un jour de fermeture', async () => {
    const p = await open('2026-12-30T08:30:00+01:00'); await p.evaluate(() => { for (const q of pts) if (q.day < 2) q.status = [31, 55, 28, 52].includes(q.id) ? 'À faire' : 'Validé'; save(); render() })
    await p.click('text=en retard'); await p.click('text=Reprendre dès')
    return p.evaluate(() => [31, 55].every(id => point(id).day === 4) && [28, 52].every(id => point(id).day === 2) && !restes().length && [2, 4].every(d => !session(d).impossibles.length))
  }),
  check('Récap de la semaine : s’ouvre seul au dernier point, une ligne courte par point, notes résumées sur place', async () => {
    const p = await open('2026-12-31T10:00:00+01:00', { xy: [50.5423, 5.4809] })
    await p.evaluate(() => { for (const q of pts) if (q.day !== 3 && ![214, 217, 221].includes(q.id)) q.status = 'Validé'; save(); render() }); await start(p)
    await p.evaluate(() => { conclure(214, 'Validé', 'Alors le monsieur à l’accueil m’a dit de repasser demain vers 18h parce que la patronne n’est pas là'); conclure(217, 'Fermé', ''); render() }); await p.clock.runFor(5000)
    if (await p.evaluate(() => page === 2)) return 'trop tôt'
    await p.evaluate(() => { modal.close(); conclure(221, 'Validé', 'ok'); render() }); await p.clock.runFor(6000)
    const t = await p.innerText('#report'); if (!await p.evaluate(() => page === 2 && db.semaineVue)) return 'pas ouvert'
    if (!/72 points? validés?, 1 fermé, sur 73/.test(t) && !/validés, \d+ fermés?, sur 73/.test(t)) return t.slice(0, 160)
    if (!/Fun Gym · Fermé · passage à 10h00/.test(t) || !/Kineo Angleur · OK · Repasser demain vers 18h/.test(t) || !/Ideal Fitness · OK\n|Ideal Fitness · OK$/.test(t) || /monsieur/.test(t)) return t.slice(-400)
    return p.evaluate(() => { go(day, 0); return db.logs.some(l => /monsieur à l’accueil/.test(l.text)) && !semainePoints().some(q => q.status === 'À faire') })
  }),
  check('Notes résumées par l’IA : gardées si fidèles, refusées si une heure est inventée, une seule demande', async () => {
    const vus = [], p = await open('2026-12-31T10:00:00+01:00', { xy: [50.5423, 5.4809], ia: q => { if (q.prompt !== 'note-summary') return null; vus.push(q.contexte.notes); return { items: q.contexte.notes.map(n => ({ n: n.n, short: /14h/.test(n.text) ? 'Passage à 14h, accueil absent' : 'Repasser à 19h' })) } } })
    await start(p); await p.evaluate(() => { conclure(214, 'Validé', 'je suis passé vers 14h et il n’y avait vraiment personne à l’accueil pour me répondre'); conclure(221, 'Validé', 'j’ai mis les cartes au comptoir à côté de la caisse comme la dernière fois') })
    await p.clock.runFor(4000); await p.waitForTimeout(300); await p.evaluate(() => voirRecapJour(4)); await p.clock.runFor(3000); await p.waitForTimeout(200)
    const t = await p.innerText('#report'); return vus.length === 1 && vus[0].length === 4 && await p.evaluate(() => db.resumes['Aucune information sur place. Passage à 19h.'] === 'Aucune information sur place. Passage à 19h' && db.logs.some(l => /vraiment personne/.test(l.memo))) && !JSON.stringify(vus).includes('Kineo') && /Kineo Angleur — Passage à 14h, accueil absent/.test(t) && !/19h/.test(t) && /comptoir/.test(t) || (vus.length + t + JSON.stringify(await p.evaluate(() => [db.resumes, db.ia]))).replace(/\n/g, '|')
  }),
  check('Jeudi 31 : Condroz Fit et le Kineo non validé notés fermés à 14h, une seule fois ; question s’il y en a plusieurs', async () => {
    const o = await open('2026-12-31T09:00:00+01:00', { xy: [50.5423, 5.4809] }); await start(o); if (await o.evaluate(() => point(213).status !== 'À faire')) return 'avant 14h'
    const base = kineos => o.evaluate(k => { const d = JSON.parse(JSON.stringify(db)); for (const q of d.points) if (/^Kineo/.test(q.name)) q.status = k.includes(q.id) ? 'À faire' : 'Validé'; return JSON.stringify(d) }, kineos)
    const p = await open('2026-12-31T16:00:00+01:00', { saved: await base([239]) }); await p.clock.runFor(500)
    if (!await p.evaluate(() => [213, 239].every(id => point(id).status === 'Fermé') && /pas d’info sur le site/.test(etatCourt(point(239))) && point(214).status === 'Validé')) return 'un seul'
    await p.evaluate(() => { resetPoint(239); fermetures31() }); if (await p.evaluate(() => point(239).status === 'Fermé')) return 'revient'
    const q = await open('2026-12-31T16:00:00+01:00', { saved: await base([239, 242]) }); await q.clock.runFor(500)
    if (await q.evaluate(() => point(239).status !== 'À faire' || point(242).status !== 'À faire' || point(213).status !== 'Fermé')) return 'deviné'
    await q.evaluate(() => { modal.close(); voirRecapJour(4) }); await q.click('.question >> text=Barchon')
    return q.evaluate(() => point(242).status === 'Fermé' && point(239).status === 'À faire' && !document.querySelector('.question'))
  }),
  check('Heures : ajoutées jour après jour avec le total, un jour sans heures est signalé', async () => {
    const p = await open('2026-12-30T12:00:00+01:00')
    return p.evaluate(() => { for (const q of pts) if (q.day === 0) q.status = 'Validé'; db.sessions[1] = { state: 'end', begin: '08:30', end: '17:00', spans: [{ start: '08:30', end: '12:00' }, { start: '13:00', end: '17:00' }] }; db.sessions[2] = { state: 'on', start: Date.now(), begin: '10:00', spans: [{ start: '10:00', end: '11:30' }, { start: '12:00' }] }
      aEnvoyer = 'heures'; page = 2; day = shiftDay = 2; render(); const t = $('hoursText').textContent
      return /Total pour le moment, sans lundi : 9h00/.test(t) && /Lundi : à compléter/.test(t) && /Mardi : 08h30 – 12h00 \/ 13h00 – 17h00 \(7h30\)/.test(t) || t })
  }),
  check('Jeudi : lendemain du mercredi, dernier jour, supports non faits notés au récap', async () => {
    const p = await open('2026-12-31T09:00:00+01:00', { xy: [50.5423, 5.4809] }); await start(p)
    return p.evaluate(() => { if (shiftDay !== 4 || jourSuivant(2) !== 4 || jourSuivant(4) !== -1) return 'jour ' + shiftDay
      decide(214, 'Validé'); const cases = [...document.querySelectorAll('#withNote [name=reste]')].map(x => x.value).join(); modal.close(); conclure(214, 'Validé', '', { reste: ['HYDRO'] }); page = 2; day = 4; render()
      return cases === 'OXY,HYDRO,SHOWER' && /Kineo Angleur · fait en partie, reste : HYDRO/.test($('report').textContent) || cases + ' ' + $('report')?.textContent })
  })
])
await browser.close(); server.close()
console.log(broken ? `\n${broken} résultat(s) inattendu(s)` : '\nAucune régression')
process.exit(broken ? 1 : 0)
