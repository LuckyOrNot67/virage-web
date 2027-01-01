# Virage

Assistant personnel de tournée : il choisit le prochain établissement, suit les validations, gère les imprévus et prépare le récapitulatif de la journée. Conçu d'abord pour l'iPhone, une main occupée, avec un réseau capricieux.

Application en ligne : https://luckyornot67.github.io/virage-web/

## Installer sur iPhone

Ouvrir le lien dans Safari, puis Partager → Sur l'écran d'accueil. Toujours utiliser ensuite l'icône : Safari et l'app installée ont des stockages séparés. **Supprimer l'icône ou les données du site efface la progression**. Exporter avant : Récap → Sauvegardes.

## Lancer en développement

Aucune compilation. Depuis le dossier du projet :

```bash
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000. Les données locales de ce navigateur sont distinctes de celles du téléphone.

## Tester

```bash
npm install --no-save playwright && npx playwright install chromium
```

```bash
node tests/terrain.mjs
```

Autres contrôles : [docs/testing.md](docs/testing.md).

## Mettre en production

GitHub Pages publie la racine de `main`. Fusionner dans `main` = mettre en ligne en quelques minutes. Marche à suivre et retour arrière : [AGENTS.md](AGENTS.md).

## Documentation

| Fichier | Contenu |
|---|---|
| [AGENTS.md](AGENTS.md) | Règles communes à tous les assistants IA |
| [docs/handover.md](docs/handover.md) | Où en est le projet, prochaine étape |
| [ROADMAP.md](ROADMAP.md) | Fait, partiel, à faire, bugs connus |
| [CHANGELOG.md](CHANGELOG.md) | Historique des versions |
| [docs/business-rules.md](docs/business-rules.md) | Règles métier |
| [docs/architecture.md](docs/architecture.md) | Architecture et décisions |
| [docs/ai-prompts.md](docs/ai-prompts.md) | Appels IA, modèles, coûts |
| [serveur/README.md](serveur/README.md) | Installer le serveur privé |
| [docs/testing.md](docs/testing.md) | Scénarios de test |
