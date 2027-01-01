# Appels IA

Texte exact, version, modèle, effort, limite, schéma, critères et exemple de chaque prompt : `serveur/src/prompts.js`. Modifier un prompt = augmenter sa version et relancer les tests.

L'IA décide, le moteur vérifie. Elle peut proposer un ordre complet ou partiel ; rien n'est appliqué sans `Moteur.verifier()`.

## Niveaux

| Niveau | Quand | Modèle |
|---|---|---|
| 0 | Enregistrer, chrono, notes, Waze, premier recalcul | Aucun, téléphone |
| 1 | Validation normale, reprise, note, point proche, récap, notes courtes | Claude Haiku 5.5 |
| 2 | Hors ordre, fermeture, replanification, retard, avance, voiture, matériel, heure de fin, retour du réseau | Claude Sonnet 5.6 |
| 3 | Démarrage, réorganisation, plusieurs jours, imprévu avec 30 points ou plus | Claude Opus 5.6 |

Une seule escalade possible, du niveau 1 au niveau 2.

## Données envoyées

Numéros, minutes, horaires, consignes, événements récents. **Jamais** : position GPS, nom, adresse. Exceptions : la reformulation du récap, à la demande, envoie son texte ; le résumé des notes (`note-summary`), automatique, envoie le texte des notes de plus de 20 caractères et l'état du point, sans le nom de l'établissement. Chaque note n'est envoyée qu'une fois. Les consignes et notes sont encadrées comme des données ; le modèle n'a aucun outil et ne peut que rendre un ordre.

## Réponse

```json
{ "version": 42, "decision": "REORDER", "nextStopId": 18, "proposedOrder": [18, 19, 17, 35],
  "deferredStops": [{ "id": 35, "day": "today", "earliest": "13:30", "reason": "no_parking" }],
  "warnings": [], "explanation": "Tu finis ce secteur à pied, puis tu repasses.", "escalate": false }
```

## Coûts estimés avant mesure

Taille des demandes : 2 800 à 3 400 jetons environ (convertis depuis le texte, 2,7 caractères par jeton), avec 12 à 31 arrêts. Le contexte est compact : une ligne par arrêt (`contexte.js`, partagé avec la comparaison). Réponse et réflexion supposées à 600, 1 800 et 6 000 jetons selon le niveau. Journée type : 25 analyses de validation, 11 événements importants, 1 stratégie de départ. Tarifs du 29 décembre 2026, hors TVA.

| Stratégie | Journée | 20 jours |
|---|---|---|
| A. Petit modèle partout | 0,02 $ | 0,50 $ |
| B. Petit + intermédiaire + grand au départ (retenue) | 0,41 $ | 8,30 $ |
| C. Intermédiaire à chaque événement | 1,00 $ | 20 $ |
| D. Moteur local pour les validations, IA pour le reste | 0,40 $ | 8,00 $ |
| E. Abonnement seul | Non exploitable en direct | |

Par appel : validation 0,0006 $, replanification 0,024 $, stratégie de départ 0,13 $. L'essentiel du coût vient de la réflexion, pas des données envoyées : le premier réglage à tester est l'effort. Le cache des consignes ne sert qu'au niveau 1 ; ailleurs, les demandes sont trop espacées. Plafonds du serveur : 1 $ par jour, 10 $ par mois (`wrangler.toml`). Coût réel de chaque décision : Récap → Assistance.

Les abonnements Max, Ultra et Team incluent des crédits API mensuels (100 $ pour Max), sans moyen de paiement à ajouter. Pro n'est pas dans la liste.

OpenAI a des tarifs équivalents par niveau. Le choix définitif se fera avec la page de comparaison et de vraies réponses.

## Première mesure réelle, 29 décembre 2026

| Niveau | Appels | Coût moyen | Durée | Tokens lus / écrits |
|---|---|---|---|---|
| 1 | 3 | 0,0003 $ | 1,4 à 4,1 s | 2 400 à 2 900 (cache compris) / 110 à 515 |
| 2 | 12 | 0,015 $ | 3,5 à 13,5 s | 3 400 à 3 900 / 340 à 1 760 |
| 3 | 0 | non mesuré | | |

Journée type recalculée : environ 0,30 $, dont 0,13 $ de stratégie de départ encore estimée. Au niveau 2, les données lues coûtent à peu près autant que la réponse.

Aucune amélioration sur ces situations (`docs/testing.md`). Piste à valider avec le propriétaire : n'appeler l'IA que lorsqu'elle peut savoir plus que le moteur (note, motif, imprévus répétés, points impossibles).

## Pas encore utilisé

`routing-photo-extraction` et `walking-loop` sont écrits mais aucun écran ne les appelle. Les prompts de niveau 3 n'ont pas encore été évalués avec un vrai modèle.

Sources : [crédits API des abonnements](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers), [routines](https://code.claude.com/docs/en/routines), [tarifs Claude](https://platform.claude.com/docs/en/about-claude/pricing), [tarifs OpenAI](https://developers.openai.com/docs/pricing).
