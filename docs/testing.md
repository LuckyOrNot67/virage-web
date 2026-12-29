# Tests

| Commande | Contrôle | Durée |
|---|---|---|
| `node tests/version.mjs` | Le téléphone recevra bien les fichiers modifiés | 1 s |
| `node tests/terrain.mjs` | 36 situations dans un vrai navigateur, horloge, GPS et IA simulés | 25 s |
| `node tests/scenarios.mjs` | Ancien moteur contre nouveau, 20 situations | 10 s |
| `node tests/journee.mjs` | Journée complète avec imprévus, compatibilité des données dans les deux sens | 20 s |
| `cd serveur && npm ci && npm test` | Accès, plafonds, refus, copie privée ; fausse API, aucun appel payant | 15 s |

## Scénarios de référence, 29 décembre 2026

Points réalisés / heure de fin / trajet (min) / attente (min) / stationnements. Même simulateur pour les deux moteurs, trajets estimés à vol d'oiseau. L'ancien moteur recalculait en cours de route : ses chiffres décrivent le parcours annoncé à cet instant.

| Situation | Points | Ancien moteur | Nouveau moteur | IA |
|---|---|---|---|---|
| Validation avec 15 min d’avance | 23 | 23 / 19:41 / 288 / 36 / 9 | 23 / 19:43 / 264 / 62 / 8 | non mesuré |
| 30 min de retard | 23 | 18 / 22:34 / 245 / 210 / 6 | 23 / 20:11 / 271 / 3 / 7 | non mesuré |
| Fermé sans information | 22 | 22 / 19:41 / 296 / 20 / 9 | 22 / 19:43 / 262 / 56 / 8 | non mesuré |
| Fermé jusqu’à une date | 22 | 22 / 19:41 / 291 / 28 / 9 | 22 / 19:43 / 258 / 63 / 8 | non mesuré |
| Établissements à deux créneaux, 14h10 | 23 | 20 / 21:46 / 298 / 0 / 6 | 22 / 21:45 / 283 / 0 / 9 | non mesuré |
| Replanifier automatiquement, sans motif | 23 | 20 / 22:33 / 249 / 218 / 7 | 23 / 19:50 / 283 / 0 / 9 · reporté au rang 8 | non mesuré |
| Replanifier faute de place | 23 | 22 / 20:03 / 298 / 0 / 8 | 23 / 19:54 / 282 / 0 / 9 · reporté au rang 7 | non mesuré |
| Retour à la voiture (à 900 m) | 23 | 13 / 23:00 / 201 / 293 / 5 | 23 / 20:55 / 293 / 0 / 9 | non mesuré |
| Point de demain validé en avance | 22 | 21 / 20:05 / 295 / 2 / 8 | 22 / 19:59 / 284 / 0 / 8 | non mesuré |
| Plusieurs points proches | 10 | 10 / 13:36 / 28 / 0 / 0 | 10 / 13:34 / 26 / 0 / 0 | non mesuré |
| Fermetures imminentes, 13h30 | 23 | 21 / 21:01 / 286 / 0 / 7 | 23 / 21:07 / 274 / 1 / 9 | non mesuré |
| Fin demandée à 19h | 31 | 28 / 18:49 / 301 / 11 / 8 | 30 / 18:52 / 295 / 6 / 8 | non mesuré |
| Plus de paniers à 14h30 | 23 | 19 / 21:28 / 267 / 0 / 6 | 21 / 21:49 / 274 / 0 / 8 | non mesuré |
| Cinéma en dernier | 6 | 6 / 21:09 / 109 / 0 / 3 | 6 / 20:59 / 99 / 0 / 4 | non mesuré |
| Journée entière, départ 9h | 31 | 31 / 19:41 / 378 / 25 / 11 | 31 / 19:43 / 333 / 72 / 9 | non mesuré |
| Journée entière, départ 11h | 31 | 29 / 20:59 / 369 / 9 / 10 | 31 / 20:39 / 338 / 3 / 9 | non mesuré |
| Perte de réseau (calcul local) | 23 | 22 / 20:00 / 283 / 22 / 9 | 23 / 19:50 / 285 / 3 / 9 | non mesuré |
| Retour du réseau après 3 validations | 20 | 19 / 20:24 / 303 / 0 / 8 | 20 / 20:10 / 280 / 2 / 8 | non mesuré |

- Plusieurs journées, mardi démarré à 14h : 4 points impossibles, tous replacés mercredi.
- Réponse tardive et proposition impossible : contrôlées, voir `terrain.mjs` et `scenarios.mjs`.
- Colonne IA : à remplir quand une API sera reliée. Ne rien y inscrire sans mesure.

## À vérifier à la main sur l'iPhone

App lancée depuis l'icône : mode avion puis relance, encoche et barre du bas, clavier dans les feuilles, swipe, partage, retour depuis Waze, GPS après verrouillage, durée du recalcul.

## Pas encore couverts

Deux appareils en même temps, fermeture annuelle structurée, import de photos.
