# Passage de relais

À mettre à jour à la fin de chaque intervention. Rester court.

**Dernière mise à jour :** 31 décembre 2026, par Claude.
**En cours :** routing et IA, branche `claude/wizardly-mayer-g7mik5`. Ne pas travailler dessus en parallèle.

## État

Moteur, vrais trajets, voiture confirmée, matériel, réoptimisation de chaque journée, petits écrans, sauvegardes et mode hors ligne développés et testés. Version de test et page de comparaison prêtes, servies par le serveur dès qu'il sera déployé. Serveur et version de test en ligne depuis le 29 décembre 2026. Claude relié et mesuré une première fois : 0,181 $ pour 16 situations, aucun gain sur le moteur. `main` et la version en ligne sont inchangés.

## Décisions du propriétaire

- L'IA a un rôle décisionnel et peut proposer un ordre ; le moteur vérifie.
- Priorité absolue : ce qui se passe après le démarrage du shift. L'heure de départ conseillée est secondaire.
- Pas d'assistant de développement dans l'app.
- Établissements et informations de tournée publics acceptés ; données personnelles privées.
- N° 11 : garder « F2F noir » et le Full Facing, rattrapage F2F à confirmer.
- Voiture : aucune question, aucune détection de stationnement. Elle est crue avec lui au-delà de 15 min de marche (remplace « jamais effacée à cause de la distance »).
- Version de test indépendante de la production, puis connexion de l'API.
- Depuis le 29 décembre 2026, il travaille au quotidien avec la version servie par le serveur, plus avec celle de GitHub Pages. Elle contient donc sa vraie progression : ne jamais la redéployer pendant un shift, garder la même adresse et la même clé de stockage.
- Style choisi : carte partout, feuille façon Apple arrondie en haut et fondue dans la barre d'onglets en bas (seul l'écran « Démarrer » a une feuille détachée), bleu sobre, neutres, version claire et version sombre. Flou derrière les fenêtres de choix. Refusés : orange, violet, écran coloré en entier, style ticket, textes énormes, blanc sur blanc.
- Aucune dépense ni publication sans son accord.

## À attendre de lui

- Nombre de paniers portés à la fois.
- Accord pour publier, hors shift.

## Prochaine étape

Récap de la semaine, notes courtes et total des heures (`semaine.js`) écrits le 31 décembre 2026. Pas encore en ligne : attendre son accord. Le serveur doit être redéployé en même temps, sinon la consigne `note-summary` est refusée et le téléphone garde sa version locale. Le vrai modèle n'a pas encore résumé de vraies notes : relire les premières avec lui. « Compte rose », dicté, a été compris comme Condroz Fit : à confirmer.

« Prendre de l'avance » (`avance.js`) ajouté le 30 décembre 2026 : remplit un trou avec les points des jours suivants. Les horaires incertains sont proposés après les autres, avec la mention « Horaire pas sûr ». Une fenêtre s'ouvre seule quand la journée prend de l'avance (`guetterAvance`). En ligne sur Virage Test, pas sur la version principale.

Position et gestes de la carte revus le 30 décembre 2026 : `poserEcran()` garde le même canvas entre deux écrans (ne jamais le recréer, Safari peut couper le geste en cours), `maPosition()` est la seule source du point bleu. Le défaut de geste signalé sur iPhone a été reproduit en supprimant une fin de geste (doigt « fantôme » dans `doigts`), puis corrigé : à confirmer sur le téléphone. En ligne sur Virage Test.

Carte du monde (OpenFreeMap, gratuite, sans clé ni limite, sans garantie de service) branchée le 30 décembre 2026 sous le trajet dessiné par l'app. `carte.js` reste le secours hors ligne et la source du tracé par les rues : `rues.js` complète partout le réseau avec les routes des tuiles (contrôle : écart médian 0,3 m, 95 % sous 2 m). Sans réseau, les grandes routes embarquées servent de secours. En ligne sur Virage Test. Ce tracé n'est qu'un dessin : les durées viennent toujours de `trajets.js`. La zone regardée est demandée à OpenFreeMap, comme pour toute carte en ligne.

Feuille des 30 et 31 décembre mise en ligne sur Virage Test le 30 décembre 2026 à 1h15, avec son accord (commit 0ebf4ef). À confirmer par téléphone : horaires du 31 décembre pour tous les clubs, BE4FIT, Promosport (horaire introuvable), tennis de Rocourt, La Truffe au Pif, Rock'n Roses. Isatis : n° 11 sur la feuille, n° 111 sur leur site, 111 retenu. L'accès de Promosport est privé : ne jamais l'écrire dans le dépôt.

Position toutes les 5 secondes, règle des pauses, nouveaux écrans clair et sombre et ordre sans boucles mis en ligne sur Virage Test le 29 décembre 2026 (version 48bc255e du dépôt), avec son accord. Après un déploiement, Cloudflare sert un mélange d'ancien et de nouveau pendant une à deux minutes : attendre avant de le lui annoncer. Recueillir ses retours, puis décider avec le propriétaire quand appeler l'IA. La version de test démarre avec la tournée d'origine et le bilan du lundi : la progression du téléphone reste dans la version principale, qui n'a pas d'export.
