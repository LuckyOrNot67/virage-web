// Prépare la version de test servie par le même serveur : copie de l'app, marquée TEST, reliée à ce serveur.
// Lancé automatiquement par « wrangler deploy ». La version principale (GitHub Pages) n'est pas concernée.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
const ici = import.meta.dirname, racine = path.dirname(ici), cible = path.join(ici, 'public')
fs.rmSync(cible, { recursive: true, force: true }); fs.mkdirSync(path.join(cible, 'tests'), { recursive: true })
for (const f of fs.readdirSync(racine)) if (/\.(html|js|css|png|svg|webmanifest)$/.test(f)) fs.copyFileSync(path.join(racine, f), path.join(cible, f))
fs.copyFileSync(path.join(racine, 'tests/cas.js'), path.join(cible, 'cas.js'))
fs.copyFileSync(path.join(ici, 'comparer.html'), path.join(cible, 'comparer.html'))
const ecrire = (f, g) => fs.writeFileSync(path.join(cible, f), g(fs.readFileSync(path.join(cible, f), 'utf8')))
ecrire('config.js', t => t.replace("serveur:'',essai:false", 'serveur:location.origin,essai:true'))
if (!fs.readFileSync(path.join(cible, 'config.js'), 'utf8').includes('essai:true')) throw Error('config.js inattendu')
ecrire('manifest.webmanifest', t => { const m = JSON.parse(t); return JSON.stringify({ ...m, name: 'Virage Test', short_name: 'Virage Test' }) })
ecrire('index.html', t => t.replace('content="Virage">', 'content="Virage Test">').replace('<title>Virage', '<title>TEST Virage'))
fs.copyFileSync(path.join(racine, 'tests/version.mjs'), path.join(cible, 'tests/version.mjs'))
execFileSync(process.execPath, [path.join(cible, 'tests/version.mjs'), '--ecrire'], { stdio: 'inherit' })
fs.rmSync(path.join(cible, 'tests'), { recursive: true })
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json' }
const app = Object.fromEntries(fs.readdirSync(cible).map(f => [f, { type: TYPES[f.split('.').pop()], base64: fs.readFileSync(path.join(cible, f)).toString('base64') }]))
fs.writeFileSync(path.join(cible, 'app.mjs'), 'export default ' + JSON.stringify(app) + '\n')
