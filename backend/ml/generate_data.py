"""Generate realistic EPL-style player dataset (386 players, 18 features).

Replace backend/data/players.csv with your real dataset when available.
This generator creates statistically diverse profiles for ML training.
"""

import random
from pathlib import Path

import numpy as np
import pandas as pd

from ml.constants import FEATURE_COLUMNS

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
N_PLAYERS = 386

CLUBS = [
    "Arsenal", "Aston Villa", "Bournemouth", "Brentford", "Brighton",
    "Chelsea", "Crystal Palace", "Everton", "Fulham", "Ipswich",
    "Leicester", "Liverpool", "Man City", "Man United", "Newcastle",
    "Nott'm Forest", "Southampton", "Tottenham", "West Ham", "Wolves",
]

# Curated name pools for recognizable demo players
STAR_PLAYERS = [
    ("David Raya", "Arsenal", "GK"),
    ("William Saliba", "Arsenal", "DEF"),
    ("Gabriel Magalhães", "Arsenal", "DEF"),
    ("Ben White", "Arsenal", "DEF"),
    ("Oleksandr Zinchenko", "Arsenal", "DEF"),
    ("Martin Ødegaard", "Arsenal", "MID"),
    ("Declan Rice", "Arsenal", "MID"),
    ("Bukayo Saka", "Arsenal", "FWD"),
    ("Erling Haaland", "Man City", "FWD"),
    ("Kevin De Bruyne", "Man City", "MID"),
    ("Phil Foden", "Man City", "MID"),
    ("Mohamed Salah", "Liverpool", "FWD"),
    ("Virgil van Dijk", "Liverpool", "DEF"),
    ("Bruno Fernandes", "Man United", "MID"),
    ("James Maddison", "Tottenham", "MID"),
    ("Son Heung-min", "Tottenham", "FWD"),
    ("João Palhinha", "Fulham", "MID"),
    ("Moisés Caicedo", "Chelsea", "MID"),
    ("Cole Palmer", "Chelsea", "MID"),
    ("Ollie Watkins", "Aston Villa", "FWD"),
    ("Alexander Isak", "Newcastle", "FWD"),
]

FIRST_NAMES = [
    "James", "Jack", "Harry", "George", "Charlie", "Thomas", "William", "Oliver",
    "Lucas", "Marcus", "Callum", "Ben", "Adam", "Ryan", "Luke", "Nathan",
    "Diego", "Carlos", "Luis", "Pablo", "Marco", "Andrea", "Giorgio", "Lorenzo",
    "Pierre", "Antoine", "Kylian", "Hugo", "Nico", "Jan", "Timo", "Kai",
]

LAST_NAMES = [
    "Smith", "Jones", "Williams", "Brown", "Taylor", "Wilson", "Davies", "Evans",
    "Thomas", "Roberts", "Johnson", "Walker", "White", "Harris", "Martin", "Clark",
    "Silva", "Santos", "Costa", "Oliveira", "Rossi", "Bianchi", "Moreau", "Dubois",
    "Müller", "Schmidt", "Becker", "Fischer", "Nielsen", "Hansen",
]


def _position_profile(position: str) -> dict[str, tuple[float, float]]:
    """Mean and std multipliers per feature by position."""
    base = {f: (0.3, 0.15) for f in FEATURE_COLUMNS}
    if position == "GK":
        base.update({
            "pass_completion": (0.75, 0.08),
            "recoveries_p90": (0.5, 0.12),
            "goals_p90": (0.01, 0.01),
        })
    elif position == "DEF":
        base.update({
            "tackles_p90": (0.65, 0.15),
            "interceptions_p90": (0.6, 0.12),
            "aerial_wins_p90": (0.7, 0.18),
            "progressive_passes_p90": (0.45, 0.12),
            "goals_p90": (0.08, 0.05),
        })
    elif position == "MID":
        base.update({
            "key_passes_p90": (0.55, 0.2),
            "progressive_passes_p90": (0.6, 0.15),
            "tackles_p90": (0.5, 0.15),
            "pressures_p90": (0.55, 0.15),
        })
    else:  # FWD
        base.update({
            "goals_p90": (0.55, 0.25),
            "xg_p90": (0.5, 0.2),
            "shots_p90": (0.6, 0.2),
            "touches_in_box_p90": (0.65, 0.2),
        })
    return base


def generate_player(name: str, club: str, position: str, seed: int) -> dict:
    rng = np.random.default_rng(seed)
    profile = _position_profile(position)
    row = {
        "player_id": f"p_{seed:04d}",
        "name": name,
        "club": club,
        "position": position,
        "minutes": int(rng.integers(450, 3420)),
    }
    for feat in FEATURE_COLUMNS:
        mu, sigma = profile[feat]
        val = max(0.0, rng.normal(mu, sigma))
        if feat == "pass_completion":
            val = min(0.99, max(0.5, val))
        row[feat] = round(float(val), 4)
    return row


def generate_all(n: int = N_PLAYERS) -> pd.DataFrame:
    rows = []
    used_names = set()

    for i, (name, club, pos) in enumerate(STAR_PLAYERS):
        rows.append(generate_player(name, club, pos, seed=i))
        used_names.add(name)

    positions_pool = ["GK"] * 20 + ["DEF"] * 100 + ["MID"] * 150 + ["FWD"] * 116
    random.seed(42)
    random.shuffle(positions_pool)

    idx = len(STAR_PLAYERS)
    while len(rows) < n:
        fname = random.choice(FIRST_NAMES)
        lname = random.choice(LAST_NAMES)
        name = f"{fname} {lname}"
        if name in used_names:
            continue
        used_names.add(name)
        club = random.choice(CLUBS)
        pos = positions_pool[len(rows) % len(positions_pool)]
        rows.append(generate_player(name, club, pos, seed=idx))
        idx += 1

    return pd.DataFrame(rows)


def main():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    out_path = DATA_DIR / "players.csv"
    if out_path.exists():
        print(f"players.csv already exists at {out_path}. Skipping generation.")
        print("Delete it to regenerate, or replace with your real dataset.")
        return
    df = generate_all()
    df.to_csv(out_path, index=False)
    print(f"Generated {len(df)} players -> {out_path}")


if __name__ == "__main__":
    main()
