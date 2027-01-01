// Seul point d'entrée de l'IA. Garde la clé, reconnaît l'appareil, plafonne les dépenses, conserve une copie privée.
// Il ne sait faire que trois choses : relier un appareil, demander une décision, garder ou rendre une copie.
import Anthropic from '@anthropic-ai/sdk'
import { DurableObject } from 'cloudflare:workers'
import { PROMPTS, requete, cout } from './prompts.js'
import APP from '../public/app.mjs'

// Fichiers publics de la version de test : aucun secret, aucune progression.
function fichier(chemin) {
  const nom = chemin === '/' ? 'index.html' : chemin === '/comparer' ? 'comparer.html' : chemin.slice(1)
  if (!Object.hasOwn(APP, nom)) return null
  const f = APP[nom]
  return new Response(Uint8Array.from(atob(f.base64), c => c.charCodeAt(0)), { headers: { 'content-type': f.type, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' } })
}

const enc = new TextEncoder()
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('')
async function signer(code, texte) {
  const k = await crypto.subtle.importKey('raw', enc.encode('virage:' + code), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(texte)))
}
async function egal(a, b) {
  const [x, y] = await Promise.all([a, b].map(v => crypto.subtle.digest('SHA-256', enc.encode(String(v)))))
  return crypto.subtle.timingSafeEqual(x, y)
}

export default {
  async fetch(req, env) {
    const origine = req.headers.get('origin'), permise = [env.ORIGINE, 'http://localhost:8123', new URL(req.url).origin].includes(origine)
    const h = { 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'origin', ...(permise ? { 'access-control-allow-origin': origine, 'access-control-allow-headers': 'content-type, authorization', 'access-control-allow-methods': 'GET, POST, PUT', 'access-control-max-age': '86400' } : {}) }
    const dire = (v, status = 200) => new Response(JSON.stringify(v), { status, headers: h })
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h })
    const chemin = new URL(req.url).pathname
    try {
      if (chemin === '/etat') return dire({ virage: 'ok', pret: !!(env.ANTHROPIC_API_KEY && env.CODE_ACCES) })
      const page = req.method === 'GET' ? fichier(chemin) : null
      if (page) return page
      if (!env.CODE_ACCES || env.CODE_ACCES.length < 12) return dire({ erreur: 'CODE_ACCES absent ou trop court (12 caractères minimum)' }, 503)
      if (Number(req.headers.get('content-length')) > 1_500_000) return dire({ erreur: 'trop volumineux' }, 413)
      const m = env.MEMOIRE.get(env.MEMOIRE.idFromName('principal'))
      if (chemin === '/appareil' && req.method === 'POST') {
        if (!(await m.essai())) return dire({ erreur: 'Trop d’essais. Réessaie dans une heure.' }, 429)
        const { code } = await req.json()
        if (!(await egal(code, env.CODE_ACCES))) return dire({ erreur: 'Code incorrect' }, 401)
        const id = crypto.randomUUID()
        return dire({ jeton: id + '.' + await signer(env.CODE_ACCES, id) })
      }
      const [id, sceau] = (req.headers.get('authorization') || '').replace(/^Bearer /, '').split('.')
      if (!id || !sceau || !(await egal(sceau, await signer(env.CODE_ACCES, id)))) return dire({ erreur: 'appareil non reconnu' }, 401)
      if (chemin === '/copie' && req.method === 'PUT') {
        const v = await req.json()
        if (!Array.isArray(v.db?.points) || !Array.isArray(v.db?.logs)) return dire({ erreur: 'copie invalide' }, 400)
        await m.garder(v.db.logs.length, JSON.stringify(v.db)); return dire({ ok: true })
      }
      if (chemin === '/copie' && req.method === 'GET') { const c = await m.derniere(); return c ? dire({ at: c.at, logs: c.logs, db: JSON.parse(c.texte) }) : dire({ erreur: 'aucune copie' }, 404) }
      if (chemin === '/decision' && req.method === 'POST') return await decider(req, env, m, dire)
      return dire({ erreur: 'introuvable' }, 404)
    } catch (e) {
      console.error(e?.name, e?.status, e?.message)
      return dire({ erreur: 'erreur du serveur' }, 500)
    }
  }
}

async function decider(req, env, m, dire) {
  const q = await req.json(), niveau = [1, 2, 3].includes(q.niveau) ? q.niveau : 2
  if (!Object.hasOwn(PROMPTS, q.prompt) || !q.contexte || JSON.stringify(q.contexte).length > 120_000) return dire({ erreur: 'demande invalide' }, 400)
  if (!env.ANTHROPIC_API_KEY) return dire({ erreur: 'clé API absente' }, 503)
  // Une réserve est prise avant l'appel, puis corrigée au coût réel : deux demandes simultanées ne dépassent pas le plafond.
  const { modele, corps } = requete(q.prompt, niveau, q.contexte)
  const reserve = (JSON.stringify(corps).length / 3 * modele.prix.ecrit + corps.max_tokens * modele.prix.out) / 1e6
  const place = await m.reserver(reserve, Number(env.PLAFOND_JOUR_USD) || 1, Number(env.PLAFOND_MOIS_USD) || 10)
  if (!place) return dire({ erreur: 'plafond de dépense atteint' }, 429)
  const t0 = Date.now(), client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 90_000, ...(env.ANTHROPIC_BASE_URL ? { baseURL: env.ANTHROPIC_BASE_URL } : {}) })
  const base = { modele: modele.id, version: PROMPTS[q.prompt].version }
  let r
  try { r = await client.messages.create(corps) } catch (e) {
    // Facturation incertaine après un délai dépassé : la réserve est gardée. Sinon elle est rendue.
    const refuse = Number(e?.status) >= 400
    if (refuse) await m.corriger(place, 0)
    console.error('modèle', e?.status, e?.message)
    return dire({ erreur: refuse ? 'modèle indisponible (' + e.status + ')' : 'modèle injoignable', mesure: base }, 502)
  }
  const u = r.usage || {}, usd = cout(modele, u)
  await m.corriger(place, usd)
  const mesure = { ...base, entree: u.input_tokens, cache: u.cache_read_input_tokens || 0, sortie: u.output_tokens, cout: usd, msModele: Date.now() - t0 }
  if (r.stop_reason !== 'end_turn') return dire({ erreur: 'réponse inutilisable (' + r.stop_reason + ')', mesure }, 502)
  try { return dire({ decision: JSON.parse(r.content.filter(b => b.type === 'text').map(b => b.text).join('')), mesure }) } catch { return dire({ erreur: 'réponse illisible', mesure }, 502) }
}

// Stockage privé : dépenses, essais de connexion, copies de la progression.
export class Memoire extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql
    this.sql.exec('CREATE TABLE IF NOT EXISTS depenses(id INTEGER PRIMARY KEY AUTOINCREMENT, jour TEXT, usd REAL); CREATE TABLE IF NOT EXISTS essais(at INTEGER); CREATE TABLE IF NOT EXISTS copies(at INTEGER PRIMARY KEY, logs INTEGER, texte TEXT)')
  }
  essai() {
    const t = Date.now()
    this.sql.exec('DELETE FROM essais WHERE at<?', t - 3600000)
    if (this.sql.exec('SELECT count(*) n FROM essais').one().n >= 10) return false
    this.sql.exec('INSERT INTO essais VALUES(?)', t); return true
  }
  reserver(usd, jourMax, moisMax) {
    const j = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Brussels' })
    const total = p => this.sql.exec('SELECT coalesce(sum(usd),0) n FROM depenses WHERE jour LIKE ?', p + '%').one().n
    if (total(j) + usd > jourMax || total(j.slice(0, 7)) + usd > moisMax) return 0
    this.sql.exec('INSERT INTO depenses(jour,usd) VALUES(?,?)', j, usd)
    return this.sql.exec('SELECT last_insert_rowid() n').one().n
  }
  corriger(id, usd) { this.sql.exec('UPDATE depenses SET usd=? WHERE id=?', usd, id) }
  garder(logs, texte) {
    this.sql.exec('INSERT OR REPLACE INTO copies VALUES(?,?,?)', Date.now(), logs, texte)
    this.sql.exec('DELETE FROM copies WHERE at NOT IN (SELECT at FROM copies ORDER BY at DESC LIMIT 40)')
  }
  derniere() { return this.sql.exec('SELECT * FROM copies ORDER BY at DESC LIMIT 1').toArray()[0] || null }
}
