"""Back four and front three compatibility from normalized feature vectors."""

from __future__ import annotations

import numpy as np

from ml.constants import FEATURE_COLUMNS, TACTICAL_CATEGORIES
from ml.preprocess import compute_tactical_profile

TACTICAL_KEYS = list(TACTICAL_CATEGORIES.keys())
_IDX = {name: i for i, name in enumerate(FEATURE_COLUMNS)}


def _feat(vec: np.ndarray, *names: str) -> float:
    return float(sum(vec[_IDX[n]] for n in names) / max(len(names), 1))


def _profiles(vectors: list[np.ndarray]) -> list[dict[str, float]]:
    return [compute_tactical_profile(v) for v in vectors]


def _to_100(x: float) -> float:
    return round(float(np.clip(x, 0, 1)) * 100, 1)


def compute_unit_balance(
    vectors: list[np.ndarray],
    unit_type: str,
) -> dict[str, float]:
    """Aggregate balance metrics 0–1 for a unit (used internally)."""
    profiles = _profiles(vectors)
    if unit_type == "back_four" and len(vectors) == 4:
        p = profiles
        return {
            "def_mean": float(np.mean([x["defensive_volume"] for x in p])),
            "aerial_cb_mean": float(np.mean([p[1]["aerial_presence"], p[2]["aerial_presence"]])),
            "width_symmetry": 1.0 - min(1.0, abs(p[0]["width"] - p[3]["width"])),
        }
    if unit_type == "front_three" and len(vectors) == 3:
        return {
            "goal_mean": float(np.mean([x["goal_threat"] for x in profiles])),
            "create_mean": float(np.mean([x["creativity"] for x in profiles])),
            "press_mean": float(np.mean([x["pressing"] for x in profiles])),
        }
    return {}


def recommend_missing_profile_for_unit(
    vectors: list[np.ndarray],
    unit_type: str,
    archetypes: list[str] | None = None,
) -> str:
    """Suggest one defender/attacker profile from measured gaps (feature-derived)."""
    if unit_type == "back_four" and len(vectors) == 4:
        profiles = _profiles(vectors)
        aerial = np.mean([profiles[1]["aerial_presence"], profiles[2]["aerial_presence"]])
        prog_cb = np.mean(
            [
                profiles[1]["progression_passing"] + profiles[1]["possession_security"],
                profiles[2]["progression_passing"] + profiles[2]["possession_security"],
            ]
        )
        fb_risk = _fullback_attack_index(vectors[0]) + _fullback_attack_index(vectors[3])
        if fb_risk > 1.4:
            return "Defensive-minded fullback or inverted fullback with recovery focus"
        if aerial < 0.35:
            return "Dominant aerial center-back (stopper profile)"
        if prog_cb < 0.5:
            return "Ball-playing center-back to progress through lines"
        if profiles[1]["defensive_volume"] < 0.4 and profiles[2]["defensive_volume"] < 0.4:
            return "Defensive ball-winner in the back line"
        return "Balanced hybrid defender with duel security"
    if unit_type == "front_three" and len(vectors) == 3:
        profiles = _profiles(vectors)
        finisher = max(p["goal_threat"] + p["box_presence"] for p in profiles)
        width = np.mean([p["width"] for p in profiles])
        press = np.mean([p["pressing"] for p in profiles])
        create = np.mean([p["creativity"] for p in profiles])
        if finisher < 0.45:
            return "Central finisher / box striker"
        if width < 0.35:
            return "Touchline winger or wide threat"
        if press < 0.35:
            return "Pressing forward or intense wide presser"
        if create > 0.55 and finisher < 0.55:
            return "Direct runner or channel striker to complement creators"
        return "Balanced second striker linking box and build-up"
    return "Balanced profile"


def _fullback_attack_index(vec: np.ndarray) -> float:
    p = compute_tactical_profile(vec)
    return (
        0.35 * p["width"]
        + 0.35 * p["progression_carrying"]
        + 0.30 * p["final_third_involvement"]
    )


def _cb_stopper_vs_distributor(vecs: list[np.ndarray], i_a: int, i_b: int) -> tuple[float, str]:
    """0–1 score: complementary CB pair (stopper vs distributor) vs redundant."""
    pa, pb = compute_tactical_profile(vecs[i_a]), compute_tactical_profile(vecs[i_b])
    aerial_gap = abs(pa["aerial_presence"] - pb["aerial_presence"])
    prog_gap = abs(
        (pa["progression_passing"] + pa["possession_security"])
        - (pb["progression_passing"] + pb["possession_security"])
    )
    redundancy = 1.0 - min(1.0, aerial_gap + prog_gap) / 2.0
    complement = min(1.0, (aerial_gap + prog_gap) / 2.0)
    note = ""
    if complement > 0.35:
        note = "stopper_distributor_mix"
    elif redundancy > 0.65:
        note = "redundant_cb_profiles"
    return complement, note


def analyze_back_four(vectors: list[np.ndarray], archetypes: list[str]) -> dict:
    """
    vectors order: LB, LCB, RCB, RB (normalized 18-dim each).
    Scores derived from tactical profiles + raw features.
    """
    if len(vectors) != 4 or len(archetypes) != 4:
        raise ValueError("back_four requires exactly 4 players")

    profiles = _profiles(vectors)
    p_lb, p_lcb, p_rcb, p_rb = profiles

    # Defensive stability: volume + recoveries + interceptions
    def_core = np.mean([p["defensive_volume"] for p in profiles])
    rec_tack = np.mean([_feat(v, "recoveries_p90", "tackles_p90", "interceptions_p90") for v in vectors])
    defensive_stability_01 = float(np.clip(0.55 * def_core / 1.2 + 0.45 * np.tanh(rec_tack), 0, 1))

    # Ball-playing: progression + security, weighted to CBs
    bp_cb = np.mean(
        [
            p_lcb["progression_passing"] + p_lcb["possession_security"],
            p_rcb["progression_passing"] + p_rcb["possession_security"],
        ]
    )
    bp_fb = np.mean(
        [
            p_lb["progression_passing"] + 0.5 * p_lb["possession_security"],
            p_rb["progression_passing"] + 0.5 * p_rb["possession_security"],
        ]
    )
    ball_playing_01 = float(np.clip(0.65 * (bp_cb / 2.2) + 0.35 * (bp_fb / 1.8), 0, 1))

    # Aerial security (CB-heavy)
    aerial = 0.72 * np.mean([p_lcb["aerial_presence"], p_rcb["aerial_presence"]]) + 0.28 * np.mean(
        [p_lb["aerial_presence"], p_rb["aerial_presence"]]
    )
    aerial_01 = float(np.clip(aerial / 1.1, 0, 1))

    # Transition protection: recoveries, pressing, defensive actions
    trans = np.mean(
        [
            _feat(v, "recoveries_p90") + 0.5 * _feat(v, "pressures_p90") + 0.35 * _feat(v, "tackles_p90")
            for v in vectors
        ]
    )
    transition_01 = float(np.clip(np.tanh(trans * 0.9), 0, 1))

    # Width balance: reward symmetric width contribution from fullbacks
    wdiff = abs(p_lb["width"] - p_rb["width"])
    width_balance_01 = float(np.clip(1.0 - wdiff / 1.2 + 0.15 * np.mean([p_lb["width"], p_rb["width"]]), 0, 1))

    # Penalties / pattern modifiers
    fb_l = _fullback_attack_index(vectors[0])
    fb_r = _fullback_attack_index(vectors[3])
    dual_attacking_fb = fb_l > 0.55 and fb_r > 0.55
    transition_penalty = 0.12 if dual_attacking_fb else 0.0

    cb_comp, cb_note = _cb_stopper_vs_distributor(vectors, 1, 2)
    cb_redundancy_penalty = 0.08 if cb_note == "redundant_cb_profiles" else 0.0
    cb_bonus = 0.06 if cb_note == "stopper_distributor_mix" else 0.0

    raw_compat = float(
        np.clip(
            0.24 * defensive_stability_01
            + 0.20 * ball_playing_01
            + 0.16 * aerial_01
            + 0.18 * transition_01
            + 0.12 * width_balance_01
            + 0.10 * cb_comp
            - transition_penalty
            - cb_redundancy_penalty
            + cb_bonus,
            0,
            1,
        )
    )
    compatibility = _to_100(raw_compat)

    strengths: list[str] = []
    risks: list[str] = []

    if width_balance_01 > 0.65:
        strengths.append("Fullbacks provide strong width balance")
    if cb_note == "stopper_distributor_mix":
        strengths.append("Center-back partnership shows stopper vs distributor balance")
    if ball_playing_01 > 0.55:
        strengths.append("Progressive passing threat from the defensive line")

    if dual_attacking_fb:
        risks.append("Both fullbacks profile as very attacking — transition exposure")
    if np.mean([p_lcb["aerial_presence"], p_rcb["aerial_presence"]]) < 0.35:
        risks.append("Back line lacks aerial dominance in the central pair")
    if transition_01 < 0.42:
        risks.append("Back line lacks recovery pace / transition protection")
    if p_lcb["progression_passing"] + p_rcb["progression_passing"] < 0.5:
        risks.append("Neither center-back is progressive enough in possession")
    if abs(p_lb["width"] - p_rb["width"]) > 0.55:
        risks.append("Weak defensive coverage on one flank (asymmetric width)")
    if cb_note == "redundant_cb_profiles":
        risks.append("Too much role redundancy between center-backs")

    if not strengths:
        strengths.append("Solid baseline defensive structure from feature blend")

    suggested = recommend_missing_profile_for_unit(vectors, "back_four", archetypes)

    explanation_parts = [
        f"Defensive stability driven by mean defensive_volume={def_core:.2f} and recovery actions.",
        f"Aerial security index (CB-weighted)={aerial_01:.2f}.",
        f"Fullback attack indices L={fb_l:.2f} R={fb_r:.2f}.",
        f"CB partnership complementarity={cb_comp:.2f}.",
    ]
    explanation = " ".join(explanation_parts)

    return {
        "unitType": "back_four",
        "compatibilityScore": int(np.clip(compatibility, 0, 100)),
        "defensiveStability": _to_100(defensive_stability_01),
        "ballPlayingScore": _to_100(ball_playing_01),
        "aerialSecurity": _to_100(aerial_01),
        "transitionProtection": _to_100(max(0.01, transition_01 - transition_penalty * 3)),
        "widthBalance": _to_100(width_balance_01),
        "strengths": strengths,
        "risks": risks,
        "suggestedMissingProfile": suggested,
        "explanation": explanation,
        "breakdown": {
            "defensiveStability": _to_100(defensive_stability_01),
            "ballPlaying": _to_100(ball_playing_01),
            "aerialSecurity": _to_100(aerial_01),
            "transitionProtection": _to_100(transition_01),
            "widthBalance": _to_100(width_balance_01),
            "cbPartnershipComplementarity": _to_100(cb_comp),
        },
    }


def analyze_front_three(vectors: list[np.ndarray], archetypes: list[str]) -> dict:
    """LW, ST, RW order."""
    if len(vectors) != 3 or len(archetypes) != 3:
        raise ValueError("front_three requires exactly 3 players")

    profiles = _profiles(vectors)
    p_lw, p_st, p_rw = profiles

    goal_threat = float(np.mean([p["goal_threat"] + 0.5 * p["box_presence"] for p in profiles]))
    chance_creation = float(np.mean([p["creativity"] + 0.45 * p["progression_passing"] for p in profiles]))
    width_score = float(np.mean([p_lw["width"], p_rw["width"]]) + 0.2 * p_st.get("width", 0))
    box_presence = float(np.mean([p["box_presence"] for p in profiles]))
    pressing = float(np.mean([p["pressing"] for p in profiles]))
    carrying = float(np.mean([p["progression_carrying"] for p in profiles]))

    # Role coverage: finisher (ST peak), creator (lw/rw creativity), runner (carry + final third)
    finisher_peak = p_st["goal_threat"] + p_st["box_presence"]
    creator_peak = max(p_lw["creativity"], p_rw["creativity"]) + 0.4 * p_st["creativity"]
    runner_idx = np.mean([p["progression_carrying"] + p["final_third_involvement"] for p in profiles])
    role_coverage_01 = float(
        np.clip(
            0.34 * min(1.0, finisher_peak / 1.1)
            + 0.33 * min(1.0, creator_peak / 1.1)
            + 0.33 * min(1.0, runner_idx / 1.2),
            0,
            1,
        )
    )

    # Penalties
    creators_only = (
        np.mean([p_lw["creativity"], p_rw["creativity"], p_st["creativity"]]) > 0.55
        and finisher_peak < 0.5
    )
    low_press = pressing < 0.32
    low_width = width_score < 0.35
    no_finisher = finisher_peak < 0.42

    raw = float(
        np.clip(
            0.20 * np.clip(goal_threat / 1.1, 0, 1)
            + 0.18 * np.clip(chance_creation / 1.1, 0, 1)
            + 0.14 * np.clip(width_score / 1.0, 0, 1)
            + 0.14 * np.clip(box_presence / 1.0, 0, 1)
            + 0.12 * np.clip(pressing / 1.0, 0, 1)
            + 0.12 * np.clip(carrying / 1.0, 0, 1)
            + 0.10 * role_coverage_01
            - (0.08 if creators_only else 0)
            - (0.06 if low_press else 0)
            - (0.05 if low_width else 0)
            - (0.07 if no_finisher else 0),
            0,
            1,
        )
    )
    compatibility = _to_100(raw)

    strengths: list[str] = []
    risks: list[str] = []

    if finisher_peak > 0.55 and creator_peak > 0.5:
        strengths.append("Strong creator + finisher pairing potential from trait peaks")
    if carrying > 0.5 and goal_threat > 0.45:
        strengths.append("Front line profiles as highly direct with carrying threat")
    if p_lw["creativity"] > 0.5 and p_rw["width"] > 0.45:
        strengths.append("Inverted winger + wide threat mix on the flanks")

    if no_finisher:
        risks.append("No central finisher — lacks central goal threat")
    if creators_only:
        risks.append("Too many ball-to-feet creators — box threat may be insufficient")
    if low_width:
        risks.append("Lack of width — predictable narrow attack")
    if low_press:
        risks.append("Low pressing intensity from forward line traits")

    if not strengths:
        strengths.append("Balanced attacking blend across goal threat and creation")

    suggested = recommend_missing_profile_for_unit(vectors, "front_three", archetypes)

    explanation = (
        f"Goal/box index={goal_threat:.2f}, creation={chance_creation:.2f}, width={width_score:.2f}, "
        f"pressing={pressing:.2f}, role_coverage={role_coverage_01:.2f}, finisher_peak={finisher_peak:.2f}."
    )

    attacking_identity = "Balanced front three"
    if goal_threat > 0.55 and carrying > 0.5:
        attacking_identity = "Direct, transition-heavy front line"
    if chance_creation > 0.55 and goal_threat < 0.48:
        attacking_identity = "Creator-heavy, chance-volume oriented"
    if pressing > 0.52:
        attacking_identity = "High-intensity pressing forward line"

    return {
        "unitType": "front_three",
        "compatibilityScore": int(np.clip(compatibility, 0, 100)),
        "goalThreat": _to_100(np.clip(goal_threat / 1.1, 0, 1)),
        "chanceCreation": _to_100(np.clip(chance_creation / 1.1, 0, 1)),
        "widthScore": _to_100(np.clip(width_score / 1.0, 0, 1)),
        "boxPresence": _to_100(np.clip(box_presence / 1.0, 0, 1)),
        "pressingScore": _to_100(np.clip(pressing / 1.0, 0, 1)),
        "roleCoverage": _to_100(role_coverage_01),
        "attackingIdentity": attacking_identity,
        "strengths": strengths,
        "risks": risks,
        "suggestedMissingProfile": suggested,
        "explanation": explanation,
        "breakdown": {
            "directRunning": _to_100(np.clip(carrying / 1.0, 0, 1)),
            "finishingBalance": _to_100(np.clip(finisher_peak / 1.2, 0, 1)),
        },
    }


def compute_style_fit(team_trait_vector: dict[str, float], coach_required: dict[str, float]) -> float:
    """
    team_trait_vector and coach_required on 0-100 comparable scale.
    Returns 0-1 fit score.
    """
    keys = [
        "pressing",
        "possession",
        "verticality",
        "defensiveLineHeight",
        "widePlay",
        "buildUpPlay",
        "counterAttack",
        "defensiveCompactness",
    ]
    diffs = []
    for k in keys:
        tv = team_trait_vector.get(k, 50)
        cv = coach_required.get(k, 50)
        diffs.append(abs(tv - cv) / 100.0)
    return float(np.clip(1.0 - np.mean(diffs) * 1.15, 0, 1))
