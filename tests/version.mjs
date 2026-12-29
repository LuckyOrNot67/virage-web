// Vérifie que le téléphone recevra bien les fichiers modifiés.
// node tests/version.mjs            contrôle
// node tests/version.mjs --ecrire   met à jour les « ?v= » d'index.html et la version de sw.js
import fs from 'fs'
import crypto from 'crypto'
import path from 'path'
import { fileURLToPath } from 'url'
const racine = path.dirname(path.dirname(fileURLToPath(import.meta.url))) + '/'
const hash = t => crypto.createHash('sha256').update(t).digest('hex').slice(0, 8)
const liens = /((?:src|href)=")([\w./-]+\.(?:js|css))(\?v=[\w-]+)?"/g
const page = fs.readFileSync(racine + 'index.html', 'utf8')
const attendue = page.replace(liens, (_, a, f) => `${a}${f}?v=${hash(fs.readFileSync(racine + f))}"`)
const fichiers = [...attendue.matchAll(liens)].map(m => './' + m[2] + m[3]).concat('./manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png')
const sw = fs.readFileSync(racine + 'sw.js', 'utf8')
const version = hash(attendue + sw.replace(/const VERSION=.*\nconst FICHIERS=.*\n/, ''))
const swAttendu = sw.replace(/const VERSION=.*\nconst FICHIERS=.*\n/, () => `const VERSION='${version}'\nconst FICHIERS=${JSON.stringify(fichiers)}\n`)
if (process.argv.includes('--ecrire')) { fs.writeFileSync(racine + 'index.html', attendue); fs.writeFileSync(racine + 'sw.js', swAttendu); console.log('Version', version) }
else if (page !== attendue || sw !== swAttendu) { console.log('Versions à mettre à jour : node tests/version.mjs --ecrire'); process.exit(1) }
else console.log('Versions à jour')
