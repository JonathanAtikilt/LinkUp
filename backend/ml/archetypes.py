"""Archetype labeling from cluster centroids and XGBoost predictions."""

import numpy as np

from ml.constants import ARCHETYPE_NAMES, FEATURE_COLUMNS, TACTICAL_CATEGORIES

# Centroid feature emphasis for naming clusters (used when fitting)
ARCHETYPE_SIGNATURES = {
    "Progressive Ball Carrier": {
        "progression_carrying": 1.0,
        "progression_passing": 0.5,
    },
    "High-Volume Creator": {
        "creativity": 1.0,
        "final_third_involvement": 0.8,
    },
    "Defensive Ball-Winner": {
        "defensive_volume": 1.0,
        "pressing": 0.7,
    },
    "Deep-Lying Distributor": {
        "progression_passing": 1.0,
        "possession_security": 0.8,
    },
    "Pressing Forward": {
        "pressing": 1.0,
        "goal_threat": 0.6,
    },
    "Box-Crashing Midfielder": {
        "box_presence": 1.0,
        "goal_threat": 0.5,
    },
    "Inverted Playmaker": {
        "creativity": 0.9,
        "centrality": 0.9,
    },
    "Touchline Winger": {
        "width": 1.0,
        "progression_carrying": 0.6,
    },
    "Poacher": {
        "goal_threat": 1.0,
        "box_presence": 0.8,
    },
    "Hybrid Fullback": {
        "width": 0.6,
        "progression_carrying": 0.7,
        "defensive_volume": 0.5,
    },
    "Ball-Playing Defender": {
        "possession_security": 0.8,
        "aerial_presence": 0.7,
        "defensive_volume": 0.6,
    },
    "Sweeper Keeper": {
        "possession_security": 0.9,
        "progression_passing": 0.5,
    },
}


def label_cluster_from_centroid(
    centroid_features: np.ndarray,
    tactical_profile: dict[str, float] | None = None,
) -> str:
    """Assign human-readable archetype to a cluster centroid."""
    if tactical_profile is None:
        from ml.preprocess import compute_tactical_profile

        tactical_profile = compute_tactical_profile(centroid_features)

    best_name = ARCHETYPE_NAMES[0]
    best_score = -1.0
    for name, sig in ARCHETYPE_SIGNATURES.items():
        score = sum(tactical_profile.get(k, 0) * w for k, w in sig.items())
        if score > best_score:
            best_score = score
            best_name = name
    return best_name


def build_cluster_archetype_map(
    centroids: np.ndarray,
    cluster_labels: np.ndarray,
) -> dict[int, str]:
    """Map each KMeans cluster ID to a readable archetype name."""
    unique = np.unique(cluster_labels)
    mapping = {}
    used_names: set[str] = set()
    for cid in unique:
        mask = cluster_labels == cid
        centroid = centroids[cid] if cid < len(centroids) else centroids[0]
        name = label_cluster_from_centroid(centroid)
        # Avoid duplicate names by appending variant
        base = name
        suffix = 2
        while name in used_names:
            name = f"{base} (Variant {suffix})"
            suffix += 1
        used_names.add(name)
        mapping[int(cid)] = name
    return mapping


def explain_archetype(
    feature_vector: np.ndarray,
    archetype_name: str,
    top_k: int = 5,
) -> list[dict]:
    """Top contributing normalized features for archetype assignment."""
    contributions = []
    for i, col in enumerate(FEATURE_COLUMNS):
        contributions.append(
            {"feature": col, "value": float(feature_vector[i]), "abs": abs(float(feature_vector[i]))}
        )
    contributions.sort(key=lambda x: x["abs"], reverse=True)
    return [
        {"feature": c["feature"], "contribution": round(c["value"], 3)}
        for c in contributions[:top_k]
    ]


def strengths_and_weaknesses(
    tactical_profile: dict[str, float],
    league_mean: dict[str, float] | None = None,
    top_k: int = 3,
) -> tuple[list[str], list[str]]:
    """Identify strengths/weaknesses vs league average tactical profile."""
    if league_mean is None:
        league_mean = {k: 0.0 for k in tactical_profile}

    deltas = [
        (cat, tactical_profile[cat] - league_mean.get(cat, 0.0))
        for cat in tactical_profile
    ]
    deltas.sort(key=lambda x: x[1], reverse=True)
    strengths = [
        f"Strong {cat.replace('_', ' ')}" for cat, d in deltas[:top_k] if d > 0.3
    ]
    weaknesses = [
        f"Weak {cat.replace('_', ' ')}" for cat, d in deltas[-top_k:] if d < -0.3
    ]
    if not strengths:
        strengths = [f"Above-average {deltas[0][0].replace('_', ' ')}"]
    if not weaknesses:
        weaknesses = [f"Below-average {deltas[-1][0].replace('_', ' ')}"]
    return strengths, weaknesses
