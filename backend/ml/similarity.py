"""Player similarity using cosine distance on feature vectors."""

import numpy as np
from sklearn.metrics.pairwise import cosine_similarity


def cosine_sim_matrix(X: np.ndarray) -> np.ndarray:
    return cosine_similarity(X)


def find_similar_players(
    player_idx: int,
    X: np.ndarray,
    names: list[str],
    player_ids: list[str],
    clubs: list[str],
    archetypes: list[str],
    k: int = 8,
    exclude_self: bool = True,
    image_urls: list[str] | None = None,
) -> list[dict]:
    sims = cosine_similarity(X[player_idx : player_idx + 1], X)[0]
    order = np.argsort(sims)[::-1]
    results = []
    for idx in order:
        if exclude_self and idx == player_idx:
            continue
        results.append(
            {
                "player_id": player_ids[idx],
                "name": names[idx],
                "club": clubs[idx],
                "archetype": archetypes[idx],
                "similarity": round(float(sims[idx]) * 100, 1),
                "imageUrl": (image_urls[idx] if image_urls and idx < len(image_urls) else "") or "",
            }
        )
        if len(results) >= k:
            break
    return results


def pairwise_similarity(vec_a: np.ndarray, vec_b: np.ndarray) -> float:
    a = vec_a.reshape(1, -1)
    b = vec_b.reshape(1, -1)
    return float(cosine_similarity(a, b)[0, 0])
