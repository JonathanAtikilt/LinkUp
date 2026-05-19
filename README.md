# LinkUp

**Tagline:** ML-powered soccer chemistry for players, trios, and teams.

LinkUp turns a Premier League per-90 feature pipeline into a product: **839 players**, **18 normalized features**, **PCA** (2D embedding), **MiniBatchKMeans** clustering, **XGBoost** supervised archetype classification, and **compatibility layers** that combine complementarity, role coverage, archetype synergy, tactical balance, and redundancy penalties — not raw cosine similarity as compatibility.

## Architecture

| Layer | Stack |
|--------|--------|
| Backend | Python 3.12+, FastAPI, pandas, scikit-learn, XGBoost, joblib |
| Frontend | Next.js 14, TypeScript, Tailwind, Recharts |

### Backend layout

```
backend/
  app/main.py           # FastAPI routes
  ml/
    constants.py        # 18 features, tactical category weights, archetype names
    preprocess.py       # Load CSV, StandardScaler, tactical profiles
    archetypes.py       # Human-readable cluster labels from centroids
    similarity.py       # Cosine similarity (player replacement / similar players)
    compatibility.py    # Duo, trio, team scores (weighted formulas)
    unit_analysis.py      # Back four & front three unit scoring from vectors
    coach_fit.py          # Coach vs aggregated team traits
    recommendations.py  # Gap-fill + duo-with-anchor recommendations
    model_registry.py   # Loads artifacts, serves predictions
    train_model.py      # PCA + KMeans + XGBoost + metrics.json
    generate_data.py    # Synthetic EPL-style fallback generator
    fetch_fpl_roster.py # Builds current PL roster + image URLs from Fantasy PL
    mock_data.py        # Fallback tiny CSV if no players.csv
    player_photos.py    # API-Football headshot URLs + cache (see below)
    fetch_player_photos.py  # CLI: refresh data/player_photos_cache.json
  data/coaches.json     # Sample coach profiles (Guardiola, Klopp, etc.)
  data/players.csv      # Your real dataset (or generated)
  models/*.joblib       # Trained artifacts
  tests/test_ml.py
```

### Frontend layout

```
frontend/src/
  app/                  # Pages + /back-four, /front-three, /coach-fit
  components/           # PlayerSearch, PlayerAvatar, RadarChart, PCA map, breakdown
  hooks/usePlayers.ts
  lib/api.ts
```

## Quick start

### 1. Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

**macOS:** XGBoost needs OpenMP (`brew install libomp`).

**Data:**

- **Bundled roster:** `backend/data/players.csv` is generated from the official [Fantasy Premier League bootstrap feed](https://fantasy.premierleague.com/api/bootstrap-static/), giving the demo 839 current Premier League players, positions, clubs, and PL-hosted headshot URLs. FPL does not expose every LinkUp tactical feature, so unavailable traits are blended from available FPL season stats plus position-aware generated values.
- **Refresh roster:** Run `python -m ml.fetch_fpl_roster`, then `python -m ml.train_model`.
- **Production:** Place your real `players.csv` in `backend/data/` with columns:
  `player_id`, `name`, `club`, `position`, `minutes`, plus the 18 feature columns defined in `ml/constants.py`.
- **Synthetic fallback:** Run `python -m ml.generate_data` once to create a smaller generated EPL-style dataset when no roster is present.

**Player headshots:** The bundled FPL roster stores `imageUrl` directly in the CSV. If you use a custom CSV without images, avatars can still be resolved from a local [API-Football](https://www.api-football.com/) cache. Set `APISPORTS_KEY` (or `API_FOOTBALL_KEY`), then run `python -m ml.fetch_player_photos` once. Results are written to `backend/data/player_photos_cache.json`.

**Train models:**

```bash
python -m ml.train_model
```

Writes `models/scaler.joblib`, `pca.joblib`, `kmeans.joblib`, `xgboost_archetype.joblib`, `cluster_archetype_map.joblib`, and `metrics.json`.

**Run API:**

```bash
cd backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

The API listens on **port 8000** (JSON + [Swagger UI](http://localhost:8000/docs)). The **LinkUp web app** is the Next.js dev server on **port 3000** — opening only `http://localhost:8000/` is the API, not the product UI.

### 2. Frontend

```bash
cd frontend
npm install
echo 'NEXT_PUBLIC_API_URL=http://localhost:8000' > .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 3. iPhone app (Expo)

```bash
cd mobile
npm install
npm run ios          # requires Xcode + iOS Simulator
```

See [`mobile/README.md`](mobile/README.md). The native app hits the same FastAPI backend (`EXPO_PUBLIC_API_URL` on physical devices).

**Stitch design exports:** with a key from [stitch.withgoogle.com/settings](https://stitch.withgoogle.com/settings):

```bash
export STITCH_API_KEY="your_key"
python scripts/fetch_stitch_assets.py
```

Downloads HTML + screenshots for the LinkUp Stitch project into `mobile/stitch-assets/`.

## API

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Status, player count, mock-data flag, photo-cache stats |
| GET | `/players` | All players + archetype + `imageUrl` + `keyTraits` |
| GET | `/players/map` | PCA + archetype + `imageUrl` |
| GET | `/players/{id}` | Full DNA (+ `imageUrl`) |
| GET | `/players/{id}/similar` | Similar players (+ `imageUrl`) |
| GET | `/coaches` | Sample coach profiles |
| POST | `/duo` | `{ "playerA", "playerB" }` |
| POST | `/trio` | `{ "players": [id×3], "unitType" }` |
| POST | `/team` | `{ "formation", "players": { slot: id } }` |
| POST | `/unit/back-four` | `{ "players": { "LB","LCB","RCB","RB" } }` |
| POST | `/unit/front-three` | `{ "players": { "LW","ST","RW" } }` |
| POST | `/coach-fit` | `{ "coachId", "formation", "players": { …XI } }` (fill ≥8 slots) |
| POST | `/recommend` | `{ "contextType", "players", "unitType", "formation" }` — single id + `duo` = partner finder |

## ML scoring (summary)

- **Tactical categories:** 18 raw features map into 12 categories (`goal_threat`, `creativity`, `defensive_volume`, …) via weighted sums on **z-scored** vectors.
- **Duo:** `0.30*complementarity + 0.20*role_coverage + 0.20*archetype_synergy + 0.15*tactical_balance + 0.10*similarity_fit - 0.05*redundancy`.
- **Trio:** role coverage, tactical balance, complementarity, archetype diversity, unit fit, weakness penalty.
- **Team:** attack / midfield / defensive lines + possession, pressing, transition, diversity.

Archetype labels are **never raw cluster ids** in the UI: `cluster_archetype_map` maps centroids to readable names (e.g. *Progressive Ball Carrier*, *Defensive Ball-Winner*).

## Tests

```bash
cd backend
source .venv/bin/activate
pytest tests/ -v
```

Includes checks for: player load, archetype strings, similarity ordering, duo/trio/team scores, recommendations, API smoke, and held-out **macro F1** in `metrics.json`.

## Example demo flows

1. **Landing →** “Analyze Saka + Ødegaard” → Duo Chemistry with radar comparison and breakdown.
2. **Trio Builder →** unit “midfield”, pick Maddison + Ødegaard + Bruno → expect defensive weakness copy + recommendations.
3. **Team Builder →** “Load demo lineup” → full XI scores.
4. **Missing Piece →** Haaland → ranked partner suggestions from gap-fill + duo score lift.
5. **PCA Map →** click points, highlight from DNA deep link.

## Performance note

Target metrics (~0.92 macro F1 test / ~0.89 CV) depend on **real labels or richer features**. This repo trains XGBoost to predict **KMeans cluster ids** (unsupervised pseudo-labels); held-out F1 on that task is reported in `models/metrics.json` and is honest **stratified test split** performance. Swap in your labeled archetypes or tune `train_model.py` to chase publication numbers on your data.

## Changed / added files (high level)

- **Backend:** Full FastAPI app, modular `ml/` package, training script, synthetic + mock data paths, pytest suite, joblib artifacts (generated locally, not committed — add to `.gitignore` if you prefer).
- **Frontend:** Next.js app with all requested pages, Recharts radar/scatter/bar, player search, formation slot picker.

---

Built for **LinkUp** — real vectors, real models, explainable compatibility.
