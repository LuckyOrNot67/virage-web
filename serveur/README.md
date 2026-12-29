# Serveur privé de Virage

Garde la clé API, reconnaît ton appareil, plafonne les dépenses et conserve une copie privée de ta progression. À faire une fois, sur ordinateur, environ 15 minutes.

## 1. Clé API Claude

1. Aller sur https://platform.claude.com et créer un compte.
2. Abonnement Max, Ultra ou Team : sur https://claude.ai, dans les paramètres, réclamer les crédits API inclus et relier ce compte. Sinon : Billing, achat minimum 5 $, sans rechargement automatique.
3. Fixer une limite de dépense mensuelle.
4. API keys → Create key, nom « virage ». La garder pour l'étape 3 : elle ne se colle nulle part ailleurs.

## 2. Cloudflare (gratuit)

1. Créer un compte sur https://dash.cloudflare.com, puis ouvrir une fois Workers & Pages pour choisir l'adresse `….workers.dev`.
2. My Profile → API Tokens → Create Token → modèle « Edit Cloudflare Workers », limité à ce compte, avec une date de fin.
3. Prévenir l'assistant. Il ouvre un formulaire sécurisé pour ce jeton : ne pas le coller dans la conversation. L'assistant déploie ensuite avec `npx wrangler deploy`.

Le déploiement publie aussi la version de test de l'app (`preparer.mjs`), à la même adresse.

## 3. Deux secrets

Dans le Worker `virage` : Settings → Variables and Secrets → Add, type **Secret**, puis Deploy.

- `ANTHROPIC_API_KEY` : la clé de l'étape 1.
- `CODE_ACCES` : une phrase d'au moins 12 caractères, inventée pour Virage. Longue de préférence.

Ouvrir l'adresse du Worker suivie de `/etat` : `"pret":true` doit s'afficher.

## 4. Version de test sur l'iPhone

Ouvrir l'adresse du Worker dans Safari, Partager → Sur l'écran d'accueil. L'icône s'appelle « Virage Test » et l'app porte un badge TEST. L'ouvrir depuis cette icône, puis Récap → Assistance et saisir le code. Son stockage est séparé : la version principale et sa progression ne sont pas touchées.

Comparer : Récap → Assistance → Comparer avec et sans IA.

Appareil perdu : changer `CODE_ACCES`. Tous les appareils sont déconnectés.

## Plafonds

`PLAFOND_JOUR_USD` (1) et `PLAFOND_MOIS_USD` (10), dans `wrangler.toml` ou Settings. Au-delà, l'app continue avec son moteur.
