"""Tests for back four, front three, coach fit, and unit helpers."""

import numpy as np
import pytest

from ml.constants import FEATURE_COLUMNS
from ml.coach_fit import compute_style_fit, load_coaches
from ml.unit_analysis import analyze_back_four, analyze_front_three


@pytest.fixture
def registry():
    from ml.model_registry import get_registry

    reg = get_registry()
    reg.load(force_retrain=False)
    return reg


def _zeros():
    return np.zeros(len(FEATURE_COLUMNS), dtype=np.float64)


def _vec(**kwargs):
    v = _zeros()
    for k, val in kwargs.items():
        v[FEATURE_COLUMNS.index(k)] = val
    return v


def test_back_four_dual_attacking_fullbacks_risk():
    lb = _vec(crosses_p90=0.9, dribbles_p90=0.85, progressive_carries_p90=0.8, shots_p90=0.5)
    rb = _vec(crosses_p90=0.88, dribbles_p90=0.82, progressive_carries_p90=0.78, shots_p90=0.48)
    lcb = _vec(aerial_wins_p90=0.7, tackles_p90=0.75, progressive_passes_p90=0.35)
    rcb = _vec(aerial_wins_p90=0.72, tackles_p90=0.73, progressive_passes_p90=0.38)
    arch = ["Hybrid Fullback", "Ball-Playing Defender", "Ball-Playing Defender", "Hybrid Fullback"]
    r = analyze_back_four([lb, lcb, rcb, rb], arch)
    assert r["unitType"] == "back_four"
    assert 0 <= r["compatibilityScore"] <= 100
    risks = " ".join(r["risks"]).lower()
    assert "fullback" in risks or "transition" in risks


def test_back_four_low_aerial_cb():
    lb = _vec(tackles_p90=0.5, progressive_passes_p90=0.4)
    rb = lb.copy()
    lcb = _vec(aerial_wins_p90=0.1, tackles_p90=0.6)
    rcb = _vec(aerial_wins_p90=0.12, tackles_p90=0.58)
    arch = ["Hybrid Fullback", "Ball-Playing Defender", "Ball-Playing Defender", "Hybrid Fullback"]
    r = analyze_back_four([lb, lcb, rcb, rb], arch)
    assert any("aerial" in x.lower() for x in r["risks"])


def test_back_four_cb_complement_better_than_redundant():
    stopper = _vec(aerial_wins_p90=0.95, tackles_p90=0.9, progressive_passes_p90=0.15)
    distributor = _vec(aerial_wins_p90=0.25, progressive_passes_p90=0.92, pass_completion=0.9)
    redundant_a = _vec(aerial_wins_p90=0.5, progressive_passes_p90=0.5, tackles_p90=0.55)
    redundant_b = _vec(aerial_wins_p90=0.52, progressive_passes_p90=0.48, tackles_p90=0.53)
    fb = _vec(tackles_p90=0.55, crosses_p90=0.45)
    comp = analyze_back_four([fb, stopper, distributor, fb.copy()], ["Hybrid"] * 4)[
        "compatibilityScore"
    ]
    red = analyze_back_four([fb, redundant_a, redundant_b, fb.copy()], ["Hybrid"] * 4)[
        "compatibilityScore"
    ]
    assert comp >= red


def test_front_three_real_lineup_high_score(registry):
    names = registry.df["name"].tolist()
    trio = []
    for needle in ["Erling Haaland", "Phil Foden", "Mohamed Salah"]:
        if needle in names:
            trio.append(registry.df[registry.df["name"] == needle].iloc[0]["player_id"])
    if len(trio) < 3:
        pytest.skip("Star names not in dataset")
    r = registry.analyze_front_three_unit({"LW": str(trio[1]), "ST": str(trio[0]), "RW": str(trio[2])})
    assert r["compatibilityScore"] >= 15


def test_front_three_synthetic_role_blend():
    lw = _vec(
        key_passes_p90=0.55,
        xa_p90=0.5,
        progressive_passes_p90=0.5,
        pressures_p90=0.5,
        tackles_p90=0.45,
        crosses_p90=0.5,
    )
    st = _vec(
        goals_p90=0.65,
        xg_p90=0.62,
        touches_in_box_p90=0.68,
        shots_p90=0.6,
        pressures_p90=0.48,
    )
    rw = _vec(
        progressive_carries_p90=0.58,
        dribbles_p90=0.52,
        pressures_p90=0.55,
        crosses_p90=0.45,
    )
    r = analyze_front_three([lw, st, rw], ["Inverted Playmaker", "Poacher", "Touchline Winger"])
    assert r["unitType"] == "front_three"
    assert r["compatibilityScore"] >= 25
    assert len(r["strengths"]) >= 1


def test_front_three_three_creators_weakness():
    p = _vec(key_passes_p90=0.8, xa_p90=0.75, assists_p90=0.6, goals_p90=0.15, touches_in_box_p90=0.2)
    r = analyze_front_three([p, p.copy(), p.copy()], ["High-Volume Creator"] * 3)
    risks = " ".join(r["risks"]).lower()
    assert "finisher" in risks or "creator" in risks or "goal" in risks


def test_front_three_low_pressing():
    p = _vec(goals_p90=0.6, xg_p90=0.55, pressures_p90=0.05, tackles_p90=0.1)
    r = analyze_front_three([p, p.copy(), p.copy()], ["Poacher"] * 3)
    assert any("press" in x.lower() for x in r["risks"])


def test_coach_profiles_load():
    coaches = load_coaches()
    assert len(coaches) >= 6
    ids = {c["coachId"] for c in coaches}
    assert "pep" in ids and "simeone" in ids


def test_style_fit_pep_vs_low_possession_team():
    coach = next(c for c in load_coaches() if c["coachId"] == "pep")
    low_poss_team = {k: 35.0 for k in coach["requiredTraits"]}
    low_poss_team["pressing"] = 40
    fit = compute_style_fit(low_poss_team, coach["requiredTraits"])
    high_poss_team = {k: float(v) for k, v in coach["requiredTraits"].items()}
    fit_high = compute_style_fit(high_poss_team, coach["requiredTraits"])
    assert fit_high > fit


def test_coach_fit_pep_high_possession_registry(registry):
    from ml.compatibility import FORMATION_SLOTS

    formation = "4-3-3"
    slots = FORMATION_SLOTS[formation]
    mapping = {}
    for i, slot in enumerate(slots):
        mapping[slot] = str(registry.df.iloc[i % len(registry.df)]["player_id"])
    r = registry.analyze_coach_fit_team("pep", formation, mapping)
    assert "teamCompatibilityScore" in r
    assert r["coachName"]


def test_coach_fit_simeone_not_auto_high_possession(registry):
    """High possession aggregate should not max-fit a low-block coach."""
    from ml.compatibility import FORMATION_SLOTS

    formation = "4-3-3"
    slots = FORMATION_SLOTS[formation]
    mids = registry.df[registry.df["position"] == "MID"].head(11)
    if len(mids) < 8:
        pytest.skip("Need enough players")
    mapping = {}
    for i, slot in enumerate(slots):
        mapping[slot] = str(mids.iloc[i % len(mids)]["player_id"])
    r = registry.analyze_coach_fit_team("simeone", formation, mapping)
    assert r["styleFit"] < 98

