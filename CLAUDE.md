# Claude

Lire et appliquer @AGENTS.md, puis `docs/handover.md` avant toute modification.

- Répondre en français, sans jargon.
- Règles métier : `docs/business-rules.md`. Architecture et décisions : `docs/architecture.md`.
- Vérifier le comportement avec `node tests/terrain.mjs`, pas seulement à la lecture. En session cloud, Playwright et Chromium sont déjà installés.
- Style du code existant : JavaScript sans framework ni compilation, sans point-virgule final. Rester dans ce style et limiter chaque changement à son sujet.
