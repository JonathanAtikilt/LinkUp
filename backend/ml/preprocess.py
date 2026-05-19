"""Data loading, normalization, and tactical category computation."""

from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.preprocessing import StandardScaler

from ml.constants import FEATURE_COLUMNS, METADATA_COLUMNS, TACTICAL_CATEGORIES

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
PLAYERS_CSV = DATA_DIR / "players.csv"
PROCESSED_CSV = DATA_DIR / "processed_players.csv"
MOCK_CSV = DATA_DIR / "mock_players.csv"


def _resolve_data_path() -> Path:
    if PLAYERS_CSV.exists():
        return PLAYERS_CSV
    if PROCESSED_CSV.exists():
        return PROCESSED_CSV
    return MOCK_CSV


def load_raw_players() -> pd.DataFrame:
    path = _resolve_data_path()
    if not path.exists():
        from ml.mock_data import write_mock_csv

        path = write_mock_csv()
    df = pd.read_csv(path)
    if "player_id" not in df.columns:
        df["player_id"] = df.index.astype(str)
    return df


def normalize_features(df: pd.DataFrame, scaler: StandardScaler | None = None):
    """Z-score normalize the 18 per-90 features."""
    X = df[FEATURE_COLUMNS].values.astype(np.float64)
    if scaler is None:
        scaler = StandardScaler()
        X_scaled = scaler.fit_transform(X)
    else:
        X_scaled = scaler.transform(X)
    return X_scaled, scaler


def compute_tactical_profile(feature_vector: np.ndarray) -> dict[str, float]:
    """Map 18-dim feature vector to 12 tactical categories."""
    feat_map = {col: feature_vector[i] for i, col in enumerate(FEATURE_COLUMNS)}
    profile = {}
    for category, weights in TACTICAL_CATEGORIES.items():
        score = sum(feat_map.get(f, 0.0) * w for f, w in weights.items())
        profile[category] = float(score)
    return profile


def compute_tactical_profiles_matrix(X: np.ndarray) -> np.ndarray:
    """Batch compute tactical profiles for all players."""
    n = X.shape[0]
    cats = list(TACTICAL_CATEGORIES.keys())
    profiles = np.zeros((n, len(cats)))
    for i in range(n):
        p = compute_tactical_profile(X[i])
        profiles[i] = [p[c] for c in cats]
    return profiles


def save_processed(df: pd.DataFrame, X_scaled: np.ndarray) -> pd.DataFrame:
    meta_cols = [c for c in METADATA_COLUMNS if c in df.columns]
    out = df[meta_cols + FEATURE_COLUMNS].copy()
    for i, col in enumerate(FEATURE_COLUMNS):
        out[f"{col}_norm"] = X_scaled[:, i]
    PROCESSED_CSV.parent.mkdir(parents=True, exist_ok=True)
    out.to_csv(PROCESSED_CSV, index=False)
    return out


def is_mock_data() -> bool:
    return _resolve_data_path().name == "mock_players.csv"
