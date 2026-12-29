# Instructions communes aux assistants IA

Valable pour Claude, ChatGPT et tout autre assistant. GitHub est la seule référence : ne jamais supposer qu'une copie locale ou une conversation est à jour.

## Avant de travailler

1. Récupérer la dernière version de `main` et lire les commits récents.
2. Lire `docs/handover.md`, puis `ROADMAP.md`.
3. Vérifier qu'aucune autre branche ouverte ne touche au même sujet.

Dépôt de travail : `LuckyOrNot67/virage-web`. Le dépôt `virage` est une archive : ne pas y toucher.

## Règles absolues

- **Ne jamais perdre une donnée.** Clé locale actuelle : `virage-liege-20261228`. Ne pas la renommer, la vider ou en changer la forme sans copie préalable, migration testée et relecture possible par la version précédente.
- Ne pas retirer `restoreMonday()` ni ses marqueurs (`db.applied`) tant que la tournée de Liège n'est pas archivée ailleurs que sur le téléphone.
- Une progression plus récente l'emporte toujours. Ne jamais remettre un point à faire, le valider ou le déplacer automatiquement sur la base d'une supposition.
- Un point exclu ne revient jamais automatiquement. Un point fermé ne devient jamais validé automatiquement.
- Ne jamais inventer un horaire, une adresse, une distance ou une place gratuite.
- Aucune clé secrète dans ce dépôt, qui est public. Les clés vivent côté serveur.
- Ne pas ajouter ici de données personnelles : noms de responsables, employeur, position, heures réelles de travail.
- L'IA propose, `Moteur.verifier()` contrôle. Elle ne valide, n'exclut et ne change de jour aucun point sans l'utilisateur, et n'a aucun accès au dépôt.
- Les établissements et informations de tournée peuvent être publics (accord du propriétaire). Validations, horaires de travail et positions, jamais.
- Valider un point doit rester instantané et fonctionner sans réseau.
- Ne supprimer aucune fonctionnalité sans l'accord explicite du propriétaire.

## Organisation du travail

- `main` = production. Une branche courte par sujet, créée depuis `main`, puis fusionnée. Pas de branche `develop` : avec une seule personne et deux assistants, elle ne ferait que diverger.
- Un seul assistant à la fois sur un sujet. Le noter dans `docs/handover.md`.
- Commits en français, à l'infinitif, qui disent ce qui change pour l'utilisateur.
- Aucune fusion dans `main` sans l'accord du propriétaire. Éviter de publier pendant un shift.

## Avant de fusionner

1. `node tests/terrain.mjs` ne signale aucun résultat inattendu.
2. Vérifier l'écran en 375×667 et 390×844.
3. Après toute modification JS, CSS, HTML ou icône : `node tests/version.mjs --ecrire`, sinon le téléphone garde l'ancienne version. Lancer aussi `scenarios.mjs` si le moteur change, `journee.mjs` si les données changent, et les tests de `serveur/` si le serveur change.
4. Garder des chemins relatifs (`./`) : le site vit sous `/virage-web/`.
5. Mettre à jour `CHANGELOG.md`, `docs/handover.md` et, si besoin, `ROADMAP.md` et les règles métier.

Dans les fichiers Markdown, ne pas écrire d'accolades doublées ni d'accolade suivie d'un pourcent : GitHub Pages les interprète et la publication peut échouer.

## Revenir en arrière

Annuler le commit fautif avec `git revert`, puis lancer `node tests/version.mjs --ecrire` et fusionner dans `main`. **Ne jamais supprimer `sw.js`** : les téléphones resteraient bloqués sur la version en cache. S'il faut revenir à une version sans lui, le garder avec une nouvelle version. Ne jamais réécrire l'historique de `main`. Un retour arrière du code ne restaure pas les données du téléphone : d'où l'obligation de compatibilité ci-dessus.

## Parler au propriétaire

Il n'est pas développeur. Faire soi-même tout ce qui est faisable. Sinon, indiquer le site, le bouton, l'option, le coût et la raison.
