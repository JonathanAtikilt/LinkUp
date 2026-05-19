"""Load and cache trained ML artifacts."""

from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.cluster import MiniBatchKMeans
from sklearn.decomposition import PCA
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier

from ml.archetypes import (
    build_cluster_archetype_map,
    explain_archetype,
    strengths_and_weaknesses,
)
from ml.compatibility import score_duo, score_team, score_trio
from ml.constants import FEATURE_COLUMNS, LIST_KEY_TRAITS, TACTICAL_CATEGORIES
from ml.coach_fit import analyze_coach_fit, load_coaches
from ml.player_photos import build_photo_urls_for_dataframe
from ml.preprocess import (
    compute_tactical_profile,
    is_mock_data,
    load_raw_players,
    normalize_features,
)
from ml.recommendations import recommend_players
from ml.similarity import find_similar_players
from ml.unit_analysis import analyze_back_four, analyze_front_three

MODELS_DIR = Path(__file__).resolve().parent.parent / "models"
N_CLUSTERS = 12
PCA_COMPONENTS = 2


class ModelRegistry:
    def __init__(self):
        self.df: pd.DataFrame | None = None
        self.X: np.ndarray | None = None
        self.X_pca: np.ndarray | None = None
        self.scaler: StandardScaler | None = None
        self.pca: PCA | None = None
        self.kmeans: MiniBatchKMeans | None = None
        self.xgb: XGBClassifier | None = None
        self.cluster_archetype_map: dict[int, str] = {}
        self.archetypes: list[str] = []
        self.confidences: list[float] = []
        self.league_mean_profile: dict[str, float] = {}
        self._photo_urls: list[str] = []
        self._loaded = False
        self.using_mock = False

    def load(self, force_retrain: bool = False) -> None:
        if self._loaded and not force_retrain:
            return

        self.using_mock = is_mock_data()
        self.df = load_raw_players()
        model_files = [
            MODELS_DIR / "scaler.joblib",
            MODELS_DIR / "pca.joblib",
            MODELS_DIR / "kmeans.joblib",
            MODELS_DIR / "xgboost_archetype.joblib",
        ]

        if not force_retrain and all(f.exists() for f in model_files):
            self._load_artifacts()
        else:
            from ml.train_model import train_and_save

            train_and_save()
            self._load_artifacts()

        self._build_player_state()
        self._loaded = True

    def _load_artifacts(self) -> None:
        self.scaler = joblib.load(MODELS_DIR / "scaler.joblib")
        self.pca = joblib.load(MODELS_DIR / "pca.joblib")
        self.kmeans = joblib.load(MODELS_DIR / "kmeans.joblib")
        self.xgb = joblib.load(MODELS_DIR / "xgboost_archetype.joblib")
        cluster_map_path = MODELS_DIR / "cluster_archetype_map.joblib"
        if cluster_map_path.exists():
            self.cluster_archetype_map = joblib.load(cluster_map_path)

    def _build_player_state(self) -> None:
        assert self.df is not None and self.scaler is not None
        self.X, _ = normalize_features(self.df, self.scaler)
        self.X_pca = self.pca.transform(self.X)
        cluster_labels = self.kmeans.predict(self.X)
        proba = self.xgb.predict_proba(self.X)
        pred_labels = self.xgb.predict(self.X)
        self.confidences = [float(proba[i, pred_labels[i]]) for i in range(len(self.X))]

        if not self.cluster_archetype_map:
            self.cluster_archetype_map = build_cluster_archetype_map(
                self.kmeans.cluster_centers_, cluster_labels
            )

        self.archetypes = [
            self.cluster_archetype_map.get(int(pred_labels[i]), f"Cluster {pred_labels[i]}")
            for i in range(len(self.X))
        ]

        profiles = [compute_tactical_profile(self.X[i]) for i in range(len(self.X))]
        self.league_mean_profile = {
            k: float(np.mean([p[k] for p in profiles])) for k in TACTICAL_CATEGORIES
        }

        self._photo_urls = build_photo_urls_for_dataframe(self.df)

    def _player_image_url(self, idx: int) -> str:
        if idx < 0 or idx >= len(self._photo_urls):
            return ""
        return str(self._photo_urls[idx] or "").strip()

    def get_player_index(self, player_id: str) -> int:
        ids = self.df["player_id"].astype(str).tolist()
        if player_id in ids:
            return ids.index(player_id)
        # Try by name
        names = self.df["name"].tolist()
        if player_id in names:
            return names.index(player_id)
        raise KeyError(f"Player not found: {player_id}")

    def list_players(self) -> list[dict]:
        results = []
        for i, row in self.df.iterrows():
            key_traits = {
                k: round(float(self.X[i][FEATURE_COLUMNS.index(k)]), 3)
                for k in LIST_KEY_TRAITS
                if k in FEATURE_COLUMNS
            }
            results.append(
                {
                    "player_id": str(row["player_id"]),
                    "name": row["name"],
                    "club": row["club"],
                    "position": row["position"],
                    "archetype": self.archetypes[i],
                    "imageUrl": self._player_image_url(i),
                    "keyTraits": key_traits,
                }
            )
        return results

    def get_player_dna(self, player_id: str) -> dict:
        idx = self.get_player_index(player_id)
        row = self.df.iloc[idx]
        profile = compute_tactical_profile(self.X[idx])
        strengths, weaknesses = strengths_and_weaknesses(
            profile, self.league_mean_profile
        )
        radar = {col: round(float(self.X[idx][j]), 3) for j, col in enumerate(FEATURE_COLUMNS)}

        return {
            "player_id": str(row["player_id"]),
            "name": row["name"],
            "club": row["club"],
            "position": row["position"],
            "archetype": self.archetypes[idx],
            "imageUrl": self._player_image_url(idx),
            "modelConfidence": round(self.confidences[idx] * 100, 1),
            "pca": {"x": round(float(self.X_pca[idx, 0]), 4), "y": round(float(self.X_pca[idx, 1]), 4)},
            "radarTraits": radar,
            "tacticalProfile": {k: round(v, 3) for k, v in profile.items()},
            "topContributingFeatures": explain_archetype(self.X[idx], self.archetypes[idx]),
            "strengths": strengths,
            "weaknesses": weaknesses,
            "usingMockData": self.using_mock,
        }

    def get_similar(self, player_id: str, k: int = 8) -> list[dict]:
        idx = self.get_player_index(player_id)
        return find_similar_players(
            idx,
            self.X,
            self.df["name"].tolist(),
            self.df["player_id"].astype(str).tolist(),
            self.df["club"].tolist(),
            self.archetypes,
            k=k,
            image_urls=[self._player_image_url(j) for j in range(len(self.X))],
        )

    def get_pca_map(self) -> list[dict]:
        points = []
        for i, row in self.df.iterrows():
            points.append(
                {
                    "player_id": str(row["player_id"]),
                    "name": row["name"],
                    "club": row["club"],
                    "position": row["position"],
                    "archetype": self.archetypes[i],
                    "imageUrl": self._player_image_url(i),
                    "x": round(float(self.X_pca[i, 0]), 4),
                    "y": round(float(self.X_pca[i, 1]), 4),
                }
            )
        return points

    def analyze_duo(self, player_a: str, player_b: str) -> dict:
        ia = self.get_player_index(player_a)
        ib = self.get_player_index(player_b)
        result = score_duo(
            self.X[ia], self.X[ib], self.archetypes[ia], self.archetypes[ib]
        )
        result["playerA"] = self.df.iloc[ia]["name"]
        result["playerB"] = self.df.iloc[ib]["name"]
        return result

    def analyze_trio(self, players: list[str], unit_type: str) -> dict:
        indices = [self.get_player_index(p) for p in players]
        vectors = [self.X[i] for i in indices]
        archs = [self.archetypes[i] for i in indices]
        result = score_trio(vectors, archs, unit_type)
        result["players"] = [self.df.iloc[i]["name"] for i in indices]
        return result

    def analyze_team(self, formation: str, player_slots: dict[str, str]) -> dict:
        from ml.compatibility import FORMATION_SLOTS

        slots = FORMATION_SLOTS.get(formation, FORMATION_SLOTS["4-3-3"])
        vectors = []
        archetypes = []
        positions = []
        names = []
        for slot in slots:
            pid = player_slots.get(slot)
            if not pid:
                continue
            idx = self.get_player_index(pid)
            vectors.append(self.X[idx])
            archetypes.append(self.archetypes[idx])
            positions.append(slot)
            names.append(self.df.iloc[idx]["name"])
        result = score_team(vectors, archetypes, positions, formation)
        result["formation"] = formation
        result["lineup"] = names
        return result

    def analyze_back_four_unit(self, slots: dict[str, str]) -> dict:
        order = ["LB", "LCB", "RCB", "RB"]
        vecs = []
        archs = []
        for key in order:
            pid = slots.get(key)
            if not pid:
                raise KeyError(f"Missing slot {key}")
            idx = self.get_player_index(pid)
            vecs.append(self.X[idx])
            archs.append(self.archetypes[idx])
        out = analyze_back_four(vecs, archs)
        out["players"] = {k: self.df.iloc[self.get_player_index(slots[k])]["name"] for k in order}
        return out

    def analyze_front_three_unit(self, slots: dict[str, str]) -> dict:
        order = ["LW", "ST", "RW"]
        vecs = []
        archs = []
        for key in order:
            pid = slots.get(key)
            if not pid:
                raise KeyError(f"Missing slot {key}")
            idx = self.get_player_index(pid)
            vecs.append(self.X[idx])
            archs.append(self.archetypes[idx])
        out = analyze_front_three(vecs, archs)
        out["players"] = {k: self.df.iloc[self.get_player_index(slots[k])]["name"] for k in order}
        return out

    def get_coaches(self) -> list[dict]:
        return load_coaches()

    def analyze_coach_fit_team(self, coach_id: str, formation: str, player_slots: dict[str, str]) -> dict:
        coaches = load_coaches()
        match = next((c for c in coaches if c.get("coachId") == coach_id), None)
        if not match:
            raise KeyError(f"Unknown coach: {coach_id}")

        def resolve(pid: str):
            idx = self.get_player_index(pid)
            return idx, self.X[idx], self.archetypes[idx], str(self.df.iloc[idx]["name"])

        return analyze_coach_fit(match, formation, player_slots, resolve)

    def recommend(self, context_type: str, players: list[str], unit_type: str, formation: str) -> dict:
        indices = [self.get_player_index(p) for p in players]
        vectors = [self.X[i] for i in indices]
        archs = [self.archetypes[i] for i in indices]
        ids = [str(self.df.iloc[i]["player_id"]) for i in indices]
        positions = None
        if context_type == "team":
            positions = ["DM", "CM", "AM"] * (len(players) // 3 + 1)
            positions = positions[: len(players)]
        return recommend_players(
            vectors,
            archs,
            ids,
            self.X,
            self.df["player_id"].astype(str).tolist(),
            self.df["name"].tolist(),
            self.df["club"].tolist(),
            self.archetypes,
            context_type=context_type,
            unit_type=unit_type,
            positions=positions,
            formation=formation,
            image_urls=[self._player_image_url(j) for j in range(len(self.X))],
        )


_registry: ModelRegistry | None = None


def get_registry() -> ModelRegistry:
    global _registry
    if _registry is None:
        _registry = ModelRegistry()
        _registry.load()
    return _registry
