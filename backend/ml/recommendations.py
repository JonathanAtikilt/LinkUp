"""Missing-piece recommendations based on compatibility gaps."""

from ml.compatibility import UNIT_ROLE_EXPECTATIONS, score_duo, score_trio, score_team
from ml.constants import TACTICAL_CATEGORIES
from ml.preprocess import compute_tactical_profile

TACTICAL_KEYS = list(TACTICAL_CATEGORIES.keys())


def recommend_players(
    context_vectors: list,
    context_archetypes: list[str],
    context_ids: list[str],
    all_X,
    all_ids: list[str],
    all_names: list[str],
    all_clubs: list[str],
    all_archetypes: list[str],
    context_type: str = "trio",
    unit_type: str = "midfield",
    positions: list[str] | None = None,
    formation: str = "4-3-3",
    k: int = 5,
    image_urls: list[str] | None = None,
) -> dict:
    """Find players who best fill tactical gaps (gap-fill score + optional archetype boost)."""
    exclude = set(context_ids)

    if context_type == "duo" and len(context_vectors) == 1:
        current = {"compatibilityScore": 50}
        suggested_archetype = _archetype_from_weakness(
            [compute_tactical_profile(context_vectors[0])],
            {"defensive_volume": 0.45, "creativity": 0.5, "goal_threat": 0.55},
        )
    elif context_type == "duo" and len(context_vectors) >= 2:
        current = score_duo(
            context_vectors[0],
            context_vectors[1],
            context_archetypes[0],
            context_archetypes[1],
        )
        suggested_archetype = _archetype_from_weakness(
            [compute_tactical_profile(v) for v in context_vectors],
            {"defensive_volume": 0.5, "creativity": 0.5, "goal_threat": 0.5},
        )
    elif context_type == "trio" and len(context_vectors) >= 3:
        current = score_trio(context_vectors, context_archetypes, unit_type)
        suggested_archetype = current.get("suggestedArchetype", "Defensive Ball-Winner")
    elif context_type == "team":
        current = score_team(
            context_vectors,
            context_archetypes,
            positions or [],
            formation,
        )
        suggested_archetype = current.get("suggestedMissingArchetype", "Defensive Ball-Winner")
    else:
        current = {"compatibilityScore": 50}
        suggested_archetype = "Defensive Ball-Winner"

    combined = {key: 0.0 for key in TACTICAL_KEYS}
    for v in context_vectors:
        p = compute_tactical_profile(v)
        for key, val in p.items():
            combined[key] = max(combined[key], val)

    expectations = UNIT_ROLE_EXPECTATIONS.get(unit_type, UNIT_ROLE_EXPECTATIONS["custom"])
    gap_vector = _gap_vector(combined, expectations, suggested_archetype)

    candidates = []
    for i, pid in enumerate(all_ids):
        if pid in exclude:
            continue
        profile = compute_tactical_profile(all_X[i])
        fill_score = _gap_fill_score(profile, gap_vector, combined)
        arch_boost = 0.12 if _archetype_matches(all_archetypes[i], suggested_archetype) else 0.0
        combined_score = fill_score + arch_boost

        new_vectors = list(context_vectors) + [all_X[i]]
        new_arch = list(context_archetypes) + [all_archetypes[i]]
        if context_type == "duo" and len(context_vectors) == 1:
            est_improvement = score_duo(
                context_vectors[0],
                all_X[i],
                context_archetypes[0],
                all_archetypes[i],
            )["compatibilityScore"] - current.get("compatibilityScore", 50)
        elif context_type == "duo" and len(context_vectors) >= 2:
            est_improvement = score_duo(new_vectors[0], new_vectors[2], new_arch[0], new_arch[2])[
                "compatibilityScore"
            ] - current.get("compatibilityScore", 50)
        elif context_type == "trio" and len(context_vectors) >= 3:
            est_improvement = fill_score * 15
        else:
            est_improvement = fill_score * 12

        candidates.append(
            {
                "player_id": pid,
                "name": all_names[i],
                "club": all_clubs[i],
                "archetype": all_archetypes[i],
                "imageUrl": (image_urls[i] if image_urls and i < len(image_urls) else "") or "",
                "fillScore": round(fill_score * 100, 1),
                "estimatedImprovement": round(max(est_improvement, 0), 1),
                "why": _why_fit(profile, gap_vector, suggested_archetype),
                "_sort": combined_score,
            }
        )

    candidates.sort(key=lambda x: (x["_sort"], x["estimatedImprovement"]), reverse=True)
    for c in candidates:
        del c["_sort"]

    return {
        "recommendedArchetype": suggested_archetype,
        "currentScore": current.get("compatibilityScore", 50),
        "recommendations": candidates[:k],
        "problem": _describe_problem(context_vectors, context_type, unit_type),
    }


def _gap_vector(combined, expectations, archetype) -> dict:
    gap = {}
    for role, target in expectations.items():
        gap[role] = max(0, target - combined.get(role, 0))
    return gap


def _gap_fill_score(profile, gap_vector, combined) -> float:
    score = 0.0
    total = sum(gap_vector.values()) + 1e-6
    for role, gap in gap_vector.items():
        if gap > 0:
            score += profile.get(role, 0) * gap
    return score / total


def _archetype_from_weakness(profiles, expectations) -> str:
    from ml.compatibility import _suggest_archetype_for_gap

    return _suggest_archetype_for_gap(profiles, expectations)


def _archetype_matches(player_arch: str, target: str) -> bool:
    keywords = [w for w in target.lower().replace("-", " ").split() if len(w) > 2]
    pl = player_arch.lower()
    return any(kw in pl for kw in keywords)


def _why_fit(profile, gap_vector, archetype) -> str:
    top_gap = max(gap_vector.items(), key=lambda x: x[1])[0] if gap_vector else "balance"
    strength = profile.get(top_gap, 0)
    return (
        f"Fills {top_gap.replace('_', ' ')} gap as a {archetype}. "
        f"Tactical rating in gap area: {strength:.2f}."
    )


def _describe_problem(vectors, context_type, unit_type) -> str:
    profiles = [compute_tactical_profile(v) for v in vectors]
    creativity = sum(p.get("creativity", 0) for p in profiles) / len(profiles)
    defense = max(p.get("defensive_volume", 0) for p in profiles)
    if creativity > 0.65 and defense < 0.45:
        return "Too much creative overlap, low defensive coverage"
    if context_type == "team":
        if defense < 0.4:
            return "No defensive midfield profile — midfield balance penalty"
    return f"Unit lacks balance for {unit_type} configuration"
