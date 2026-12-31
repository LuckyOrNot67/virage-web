# Historique

Format : date, ce qui change pour l'utilisateur, notes techniques, migration éventuelle.

## 31 décembre 2026 — récap de la semaine

- Récap en trois parties : Journée, Semaine, Heures. La semaine liste chaque point validé ou pas validé, une ligne courte par point. Elle s'ouvre seule quand tout est traité.
- Les notes trop longues sont raccourcies par l'IA dans les récaps. Sans réseau, le téléphone les raccourcit lui-même. Le texte complet reste dans l'historique.
- Les heures s'ajoutent jour après jour, avec le total. Un jour sans heures est signalé et n'est pas compté.
- Condroz Fit et le Kineo non validé sont notés fermés à 14h le 31 décembre. S'il reste plusieurs Kineo, l'app demande lequel.

Technique : `semaine.js`, consigne `note-summary` côté serveur. Champs ajoutés sans rien changer aux anciens : `db.resumes`, `db.semaineVue`.

## 30 décembre 2026 — avancer sans limite d'heure

- La proposition vient dès la fin de tournée, même pour une courte attente et même si la journée finit plus tard. Aucun point du jour n'est perdu.
- « Avancer des points de demain » est toujours accessible, sur l'accueil en fin de tournée et dans « Plus ».

## 30 décembre 2026 — l'app voit quand tu es en avance

- Si tu vas plus vite que prévu et qu'un battement d'au moins 30 minutes apparaît, une fenêtre propose toute seule les points qui tiennent dedans. Un appui les ajoute, sans retarder la suite.
- « Non, garder pour demain » la fait taire deux heures. Une ligne sur l'accueil permet d'y revenir.

## 30 décembre 2026 — prendre de l'avance

- Un long trou dans la journée ou une pause : l'app propose les points de demain ouverts maintenant, dans l'ordre, avec les heures de passage.
- En pause, choix du départ (maintenant, 10, 20, 30 min, 1 h…) et des points à garder pour demain.
- Un point dont l'horaire n'est pas confirmé est proposé aussi, marqué « Horaire pas sûr ».
- La tournée d'aujourd'hui passe toujours en premier. Un point avancé et non fait retourne à sa date.
- Technique : `avance.js` ; champs `avance` et `plannedDay` déjà connus de la version précédente.

## 30 décembre 2026 — la ligne suit les routes

- Le trajet affiché suit les vraies rues partout, dans Liège comme ailleurs : fini le trait droit à travers champs.
- Pointillés entre toi et la route quand tu n'es sur aucune route connue, ou tant que la carte n'est pas chargée.
- En avançant, la ligne raccourcit derrière toi.
- Technique : `rues.js` lit les routes dans les morceaux de carte OpenFreeMap (niveaux 14, 12 et 10) et calcule sur le téléphone. Aucune position ni trajet envoyé.

## 30 décembre 2026 — se voir sur la carte

- Glisser et zoomer : après une fin de geste perdue par l'iPhone, la carte croyait un doigt encore posé, zoomait toute seule et pinçait mal. Corrigé.
- Déplacement de la carte : un redessin de l'écran ne remplace plus la carte sous le doigt, l'élan suit la vitesse réelle.
- Pendant le shift, le point bleu est la vraie position du téléphone, avec sa précision ; il glisse en marchant et devient gris si le signal date. Avant, l'adresse du dernier arrêt pouvait en tenir lieu.
- La carte reste centrée sur soi quand le prochain arrêt est loin. Le viseur alterne entre soi et le trajet, et dit pourquoi si la position manque.
- Hors shift et en pause : aucune localisation.

## 30 décembre 2026 — carte du monde et fin de shift (en ligne sur Virage Test)

- Carte du monde entier, gratuite : on se déplace et on zoome partout, avec les noms de rues, de villes et de lieux. Claire et sombre.
- Sans réseau : les zones déjà vues restent, sinon la carte embarquée de la région de Liège prend le relais.
- Shift terminé : le bouton principal prépare le jour suivant. Reprendre le shift devient un petit bouton, avec le nom du jour.
- Le jour suivant s'affiche seul dès que la date change, ou trois heures après la fin. Le récap de la veille reste accessible depuis l'accueil.
- Technique : `monde.js` et `maplibre.js` (MapLibre 5.24.2, licence BSD) ajoutés, tuiles OpenFreeMap sans clé ni compte, 900 morceaux gardés au plus dans le cache `carte-monde`. Champ `finA` ajouté aux sessions. Pas de migration.

## 30 décembre 2026 — feuille de mercredi et jeudi (en ligne sur Virage Test)

- Nouveau jour : jeudi 31. Les 22 arrêts de la feuille sont ajoutés : 12 mercredi, 10 jeudi. Les lignes d'un même établissement forment un seul arrêt.
- Supports à poser affichés partout : OXY, HYDRO, SHOWER, et LARGE. Un support non fait se coche à la validation et apparaît dans le récap.
- « Reprendre les points en retard » : les points non faits des jours précédents sont replacés en un geste, chacun un jour où l'établissement est ouvert. Rien ne bouge sans ton accord.
- Horaires vérifiés : Zinc fermé du lundi au mercredi, Histoire Sans Faim et La Bambola corrigés, La Truffe au Pif et Rock'n Roses à confirmer.
- La carte couvre toute la région, de Visé à Neupré et Heusy.
- Un point fermé toute la journée ne brouille plus l'ordre des autres.
- Technique : jeudi porte l'indice 4, « Exclus » garde l'indice 3, donc aucune donnée enregistrée ne change. Champ `supports` ajouté aux points, marqueur `feuille-30-31-v1`, ajout des seuls points absents. `carte.js` passe à 315 ko.

## 29 décembre 2026 — clair, sombre et moins de détours (en ligne sur Virage Test)

- Version claire et version sombre, carte comprise. Suit l'iPhone, ou choix fixe dans Récap › Apparence.
- Carte : relief des bâtiments, voies ferrées, noms de rues. Elle se déplace avec élan, se pince et s'agrandit en touchant deux fois, sur tous les écrans.
- L'arrêt est présenté dans une feuille posée au-dessus de la carte, qui se baisse et se relève.
- Trajets : toute la route avec le sens de passage, puis étape par étape. Un retour dans un secteur est signalé, avec l'horaire qui l'explique.
- Récap : un message à la fois, un bouton pour l'envoyer.
- Retour logique : feuille précédente, fermeture, toute la route, puis Accueil.
- Ordre : repasser au même endroit sans raison d'horaire est évité. La consigne « Priorité midi » est prise en compte.
- Technique : `carte.js` passe à 230 ko, réglage gardé dans la clé locale `virage-theme`. Pas de migration.

## 29 décembre 2026 — nouveaux écrans (en ligne sur Virage Test)

- Accueil : vraie carte de Liège avec le trajet, l'arrêt en cours et les trois suivants à valider directement. Plus de chrono, d'heure de fin ni de retard.
- Liste : une heure, un nom, un rond à cocher. Les arrêts terminés sont repliés en bas.
- Trajets : carte des cinq prochains arrêts, à déplacer et agrandir. Récap allégé.
- Rien d'ouvert avant longtemps : une pause est proposée, avec l'heure du départ.
- Google Maps, fiche, voiture, matériel, heure de fin et fin de shift sont sous « Plus ».
- Technique : `carte.js`, `fond.js` et `ecran.css` ajoutés, champ `repars` ajouté aux sessions. Pas de migration. Badge TEST retiré.

## 29 décembre 2026 — position en continu

- Position redemandée toutes les 5 secondes quand l'app est ouverte, et dès qu'on y revient. Le temps de trajet défile en route.
- Après une validation, la suite part de la position réelle, plus de l'établissement.
- Plus aucune question ni bandeau sur la voiture : l'app estime seule, sans déduire un stationnement d'un arrêt.
- Une pause de moins de 15 minutes n'est plus comptée comme une pause, ni dans le chrono ni dans les heures.
- « Tu es sur place » à l'arrivée ; rappel d'un établissement quitté sans validation.
- Technique : clé locale `virage-position` ajoutée, champs `anchorA` et `aPied` ajoutés aux sessions. Pas de migration.

## 29 décembre 2026 — zone par zone

- Un secteur est terminé avant de passer au suivant, et ce qui ferme tôt passe en premier. Signalé par le propriétaire sur le terrain.
- Un voisin à quelques minutes n'impose plus un retour à la voiture.
- Consigne de l'IA corrigée quand il manque des paniers.

## 29 décembre 2026 — vrais trajets et version de test (branche, non publié)

- Durées par les vraies rues à pied et en voiture, retour à la voiture, stationnement et paniers compris, même sans réseau.
- Une place de voiture confirmée n'est plus jamais effacée. En cas de doute, une question à deux boutons.
- Je reprends la voiture, passer chercher des paniers, nombre de paniers portés à la fois.
- Toute modification réoptimise chaque journée concernée ; ordre et heures prévues visibles pour les jours suivants.
- Accueil lisible et boutons à taille normale sur tous les iPhone, même les plus petits.
- N° 11 : « F2F noir » et Full Facing gardés, rattrapage à confirmer.
- Version de test séparée et page comparant les décisions avec et sans IA, avec leur coût réel. Demandes à l'IA plus courtes.
- Repères corrigés : le n° 2 était placé à 4,8 km de son adresse, le n° 1 à 1,3 km.
- Données : même clé, champs ajoutés, lisibles par la version précédente.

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
