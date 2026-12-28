# Architecture

## Aujourd'hui

Site statique sans compilation, servi par GitHub Pages.

| Fichier | Rôle |
|---|---|
| `index.html` | Structure et styles de base |
| `mobile.css` | Styles mobiles |
| `data.js` | 55 points, coordonnées approximatives, parkings, import JSON |
| `routing.js` | GPS, géocodage des adresses (service public ICAR, Wallonie seulement), estimations, choix de l'ordre |
| `app.js` | État, shifts, validations, liste, récaps, bilan du lundi |

Les trois scripts partagent des variables globales : l'ordre `data`, `routing`, `app` compte.

### Données locales

Clé `virage-liege-20261228` : `points` (état courant), `logs` (journal en texte), `sessions` (shifts indexés 0, 1, 2), `places` (coordonnées trouvées), `applied` (migrations faites), `activeDay`, `gpsEnabled`. Clé `virage-import` : tournée importée.

Limites : une seule tournée, jours numérotés et non datés, état et journal modifiés séparément, aucune copie.

### Moteur actuel

À chaque étape, il note les points restants (trajet, attente, fermeture proche, ordre) et prend le meilleur. Rapide et hors ligne, mais il ne revient jamais sur un choix. Trajet estimé à vol d'oiseau : une rivière ou un pont est invisible. Des règles visent les numéros 1, 2, 35, 42, 43, 47, 48, 51 et 53.

## Cible proposée

```
iPhone (GitHub Pages)                      Supabase, région UE
  écran                                      connexion par code e-mail
  moteur d'optimisation  (hors ligne)        Postgres, une ligne = un propriétaire
  IndexedDB : journal + état     <------>    fonctions serveur (clés secrètes)
  service worker : app en cache                 |- temps de trajet (openrouteservice)
                                                '- IA (Claude)
```

Principe : **le téléphone décide, le serveur sauvegarde et enrichit.** Couper le serveur ne doit jamais empêcher de travailler.

### Décisions

| Sujet | Choix | Raison |
|---|---|---|
| Interface | Garder JavaScript sans framework, découper en modules | Une réécriture n'apporte rien au terrain |
| Base | Supabase | Connexion, base, règles d'accès et fonctions secrètes dans un seul compte gratuit |
| Optimisation | Sur le téléphone, recherche locale avec fenêtres horaires | 60 points pour une personne se calculent sur place, hors ligne ; un serveur OR-Tools serait superflu |
| Trajets | Matrice à pied et en voiture, une fois par tournée, conservée | Les distances entre établissements ne changent pas |
| Trafic | Coefficients par heure, puis durées apprises | Waze gère déjà le trafic réel de l'arrêt suivant |
| IA | Traduit en contraintes, le moteur calcule l'ordre | Voir ai-prompts.md |

Alternatives écartées : Firebase (fonctions serveur seulement avec facturation activée), Cloudflare Workers et D1 (très bon et sans mise en pause, mais connexion et règles d'accès à construire), Google Routes et Mapbox (conservation des résultats limitée ; Google reste une option pour le trafic).

Point faible de Supabase gratuit : le projet se met en pause après une semaine sans activité et n'a pas de sauvegarde automatique. Prévoir un réveil planifié et un export régulier.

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

### Migration des données

1. Copier la clé actuelle telle quelle dans une clé datée, sans jamais supprimer l'originale.
2. Convertir vers le nouveau format, à côté.
3. Comparer les totaux par jour et par statut, notes et heures comprises. Au moindre écart, garder l'ancien et le signaler.
4. Proposer un export du fichier.
5. Garder l'ancien format lisible au moins une tournée complète.

### Mises à jour

Service worker : app complète en cache, vérification à l'ouverture et au retour au premier plan. La nouvelle version attend le bouton « Mettre à jour », proposé hors shift ou pendant une pause.

### Sécurité

- Règles d'accès par ligne dans la base ; inscriptions fermées après la création du compte.
- Fonctions serveur : utilisateur connecté obligatoire, limite d'appels par jour, plafond mensuel, modèle et prompt fixés côté serveur.
- Clés de fournisseurs dans les secrets Supabase, avec plafond aussi chez le fournisseur.
- La clé « publishable » de Supabase peut être publique ; la clé « secret » jamais.
- Connexion par code à recopier, pas par lien : sur iPhone, le lien ouvrirait Safari et non l'app installée.
