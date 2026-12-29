# Architecture

```
iPhone (GitHub Pages, public)                 Serveur privé (Cloudflare Workers, dossier serveur/)
  app.js        écrans, actions                 /appareil   relie un appareil avec un code
  routing.js    GPS, situation, événements      /decision   prompt + modèle + contrôle de dépense
  moteur.js     calcul exact, vérification  <-> /copie      copie privée de la progression
  cerveau.js    événements, mémoire, IA         secrets : clé API, code d'accès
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

Limite principale : trajets à vol d'oiseau, sans rue, pont ni trafic.

## Données sur le téléphone

Clé `virage-liege-20261228`, même format qu'avant, champs ajoutés seulement. Dans `sessions[jour]` : `ordre`, `voiture`, `finMax`, `sansPanier`, `enRoute`, `evts`, `decisions`, `version`. Dans la racine : `ia` (journal des appels). Autres clés : `virage-copie`, `virage-illisible`, `virage-avant-restauration`, `virage-archive-…`, `virage-serveur` (accès de l'appareil). IndexedDB `virage` : 60 dernières copies.

## Décisions

| Sujet | Choix | Raison |
|---|---|---|
| Interface | JavaScript sans framework | Une réécriture n'apporte rien au terrain |
| Serveur | Cloudflare Workers, un seul | Gratuit, pas de mise en pause, clés et stockage privé au même endroit. Supabase gratuit se met en pause après une semaine |
| IA | Rôle décisionnel, ordre proposé | Demande du propriétaire ; le moteur garde le contrôle |
| Abonnement Claude | Pas d'appel direct | Une routine démarre une session et ne renvoie qu'un lien, pas de réponse exploitable ; aperçu de recherche, limites quotidiennes |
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
