"""ML pipeline and API tests."""

import json
from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient

# Ensure data exists before imports
from ml.generate_data import generate_all, DATA_DIR

PLAYERS_CSV = DATA_DIR / "players.csv"


@pytest.fixture(scope="module", autouse=True)
def setup_data():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    if not PLAYERS_CSV.exists():
        df = generate_all(100)  # Smaller set for fast tests
        df.to_csv(PLAYERS_CSV, exist_ok=True)
    from ml.train_model import train_and_save
    train_and_save()
    # Reset registry singleton
    import ml.model_registry as mr
    mr._registry = None
    yield


@pytest.fixture
def registry():
    from ml.model_registry import get_registry
    reg = get_registry()
    reg.load(force_retrain=False)
    return reg


@pytest.fixture
def client():
    from app.main import app
    return TestClient(app)


def test_player_loading(registry):
    assert len(registry.df) >= 100
    assert registry.X.shape[1] == 18


def test_archetype_prediction(registry):
    assert len(registry.archetypes) == len(registry.df)
    for arch in registry.archetypes[:10]:
        assert "Cluster" not in arch or "Variant" in arch


def test_similarity_search(registry):
    pid = str(registry.df.iloc[0]["player_id"])
    similar = registry.get_similar(pid, k=5)
    assert len(similar) == 5
    assert similar[0]["similarity"] >= similar[-1]["similarity"]


def test_duo_scoring(registry):
    names = registry.df["name"].tolist()
    creator = next((n for n in names if "Ødegaard" in n or "De Bruyne" in n), names[0])
    finisher = next((n for n in names if "Haaland" in n or "Salah" in n), names[1])
    result = registry.analyze_duo(creator, finisher)
    assert 0 <= result["compatibilityScore"] <= 100
    assert "duoType" in result


def test_creator_finisher_scores_well(registry):
    names = registry.df["name"].tolist()
    creators = [n for n in names if any(x in n for x in ["Ødegaard", "Maddison", "Palmer", "Foden"])]
    finishers = [n for n in names if any(x in n for x in ["Haaland", "Salah", "Watkins", "Saka"])]
    if creators and finishers:
        r = registry.analyze_duo(creators[0], finishers[0])
        assert r["compatibilityScore"] >= 40


def test_trio_defensive_warning(registry):
    names = registry.df["name"].tolist()
    creators = [n for n in names if any(x in n for x in ["Maddison", "Ødegaard", "Bruno", "Palmer"])][:3]
    if len(creators) >= 3:
        r = registry.analyze_trio(creators, "midfield")
        weak = " ".join(r.get("weaknesses", [])).lower()
        assert "defensive" in weak or "creat" in weak or r["compatibilityScore"] < 80


def test_similarity_not_compatibility(registry):
    pid = str(registry.df.iloc[0]["player_id"])
    similar = registry.get_similar(pid, k=3)
    if len(similar) >= 2:
        s = registry.analyze_duo(pid, similar[1]["player_id"])
        # High similarity doesn't guarantee high compatibility
        assert "similarityScore" in s
        assert "complementarityScore" in s


def test_team_midfield_penalty(registry):
    players = registry.list_players()
    by_pos = {}
    for p in players:
        by_pos.setdefault(p["position"], []).append(p)
    slots = {
        "GK": by_pos.get("GK", [players[0]])[0]["player_id"],
        "LB": by_pos.get("DEF", [players[1]])[0]["player_id"],
        "CB1": by_pos.get("DEF", [players[2]])[0]["player_id"],
        "CB2": by_pos.get("DEF", [players[3]])[0]["player_id"],
        "RB": by_pos.get("DEF", [players[4]])[0]["player_id"],
        "DM": by_pos.get("FWD", [players[5]])[0]["player_id"],  # No real DM
        "CM": by_pos.get("MID", [players[6]])[0]["player_id"],
        "AM": by_pos.get("MID", [players[7]])[0]["player_id"],
        "LW": by_pos.get("FWD", [players[8]])[0]["player_id"],
        "ST": by_pos.get("FWD", [players[9]])[0]["player_id"],
        "RW": by_pos.get("FWD", [players[10]])[0]["player_id"],
    }
    r = registry.analyze_team("4-3-3", slots)
    assert r["midfieldBalance"] < 90 or "midfield" in r["explanation"].lower()


def test_recommendations(registry):
    names = registry.df["name"].tolist()
    trio = [n for n in names if any(x in n for x in ["Maddison", "Ødegaard", "Bruno"])][:3]
    if len(trio) >= 3:
        r = registry.recommend("trio", trio, "midfield", "4-3-3")
        assert "recommendedArchetype" in r
        assert len(r["recommendations"]) > 0


def test_api_players(client):
    r = client.get("/players")
    assert r.status_code == 200
    data = r.json()
    assert len(data) > 0
    p0 = data[0]
    assert "imageUrl" in p0
    assert "keyTraits" in p0
    assert isinstance(p0["keyTraits"], dict)


def test_api_back_four(client, registry):
    ids = registry.df["player_id"].astype(str).tolist()[:4]
    body = {"players": {"LB": ids[0], "LCB": ids[1], "RCB": ids[2], "RB": ids[3]}}
    r = client.post("/unit/back-four", json=body)
    assert r.status_code == 200
    j = r.json()
    assert j["unitType"] == "back_four"
    assert "defensiveStability" in j


def test_api_front_three(client, registry):
    ids = registry.df["player_id"].astype(str).tolist()[:3]
    body = {"players": {"LW": ids[0], "ST": ids[1], "RW": ids[2]}}
    r = client.post("/unit/front-three", json=body)
    assert r.status_code == 200
    j = r.json()
    assert j["unitType"] == "front_three"


def test_api_coaches(client):
    r = client.get("/coaches")
    assert r.status_code == 200
    assert len(r.json()) >= 6


def test_api_coach_fit(client, registry):
    from ml.compatibility import FORMATION_SLOTS

    formation = "4-3-3"
    slots = FORMATION_SLOTS[formation]
    ids = registry.df["player_id"].astype(str).tolist()
    players_map = {slot: ids[i % len(ids)] for i, slot in enumerate(slots)}
    r = client.post("/coach-fit", json={"coachId": "pep", "formation": formation, "players": players_map})
    assert r.status_code == 200
    j = r.json()
    assert "teamCompatibilityScore" in j
    assert j["coachName"]


def test_api_duo(client, registry):
    ids = registry.df["player_id"].astype(str).tolist()[:2]
    r = client.post("/duo", json={"playerA": ids[0], "playerB": ids[1]})
    assert r.status_code == 200
    assert "compatibilityScore" in r.json()


def test_metrics_file_exists():
    metrics_path = Path(__file__).parent.parent / "models" / "metrics.json"
    assert metrics_path.exists()
    metrics = json.loads(metrics_path.read_text())
    assert metrics["n_features"] == 18
    assert metrics["test_macro_f1"] > 0.25
