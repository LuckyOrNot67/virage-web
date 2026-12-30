// L'indice 3 reste celui des points exclus : le jeudi, ajouté après, porte l'indice 4 pour ne changer aucune donnée enregistrée.
const days=['Lundi 28','Mardi 29','Mercredi 30','Exclus','Jeudi 31']
const EXCLUS=3,JOURS=days.map((_,i)=>i).filter(i=>i!==EXCLUS),joursApres=d=>JOURS.filter(i=>i>d),jourSuivant=d=>joursApres(d)[0]??-1
const liege={
 "points": [
  {
   "id": 2,
   "time": "14:05",
   "name": "Smash 51",
   "addr": "Rue Provinciale 51, 4042 Herstal",
   "hours": "10h–22h",
   "note": "Court 51 · Club-house",
   "park": "",
   "day": 0,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 53,
   "time": "14:30",
   "name": "Vaudrée 5",
   "addr": "Rue Champ de Tignée 14, 4671 Housse",
   "hours": "Dès 11h30 · fin à confirmer",
   "note": "Meuble sets",
   "park": "",
   "day": 0,
   "status": "À faire",
   "facing": "Non"
  },
  {
   "id": 34,
   "time": "15:06",
   "name": "L’Ange Vin",
   "addr": "Place du Marché 43, 4000 Liège",
   "hours": "8h30–00h",
   "note": "Meuble sets au fond",
   "park": "B",
   "day": 0,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 33,
   "time": "15:13",
   "name": "O Bar",
   "addr": "Place du Marché 33, 4000 Liège",
   "hours": "10h–00h",
   "note": "",
   "park": "B",
   "day": 0,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 32,
   "time": "15:19",
   "name": "Le Petit Paris",
   "addr": "Place du Marché 31, 4000 Liège",
   "hours": "10h–00h",
   "note": "",
   "park": "B",
   "day": 0,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 36,
   "time": "15:45",
   "name": "Picha",
   "addr": "Rue Georges Clemenceau 15, 4000 Liège",
   "hours": "9h–17h",
   "note": "",
   "park": "S",
   "day": 0,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 44,
   "time": "15:55",
   "name": "Tam Tam",
   "addr": "Bergerue 12, 4000 Liège",
   "hours": "14h–01h",
   "note": "",
   "park": "S",
   "day": 0,
   "status": "Validé",
   "facing": "Oui"
  },
  {
   "id": 39,
   "time": "16:20",
   "name": "The Shamrock",
   "addr": "Rue Louvrex 1, 4000 Liège",
   "hours": "Dès 16h en vacances",
   "note": "",
   "park": "",
   "day": 0,
   "status": "À faire",
   "facing": "Oui",
   "auto": false,
   "fixed": false,
   "noSlot": false,
   "later": 0,
   "until": ""
  },
  {
   "id": 51,
   "time": "17:00",
   "name": "Sympa Bar",
   "addr": "Place du Vingt-Août 28, 4000 Liège",
   "hours": "16h ou 17h–00h",
   "note": "",
   "park": "",
   "day": 0,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 46,
   "time": "17:42",
   "name": "Take Off",
   "addr": "Rue du Mouton-Blanc 9, 4000 Liège",
   "hours": "14h–00h",
   "note": "",
   "park": "S",
   "day": 0,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 47,
   "time": "17:51",
   "name": "8Tea5",
   "addr": "Rue Pont d’Avroy 19, 4000 Liège",
   "hours": "11h–20h",
   "note": "",
   "park": "S",
   "day": 0,
   "status": "Validé",
   "facing": "Oui"
  },
  {
   "id": 49,
   "time": "18:02",
   "name": "Histoire Sans Faim",
   "addr": "Rue Sébastien Laruelle 3, 4000 Liège",
   "hours": "18h–22h30",
   "note": "",
   "park": "S",
   "day": 0,
   "status": "À faire",
   "facing": "Non"
  },
  {
   "id": 50,
   "time": "18:10",
   "name": "Marghè 2.0",
   "addr": "Rue Sébastien Laruelle 4, 4000 Liège",
   "hours": "12h–14h30 / 18h–22h",
   "note": "",
   "park": "S",
   "day": 0,
   "status": "À faire",
   "facing": "Non",
   "f2f": true
  },
  {
   "id": 22,
   "time": "18:22",
   "name": "Grill Saint-Paul",
   "addr": "Rue Saint-Paul 39, 4000 Liège",
   "hours": "11h30–14h30 / 18h–23h",
   "note": "",
   "park": "S",
   "day": 0,
   "status": "À faire",
   "facing": "Non"
  },
  {
   "id": 35,
   "time": "18:37",
   "name": "Chez Philippe",
   "addr": "Rue Haute Sauvenière 39, 4000 Liège",
   "hours": "12h–15h / 18h–22h",
   "note": "Meuble sets",
   "park": "S",
   "day": 0,
   "status": "À faire",
   "facing": "Non",
   "fixed": true
  },
  {
   "id": 48,
   "time": "15:35",
   "name": "Kinepolis Palace",
   "addr": "Rue Pont d’Avroy 21, 4000 Liège",
   "hours": "Selon séances",
   "note": "6 VH · 8 VF",
   "park": "S",
   "day": 0,
   "status": "À faire",
   "facing": "Oui",
   "fixed": false,
   "auto": false,
   "noSlot": false,
   "later": 0,
   "until": ""
  },
  {
   "id": 1,
   "time": "19:45",
   "name": "Kinepolis Rocourt",
   "addr": "Chaussée de Tongres 200, 4000 Liège",
   "hours": "Selon séances",
   "note": "Gros paniers · Photo · 35 VH · 21 VF",
   "park": "",
   "day": 0,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 14,
   "time": "08:30",
   "name": "Le 135",
   "addr": "Rue Hemricourt 11, 4000 Liège",
   "hours": "7h30–14h",
   "note": "",
   "park": "",
   "day": 1,
   "status": "À faire",
   "facing": "Non"
  },
  {
   "id": 11,
   "time": "09:00",
   "name": "Brasserie de l’Univers",
   "addr": "Rue des Guillemins 116/2, 4000 Liège",
   "hours": "9h–23h · enseigne à confirmer",
   "note": "F2F noir",
   "f2fDoute": true,
   "park": "G",
   "day": 1,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 12,
   "time": "09:08",
   "name": "Maxime / Juliette",
   "addr": "Rue des Guillemins 109, 4000 Liège",
   "hours": "7h30–17h30",
   "note": "",
   "park": "G",
   "day": 1,
   "status": "À faire",
   "facing": "Non"
  },
  {
   "id": 10,
   "time": "09:25",
   "name": "Aux Caves",
   "addr": "Place des Franchises 26, 4000 Liège",
   "hours": "8h–21h30",
   "note": "",
   "park": "",
   "day": 1,
   "status": "À faire",
   "facing": "Non"
  },
  {
   "id": 8,
   "time": "09:45",
   "name": "Switch’Up",
   "addr": "Rue de Fragnée 133, 4000 Liège",
   "hours": "8h–14h30",
   "note": "Fermé lundi",
   "park": "F",
   "day": 1,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 9,
   "time": "10:00",
   "name": "Dolce Vita",
   "addr": "Rue de Fragnée 138, 4000 Liège",
   "hours": "10h–14h30",
   "note": "",
   "park": "F",
   "day": 1,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 15,
   "time": "10:15",
   "name": "Squash 22",
   "addr": "Rue des Vingt-Deux 33, 4000 Liège",
   "hours": "6h–23h",
   "note": "",
   "park": "",
   "day": 1,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 13,
   "time": "10:30",
   "name": "Chez Kimi",
   "addr": "Rue Louvrex 135, 4000 Liège",
   "hours": "8h30–16h",
   "note": "",
   "park": "",
   "day": 1,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 37,
   "time": "10:48",
   "name": "Idécopy",
   "addr": "Rue Louvrex 8, 4000 Liège",
   "hours": "7h30–18h30 · vacances à vérifier",
   "note": "Sans casier",
   "park": "H",
   "day": 1,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 38,
   "time": "10:56",
   "name": "HEC",
   "addr": "Rue Louvrex 14, 4000 Liège",
   "hours": "Accès à confirmer",
   "note": "Coopérative étudiante · Vacances",
   "park": "H",
   "day": 1,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 25,
   "time": "11:18",
   "name": "OADS Copy",
   "addr": "Rue des Carmes 4B, 4000 Liège",
   "hours": "9h–18h",
   "note": "",
   "park": "C",
   "day": 1,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 27,
   "time": "11:28",
   "name": "Le Cappuccino",
   "addr": "Rue des Croisiers 40, 4000 Liège",
   "hours": "6h30–19h",
   "note": "",
   "park": "C",
   "day": 1,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 45,
   "time": "11:45",
   "name": "Lî Sku Mel",
   "addr": "Rue Lulay-des-Fèbvres 4, 4000 Liège",
   "hours": "10h30–15h / 18h–22h30",
   "note": "",
   "park": "",
   "day": 1,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 19,
   "time": "12:02",
   "name": "Folies Gourmandes",
   "addr": "Rue des Clarisses 48, 4000 Liège",
   "hours": "12h–14h / 19h–22h",
   "note": "Priorité midi",
   "park": "L",
   "day": 1,
   "status": "À faire",
   "facing": "Non",
   "f2f": true
  },
  {
   "id": 17,
   "time": "12:10",
   "name": "Gusto Pasta Bar",
   "addr": "Rue des Clarisses 52 bis, 4000 Liège",
   "hours": "8h–14h30",
   "note": "",
   "park": "L",
   "day": 1,
   "status": "À faire",
   "facing": "Non",
   "f2f": true
  },
  {
   "id": 18,
   "time": "12:18",
   "name": "Merlix Cats Café",
   "addr": "Rue des Clarisses 50, 4000 Liège",
   "hours": "Ouverture à confirmer · fin 18h",
   "note": "Repasser à 13h10 si fermé",
   "park": "L",
   "day": 1,
   "status": "À faire",
   "facing": "Oui",
   "f2f": true
  },
  {
   "id": 20,
   "time": "12:33",
   "name": "Dernier Ragot",
   "addr": "Rue des Clarisses 12, 4000 Liège",
   "hours": "12h–14h30",
   "note": "",
   "park": "P",
   "day": 1,
   "status": "À faire",
   "facing": "Non"
  },
  {
   "id": 21,
   "time": "12:42",
   "name": "Holly’s Kitchen",
   "addr": "Rue Saint-Paul 35A, 4000 Liège",
   "hours": "12h–14h / 18h–22h",
   "note": "Cadres noirs",
   "park": "P",
   "day": 1,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 23,
   "time": "12:51",
   "name": "Bistro Sans Chichi",
   "addr": "Rue des Sœurs-de-Hasque 12, 4000 Liège",
   "hours": "12h–14h30 / 18h30–22h30",
   "note": "",
   "park": "P",
   "day": 1,
   "status": "À faire",
   "facing": "Non",
   "f2f": true
  },
  {
   "id": 24,
   "time": "13:00",
   "name": "Mange Bois Aime",
   "addr": "Rue Charles Magnette 23, 4000 Liège",
   "hours": "12h–14h / 18h–22h",
   "note": "",
   "park": "P",
   "day": 1,
   "status": "À faire",
   "facing": "Non",
   "f2f": true
  },
  {
   "id": 40,
   "time": "13:30",
   "name": "Vaudrée 2",
   "addr": "Rue Saint-Gilles 149, 4000 Liège",
   "hours": "11h30–14h30 / 18h–23h",
   "note": "Tiroir armoire B-Mat",
   "park": "",
   "day": 1,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 16,
   "time": "14:00",
   "name": "Bovaria",
   "addr": "Parc de la Boverie 1, 4020 Liège",
   "hours": "12h–15h · soir à confirmer",
   "note": "Accès à pied",
   "park": "",
   "day": 1,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 5,
   "time": "14:45",
   "name": "Centres sportifs du Blanc Gravier",
   "addr": "Allée des Sports 4, 4031 Angleur",
   "hours": "Accès à confirmer",
   "note": "Appeler avant le détour · Ni alcool, ni fast-food, ni boissons énergisantes",
   "park": "U",
   "day": 1,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 6,
   "time": "14:55",
   "name": "Hall du Blanc Gravier",
   "addr": "Allée des Sports 6, 4031 Angleur",
   "hours": "Accès à confirmer",
   "note": "Tag derrière panier haut gauche",
   "park": "U",
   "day": 1,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 29,
   "time": "15:40",
   "name": "La Mouette",
   "addr": "Féronstrée 133, 4000 Liège",
   "hours": "11h–20h · fin à confirmer",
   "note": "Fermé lundi",
   "park": "B",
   "day": 1,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 31,
   "time": "16:05",
   "name": "Zinc",
   "addr": "Boulevard de la Constitution 48, 4020 Liège",
   "hours": "À confirmer",
   "note": "",
   "park": "",
   "day": 1,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 28,
   "time": "18:00",
   "name": "La Bambola",
   "addr": "Féronstrée 99, 4000 Liège",
   "hours": "18h–22h30",
   "note": "Meuble sets · Tag bleu",
   "park": "B",
   "day": 1,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 52,
   "time": "17:10",
   "name": "Tchantchès et Nanesse",
   "addr": "Rue Grande Bêche 35, 4020 Liège",
   "hours": "17h–00h",
   "note": "",
   "park": "",
   "day": 1,
   "status": "À faire",
   "facing": "Non"
  },
  {
   "id": 26,
   "time": "18:00",
   "name": "Au’Tour du Monde",
   "addr": "Rue du Méry 22, 4000 Liège",
   "hours": "12h–15h / 18h–23h",
   "note": "Fermé lundi et mardi",
   "park": "",
   "day": 2,
   "status": "À faire",
   "facing": "Non"
  },
  {
   "id": 30,
   "time": "14:45",
   "name": "La Truffe au Pif",
   "addr": "Rue Gaston Grégoire 2, 4020 Liège",
   "hours": "8h30–15h15",
   "note": "Fermé lundi et mardi",
   "park": "",
   "day": 2,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 42,
   "time": "17:00",
   "name": "Far West",
   "addr": "Rue des Célestines 23, 4000 Liège",
   "hours": "16h–02h",
   "note": "Avant Rock’n Roses",
   "park": "S",
   "day": 2,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 43,
   "time": "17:10",
   "name": "Rock’n Roses",
   "addr": "Rue des Célestines 21-23, 4000 Liège",
   "hours": "16h–04h",
   "note": "Après Far West",
   "park": "S",
   "day": 2,
   "status": "À faire",
   "facing": "Oui"
  },
  {
   "id": 3,
   "time": "",
   "name": "Jemeppe-sur-Meuse",
   "addr": "Rue du Gosson 1, 4101 Jemeppe-sur-Meuse",
   "hours": "Fermé",
   "note": "",
   "park": "",
   "day": 3,
   "status": "Exclu",
   "facing": "Oui"
  },
  {
   "id": 4,
   "time": "",
   "name": "Cafétéria B8",
   "addr": "Boulevard du Rectorat 0, 4010 Liège",
   "hours": "Fermé",
   "note": "",
   "park": "",
   "day": 3,
   "status": "Exclu",
   "facing": "Oui"
  },
  {
   "id": 7,
   "time": "",
   "name": "Nulle Part Ailleurs",
   "addr": "Rue de Fragnée 164, 4000 Liège",
   "hours": "Fermé",
   "note": "",
   "park": "",
   "day": 3,
   "status": "Exclu",
   "facing": "Oui"
  },
  {
   "id": 41,
   "time": "",
   "name": "Institut Saint-Laurent",
   "addr": "Rue Saint-Laurent 33, 4000 Liège",
   "hours": "Fermé",
   "note": "",
   "park": "",
   "day": 3,
   "status": "Exclu",
   "facing": "Oui"
  },
  {
   "id": 54,
   "name": "Le Quartier Latin",
   "addr": "Rue Saint-Paul 13, 4000 Liège",
   "hours": "10h–21h30",
   "time": "11:37",
   "coords": [
    50.639,
    5.571
   ],
   "park": "P",
   "note": "",
   "day": 1,
   "status": "À faire",
   "facing": "À confirmer",
   "f2f": true
  },
  {
   "id": 55,
   "name": "Asti",
   "addr": "Rue de la Madeleine 22, 4000 Liège",
   "hours": "12h–15h / 18h30–23h",
   "time": "13:12",
   "coords": [
    50.642,
    5.575
   ],
   "park": "",
   "note": "Fermé mercredi",
   "day": 1,
   "status": "À faire",
   "facing": "À confirmer",
   "f2f": true
  }
 ],
 "parks": {
  "B": "Quai de la Batte, Liège",
  "S": "Boulevard de la Sauvenière, Liège",
  "G": "Rue des Guillemins 109, Liège",
  "F": "Rue de Fragnée 133, Liège",
  "H": "Rue Louvrex 14, Liège",
  "C": "Rue des Carmes, Liège",
  "L": "Rue des Clarisses 50, Liège",
  "P": "Place Saint-Paul, Liège",
  "U": "Parking P63 Sart-Tilman, Angleur"
 },
 "zones": {
  "1": [
   50.681,
   5.548
  ],
  "2": [
   50.699,
   5.63
  ],
  "5": [
   50.577,
   5.56
  ],
  "6": [
   50.577,
   5.56
  ],
  "8": [
   50.62,
   5.572
  ],
  "9": [
   50.62,
   5.572
  ],
  "10": [
   50.621,
   5.567
  ],
  "11": [
   50.626,
   5.566
  ],
  "12": [
   50.626,
   5.566
  ],
  "13": [
   50.629,
   5.562
  ],
  "14": [
   50.628,
   5.561
  ],
  "15": [
   50.628,
   5.565
  ],
  "16": [
   50.628,
   5.576
  ],
  "17": [
   50.637,
   5.57
  ],
  "18": [
   50.637,
   5.57
  ],
  "19": [
   50.637,
   5.57
  ],
  "20": [
   50.638,
   5.571
  ],
  "21": [
   50.639,
   5.572
  ],
  "22": [
   50.639,
   5.572
  ],
  "23": [
   50.639,
   5.574
  ],
  "24": [
   50.64,
   5.574
  ],
  "25": [
   50.637,
   5.573
  ],
  "26": [
   50.637,
   5.575
  ],
  "27": [
   50.638,
   5.574
  ],
  "28": [
   50.647,
   5.58
  ],
  "29": [
   50.6475,
   5.581
  ],
  "30": [
   50.643,
   5.59
  ],
  "31": [
   50.644,
   5.591
  ],
  "32": [
   50.645,
   5.576
  ],
  "33": [
   50.645,
   5.576
  ],
  "34": [
   50.645,
   5.576
  ],
  "35": [
   50.643,
   5.565
  ],
  "36": [
   50.643,
   5.569
  ],
  "37": [
   50.636,
   5.565
  ],
  "38": [
   50.636,
   5.565
  ],
  "39": [
   50.636,
   5.566
  ],
  "40": [
   50.636,
   5.558
  ],
  "42": [
   50.641,
   5.569
  ],
  "43": [
   50.641,
   5.569
  ],
  "44": [
   50.642,
   5.572
  ],
  "45": [
   50.641,
   5.571
  ],
  "46": [
   50.641,
   5.57
  ],
  "47": [
   50.64,
   5.569
  ],
  "48": [
   50.64,
   5.569
  ],
  "49": [
   50.642,
   5.567
  ],
  "50": [
   50.642,
   5.567
  ],
  "51": [
   50.64,
   5.577
  ],
  "52": [
   50.637,
   5.582
  ],
  "53": [
   50.676,
   5.69
  ],
  "54": [
   50.639,
   5.571
  ],
  "55": [
   50.642,
   5.575
  ]
 }
}
// Feuille des 30 et 31 décembre. Numéro = 200 + première ligne de la feuille ; les lignes d'un même lieu forment un seul arrêt.
// Horaires relevés le 30 décembre 2026 sur les sites des clubs, à défaut dans un annuaire (« à confirmer »).
const feuille30=[
 {"id":201,"time":"11:20","name":"Evolution Wellness Club Visé","addr":"Allée Verte 101, 4600 Visé","hours":"9h–22h","note":"Hydro digital · 31/12 : horaire à confirmer par téléphone","park":"","day":4,"status":"À faire","facing":"Non","supports":["OXY","HYDRO"],"tel":"043742422"},
 {"id":203,"time":"18:00","name":"BE4FIT","addr":"Visé Voie 204, 4041 Vottem","hours":"9h30–12h30 / 17h–20h · à confirmer","note":"Heures avec accueil, sinon accès membres","park":"","day":2,"status":"À faire","facing":"Non","supports":["OXY"],"tel":"042270008"},
 {"id":204,"time":"12:20","name":"Cap Fitness","addr":"Rue d’Abhooz 31, 4040 Herstal","hours":"9h–21h","note":"6 hommes + 6 femmes · Photo · 31/12 : horaire à confirmer par téléphone","park":"","day":4,"status":"À faire","facing":"Non","supports":["OXY","HYDRO","SHOWER"],"tel":"042483900"},
 {"id":207,"time":"18:20","name":"Smash 51","addr":"Rue Provinciale 51, 4042 Herstal","hours":"10h–22h","note":"","park":"","day":2,"status":"À faire","facing":"Non","supports":["OXY"],"tel":"042783172"},
 {"id":210,"time":"17:40","name":"R.F.C.L. Tennis Club Rocourt","addr":"Chaussée de Tongres 292, 4000 Liège","hours":"17h–23h · fin à confirmer","note":"De novembre à avril : dès 17h","park":"","day":2,"status":"À faire","facing":"Non","supports":["OXY"],"tel":"042460439"},
 {"id":213,"time":"08:30","name":"Condroz Fit","addr":"Route du Condroz 105/1, 4120 Neupré","hours":"8h30–22h","note":"31/12 : horaire à confirmer par téléphone","park":"","day":4,"status":"À faire","facing":"Non","supports":["OXY"],"tel":"0455130625"},
 {"id":214,"time":"09:00","name":"Kineo Angleur","addr":"Rue du Vieux-Frêne 9, 4031 Angleur","hours":"9h–22h","note":"Pas Gaia · 31/12 : horaire à confirmer par téléphone","park":"","day":4,"status":"À faire","facing":"Non","supports":["OXY","HYDRO","SHOWER"],"tel":"043384444"},
 {"id":217,"time":"09:25","name":"Fun Gym","addr":"Rue de Sauheid 10, 4032 Chênée","hours":"9h–21h30","note":"Hydro digital · Photo · 31/12 : horaire à confirmer par téléphone","park":"","day":4,"status":"À faire","facing":"Non","supports":["OXY","HYDRO","LARGE"],"tel":"043660883"},
 {"id":220,"time":"10:00","name":"Promosport","addr":"Avenue de Péville 176, 4030 Grivegnée","hours":"À confirmer","note":"Accès : voir ta feuille","park":"","day":2,"status":"À faire","facing":"Non","supports":["OXY"]},
 {"id":221,"time":"09:40","name":"Ideal Fitness","addr":"Voie de Liège 150, 4053 Embourg","hours":"9h–21h","note":"31/12 : horaire à confirmer par téléphone","park":"","day":4,"status":"À faire","facing":"Non","supports":["OXY","HYDRO"],"tel":"+32467075195"},
 {"id":223,"time":"12:00","name":"L’Éléphant","addr":"Avenue Albert Ier 89, 4030 Grivegnée","hours":"12h–23h","note":"","park":"","day":2,"status":"À faire","facing":"Non","supports":["OXY"],"tel":"043411442"},
 {"id":224,"time":"12:10","name":"Top Rock","addr":"Rue de Spa 1, 4020 Liège","hours":"12h–23h","note":"","park":"","day":2,"status":"À faire","facing":"Non","supports":["OXY"],"tel":"043411442"},
 {"id":225,"time":"11:50","name":"Isatis","addr":"Avenue Albert Ier 111, 4030 Grivegnée","hours":"9h–23h","note":"N° 11 sur la feuille, 111 sur leur site","park":"","day":2,"status":"À faire","facing":"Non","supports":["OXY"]},
 {"id":226,"time":"10:30","name":"Jena Tennis","addr":"Rue de la Scierie 16, 4000 Liège","hours":"10h–22h","note":"","park":"","day":2,"status":"À faire","facing":"Non","supports":["OXY"],"tel":"042266650"},
 {"id":227,"time":"10:45","name":"Squash 22","addr":"Rue des Vingt-Deux 33, 4000 Liège","hours":"10h–01h","note":"Même entrée qu’Evolution Wellness Club 22","park":"","day":2,"status":"À faire","facing":"Non","supports":["OXY","HYDRO"],"tel":"042532555"},
 {"id":229,"time":"10:50","name":"Evolution Wellness Club 22","addr":"Rue des Vingt-Deux 33, 4000 Liège","hours":"9h–21h30","note":"Même entrée que Squash 22","park":"","day":2,"status":"À faire","facing":"Non","supports":["OXY"]},
 {"id":230,"time":"11:05","name":"Kineo Liège","addr":"Esplanade de l’Europe 2, 4020 Liège","hours":"9h–21h","note":"Pas Gaia · Hôtel Van der Valk, 2e étage","park":"","day":2,"status":"À faire","facing":"Non","supports":["OXY","SHOWER"],"tel":"042441203"},
 {"id":234,"time":"15:00","name":"Bayards Sports","addr":"Rue des Bayards 35, 4000 Liège","hours":"9h–23h","note":"","park":"","day":2,"status":"À faire","facing":"Non","supports":["OXY","HYDRO"],"tel":"042274126"},
 {"id":236,"time":"12:00","name":"Magic Fitness","addr":"Rue du Crucifix 61, 4040 Herstal","hours":"9h–21h","note":"31/12 : horaire à confirmer par téléphone","park":"","day":4,"status":"À faire","facing":"Non","supports":["OXY"],"tel":"042642390"},
 {"id":237,"time":"10:30","name":"TC Form","addr":"Haute Chaineux 36, 4650 Chaineux","hours":"10h–22h","note":"31/12 : horaire à confirmer par téléphone","park":"","day":4,"status":"À faire","facing":"Non","supports":["OXY","HYDRO"],"tel":"087678582"},
 {"id":239,"time":"10:10","name":"Kineo Heusy","addr":"Drève de Maison Bois 6, 4802 Heusy","hours":"9h–22h","note":"Pas Gaia · 31/12 : horaire à confirmer par téléphone","park":"","day":4,"status":"À faire","facing":"Non","supports":["OXY","HYDRO","SHOWER"],"tel":"087646166"},
 {"id":242,"time":"11:00","name":"Kineo Barchon","addr":"Rue Légipont 11, 4671 Barchon","hours":"9h–22h","note":"Pas Gaia · Photo · 31/12 : horaire à confirmer par téléphone","park":"","day":4,"status":"À faire","facing":"Non","supports":["OXY","HYDRO","SHOWER"],"tel":"043624446"}
]
// Horaires corrigés après vérification : [point, horaire d'origine, correction].
const horaires30=[
 [31,'À confirmer',{hours:'10h–22h · à confirmer',note:'Fermé lundi, mardi et mercredi · Signalé temporairement fermé : appeler avant'}],
 [49,'18h–22h30',{hours:'18h–22h30 · à confirmer',note:'Fermé lundi et mardi · Signalé temporairement fermé : appeler avant'}],
 [28,'18h–22h30',{hours:'12h–14h30 / 18h–22h30',note:'Fermé lundi'}],
 [30,'8h30–15h15',{hours:'8h30–15h15 · à confirmer',tel:'043421618'}],
 [43,'16h–04h',{hours:'17h–04h · à confirmer'}]
]
liege.points.push(...feuille30)
// Règles propres à cette tournée : le moteur ne connaît aucun numéro.
liege.regles={dernier:[1],avant:[[42,43]],durees:{1:35,48:20},pasEnPremier:{0:[35]}}
const lireStock=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch{return null}}
const source=lireStock('virage-import')||liege,seed=source.points||[],parks=source.parks||{}
async function loadTrip(file){
 if(!file)return
 try{
 const v=JSON.parse(await file.text()),ids=new Set()
 if(!v.points?.length||!Array.isArray(v.points))throw Error()
 for(const q of v.points){
 if(!Number.isSafeInteger(q.id)||ids.has(q.id)||![0,1,2,3,4].includes(q.day)||!q.name||!q.addr||!/^([0-2]\d:[0-5]\d)?$/.test(q.time)||!/^[a-zA-Z0-9]*$/.test(q.park||'')||!/^\+?\d*$/.test(q.tel||'')||Object.values(q).some(x=>/[<>"\\]/.test(String(x))))throw Error()
 ids.add(q.id)
 }
 if(Object.values(v.parks||{}).some(s=>/[<>"\\]/.test(String(s))))throw Error()
 // La tournée en place est archivée avant d'être remplacée : aucune progression n'est effacée.
 const avant=localStorage.getItem(key)
 if(avant){
  const nom='virage-archive-'+new Date().toISOString().slice(0,19)
  localStorage.setItem(nom,JSON.stringify({import:lireStock('virage-import'),db:JSON.parse(avant)}))
  if(localStorage.getItem(nom)===null)throw Error()
 }
 localStorage.setItem('virage-import',JSON.stringify(v))
 localStorage.removeItem(key);localStorage.removeItem('virage-copie')
 location.reload()
 }catch{alert('Import impossible. Vérifie le fichier de tournée Virage et le stockage local.')}
}

// Réinitialiser uniquement la fiche vide enregistrée avant la première importation.
const previousKey='virage-liege-20261228'
const previousTrip=lireStock(previousKey)
if(previousTrip?.points?.length===0){
 previousTrip.points=seed
 localStorage.setItem(previousKey,JSON.stringify(previousTrip))
}
