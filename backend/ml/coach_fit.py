"""Coach vs team tactical fit from aggregated player vectors and archetypes."""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np

from ml.compatibility import FORMATION_SLOTS
from ml.constants import FEATURE_COLUMNS
from ml.preprocess import compute_tactical_profile
from ml.unit_analysis import compute_style_fit

_COACHES_PATH = Path(__file__).resolve().parent.parent / "data" / "coaches.json"


def load_coaches() -> list[dict]:
    if not _COACHES_PATH.exists():
        return []
    return json.loads(_COACHES_PATH.read_text())


def get_coach_by_id(coach_id: str) -> dict | None:
    for c in load_coaches():
        if c.get("coachId") == coach_id:
            return c
    return None


def _aggregate_team_traits(vectors: list[np.ndarray]) -> dict[str, float]:
    """Map mean tactical profile + raw features to 0-100 coach trait space."""
    profiles = [compute_tactical_profile(v) for v in vectors]
    keys = list(profiles[0].keys())
    mean_p = {k: float(np.mean([p[k] for p in profiles])) for k in keys}

    raw_rec = float(np.mean([v[FEATURE_COLUMNS.index("recoveries_p90")] for v in vectors]))
    raw_press = float(np.mean([v[FEATURE_COLUMNS.index("pressures_p90")] for v in vectors]))

    def clip100(x: float) -> float:
        return float(np.clip(x, 0, 100))

    # Squash unbounded z-mix scores into display 0-100
    pressing = clip100(42 + 38 * np.tanh(mean_p["pressing"]))
    possession = clip100(40 + 42 * np.tanh(mean_p["possession_security"]))
    verticality = clip100(38 + 40 * np.tanh(mean_p["progression_carrying"] + mean_p["final_third_involvement"]))
    defensive_line_height = clip100(35 + 35 * np.tanh(mean_p["pressing"] * 0.7 + raw_press * 0.08))
    wide_play = clip100(38 + 40 * np.tanh(mean_p["width"]))
    build_up = clip100(
        38 + 40 * np.tanh(mean_p["progression_passing"] + mean_p["possession_security"] * 0.5)
    )
    counter_attack = clip100(
        36 + 42 * np.tanh(mean_p["progression_carrying"] + mean_p["goal_threat"] * 0.6)
    )
    defensive_compactness = clip100(
        40 + 38 * np.tanh(mean_p["defensive_volume"] + mean_p["aerial_presence"] * 0.5 + raw_rec * 0.06)
    )

    return {
        "pressing": pressing,
        "possession": possession,
        "verticality": verticality,
        "defensiveLineHeight": defensive_line_height,
        "widePlay": wide_play,
        "buildUpPlay": build_up,
        "counterAttack": counter_attack,
        "defensiveCompactness": defensive_compactness,
    }


def _formation_fit_score(formation: str, preferred: list[str]) -> float:
    if not preferred:
        return 0.65
    if formation in preferred:
        return 1.0
    # partial: same back count heuristic
    digits = "".join(c for c in formation if c.isdigit())
    for pref in preferred:
        pref_d = "".join(c for c in pref if c.isdigit())
        if digits == pref_d:
            return 0.85
    return 0.55


def _archetype_fit(archetypes: list[str], preferred: list[str]) -> float:
    if not preferred:
        return 0.6
    hits = 0
    for a in archetypes:
        al = a.lower()
        if any(pref.lower() in al or al in pref.lower() for pref in preferred):
            hits += 1
    return float(np.clip(hits / max(len(archetypes), 1), 0, 1))


def analyze_coach_fit(
    coach: dict,
    formation: str,
    player_slots: dict[str, str],
    resolve_player,  # callable id -> (idx, vec, arch, name)
) -> dict:
    """
    resolve_player(pid) -> (idx, X_row, archetype, name) or raise
    """
    slots = FORMATION_SLOTS.get(formation, FORMATION_SLOTS["4-3-3"])
    vectors = []
    archs = []
    names = []
    for slot in slots:
        pid = player_slots.get(slot)
        if not pid:
            continue
        _idx, vec, arch, nm = resolve_player(pid)
        vectors.append(vec)
        archs.append(arch)
        names.append(nm)

    if len(vectors) < 8:
        raise ValueError("Coach fit requires at least 8 outfield/GK slots filled for stable aggregates")

    team_traits = _aggregate_team_traits(vectors)
    req = coach.get("requiredTraits", {})

    style_fit = compute_style_fit(team_traits, req)
    formation_fit = _formation_fit_score(formation, coach.get("preferredFormations", []))
    archetype_fit = _archetype_fit(archs, coach.get("preferredArchetypes", []))

    # Component fits: compare each axis
    def axis_fit(key_team: str, key_coach: str | None = None) -> float:
        kc = key_coach or key_team
        tv = team_traits.get(key_team, 50)
        cv = req.get(kc, 50)
        return float(np.clip(1.0 - abs(tv - cv) / 100.0, 0, 1))

    pressing_fit = axis_fit("pressing")
    possession_fit = axis_fit("possession")
    transition_fit = axis_fit("counterAttack", "counterAttack")
    defensive_fit = axis_fit("defensiveCompactness", "defensiveCompactness")

    raw_score = (
        0.22 * style_fit
        + 0.18 * formation_fit
        + 0.16 * archetype_fit
        + 0.12 * pressing_fit
        + 0.12 * possession_fit
        + 0.10 * transition_fit
        + 0.10 * defensive_fit
    )
    team_score = int(np.clip(raw_score * 100, 0, 100))

    strengths: list[str] = []
    risks: list[str] = []
    recommended: list[str] = []
    missing_profiles: list[str] = []

    if style_fit > 0.72:
        strengths.append("Overall tactical trait vector aligns well with coach requirements")
    if formation_fit >= 0.95:
        strengths.append("Formation matches coach preferred shapes")
    if archetype_fit > 0.45:
        strengths.append("Several players sit in coach-preferred archetype buckets")

    for label, key in [
        ("pressing", "pressing"),
        ("possession security", "possession"),
        ("vertical transition threat", "counterAttack"),
        ("defensive compactness", "defensiveCompactness"),
    ]:
        tv = team_traits.get(key, 50)
        cv = req.get(key, 50)
        if tv + 12 < cv:
            risks.append(f"Squad under-indexes {label} vs this coach ({tv:.0f} vs target {cv:.0f})")
            missing_profiles.append(f"Profile with stronger {label}")
        if coach.get("coachId") == "simeone" and key == "possession" and tv > cv + 20:
            risks.append("Possession-dominant squad may sit too high on the ball for a compact low-block coach")

    if coach.get("coachId") == "pep" and team_traits["buildUpPlay"] < req.get("buildUpPlay", 90) - 15:
        recommended.append("Add a third-man buildup pivot or ball-playing defender")
    if coach.get("coachId") == "klopp" and team_traits["pressing"] < req.get("pressing", 85) - 12:
        recommended.append("Introduce more pressing forwards / aggressive wide players")
    if coach.get("coachId") == "simeone" and team_traits["possession"] > req.get("possession", 50) + 20:
        recommended.append("Reduce sterile possession profiles in favour of compact duel winners")

    if not recommended:
        recommended.append("Fine-tune one line at a time based on weekly opponent model")

    best_fit = coach.get("tacticalStyle", "Balanced")[:80]

    explanation = (
        f"Team trait vector (0-100 scale): pressing={team_traits['pressing']:.0f}, "
        f"possession={team_traits['possession']:.0f}, verticality={team_traits['verticality']:.0f}, "
        f"build-up={team_traits['buildUpPlay']:.0f}, compactness={team_traits['defensiveCompactness']:.0f}. "
        f"Style cosine band vs coach weights → styleFit={style_fit:.2f}."
    )

    return {
        "coachName": coach.get("name", ""),
        "teamCompatibilityScore": team_score,
        "bestTacticalFit": best_fit,
        "formationFit": round(formation_fit * 100, 1),
        "styleFit": round(style_fit * 100, 1),
        "archetypeFit": round(archetype_fit * 100, 1),
        "pressingFit": round(pressing_fit * 100, 1),
        "possessionFit": round(possession_fit * 100, 1),
        "transitionFit": round(transition_fit * 100, 1),
        "defensiveFit": round(defensive_fit * 100, 1),
        "strengths": strengths or ["Distinctive squad traits map partially to coach demands"],
        "risks": risks or ["Monitor opponent-specific overloads not captured in mean traits"],
        "recommendedAdjustments": recommended,
        "missingProfiles": missing_profiles[:4] or ["Depth in coach-specific outlier roles"],
        "explanation": explanation,
    }
