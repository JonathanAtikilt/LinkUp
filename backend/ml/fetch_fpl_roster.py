"""Build the LinkUp roster from the official Fantasy Premier League feed.

The FPL bootstrap endpoint includes current Premier League players, clubs,
positions, season stats, and player photo ids. The feed does not expose every
LinkUp tactical feature, so this script blends available FPL stats with the
existing position-aware synthetic profile generator.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

import httpx
import pandas as pd

from ml.constants import FEATURE_COLUMNS
from ml.generate_data import DATA_DIR, generate_player

FPL_BOOTSTRAP_URL = "https://fantasy.premierleague.com/api/bootstrap-static/"
PHOTO_URL_TEMPLATE = (
    "https://resources.premierleague.com/premierleague/photos/players/110x140/p{code}.png"
)

POSITION_BY_TYPE = {
    1: "GK",
    2: "DEF",
    3: "MID",
    4: "FWD",
}

CLUB_DISPLAY_NAMES = {
    "Brighton": "Brighton & Hove Albion",
    "Leeds": "Leeds United",
    "Man City": "Manchester City",
    "Man Utd": "Manchester United",
    "Nott'm Forest": "Nottingham Forest",
    "Spurs": "Tottenham Hotspur",
    "West Ham": "West Ham United",
    "Wolves": "Wolverhampton Wanderers",
}


def _to_float(value: Any, default: float = 0.0) -> float:
    try:
        if value is None or value == "":
            return default
        return float(value)
    except (TypeError, ValueError):
        return default


def _clamp(value: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return max(lo, min(hi, value))


def _per90(total: Any, minutes: float, scale: float = 1.0, cap: float = 1.0) -> float:
    if minutes <= 0:
        return 0.0
    return _clamp((_to_float(total) * 90.0 / minutes) / scale, 0.0, cap)


def _metric_per90(element: dict[str, Any], key: str) -> float:
    minutes = _to_float(element.get("minutes"))
    if minutes <= 0:
        return 0.0
    return _to_float(element.get(key)) * 90.0 / minutes


def _display_name(element: dict[str, Any]) -> str:
    known_name = str(element.get("known_name") or "").strip()
    if known_name:
        return known_name
    first = str(element.get("first_name") or "").strip()
    second = str(element.get("second_name") or "").strip()
    full = " ".join(part for part in [first, second] if part)
    return full or str(element.get("web_name") or "").strip()


def _image_url(element: dict[str, Any]) -> str:
    code = str(element.get("code") or "").strip()
    if code:
        return PHOTO_URL_TEMPLATE.format(code=code)
    photo = str(element.get("photo") or "").strip()
    match = re.search(r"(\d+)", photo)
    return PHOTO_URL_TEMPLATE.format(code=match.group(1)) if match else ""


def _actual_feature_values(element: dict[str, Any], position: str) -> dict[str, float]:
    minutes = _to_float(element.get("minutes"))
    creativity = _metric_per90(element, "creativity")
    threat = _metric_per90(element, "threat")
    influence = _metric_per90(element, "influence")
    defensive = _to_float(element.get("defensive_contribution_per_90"))

    goals = _per90(element.get("goals_scored"), minutes, scale=1.0, cap=1.2)
    assists = _per90(element.get("assists"), minutes, scale=1.0, cap=1.0)
    xg = _clamp(_to_float(element.get("expected_goals_per_90")), 0.0, 1.2)
    xa = _clamp(_to_float(element.get("expected_assists_per_90")), 0.0, 1.0)
    tackles = _per90(element.get("tackles"), minutes, scale=4.5, cap=1.2)
    recoveries = _per90(element.get("recoveries"), minutes, scale=8.0, cap=1.2)
    cbi = _per90(element.get("clearances_blocks_interceptions"), minutes, scale=8.0, cap=1.2)
    starts = _clamp(_to_float(element.get("starts_per_90")), 0.0, 1.0)

    pass_base = {"GK": 0.68, "DEF": 0.74, "MID": 0.78, "FWD": 0.66}[position]
    if minutes > 0:
        pass_completion = pass_base + _clamp(influence / 90.0, 0.0, 0.12) - _clamp(threat / 180.0, 0.0, 0.06)
    else:
        pass_completion = pass_base

    return {
        "goals_p90": goals,
        "assists_p90": assists,
        "xg_p90": xg,
        "xa_p90": xa,
        "shots_p90": _clamp(threat / 45.0, 0.0, 1.2),
        "key_passes_p90": _clamp(creativity / 45.0, 0.0, 1.2),
        "progressive_passes_p90": _clamp((creativity * 0.7 + influence * 0.3) / 48.0, 0.0, 1.2),
        "progressive_carries_p90": _clamp((threat * 0.55 + creativity * 0.35) / 48.0, 0.0, 1.2),
        "tackles_p90": tackles,
        "interceptions_p90": cbi,
        "pressures_p90": _clamp((defensive / 12.0) + tackles * 0.25, 0.0, 1.2),
        "pass_completion": _clamp(pass_completion, 0.5, 0.99),
        "dribbles_p90": _clamp((threat * 0.45 + creativity * 0.2) / 42.0, 0.0, 1.2),
        "aerial_wins_p90": _clamp(cbi * 0.55 + starts * (0.2 if position in {"DEF", "FWD"} else 0.08), 0.0, 1.2),
        "crosses_p90": _clamp(creativity / (38.0 if position in {"DEF", "MID"} else 46.0), 0.0, 1.2),
        "through_balls_p90": _clamp((xa * 0.55) + creativity / 85.0, 0.0, 1.2),
        "touches_in_box_p90": _clamp((xg * 0.45) + threat / 70.0, 0.0, 1.2),
        "recoveries_p90": recoveries,
    }


def _blend_features(base: dict[str, Any], actual: dict[str, float], minutes: float) -> dict[str, Any]:
    blend = _clamp(minutes / 1800.0, 0.0, 0.85)
    for feature in FEATURE_COLUMNS:
        base_value = _to_float(base[feature])
        actual_value = actual.get(feature, base_value)
        base[feature] = round((base_value * (1.0 - blend)) + (actual_value * blend), 4)
    return base


def roster_from_bootstrap(data: dict[str, Any]) -> pd.DataFrame:
    teams = {
        int(team["id"]): CLUB_DISPLAY_NAMES.get(team["name"], team["name"])
        for team in data.get("teams", [])
    }
    rows: list[dict[str, Any]] = []
    for index, element in enumerate(data.get("elements", [])):
        if element.get("removed"):
            continue
        position = POSITION_BY_TYPE.get(int(element.get("element_type") or 0), "MID")
        name = _display_name(element)
        club = teams.get(int(element.get("team") or 0), "Premier League")
        seed = int(element.get("code") or element.get("id") or index)
        row = generate_player(name=name, club=club, position=position, seed=seed % 100000)
        row["player_id"] = f"fpl_{element.get('id')}"
        row["minutes"] = int(_to_float(element.get("minutes"), row["minutes"]) or row["minutes"])
        row["imageUrl"] = _image_url(element)
        row["fpl_id"] = int(element.get("id") or 0)
        row["source"] = "fantasy.premierleague.com"
        _blend_features(row, _actual_feature_values(element, position), _to_float(element.get("minutes")))
        rows.append(row)

    return pd.DataFrame(rows)


def fetch_bootstrap(url: str = FPL_BOOTSTRAP_URL) -> dict[str, Any]:
    with httpx.Client(timeout=45.0) as client:
        response = client.get(url)
        response.raise_for_status()
        return response.json()


def write_roster(data: dict[str, Any] | None = None, out_path: Path | None = None) -> Path:
    payload = data or fetch_bootstrap()
    df = roster_from_bootstrap(payload)
    out = out_path or DATA_DIR / "players.csv"
    out.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(out, index=False)
    return out


def main() -> None:
    path = write_roster()
    print(f"Wrote {path}")


if __name__ == "__main__":
    main()
