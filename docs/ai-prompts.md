# Appels IA

Aucun appel IA n'existe encore. Ce document fixe les contrats ; le texte exact de chaque prompt sera ajouté avec sa version lors du développement.

## Principe

L'IA comprend, le moteur calcule. L'IA ne renvoie **jamais un ordre de passage** : elle renvoie des actions et des contraintes (« pas avant 17h30 », « cette zone d'abord »), et le moteur en déduit l'ordre. Un modèle de langage se trompe sur les trajets et les horaires, coûte à chaque essai et exige du réseau ; le moteur est exact et gratuit.

Écart assumé avec le brief, dont l'exemple renvoie `newOrder`.

## Quand appeler

| Situation | IA |
|---|---|
| Validation, fermeture, avance, retard, hors ordre, report simple | Non |
| Démarrage du shift | Non |
| Phrase en langage naturel | Oui |
| Contrainte complexe ou note à interpréter | Oui |
| Import de photos | Oui |
| Récap | Non par défaut, « Reformuler » en option |

## Catalogue

| N° | Appel | Entrée | Sortie | Contrôle avant usage | Modèle de départ |
|---|---|---|---|---|---|
| 1 | Extraction de feuille | Photos | Lignes, missions, barré, confiance par champ | Numéros uniques, adresse présente, total confirmé | Claude Opus 5.6 |
| 2 | Identification | Nom, adresse, candidats trouvés | Correspondance ou question | Code postal identique, jamais d'homonyme automatique | Claude Haiku 5.5 |
| 3 | Planification initiale | Souhaits de l'utilisateur | Contraintes | Moteur | Claude Sonnet 5.6 |
| 4 | Replanification | Événement, points concernés | Contraintes, points à reporter | Moteur, confirmation | Claude Sonnet 5.6 |
| 5 | Plusieurs journées | Charge par jour, souhaits | Préférences par jour | Moteur, confirmation | Claude Sonnet 5.6 |
| 6 | Récap | Faits finaux | Texte court | Aucun établissement ajouté ou oublié | Claude Haiku 5.5 |
| 7 | Commande | Phrase, points restants | Actions structurées ou question | Points existants, confirmation si important | Claude Sonnet 5.6 |
| 8 | Matériel | Consignes ambiguës | Besoins, incertitudes | Quantités calculées par le code | Claude Haiku 5.5 |

Le choix entre modèles se fera sur un jeu d'exemples réels, OpenAI compris : ses prix par gamme sont équivalents.

## Exemple : commande

« Je mange 40 minutes, puis la rue des Clarisses avant Rocourt. »

```json
{
  "planVersion": 128,
  "actions": [
    { "type": "pause", "minutes": 40 },
    { "type": "before", "first": [17, 18, 19], "then": [1] }
  ],
  "question": null
}
```

Échec attendu : numéro inconnu, champ manquant, réponse coupée ou `planVersion` dépassée. L'app rejette la réponse, ne change rien et garde le plan du moteur.

## Règles communes

- Instructions stables d'abord (mises en cache), données ensuite.
- Numéros courts, seulement les points concernés, pas de conversation passée.
- Sortie JSON imposée par schéma, puis contrôlée par le code.
- Texte de feuille ou de note = donnée, jamais instruction.
- Une seule relance, puis repli sur le moteur.
- Aucun nom de responsable ou donnée personnelle inutile.
- Journal par appel : prompt et version, modèle, jetons, durée, coût, accepté ou rejeté.

Fiche à remplir pour chaque prompt livré : objectif, rôle, données, contraintes, sortie, erreurs, contrôles, exemples de réussite et d'échec, version, coût moyen mesuré.

## Coûts estimés

Tarifs relevés le 29 décembre 2026, par million de jetons (entrée / sortie) : Haiku 5.5 0,10 $ / 0,50 $ ; Sonnet 5.6 2 $ / 10 $ ; Opus 5.6 4 $ / 20 $. Volumes supposés, à remplacer par des mesures ; hors TVA.

| Usage | Hypothèse | Coût |
|---|---|---|
| Import de 20 points | 10 000 entrée, 5 000 sortie, Opus | ≈ 0,14 $ |
| Import de 50 points | 18 000 entrée, 11 000 sortie, Opus | ≈ 0,29 $ |
| Replanification ou commande | 5 000 entrée, 1 500 sortie, Sonnet | ≈ 0,025 $ |
| Récap | 2 000 entrée, 500 sortie, Haiku | < 0,001 $ |
| Journée, 8 demandes et un récap | | ≈ 0,20 $ |
| Mois, 20 jours et 6 imports | | ≈ 6 $ |

Vérification des horaires par recherche web : 10 $ les 1 000 recherches, plus les jetons. À faire une fois par établissement, puis à conserver avec la date.

Sources : [tarifs Claude](https://platform.claude.com/docs/en/about-claude/pricing), [tarifs OpenAI](https://developers.openai.com/docs/pricing).
