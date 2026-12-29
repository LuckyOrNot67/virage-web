# Tests

| Commande | Contrôle | Durée |
|---|---|---|
| `node tests/version.mjs` | Le téléphone recevra bien les fichiers modifiés | 1 s |
| `node tests/terrain.mjs` | 48 situations dans un vrai navigateur, horloge, GPS et IA simulés | 1 min |
| `node tests/scenarios.mjs` | Ancien moteur contre nouveau, 20 situations | 10 s |
| `node tests/journee.mjs` | Journée complète avec imprévus, compatibilité des données dans les deux sens | 20 s |
| `cd serveur && npm ci && npm test` | Accès, plafonds, refus, copie privée, version de test ; fausse API, aucun appel payant | 15 s |

## Scénarios de référence, 29 décembre 2026

Points réalisés / heure de fin / trajet (min) / attente (min) / stationnements. Les deux parcours sont évalués sur les mêmes trajets réels par les rues ; l'ancien moteur décide avec ses repères d'origine. L'ancien moteur recalculait en cours de route : ses chiffres décrivent le parcours annoncé à cet instant.

| Situation | Points | Ancien moteur | Nouveau moteur | IA |
|---|---|---|---|---|
| Validation avec 15 min d’avance | 23 | 23 / 19:39 / 313 / 9 / 7 | 23 / 19:29 / 258 / 54 / 4 | confirmé · 0,0007 $ · 4,1 s |
| 30 min de retard | 23 | 22 / 20:26 / 296 / 0 / 5 | 23 / 20:03 / 258 / 8 / 4 | confirmé · 0,011 $ · 3,5 s |
| Fermé sans information | 22 | 22 / 19:44 / 318 / 1 / 6 | 22 / 19:29 / 261 / 43 / 4 | confirmé · 0,013 $ · 4,9 s |
| Fermé jusqu’à une date | 22 | 22 / 19:41 / 319 / 0 / 6 | 22 / 19:29 / 256 / 51 / 4 | confirmé · 0,012 $ · 3,9 s |
| Établissements à deux créneaux, 14h10 | 23 | 19 / 21:27 / 286 / 0 / 5 | 22 / 21:17 / 248 / 7 / 4 | échec, réseau du téléphone |
| Replanifier automatiquement, sans motif | 23 | 22 / 19:40 / 280 / 0 / 4 | 23 / 19:36 / 264 / 5 / 4 · reporté au rang 8 | confirmé · 0,012 $ · 4,9 s |
| Replanifier faute de place | 23 | 22 / 19:55 / 290 / 0 / 5 | 23 / 19:37 / 265 / 0 / 4 · reporté au rang 6 | confirmé · 0,025 $ · 13,5 s |
| Retour à la voiture (à 900 m) | 23 | 14 / 22:47 / 210 / 264 / 4 | 23 / 20:17 / 255 / 0 / 4 | confirmé · 0,020 $ · 10,1 s |
| Point de demain validé en avance | 22 | 21 / 19:54 / 286 / 0 / 5 | 22 / 19:40 / 263 / 2 / 4 | confirmé · 0,011 $ · 3,7 s |
| Plusieurs points proches | 10 | 10 / 13:35 / 27 / 0 / 0 | 10 / 13:31 / 23 / 0 / 0 | confirmé · 0,0001 $ · 1,4 s |
| Fermetures imminentes, 13h30 | 23 | 16 / 22:46 / 213 / 216 / 4 | 23 / 20:48 / 248 / 8 / 5 | confirmé · 0,012 $ · 4,3 s |
| Fin demandée à 19h | 31 | 28 / 18:48 / 311 / 0 / 5 | 30 / 18:51 / 300 / 0 / 4 | changé, résultat identique · 0,018 $ · 7,4 s |
| Plus de paniers à 14h30 | 23 | 19 / 21:40 / 279 / 0 / 5 | 21 / 21:21 / 246 / 0 / 4 | refusé, 4 points perdus · 0,019 $ · 8,9 s |
| Cinéma en dernier | 6 | 6 / 21:18 / 118 / 0 / 2 | 6 / 21:01 / 101 / 0 / 2 | confirmé · 0,0001 $ · 1,4 s |
| Journée entière, départ 9h | 31 | 31 / 19:40 / 402 / 0 / 9 | 31 / 19:29 / 328 / 63 / 5 | non mesuré |
| Journée entière, départ 11h | 31 | 29 / 21:15 / 394 / 0 / 7 | 31 / 20:28 / 330 / 0 / 5 | non mesuré |
| Perte de réseau (calcul local) | 23 | 22 / 19:53 / 286 / 12 / 5 | 23 / 19:29 / 263 / 4 / 4 | confirmé · 0,011 $ · 4,0 s |
| Retour du réseau après 3 validations | 20 | 19 / 20:01 / 280 / 0 / 4 | 20 / 19:56 / 249 / 19 / 4 | confirmé · 0,016 $ · 7,4 s |

- Plusieurs journées, mardi démarré à 14h : 3 points impossibles, tous replacés mercredi.
- Réponse tardive et proposition impossible : contrôlées, voir `terrain.mjs` et `scenarios.mjs`.
- Colonne IA : première mesure réelle, 29 décembre 2026, une seule passe, 0,181 $. **Aucun gain de point ni de minute** : le moteur était déjà au mieux sur ces situations, qui contiennent peu d'informations que lui ne voit pas. Refus dû à une consigne fautive sur les paniers, corrigée ensuite (`material-planning` version 3), pas encore remesurée. Démarrages de journée non mesurés.
- Refaire la mesure : `serveur/comparer.html` de la version de test (Récap → Assistance), mêmes situations (`tests/cas.js`). Ne rien inscrire sans mesure.

## À vérifier à la main sur l'iPhone

App lancée depuis l'icône : mode avion puis relance, encoche et barre du bas, clavier dans les feuilles, swipe, partage, retour depuis Waze, GPS après verrouillage, durée du recalcul.

## Pas encore couverts

Deux appareils en même temps, fermeture annuelle structurée, import de photos.
