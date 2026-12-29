# Historique

Format : date, ce qui change pour l'utilisateur, notes techniques, migration éventuelle.

## 29 décembre 2026 — nouveau routing (branche, non publié)

- Chaque validation hors ordre, fermeture ou replanification réorganise toute la suite. L'ordre est conservé après fermeture de l'app.
- Replanifier : motif facultatif, point jamais remis en tête, heure minimale respectée, demain refusé si c'est fermé, avec d'autres dates proposées.
- Points de demain proches proposés ; voiture, paniers manquants et heure maximale de fin pris en compte.
- Annuler une validation, « fait en partie », points traités distincts des validés, fin estimée, shift oublié.
- Récap sans détails techniques, modifiable avant copie ; historique personnel à part.
- Copies automatiques, export, restauration, lancement sans réseau, mise à jour jamais pendant un shift.
- Serveur privé et 16 prompts prêts, non reliés.
- Données : même clé, champs ajoutés, lisibles par la version précédente.

## 29 décembre 2026 — documentation et tests

- Ajout de la documentation commune et de `tests/terrain.mjs`.
- Aucun changement de l'application ni des données.

## 28 décembre 2026 — versions reprises de l'historique Git

- Bilan du lundi restauré une seule fois, avec les trois reports au mardi (`restoreMonday()`, marqueur `liege-28-recap-v1`).
- Version des données de Liège actualisée sur les appareils déjà connectés.
- Tournée de Liège (55 points) affichée directement, sans import.
- Première publication sur GitHub Pages.
