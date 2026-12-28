# Feuille de route

État vérifié le 29 décembre 2026, en lisant le code et en le faisant tourner (`tests/terrain.mjs`).

## Bugs connus

| N° | Gravité | Problème | Où |
|---|---|---|---|
| B1 | Critique | Après minuit, un bar ouvert jusqu'à 2h ou 4h est considéré fermé jusqu'à 16h | `slot()`, `clock()` |
| B2 | Critique | Un prochain arrêt dont le service de midi se termine reste proposé jusqu'au soir, sans dire qu'il est fermé | `plan()` (`locked`), `rememberNext()` |
| B3 | Critique | App laissée ouverte la nuit : elle reste sur la veille. Un shift oublié continue à compter | `today`, `shiftDay` dans `app.js` |
| B4 | Critique | Relancer l'app sans réseau peut échouer : aucun service worker | absent |
| B5 | Élevée | Le récap professionnel contient les replanifications techniques | `recap()` |
| B6 | Élevée | « 12h-14h » (tiret simple), « 12:00–14:00 » et « Fermé » sont compris comme ouverts jusqu'à minuit | `slot()` |
| B7 | Élevée | 5 minutes avant fermeture suffisent, même pour une visite de 10, 20 ou 35 minutes | `slot()` (`m+5<=b`) |
| B8 | Élevée | Sauvegarde locale abîmée : écran vide, sans copie de secours | `app.js:5` |
| B9 | Moyenne | Le formulaire d'un point exclu propose par défaut lundi et « À faire » | `edit()` |
| B10 | Moyenne | GPS refusé : l'app affiche « Adresse à vérifier » | `tripSummary()` |
| B11 | Moyenne | Hors des dates de la tournée, l'app s'ouvre sur le lundi | `app.js:5` |
| B12 | Moyenne | Importer une tournée efface la progression en place | `loadTrip()` |
| B13 | Moyenne | Un point validé par le formulaire « Modifier » ne devient pas le nouveau point de départ et n'est pas compté sur le jour réel | `edit()` |
| B14 | Faible | Très petits écrans : l'accueil est réduit à environ 74 % | `fitHome()` |

À confirmer avec le propriétaire : le n° 11 (Brasserie de l'Univers) porte la note « F2F noir » mais n'est pas dans la liste F2F.

## Terminé

Accueil avant et pendant le shift, chrono, pauses multiples, reprise, validation avec note, bouton et swipe, protection contre le double clic, fermeture avec raison, réactivation d'un point, validation anticipée d'un point d'un autre jour, liste par sections, recherche, Waze et Google Maps, indicateurs Full Facing et F2F, feuilles iOS, messages récap et horaires à copier ou partager.

## Partiel

| Sujet | Ce qui manque |
|---|---|
| Replanification | Position dans la suite choisie par un compteur, pas par une vraie optimisation |
| Routing | Vol d'oiseau, choix du meilleur voisin étape par étape, règles liées aux numéros de Liège |
| Horaires | Texte libre, pas de jours, d'exceptions ni de source |
| Report au lendemain | Horaires du jour suivant peu vérifiés |
| Retour à la voiture | Prochain arrêt stable, mais position de la voiture inconnue |
| Correction des heures | Pauses enregistrées, non modifiables |
| Récap | Non modifiable avant copie |
| Hors connexion | Actions enregistrées localement si l'app est déjà ouverte |
| Statuts | « Partiellement réalisé » absent, « À revoir » seulement via le formulaire |
| Trajets | Pas de carte |
| Import | JSON seulement, et seulement si la tournée est vide |

## Phases

### 1. Fiabiliser (en premier, sans compte ni coût)

1. Corriger B1, B2, B3, B5, B6, B7, B9, B10.
2. Copie de secours automatique, export et restauration en un geste (B8, B12).
3. Service worker : lancement hors ligne, « Une nouvelle version est disponible » (B4).
4. Récap modifiable, horaires modifiables, alerte de shift oublié.
5. Sortir du code les règles liées aux numéros et aux dates de Liège.

### 2. Données et synchronisation

Journal d'événements, IndexedDB, plusieurs tournées et archives, compte personnel, synchronisation, établissements permanents, consultation sur ordinateur, données de tournée retirées du dépôt public.

### 3. Moteur

Horaires structurés, temps de trajet réels à pied et en voiture, optimisation avec fenêtres horaires, voiture et boucles piétonnes, plusieurs journées, heure maximale et destination de fin, carte.

### 4. IA

Commandes en langage naturel, replanification complexe, récap, suivi et plafond des coûts.

### 5. Import

Photos, puis PDF, Excel, CSV et JSON, avec questions seulement sur les lignes incertaines.

### 6. Avancé

Missions validées séparément, préparation du bac, durées apprises, statistiques, historique par établissement, commande vocale.

L'import par photos peut passer avant l'IA de replanification si une nouvelle tournée arrive : c'est lui qui rend l'app utilisable au-delà de Liège.
