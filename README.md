# VERITAS-Q — Le laboratoire de la vérité évolutive

> **Beyond information. Towards evolving knowledge.**
> Nuit de l'Info 2026 · « Info ou intox ? Les maths et l'IA à l'épreuve »

VERITAS-Q ne classe pas une information en vrai ou faux. Il reconstruit l'**univers de preuves** d'une affirmation, mesure son **incertitude**, cherche à **fragiliser sa propre conclusion** et conserve la **mémoire** de son évaluation.

## Lancer le projet

### Avec Docker (recommandé)

```bash
docker compose up --build
```

| Service    | URL                              |
|------------|----------------------------------|
| Frontend   | http://localhost:5173            |
| Backend    | http://localhost:8081/api/health |
| PostgreSQL | interne (`db:5432`)              |

Le port 8081 évite le conflit avec Oracle Listener (8080) sous Windows.

### Sans Docker (développement)

```bash
# Backend : H2 en mémoire par défaut (aucune base à installer)
cd backend
mvn spring-boot:run -Dspring-boot.run.arguments=--server.port=8081

# Frontend : le proxy Vite redirige /api vers localhost:8081
cd frontend
npm install
npm run dev
```

### Extraction IA (optionnelle)

Avec une clé `ANTHROPIC_API_KEY` dans l'environnement, les affirmations sont extraites par Claude (`claude-opus-5-5`, sorties structurées). Sans clé, en cas de refus ou d'erreur réseau, le moteur heuristique prend le relais. **L'IA n'extrait et ne reformule : elle ne décide jamais de la vérité.** Tous les scores viennent des moteurs mathématiques.

## Les six espaces

| # | Espace | Rôle |
|---|--------|------|
| 01 | **The Observatory** | Accueil, statistiques réelles, cinq démonstrations documentées, investigations récentes |
| 02 | **The Scanner** | Saisie avec surlignage spectral en direct des indices linguistiques et « spectre d'absorption » du texte |
| 03 | **Evidence Galaxy** | Graphe de provenance en orbite : références, sources, reprises dépendantes (orbites communes dorées), indices, lacunes. L'étoile centrale est perturbée en proportion du désaccord mesuré. Balance AER, questions de confrontation, robustesse |
| 04 | **Mathematics Core** | Trajectoire bayésienne (curseur d'a priori), horizon de Shannon, logique floue explorable, phaseurs quantum-inspired, constellation V(A,t) |
| 05 | **Time Dimension** | Cycle de vie, ligne du temps des états datés, comparaison entre états, injecteur de preuves simulées qui déclenche une vraie réévaluation |
| 06 | **Truth Passport** | 12 rubriques, sceau-constellation dérivé du SHA-256, ligne MRZ, export PDF (impression) et JSON |

## Architecture mathématique

| Dimension | Méthode | Implémentation |
|-----------|---------|----------------|
| **C** Confiance | Bayes séquentiel en cotes | `O(H\|E) = O(H)·LR_rep^(1/n)` : chaque groupe d'origine compte une seule fois |
| **U** Incertitude | Entropie de Shannon | 4 états (établi, à nuancer, trompeur, indéterminé) ; `U = max(H/log₂4, p_indéterminé)` |
| **Q** Qualité | Logique floue de Sugeno | 5 critères, fonctions triangulaires, 7 règles min/max |
| **I** Indépendance | Graphe de provenance | origines distinctes / éléments sourcés |
| **D** Désaccord | Confrontation (AER) | poids contradictoire / poids total (Σ\|ln LR\|) |
| **T** Temps | Mémoire temporelle | états versionnés en base |
| Hypothèses | Quantum-inspired | amplitudes complexes, rotations de Givens. **Simulation classique, aucun avantage quantique revendiqué** |

Code : [backend/src/main/java/com/veritasq/engine](backend/src/main/java/com/veritasq/engine).

## API

| Méthode | Route | Description |
|---------|-------|-------------|
| GET | `/api/health` | État du service et mode IA |
| POST | `/api/scan` | Indices linguistiques en direct (non persisté) |
| POST | `/api/investigations` | Nouvelle investigation (état v1) |
| GET | `/api/investigations` | Liste |
| GET | `/api/investigations/{id}` | Détail et tous les états datés |
| POST | `/api/investigations/{id}/evidence` | Preuve simulée, nouvel état |
| DELETE | `/api/investigations/{id}` | Suppression |
| GET | `/api/stats` · `/api/demos` | Statistiques · cas de démonstration |

## Rigueur et limites (affichées dans l'interface)

- Les indices linguistiques décrivent la **formulation**, pas la réalité.
- La « vérification externe » se limite à un **référentiel local** de 10 faits documentés, avec références réelles. Il n'y a **pas de recherche web**. L'interface indique pour chaque analyse si une référence a été trouvée ou non.
- Les rapports de vraisemblance et les règles floues sont des **choix documentés**, non calibrés sur un jeu de données (Brier Score et ECE : travaux futurs).
- Les preuves simulées de la Time Dimension sont **marquées comme simulées** partout, y compris dans le passeport.
- Le **mode sobre** (bouton du rail) coupe toutes les animations. `prefers-reduced-motion` est respecté.
