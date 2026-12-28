# Tests

```bash
node tests/terrain.mjs
```

Horloge, fuseau et GPS sont simulés : le résultat ne dépend pas du jour. `ok` = attendu, `CONNU` = bug de la feuille de route, `CASSÉ` = à traiter avant de fusionner.

## Scénarios du cahier des charges

« Auto » = couvert au moins en partie par `tests/terrain.mjs`.

| N° | Scénario | Couverture |
|---|---|---|
| 1 | Démarrage avec GPS | Auto |
| 2 | Démarrage GPS refusé | Auto, B10 |
| 3 | Démarrage sans réseau après installation | Auto, B4 |
| 4 | Validation normale | Auto |
| 5 | Validation avec note | À écrire |
| 6 | Validation d'un point de demain | Auto |
| 7 | Fermeture constatée en avance | À écrire |
| 8 | Replanification automatique | Auto |
| 9 | Replanification à partir de 17h30 | À écrire |
| 10 | Report au lendemain | À écrire |
| 11 | Fermé entre deux services | Auto, B2 |
| 12 | Devenu impossible à cause du retard | À écrire |
| 13 | Fermeture après minuit | Auto, B1 |
| 14 | Retour à la voiture | À écrire |
| 15 | Point hors ordre | À écrire |
| 16 | Plusieurs validations sans réseau | Après service worker |
| 17 | Retour du réseau | Phase 2 |
| 18 | Fermeture complète de l'app | Auto (rechargement) |
| 19 | Redémarrage de l'iPhone | Manuel |
| 20 | Mise à jour pendant un shift | Après service worker |
| 21 | Pause et reprise | Auto (pause) |
| 22 | Correction d'une validation | À écrire |
| 23 | Annulation d'un report | À écrire |
| 24 | Changement de journée | Auto, B3 |
| 25 | Deux appareils | Phase 2 |
| 26 | IA indisponible | Phase 4 |
| 27 | Cartographie indisponible | Phase 3 |
| 28 | Réponse IA incohérente | Phase 4 |
| 29 | Double clic | Auto |
| 30 | Récap juste après modification | Auto en partie, B5 |
| 31 | Fermeture annuelle | Phase 3 |
| 32 | Plusieurs missions | Phase 6 |
| 33 | Matériel insuffisant | Phase 6 |
| 34 | Cinéma en fin de journée | À écrire |
| 35 | Nouvelle heure maximale de fin | Phase 3 |

Ajoutés : sauvegarde illisible (B8), shift oublié, tiret simple dans un horaire (B6), visite trop longue avant fermeture (B7), point exclu modifié (B9).

## À vérifier à la main sur l'iPhone

App lancée depuis l'icône : mode avion puis relance, encoche et barre du bas, clavier dans les feuilles, swipe, partage WhatsApp, retour depuis Waze, GPS après verrouillage. Ces points ne sont pas simulables ici.

## Moteur

Avant de remplacer le moteur, enregistrer des journées types et comparer : points réalisés, points manqués, heure de fin, attente, kilomètres. Le nouveau ne doit jamais faire moins de points que l'ancien.
