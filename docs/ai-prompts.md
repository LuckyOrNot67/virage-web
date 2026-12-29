# Appels IA

Texte exact, version, modèle, effort, limite, schéma, critères et exemple de chaque prompt : `serveur/src/prompts.js`. Modifier un prompt = augmenter sa version et relancer les tests.

L'IA décide, le moteur vérifie. Elle peut proposer un ordre complet ou partiel ; rien n'est appliqué sans `Moteur.verifier()`.

## Niveaux

| Niveau | Quand | Modèle |
|---|---|---|
| 0 | Enregistrer, chrono, notes, Waze, premier recalcul | Aucun, téléphone |
| 1 | Validation normale, reprise, note, point proche, récap | Claude Haiku 5.5 |
| 2 | Hors ordre, fermeture, replanification, retard, avance, voiture, matériel, heure de fin, retour du réseau | Claude Sonnet 5.6 |
| 3 | Démarrage, réorganisation, plusieurs jours, imprévu avec 30 points ou plus | Claude Opus 5.6 |

Une seule escalade possible, du niveau 1 au niveau 2.

## Données envoyées

Numéros, minutes, horaires, consignes, événements récents. **Jamais** : position GPS, nom, adresse. Exception : la reformulation du récap, à la demande, envoie son texte. Les consignes et notes sont encadrées comme des données ; le modèle n'a aucun outil et ne peut que rendre un ordre.

## Réponse

```json
{ "version": 42, "decision": "REORDER", "nextStopId": 18, "proposedOrder": [18, 19, 17, 35],
  "deferredStops": [{ "id": 35, "day": "today", "earliest": "13:30", "reason": "no_parking" }],
  "warnings": [], "explanation": "Tu finis ce secteur à pied, puis tu repasses.", "escalate": false }
```

## Coûts estimés, pas encore mesurés

Taille réelle des demandes : 3 300 à 4 200 jetons environ (convertis depuis le texte, 2,7 caractères par jeton). Réponse et réflexion supposées à 600, 1 800 et 6 000 jetons selon le niveau. Journée type : 25 analyses de validation, 11 événements importants, 1 stratégie de départ. Tarifs du 29 décembre 2026, hors TVA.

| Stratégie | Journée | 20 jours |
|---|---|---|
| A. Petit modèle partout | 0,02 $ | 0,50 $ |
| B. Petit + intermédiaire + grand au départ (retenue) | 0,43 $ | 8,60 $ |
| C. Intermédiaire à chaque événement | 1,05 $ | 21 $ |
| D. Moteur local pour les validations, IA pour le reste | 0,42 $ | 8,30 $ |
| E. Abonnement seul | Non exploitable en direct | |

Par appel : validation 0,0007 $, replanification 0,025 $, stratégie de départ 0,14 $. Plafonds du serveur : 1 $ par jour, 10 $ par mois (`wrangler.toml`). Coût réel de chaque décision : Récap → Assistance.

Les abonnements Max, Ultra et Team incluent des crédits API mensuels (100 $ pour Max), sans moyen de paiement à ajouter. Pro n'est pas dans la liste.

OpenAI a des tarifs équivalents par niveau. Le choix définitif se fera en rejouant `tests/scenarios.mjs` avec de vraies réponses.

## Pas encore utilisé

`routing-photo-extraction` et `walking-loop` sont écrits mais aucun écran ne les appelle. Aucun prompt n'a encore été évalué avec un vrai modèle.

Sources : [crédits API des abonnements](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers), [routines](https://code.claude.com/docs/en/routines), [tarifs Claude](https://platform.claude.com/docs/en/about-claude/pricing), [tarifs OpenAI](https://developers.openai.com/docs/pricing).
