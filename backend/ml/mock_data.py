"""Tiny fallback dataset — only used when players.csv is absent."""

import numpy as np
import pandas as pd

from ml.constants import FEATURE_COLUMNS

DATA_DIR = __import__("pathlib").Path(__file__).resolve().parent.parent / "data"


def write_mock_csv():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    path = DATA_DIR / "mock_players.csv"
    if path.exists():
        return path
    rng = np.random.default_rng(0)
    rows = []
    for i in range(32):
        row = {
            "player_id": f"m{i:03d}",
            "name": f"Mock Player {i}",
            "club": "Demo FC",
            "position": ["GK", "DEF", "MID", "FWD"][i % 4],
            "minutes": int(rng.integers(800, 3000)),
        }
        for f in FEATURE_COLUMNS:
            row[f] = round(float(rng.uniform(0.1, 0.9)), 4)
        row["pass_completion"] = round(float(rng.uniform(0.65, 0.95)), 4)
        rows.append(row)
    pd.DataFrame(rows).to_csv(path, index=False)
    return path
