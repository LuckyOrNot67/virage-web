# Règles métier

Synthèse du cahier des charges du propriétaire (28 décembre 2026). Ce que le code fait déjà ou non est dans [ROADMAP.md](../ROADMAP.md).

## Contexte

Tournées de 10 à 60 établissements ou plus, sur un ou plusieurs jours, dans des villes belges : remplacer des cartes, installer des paniers, remplacer des affiches, vérifier des supports. Le point de départ varie. Une main est souvent prise par le bac.

Objectif : commencer quand on veut, finir le plus tôt possible, faire un maximum de points, sans avoir à réfléchir à l'organisation.

## Interface

- Quatre onglets : Accueil, Liste, Trajets, Récap. Feuilles qui montent du bas, pas d'alertes du navigateur.
- Très simple : une carte, une feuille, une action principale bleue, en clair comme en sombre. Textes de taille normale, ni énormes ni minuscules. Pas d'écran coloré en entier.
- Avant le shift : jour, départ conseillé, fin estimée, bouton Démarrer.
- Pendant : carte, trajet et arrivée, nom, adresse, matériel, remarque, trois prochains arrêts à valider directement. Sans défilement. Ni chrono, ni heure de fin, ni retard sur l'accueil. Actions : Waze, Valider, Fermé, Replanifier ; le reste sous « Plus ».
- Rien d'ouvert avant longtemps : proposer une pause, le temps libre et l'heure du départ.
- En avance sur le plan : en fin de tournée (6 points ou moins), ou plus tôt s'il y a une attente à combler, une fenêtre s'ouvre seule avec les points de demain faisables. La suite peut se décaler et la journée finir plus tard : pas de limite d'heure, sauf celle fixée par l'utilisateur. Aucun point du jour n'est perdu. Un refus la fait taire deux heures. Jamais pendant une saisie, en route vers un arrêt ouvert ou tant que « Annuler » est affiché. Ajout à la main possible depuis l'accueil et « Plus ».
- Prendre de l'avance : pendant un trou, une pause ou une fin de tournée, proposer les points des jours suivants ouverts maintenant. Aucun point du jour perdu, décalage permis, les horaires incertains proposés après les horaires sûrs et marqués « Horaire pas sûr », jamais après 20h si la fermeture est inconnue, choix point par point. Un point avancé et non fait retrouve sa date à la fin du shift ; en cas de retard, il cède sa place aux points du jour.
- Trajets : carte des cinq prochains arrêts, réorganisation ; raison du choix, matériel et jours suivants sous « Plus ».

## Shift

- Démarrer enregistre l'heure réelle, demande le GPS, vérifie les contraintes et recalcule depuis maintenant. Commencer à 10h20 au lieu de 9h n'est pas un retard.
- Une vraie pause dure au moins 15 minutes. Plus courte, elle compte comme du travail et n'apparaît pas dans les heures ; les heures brutes restent enregistrées.
- Plusieurs pauses, reprise, fin, reprise exceptionnelle, correction des heures, historique.
- En pause : « En pause », « Reprendre le shift », « Terminer », et l'heure du départ si la pause a été proposée. Temps effectif suspendu, puis recalcul.
- Le chrono reste juste si l'app est fermée.

Shift terminé : passer au jour suivant dès que la date change, ou trois heures après la fin, en gardant au moins une heure pour le récap. Ne plus proposer « Reprendre » en premier. La règle des 5h ne vaut que pour un shift encore ouvert.

## Statuts

| Statut | Sens |
|---|---|
| À faire | Encore à visiter |
| Validé | Mission réalisée |
| Fermé constaté | Passage réel devant l'établissement fermé |
| Fermé selon les horaires | Fermé maintenant, autre créneau possible : reste à faire |
| Reporté | Remis à plus tard volontairement |
| Exclu | À ne jamais visiter ni réintégrer automatiquement |
| Partiellement réalisé | Une partie des missions reste à faire |

Valider : feuille, note facultative, Continuer. Enregistrement immédiat (statut, date et heure réelles, note, jour), sans attendre serveur ni IA. Bouton ou swipe, pas de doublon, annulation possible.

Quatre dates distinctes : prévue au départ, planifiée actuellement, jour réel, heure réelle. Un point de mardi fait lundi compte lundi, disparaît de mardi et garde son jour d'origine. Idem pour une fermeture constatée en avance.

## Replanifier

Note facultative dans tous les cas, conservée dans l'historique.

1. **Automatiquement** : proposer un autre arrêt utile et réinsérer le point au meilleur moment. L'ordre change réellement, y compris dans la liste.
2. **À partir de** : créneaux de 30 minutes. C'est une heure minimale, pas un rendez-vous.
3. **Demain** : meilleure position dans la tournée suivante, pas la fin de liste.

## Priorités du moteur

1. Contraintes obligatoires. 2. Nombre de points réalisés. 3. Éviter les fermetures. 4. Heure maximale de fin. 5. Temps total. 6. Kilomètres. 7. Changements de stationnement. 8. Attentes. 9. Parcours stable et compréhensible.

L'ordre de la feuille est un bon indice géographique, pas une obligation. Prendre en compte : position, heure, horaires, reports, marche et voiture, sens uniques, ponts, trafic si disponible, stationnement, retour à la voiture, matériel, durée de visite, jours suivants, destination finale.

**Zone par zone (demande du propriétaire, 29 décembre 2026).** Terminer un secteur avant d'en changer et ne pas y revenir, sauf ouverture du soir ou point sinon perdu. Dans un secteur, ce qui ferme tôt d'abord. Exemple de Liège : Le 135, Chez Kimi, Brasserie de l'Univers, Maxime / Juliette et tout le secteur Guillemins-Fragnée, puis le centre.

## Cas réels de référence

1. **Hors ordre** : B fait avant C → tout recalculer depuis B.
2. **Avance** : la réutiliser, ne pas attendre devant une porte fermée.
3. **Retard** : nouvelles estimations, retard en rouge, points impossibles reprogrammés.
4. **Double créneau** : arrivée 14h10 pour 11h30–14h / 18h–22h → le soir, sinon le lendemain si ouvert.
5. **Point de demain à côté** : le proposer en avance si la suite n'en souffre pas.
6. **Retour à la voiture** : garder le même prochain arrêt.
7. **Deux cinémas** : Rocourt en fin de journée, Palace au centre faisable dès qu'on est à côté.
8. **Matériel** : compter le retour à la voiture et la préparation.

## Horaires

Plusieurs créneaux par jour, jours fermés, congés, exceptions, fermeture après minuit. Une constatation sur place prime temporairement. La visite entière doit tenir avant la fermeture. Garder source et date de vérification, signaler l'incertain, ne jamais inventer.

## Voiture et boucles à pied

Privilégier le gratuit et un seul stationnement pour des points à environ 5 minutes à pied. Limiter la marche selon la charge. Enregistrer position, durée maximale, temps restant et matériel. Actions : Je suis garé ici, Retour à la voiture, Je reprends la voiture, Récupérer du matériel. Ne jamais annoncer gratuit sans vérification. 

Voiture, règle du 29 décembre 2026, qui remplace la précédente : l'app ne pose aucune question et n'essaie pas de savoir quand l'utilisateur se gare. Un arrêt sur la route peut être un embouteillage. Elle estime au mieux à partir des ouvertures successives :

- déplacement trop rapide pour être à pied : la voiture est avec lui ;
- vu ou validé à un établissement depuis ce déplacement : la marche de retour est comptée ;
- plus de 15 minutes de marche jusqu'à la place retenue : elle n'est plus crue, même enregistrée avec « Je suis garé ici ».


## GPS

Waze et Google Maps naviguent, Virage choisit. Sans GPS : dernière position fiable ou dernier point réalisé. iOS coupe le GPS d'une app web en arrière-plan.

Pendant le shift, app ouverte : écoute continue, et nouvelle demande toutes les 5 secondes si rien n'arrive ; demande immédiate au retour dans l'app. Tout se calcule sur le téléphone, sans appel à l'IA. Un signal manqué ne remplace jamais la position par le dernier établissement fait. La dernière position et les passages repérés restent sur le téléphone (`virage-position`), hors des copies et de l'export.

À un établissement : « Tu es sur place », ou un bandeau pour valider s'il ne s'agit pas de l'arrêt affiché. Resté au moins une minute sans valider : rappel pendant 90 minutes. Jamais de validation automatique. Les points peuvent être validés à la suite, après coup.

## Liste

Tous les jours consultables. Une ligne : heure, nom, rond à toucher pour valider. Toucher le nom ouvre toutes les actions, Waze compris. Arrêt actif en premier, puis À faire et À revoir ; validés et fermés repliés en bas sous « terminés ».

## Matériel

| Full Facing | À prendre |
|---|---|
| Oui | Panier et cartes |
| Non | Cartes seules |
| À confirmer | Vérifier |

Liège, sans Full Facing : 10, 12, 14, 17, 19, 20, 22, 23, 24, 26, 35, 49, 50, 52, 53. À confirmer : 54, 55. Le 51 en a un.

**F2F** est une mission différente : affiches dans les toilettes. Les deux se combinent librement. Avertissement très visible sur l'accueil, la liste, la fiche, la validation et la préparation. Liège : 17, 18, 19, 23, 24, 50, 54, 55. Le n° 11 garde sa mention « F2F noir » et son Full Facing ; le rattrapage F2F reste à confirmer (décision du 29 décembre 2026).

À terme, chaque mission se valide séparément et le bac d'une boucle est calculé (paniers, lots, F2F, affiches), uniquement avec des quantités certaines. Ne pas interpréter une colonne ambiguë.

## Récapitulatifs

Trois textes, modifiables, copiés ou partagés à la main, jamais envoyés automatiquement.

1. **Journée** : court, naturel. Seulement les points non réalisés, fermetures et raisons, reports finaux, points faits en avance, remarques utiles. Un point replanifié quatre fois puis validé n'apparaît pas. Vide avant toute action.
2. **Semaine** : tous les points, d'abord ceux qui ne sont pas validés, puis les validés jour par jour. Une ligne courte par point : « OK », « Fermé », « Passage à 14h ». S'affiche seule une fois, quand tous les points sont traités ou que le dernier shift est terminé.
3. **Heures** : une ligne par jour, par exemple « Lundi : 8h30 - 12h00 / 13h00 - 19h30 », ajoutée au fur et à mesure, puis le total. Un jour travaillé sans heures connues est noté « à compléter » et le total le dit.

Notes : dictées, donc souvent longues. L'IA les raccourcit pour les récaps, l'original reste dans l'historique. Un résumé qui contient une heure, une date, une fermeture ou un retour absent de la note est refusé, et la version du téléphone est gardée.

L'historique complet reste personnel et séparé.

## Durées de départ

Classique 7 min, plus 2 min par support au-delà du premier (estimation), F2F 10, Kinepolis Palace 20, Kinepolis Rocourt 35, stationnement 10. À remplacer progressivement par les durées réelles, trajet et mission séparés.

## Import des feuilles

Photos de travers, coupées, annotées, sur plusieurs pages, lignes barrées. Plusieurs lignes au même endroit = un arrêt, plusieurs missions (exemple : OXY et SHOWER chez New Fit). Conserver toutes les consignes : PAS GAIA, pas de Full Facing, pas d'alcool, affiches et emplacements spécifiques. L'adresse de la feuille prime : ne jamais choisir un homonyme. Demander seulement ce qui est incertain, puis validation finale.

## Tournée de Liège, 28 au 30 décembre 2026

Référence en fin de lundi, vérifiée dans le code. Une progression plus récente sur le téléphone prime.

- Lundi : 13 validés (1, 32, 33, 34, 35, 36, 37, 39, 44, 46, 47, 48, 53), 3 fermés (38 du 23 au 3 janvier ; 51 ; 50, passage à 19h).
- Reportés à mardi : 49 (18h25), 22 (18h41), 2 (19h03).
- Mardi, 31 à faire : 2, 5, 6, 8 à 25, 27, 28, 29, 31, 40, 45, 49, 52, 54, 55.
- Mercredi, 4 à faire : 26, 30, puis le soir 42 avant 43.
- Exclus : 3, 4, 7, 41.

### Feuille des 30 et 31 décembre

Numéro de l'arrêt = 200 + première ligne de la feuille. Lignes barrées, jamais ajoutées : 8, 9, 11, 12, 32, 33.

- Mercredi : 203, 207, 210, 220, 223, 224, 225, 226, 227, 229, 230, 234, avec les 4 points prévus et les restes de mardi.
- Jeudi : 201, 204, 213, 214, 217, 221, 236, 237, 239, 242. Fermetures avancées possibles le 31.
- Supports : OXY = affiches, HYDRO = écran publicitaire, SHOWER = shampoing. Garder ces mots. Pas de panier ni de cartes pour ces arrêts.
- Avant d'ajouter un établissement, vérifier ses jours de fermeture et une éventuelle fermeture temporaire.
