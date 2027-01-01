# Architecture

```
iPhone (GitHub Pages, public)                 Serveur privé (Cloudflare Workers, dossier serveur/)
  app.js        écrans, actions                 /appareil   relie un appareil avec un code
  routing.js    GPS, situation, événements      /decision   prompt + modèle + contrôle de dépense
  moteur.js     calcul exact, vérification  <-> /copie      copie privée de la progression
  trajets.js    durées réelles par les rues     /           version de test de l'app
  carte.js      rues, Meuse, parcs de Liège
  fond.js       dessin de la carte, tracé
  cerveau.js    événements, mémoire, IA         secrets : clé API, code d'accès
  contexte.js   résumé envoyé à l'IA
  semaine.js    récap de la semaine, notes courtes
  sauvegarde.js copies, restauration
  sw.js         lancement sans réseau
```

**Le téléphone agit tout de suite, l'IA améliore ensuite.** Sans serveur, sans réseau ou plafond atteint, tout fonctionne avec le moteur local.

## Du geste à la décision

1. L'action est enregistrée sur le téléphone et la suite est recalculée sur place (environ 0,2 s sur ordinateur).
2. `evenement()` augmente la version du planning et résume l'événement.
3. Les validations proches sont regroupées (25 s, 60 s au plus). Un événement important part de suite et annule la demande en cours.
4. L'IA reçoit la situation, la mémoire du jour et plusieurs parcours déjà simulés. Elle garde ou propose un ordre.
5. `Moteur.verifier()` contrôle : numéros, doublons, version, horaires, points perdus, heure de fin, trajet déjà commencé. Un point oublié est replacé.
6. L'ordre accepté est appliqué ; sinon le parcours local reste et le motif du refus est noté.

Changer un point de jour demande toujours l'accord de l'utilisateur.

## Moteur

`moteur.js` ne dépend ni de l'écran ni du stockage. Heures en minutes, la nuit appartient à la journée commencée la veille (2h = 1560, bascule à 5h). Constructions variées puis retraits et réinsertions, résultat reproductible. Coût : points perdus d'abord, puis durée, trajet, attente, stationnements. L'ordre retenu est gardé dans `sessions[jour].ordre` et ne change que sur événement. Les règles propres à une tournée sont dans les données (`liege.regles`), pas dans le code.

Secteurs : calcul interne, jamais affiché. Les arrêts proches à pied (18 min en moyenne) forment un groupe. Revenir dans un groupe quitté pour un point qui y était déjà ouvert coûte 12 min fictives ; y revenir le soir pour un point du soir ne coûte rien. Une marge de moins de 2 h 30 avant une fermeture coûte un peu. Réglages en tête de `moteur.js`. Repasser à moins de 5 min à pied d'un arrêt déjà fait, après s'être éloigné de 9 min ou plus, coûte 7 min si le point y était déjà faisable. Un point « Priorité midi » passé après 15h coûte 40 min.

## Trajets

`trajets.js` contient les durées et distances à pied et en voiture entre les 60 lieux de la tournée, par les vraies rues et les vrais ponts (OpenStreetMap, serveur public OSRM de FOSSGIS). Il est embarqué, donc disponible sans réseau. Pour le refaire : `node outils/adresses.mjs` puis `node outils/trajets.mjs`. Les coordonnées viennent des adresses officielles belges ; celles des points 5, 23 et 36 et des parkings sont approchées au secteur.

- Position GPS : rattachée sur le téléphone aux lieux connus voisins, jamais envoyée.
- Adresse ajoutée : ses durées sont demandées une fois puis gardées dans `virage-trajets`. Sans réseau, estimation à vol d'oiseau corrigée.
- Hypothèses du moteur, à ajuster sur le terrain : marche ×1,2 avec le bac, voiture ×1,4 plus 2 min pour la circulation et les feux, 10 min par stationnement, 18 min de marche au plus. Pas de trafic en direct.
- Un trajet en voiture compte la marche jusqu'à la voiture, la route, le stationnement et la marche finale.
- Le serveur public demande une attribution, une requête par seconde au plus et un usage léger.

## Voiture et matériel

`voitureSure` : place enregistrée avec « Je suis garé ici ». `aPied` : vu à un établissement depuis le dernier trajet rapide, donc marche de retour comptée. Au-delà de 15 min à pied, la place est ignorée. L'app ne pose plus de question (`voitureDoute` est conservé en lecture, sans effet). `portes` (paniers portés à la fois, sans limite par défaut) et `enMain` ajoutent les repassages à la voiture.

## Plusieurs journées

Chaque journée garde son ordre, ses heures prévues et ses points impossibles. `cleJour()` résume tout ce qui influence une journée ; à chaque enregistrement, les journées dont ce résumé a changé sont recalculées, quelle que soit l'action.

## Données sur le téléphone

Clé `virage-liege-20261228`, même format qu'avant, champs ajoutés seulement. Dans `sessions[jour]` : `ordre`, `voiture`, `finMax`, `sansPanier`, `enRoute`, `evts`, `decisions`, `version`, `voitureSure`, `voitureDoute`, `portes`, `enMain`, `prevu`, `impossibles`, `finPrevue`, `optCle`. Dans la racine : `ia` (journal des appels). Autres clés : `virage-copie`, `virage-illisible`, `virage-avant-restauration`, `virage-archive-…`, `virage-serveur` (accès de l'appareil), `virage-trajets` (durées des adresses ajoutées). IndexedDB `virage` : 60 dernières copies.

## Décisions

| Sujet | Choix | Raison |
|---|---|---|
| Interface | JavaScript sans framework | Une réécriture n'apporte rien au terrain |
| Serveur | Cloudflare Workers, un seul | Gratuit, pas de mise en pause, clés et stockage privé au même endroit. Supabase gratuit se met en pause après une semaine |
| IA | Rôle décisionnel, ordre proposé | Demande du propriétaire ; le moteur garde le contrôle |
| Abonnement Claude | Pas d'appel direct | Une routine démarre une session et ne renvoie qu'un lien, pas de réponse exploitable ; aperçu de recherche, limites quotidiennes |
| Version de test | Servie par le même serveur, adresse et stockage séparés | La production ne peut pas être touchée ; aucun hébergement en plus |
| Carte | Fond OpenStreetMap embarqué (140 ko), dessiné sur le téléphone | Fonctionne sans réseau, sans compte, sans envoyer la position. Tracé indicatif : Waze guide. Refaire avec `outils/carte.mjs` |
| Accès | Code saisi une fois par appareil | Pas de mot de passe à chaque ouverture. Changer le code déconnecte tous les appareils |

## Cible des données

### Journal d'événements

Chaque action est un événement ajouté, jamais modifié : `id` unique créé sur le téléphone, `type`, `visitId`, heure réelle, appareil, contenu. L'état affiché se recalcule depuis le journal.

- Doublon : même `id`, ignoré par le serveur.
- Hors ligne : file locale, envoi au retour du réseau.
- Conflit : une constatation de terrain prime sur une planification ; à nature égale, le plus récent ; l'autre reste dans l'historique.
- Annulation : nouvel événement qui annule le précédent.
- Réponse tardive (IA, trajets) : elle porte la version du planning d'origine et est ignorée si celle-ci a changé.

### Entités

- Permanent : `place` (identité, adresse, coordonnées, support, difficulté de parking, durée moyenne), `place_hours`, `hours_exception` (source et date de vérification).
- Par tournée : `tour`, `tour_day` (vraie date), `visit` (numéro d'origine, jour prévu et planifié), `task` (cartes, panier, F2F, affiche).
- Activité : `event`, `shift`, `break`, `parking_spot`.
- Technique : `travel_time`, `plan_version`, `ai_call`.

Horaires en minutes depuis minuit ; une fermeture à 2h vaut 1560. À 0h30, la journée de travail reste celle de la veille : minute 1470.
