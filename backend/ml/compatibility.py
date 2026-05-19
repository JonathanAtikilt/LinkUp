"""Duo, trio, and team compatibility scoring from feature vectors."""

import numpy as np

from ml.constants import TACTICAL_CATEGORIES
from ml.preprocess import compute_tactical_profile
from ml.similarity import pairwise_similarity

TACTICAL_KEYS = list(TACTICAL_CATEGORIES.keys())

# Role expectations by unit type for trio analysis
UNIT_ROLE_EXPECTATIONS = {
    "midfield": {
        "defensive_volume": 0.7,
        "creativity": 0.6,
        "progression_passing": 0.6,
        "pressing": 0.5,
        "possession_security": 0.5,
    },
    "front_three": {
        "goal_threat": 0.8,
        "creativity": 0.5,
        "width": 0.5,
        "pressing": 0.5,
        "box_presence": 0.7,
    },
    "defensive_unit": {
        "defensive_volume": 0.9,
        "aerial_presence": 0.7,
        "possession_security": 0.5,
        "pressing": 0.4,
    },
    "custom": {
        "defensive_volume": 0.5,
        "creativity": 0.5,
        "goal_threat": 0.5,
    },
}

ARCHETYPE_SYNERGY = {
    ("High-Volume Creator", "Poacher"): 0.95,
    ("High-Volume Creator", "Pressing Forward"): 0.85,
    ("Defensive Ball-Winner", "Deep-Lying Distributor"): 0.92,
    ("Defensive Ball-Winner", "Progressive Ball Carrier"): 0.80,
    ("Touchline Winger", "Poacher"): 0.88,
    ("Touchline Winger", "Box-Crashing Midfielder"): 0.82,
    ("Inverted Playmaker", "Poacher"): 0.90,
    ("Progressive Ball Carrier", "Deep-Lying Distributor"): 0.85,
    ("High-Volume Creator", "High-Volume Creator"): 0.35,
    ("Poacher", "Poacher"): 0.40,
    ("Inverted Playmaker", "Inverted Playmaker"): 0.38,
}


def _profiles(vectors: list[np.ndarray]) -> list[dict[str, float]]:
    return [compute_tactical_profile(v) for v in vectors]


def _coverage_score(profiles: list[dict[str, float]], expectations: dict[str, float]) -> float:
    """How well combined profiles cover expected tactical roles (0-1)."""
    combined = {k: 0.0 for k in TACTICAL_KEYS}
    for p in profiles:
        for k, v in p.items():
            combined[k] = max(combined[k], v)

    covered = 0.0
    total = 0.0
    for role, target in expectations.items():
        total += target
        covered += min(combined.get(role, 0) / max(target, 0.01), 1.0) * target
    return covered / max(total, 1e-6)


def _complementarity(vec_a: np.ndarray, vec_b: np.ndarray) -> float:
    """Higher when players excel in different dimensions."""
    diff = np.abs(vec_a - vec_b)
    # Normalize: complementarity peaks when difference is moderate-high
    return float(np.clip(np.mean(diff) / 2.0, 0, 1))


def _redundancy_penalty(profiles: list[dict[str, float]]) -> float:
    """Penalty when multiple players peak in same tactical areas."""
    if len(profiles) < 2:
        return 0.0
    overlap = 0.0
    keys = ["creativity", "goal_threat", "defensive_volume", "progression_carrying"]
    for k in keys:
        vals = [p.get(k, 0) for p in profiles]
        if all(v > 0.5 for v in vals):
            overlap += 0.25
    return min(overlap, 1.0)


def _archetype_synergy(name_a: str, name_b: str) -> float:
    key = (name_a, name_b)
    rev = (name_b, name_a)
    if key in ARCHETYPE_SYNERGY:
        return ARCHETYPE_SYNERGY[key]
    if rev in ARCHETYPE_SYNERGY:
        return ARCHETYPE_SYNERGY[rev]
    # Default: moderate synergy unless same archetype
    if name_a == name_b:
        return 0.45
    return 0.72


def _role_overlap(profiles: list[dict[str, float]]) -> float:
    if len(profiles) < 2:
        return 0.0
    vecs = [np.array([p[k] for k in TACTICAL_KEYS]) for p in profiles]
    sims = []
    for i in range(len(vecs)):
        for j in range(i + 1, len(vecs)):
            dot = np.dot(vecs[i], vecs[j])
            na = np.linalg.norm(vecs[i]) + 1e-9
            nb = np.linalg.norm(vecs[j]) + 1e-9
            sims.append(dot / (na * nb))
    return float(np.mean(sims)) if sims else 0.0


def _tactical_balance(profiles: list[dict[str, float]]) -> float:
    combined = {k: 0.0 for k in TACTICAL_KEYS}
    for p in profiles:
        for k, v in p.items():
            combined[k] += v
    n = len(profiles)
    vals = np.array([combined[k] / n for k in TACTICAL_KEYS])
    # Balance = lower variance across categories (spread evenly)
    std = np.std(vals)
    return float(np.clip(1.0 - std / 1.5, 0, 1))


def classify_duo_type(
    profile_a: dict,
    profile_b: dict,
    archetype_a: str,
    archetype_b: str,
    redundancy: float,
) -> str:
    if redundancy > 0.6:
        return "Redundant Pair"
    if "Creator" in archetype_a and ("Poacher" in archetype_b or "Forward" in archetype_b):
        return "Creator + Finisher"
    if "Creator" in archetype_b and ("Poacher" in archetype_a or "Forward" in archetype_a):
        return "Creator + Finisher"
    if "Ball-Winner" in archetype_a and "Distributor" in archetype_b:
        return "Ball-Winner + Distributor"
    if "Ball-Winner" in archetype_b and "Distributor" in archetype_a:
        return "Ball-Winner + Distributor"
    if "Winger" in archetype_a and profile_b.get("box_presence", 0) > 0.5:
        return "Wide Creator + Box Threat"
    if profile_a.get("pressing", 0) > 0.6 and profile_b.get("pressing", 0) > 0.6:
        return "Pressing Pair"
    if profile_a.get("defensive_volume", 0) > 0.5 and profile_b.get("progression_carrying", 0) > 0.5:
        return "Controller + Runner"
    return "Balanced Complement"


def score_duo(
    vec_a: np.ndarray,
    vec_b: np.ndarray,
    archetype_a: str,
    archetype_b: str,
) -> dict:
    profiles = _profiles([vec_a, vec_b])
    pa, pb = profiles[0], profiles[1]

    complementarity = _complementarity(vec_a, vec_b)
    expectations = {
        "defensive_volume": 0.5,
        "creativity": 0.5,
        "goal_threat": 0.5,
        "progression_passing": 0.4,
    }
    role_coverage = _coverage_score(profiles, expectations)
    archetype_synergy = _archetype_synergy(archetype_a, archetype_b)
    tactical_balance = _tactical_balance(profiles)
    similarity = pairwise_similarity(vec_a, vec_b)
    similarity_fit = 1.0 - abs(similarity - 0.55)  # sweet spot ~0.55 for duos
    redundancy = _redundancy_penalty(profiles)
    role_overlap = _role_overlap(profiles)

    raw = (
        0.30 * complementarity
        + 0.20 * role_coverage
        + 0.20 * archetype_synergy
        + 0.15 * tactical_balance
        + 0.10 * similarity_fit
        - 0.05 * redundancy
    )
    score = int(np.clip(raw * 100, 0, 100))

    duo_type = classify_duo_type(pa, pb, archetype_a, archetype_b, redundancy)
    strengths = []
    risks = []
    if complementarity > 0.6:
        strengths.append("Strong tactical complementarity")
    if archetype_synergy > 0.85:
        strengths.append(f"Archetype synergy: {archetype_a} + {archetype_b}")
    if redundancy > 0.5:
        risks.append("Role redundancy — similar skill profiles")
    if role_overlap > 0.75:
        risks.append("High role overlap in creativity/attack")

    return {
        "compatibilityScore": score,
        "duoType": duo_type,
        "similarityScore": round(similarity * 100, 1),
        "complementarityScore": round(complementarity * 100, 1),
        "roleOverlapScore": round(role_overlap * 100, 1),
        "roleCoverageScore": round(role_coverage * 100, 1),
        "archetypeSynergyScore": round(archetype_synergy * 100, 1),
        "tacticalBalanceScore": round(tactical_balance * 100, 1),
        "redundancyPenalty": round(redundancy * 100, 1),
        "strengths": strengths or ["Balanced partnership potential"],
        "risks": risks or ["Monitor defensive transitions"],
        "bestTacticalSystem": _suggest_system(profiles),
        "explanation": _duo_explanation(duo_type, complementarity, redundancy, archetype_a, archetype_b),
        "breakdown": {
            "complementarity": round(complementarity * 100, 1),
            "roleCoverage": round(role_coverage * 100, 1),
            "archetypeSynergy": round(archetype_synergy * 100, 1),
            "tacticalBalance": round(tactical_balance * 100, 1),
            "similarityFit": round(similarity_fit * 100, 1),
            "redundancyPenalty": round(redundancy * 100, 1),
        },
    }


def _suggest_system(profiles: list[dict]) -> str:
    combined = {k: 0.0 for k in TACTICAL_KEYS}
    for p in profiles:
        for k, v in p.items():
            combined[k] += v
    if combined.get("pressing", 0) > 1.0:
        return "High press / 4-3-3"
    if combined.get("possession_security", 0) > 1.0:
        return "Possession-based 4-2-3-1"
    if combined.get("width", 0) > 0.8:
        return "Wide overload 3-5-2"
    return "Flexible 4-3-3"


def _duo_explanation(duo_type, comp, redundancy, arch_a, arch_b) -> str:
    parts = [f"Classified as {duo_type}."]
    parts.append(f"Complementarity at {comp:.0%}.")
    if redundancy > 0.5:
        parts.append(f"Warning: {arch_a} and {arch_b} overlap in key roles.")
    else:
        parts.append(f"{arch_a} and {arch_b} cover distinct tactical zones.")
    return " ".join(parts)


def score_trio(
    vectors: list[np.ndarray],
    archetypes: list[str],
    unit_type: str = "midfield",
) -> dict:
    profiles = _profiles(vectors)
    expectations = UNIT_ROLE_EXPECTATIONS.get(unit_type, UNIT_ROLE_EXPECTATIONS["custom"])

    role_coverage = _coverage_score(profiles, expectations)
    tactical_balance = _tactical_balance(profiles)
    complementarity = np.mean(
        [_complementarity(vectors[i], vectors[j]) for i in range(3) for j in range(i + 1, 3)]
    )
    archetype_diversity = len(set(archetypes)) / 3.0
    unit_fit = role_coverage * 0.7 + tactical_balance * 0.3
    redundancy = _redundancy_penalty(profiles)
    major_weakness = _identify_weaknesses(profiles, expectations)

    raw = (
        0.25 * role_coverage
        + 0.25 * tactical_balance
        + 0.20 * complementarity
        + 0.15 * archetype_diversity
        + 0.10 * unit_fit
        - 0.05 * min(redundancy + len(major_weakness) * 0.15, 1.0)
    )
    score = int(np.clip(raw * 100, 0, 100))

    missing_role = _missing_role(profiles, expectations)
    unit_identity = _unit_identity(profiles, unit_type)

    return {
        "compatibilityScore": score,
        "roleCoverageScore": round(role_coverage * 100, 1),
        "tacticalBalanceScore": round(tactical_balance * 100, 1),
        "complementarityScore": round(complementarity * 100, 1),
        "archetypeDiversityScore": round(archetype_diversity * 100, 1),
        "unitFitScore": round(unit_fit * 100, 1),
        "unitIdentity": unit_identity,
        "missingRole": missing_role,
        "weaknesses": major_weakness,
        "strengths": _trio_strengths(profiles),
        "suggestedArchetype": _suggest_archetype_for_gap(profiles, expectations),
        "explanation": _trio_explanation(unit_identity, missing_role, major_weakness),
        "breakdown": {
            "roleCoverage": round(role_coverage * 100, 1),
            "tacticalBalance": round(tactical_balance * 100, 1),
            "complementarity": round(complementarity * 100, 1),
            "archetypeDiversity": round(archetype_diversity * 100, 1),
            "unitFit": round(unit_fit * 100, 1),
        },
    }


def _identify_weaknesses(profiles, expectations) -> list[str]:
    combined = {k: 0.0 for k in TACTICAL_KEYS}
    for p in profiles:
        for k, v in p.items():
            combined[k] += v
    weaknesses = []
    for role, target in expectations.items():
        if combined.get(role, 0) < target * 0.6:
            weaknesses.append(f"Low {role.replace('_', ' ')}")
    if sum(p.get("creativity", 0) for p in profiles) / 3 > 0.7:
        if combined.get("defensive_volume", 0) < 0.8:
            weaknesses.append("Too many creators — lacks defensive coverage")
    return weaknesses


def _missing_role(profiles, expectations) -> str:
    combined = {k: 0.0 for k in TACTICAL_KEYS}
    for p in profiles:
        for k, v in p.items():
            combined[k] = max(combined[k], v)
    worst = min(expectations.items(), key=lambda x: combined.get(x[0], 0) / max(x[1], 0.01))
    return worst[0].replace("_", " ").title()


def _unit_identity(profiles, unit_type) -> str:
    avg = {k: np.mean([p[k] for p in profiles]) for k in TACTICAL_KEYS}
    if avg.get("creativity", 0) > 0.6 and avg.get("defensive_volume", 0) < 0.4:
        return "Creative but fragile midfield"
    if avg.get("defensive_volume", 0) > 0.6:
        return "Defensive-minded unit"
    if avg.get("goal_threat", 0) > 0.6:
        return "Attack-heavy front line"
    return f"Balanced {unit_type.replace('_', ' ')}"


def _trio_strengths(profiles) -> list[str]:
    combined = {k: max(p[k] for p in profiles) for k in TACTICAL_KEYS}
    top = sorted(combined.items(), key=lambda x: x[1], reverse=True)[:3]
    return [f"Elite {k.replace('_', ' ')}" for k, v in top if v > 0.5]


def _suggest_archetype_for_gap(profiles, expectations) -> str:
    combined = {k: 0.0 for k in TACTICAL_KEYS}
    for p in profiles:
        for k, v in p.items():
            combined[k] = max(combined[k], v)
    worst_role = min(expectations.items(), key=lambda x: combined.get(x[0], 0) / max(x[1], 0.01))[0]
    mapping = {
        "defensive_volume": "Defensive Ball-Winner",
        "creativity": "High-Volume Creator",
        "goal_threat": "Poacher",
        "pressing": "Pressing Forward",
        "progression_passing": "Deep-Lying Distributor",
        "width": "Touchline Winger",
        "box_presence": "Box-Crashing Midfielder",
        "aerial_presence": "Ball-Playing Defender",
        "possession_security": "Deep-Lying Distributor",
    }
    return mapping.get(worst_role, "Balanced midfielder")


def _trio_explanation(identity, missing, weaknesses) -> str:
    msg = f"Unit profile: {identity}."
    if missing:
        msg += f" Missing: {missing}."
    if weaknesses:
        msg += f" Concerns: {', '.join(weaknesses)}."
    return msg


FORMATION_SLOTS = {
    "4-3-3": ["GK", "LB", "CB1", "CB2", "RB", "DM", "CM", "AM", "LW", "ST", "RW"],
    "4-2-3-1": ["GK", "LB", "CB1", "CB2", "RB", "DM1", "DM2", "AM", "LW", "ST", "RW"],
    "3-5-2": ["GK", "CB1", "CB2", "CB3", "LWB", "RWB", "DM", "CM", "AM", "ST1", "ST2"],
}


def score_team(
    vectors: list[np.ndarray],
    archetypes: list[str],
    positions: list[str],
    formation: str,
) -> dict:
    profiles = _profiles(vectors)
    n = len(vectors)

    attack_profiles = [p for p, pos in zip(profiles, positions) if pos in ("LW", "RW", "ST", "ST1", "ST2", "AM")]
    mid_profiles = [p for p, pos in zip(profiles, positions) if pos in ("DM", "DM1", "DM2", "CM", "AM")]
    def_profiles = [p for p, pos in zip(profiles, positions) if pos.startswith("CB") or pos in ("LB", "RB", "GK", "LWB", "RWB")]

    attack_balance = _tactical_balance(attack_profiles) if attack_profiles else 0.5
    midfield_balance = _coverage_score(
        mid_profiles,
        {"defensive_volume": 0.7, "creativity": 0.5, "progression_passing": 0.5},
    ) if mid_profiles else 0.3
    defensive_stability = _coverage_score(
        def_profiles,
        {"defensive_volume": 0.8, "aerial_presence": 0.6, "possession_security": 0.4},
    ) if def_profiles else 0.5

    combined = {k: np.mean([p[k] for p in profiles]) for k in TACTICAL_KEYS}
    possession_fit = float(np.clip((combined["possession_security"] + combined["progression_passing"]) / 2, 0, 1))
    pressing_identity = float(np.clip(combined["pressing"], 0, 1))
    transition_threat = float(np.clip((combined["progression_carrying"] + combined["goal_threat"]) / 2, 0, 1))
    role_diversity = len(set(archetypes)) / max(n, 1)

    raw = (
        0.20 * attack_balance
        + 0.20 * midfield_balance
        + 0.20 * defensive_stability
        + 0.15 * possession_fit
        + 0.10 * pressing_identity
        + 0.10 * transition_threat
        + 0.05 * role_diversity
    )
    score = int(np.clip(raw * 100, 0, 100))

    units = _evaluate_units(profiles, positions)
    missing_arch = _suggest_archetype_for_gap(profiles, {"defensive_volume": 0.6, "creativity": 0.5})

    return {
        "compatibilityScore": score,
        "tacticalIdentity": _team_identity(combined),
        "attackBalance": round(attack_balance * 100, 1),
        "midfieldBalance": round(midfield_balance * 100, 1),
        "defensiveStability": round(defensive_stability * 100, 1),
        "possessionScore": round(possession_fit * 100, 1),
        "pressingScore": round(pressing_identity * 100, 1),
        "transitionThreat": round(transition_threat * 100, 1),
        "roleDiversityScore": round(role_diversity * 100, 1),
        "strongestUnit": units["strongest"],
        "weakestUnit": units["weakest"],
        "suggestedMissingArchetype": missing_arch,
        "explanation": _team_explanation(midfield_balance, defensive_stability),
        "breakdown": {
            "attackBalance": round(attack_balance * 100, 1),
            "midfieldBalance": round(midfield_balance * 100, 1),
            "defensiveStability": round(defensive_stability * 100, 1),
            "possessionFit": round(possession_fit * 100, 1),
            "pressingIdentity": round(pressing_identity * 100, 1),
            "transitionThreat": round(transition_threat * 100, 1),
            "roleDiversity": round(role_diversity * 100, 1),
        },
    }


def _evaluate_units(profiles, positions) -> dict:
    lines = {"attack": [], "midfield": [], "defense": []}
    for p, pos in zip(profiles, positions):
        if pos in ("LW", "RW", "ST", "ST1", "ST2"):
            lines["attack"].append(p)
        elif pos in ("DM", "DM1", "DM2", "CM", "AM"):
            lines["midfield"].append(p)
        else:
            lines["defense"].append(p)
    scores = {}
    for name, plist in lines.items():
        if plist:
            scores[name] = _tactical_balance(plist) * 100
        else:
            scores[name] = 0
    if not scores:
        return {"strongest": "N/A", "weakest": "N/A"}
    strongest = max(scores, key=scores.get)
    weakest = min(scores, key=scores.get)
    return {"strongest": strongest.title(), "weakest": weakest.title()}


def _team_identity(combined) -> str:
    if combined.get("pressing", 0) > 0.55:
        return "High-intensity pressing side"
    if combined.get("possession_security", 0) > 0.55:
        return "Possession-dominant build-up"
    if combined.get("goal_threat", 0) > 0.55:
        return "Direct attacking threat"
    return "Balanced tactical profile"


def _team_explanation(mid_balance, def_stability) -> str:
    parts = []
    if mid_balance < 0.5:
        parts.append("Midfield lacks balance — consider a ball-winning anchor.")
    if def_stability < 0.5:
        parts.append("Defensive stability below optimal.")
    if not parts:
        parts.append("Well-rounded squad profile across all lines.")
    return " ".join(parts)
