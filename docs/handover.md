# Passage de relais

À mettre à jour à la fin de chaque intervention. Rester court.

**Dernière mise à jour :** 29 décembre 2026, par Claude.
**En cours :** rien.

## État

Audit terminé, documentation et tests ajoutés. L'application n'a pas été modifiée. La version en ligne était identique à `main` (commit `54f7ef8`) au moment de l'audit.

## Problèmes rencontrés

- Progression présente uniquement sur le téléphone : impossible de la consulter depuis GitHub.
- Dix bugs reproduits, détail dans `ROADMAP.md`. B1 concerne le mercredi 30 au soir, B2 et B3 chaque journée.
- Les heures du lundi ne sont pas dans la restauration : seul l'état « terminé » y figure.
- Le dépôt public contient la liste des établissements et des consignes, et le code du récap contient un prénom.

## Décisions prises

- Garder JavaScript sans framework et GitHub Pages.
- Pas de branche `develop` : `main` et branches courtes.

## Propositions en attente d'accord

- Supabase, openrouteservice, Claude (voir `docs/architecture.md`).
- L'IA renvoie des contraintes, jamais un ordre de passage.

## Prochaine étape recommandée

Phase 1 de la feuille de route : B1, B2, B3, B5, B6, B7, puis copie de secours, puis service worker. Un commit par sujet, publication hors shift.
