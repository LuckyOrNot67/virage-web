# Serveur privé de Virage

Garde la clé API, reconnaît ton appareil, plafonne les dépenses et conserve une copie privée de ta progression. À faire une fois, sur ordinateur, environ 15 minutes.

## 1. Clé API Claude

1. Aller sur https://platform.claude.com et créer un compte.
2. Abonnement Max, Ultra ou Team : sur https://claude.ai, dans les paramètres, réclamer les crédits API inclus et relier ce compte. Sinon : Billing, achat minimum 5 $, sans rechargement automatique.
3. Fixer une limite de dépense mensuelle.
4. API keys → Create key, nom « virage ». La garder pour l'étape 3 : elle ne se colle nulle part ailleurs.

## 2. Cloudflare (gratuit)

1. Créer un compte sur https://dash.cloudflare.com.
2. Workers & Pages → Create → importer le dépôt GitHub `virage-web`.
3. Nom : `virage`. Branche : celle indiquée par l'assistant. Root directory : `serveur`. Deploy command : `npx wrangler deploy`.
4. Déployer.

## 3. Deux secrets

Dans le Worker `virage` : Settings → Variables and Secrets → Add, type **Secret**.

- `ANTHROPIC_API_KEY` : la clé de l'étape 1.
- `CODE_ACCES` : une phrase d'au moins 12 caractères, inventée pour Virage. Longue de préférence.

Ouvrir l'adresse du Worker : `"pret":true` doit s'afficher.

## 4. Relier le téléphone

Dans Virage : Récap → Assistance, coller l'adresse du Worker et le code. Une seule fois par appareil.

Appareil perdu : changer `CODE_ACCES`. Tous les appareils sont déconnectés.

## Plafonds

`PLAFOND_JOUR_USD` (1) et `PLAFOND_MOIS_USD` (10), dans `wrangler.toml` ou Settings. Au-delà, l'app continue avec son moteur.
