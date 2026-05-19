"""
Resolve Premier League player headshots via API-Football (api-sports.io).

Official photo URLs look like: https://media.api-sports.io/football/players/{id}.png

This module does NOT scrape club websites. It uses the documented REST API:
  https://www.api-football.com/documentation-v3

Setup:
  1. Create a free account at https://www.api-football.com/ and copy your API key.
  2. export APISPORTS_KEY="your_key"
  3. Run once to build the cache (uses your daily request quota):
       python -m ml.fetch_player_photos

Optional:
  APISPORTS_SEASON=2025   # starting year of the season (default 2025)
  APISPORTS_AUTO_FETCH=1  # if set, ModelRegistry will fetch on startup when cache is missing

Cache file: backend/data/player_photos_cache.json
"""

from __future__ import annotations

import json
import os
import re
import unicodedata
from pathlib import Path

import httpx
import pandas as pd

# Premier League in API-Football
LEAGUE_ID = 39
API_BASE = "https://v3.football.api-sports.io"
CACHE_PATH = Path(__file__).resolve().parent.parent / "data" / "player_photos_cache.json"


def _norm(s: str) -> str:
    if not isinstance(s, str):
        s = str(s)
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    s = s.lower().replace("'", "").replace("`", "").replace(".", "").strip()
    s = re.sub(r"\s+", " ", s)
    return s


def _norm_name(s: str) -> str:
    n = _norm(s)
    return n.replace("ø", "o")


def _club_tokens(our_club: str) -> set[str]:
    """Tokens we expect to find in API-Football team names for our short club labels."""
    c = _norm(our_club)
    aliases: dict[str, set[str]] = {
        "man city": {"manchester city", "man city"},
        "man united": {"manchester united", "man united", "manchester utd"},
        "nottm forest": {"nottingham forest", "nottm forest"},
        "tottenham": {"tottenham", "spurs"},
        "brighton": {"brighton", "hove albion"},
        "wolves": {"wolverhampton", "wolves"},
        "west ham": {"west ham"},
        "newcastle": {"newcastle"},
        "aston villa": {"aston villa", "villa"},
        "crystal palace": {"crystal palace", "palace"},
        "leicester": {"leicester"},
        "ipswich": {"ipswich"},
        "southampton": {"southampton"},
        "bournemouth": {"bournemouth"},
        "brentford": {"brentford"},
        "chelsea": {"chelsea"},
        "everton": {"everton"},
        "fulham": {"fulham"},
        "liverpool": {"liverpool"},
        "arsenal": {"arsenal"},
    }
    for key, tokens in aliases.items():
        if key in c or c in key:
            return tokens
    return {w for w in c.split() if len(w) > 2}


def _api_team_matches_our_club(api_team_name: str, our_club: str) -> bool:
    api_n = _norm(api_team_name)
    for tok in _club_tokens(our_club):
        if tok in api_n:
            return True
    return False


def _names_match(api_name: str, our_name: str) -> bool:
    a, b = _norm_name(api_name), _norm_name(our_name)
    if a == b:
        return True
    if a in b or b in a:
        return len(min(a, b, key=len)) >= 6
    pa, pb = a.split(), b.split()
    if pa and pb and pa[-1] == pb[-1] and pa[0][:3] == pb[0][:3]:
        return True
    return False


def fetch_epl_player_photos(api_key: str, season: int | None = None) -> list[dict]:
    """
    Download all players listed in Premier League for the season.
    Returns list of {name, team, photo} for caching.
    """
    season = season or int(os.environ.get("APISPORTS_SEASON", "2025"))
    headers = {"x-apisports-key": api_key}
    out: list[dict] = []
    page = 1
    with httpx.Client(timeout=45.0) as client:
        while True:
            r = client.get(
                f"{API_BASE}/players",
                params={"league": LEAGUE_ID, "season": season, "page": page},
                headers=headers,
            )
            r.raise_for_status()
            data = r.json()
            errs = data.get("errors") or {}
            if errs:
                raise RuntimeError(f"API-Football error: {errs}")
            batch = data.get("response") or []
            if not batch:
                break
            for item in batch:
                pl = item.get("player") or {}
                stats = item.get("statistics") or []
                team_name = ""
                if stats and isinstance(stats[0], dict):
                    team = stats[0].get("team") or {}
                    team_name = team.get("name") or ""
                photo = pl.get("photo") or ""
                name = pl.get("name") or ""
                if name and photo and str(photo).startswith("http"):
                    out.append({"name": name, "team": team_name, "photo": str(photo).strip()})
            paging = data.get("paging") or {}
            cur = int(paging.get("current", page))
            tot = int(paging.get("total", cur))
            if cur >= tot:
                break
            page += 1
            if page > 80:
                break
    return out


def save_cache(records: list[dict], season: int) -> None:
    CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
    payload = {"season": season, "source": "api-football", "players": records}
    CACHE_PATH.write_text(json.dumps(payload, indent=2))


def load_cache_records() -> tuple[list[dict], int | None]:
    if not CACHE_PATH.exists():
        return [], None
    try:
        data = json.loads(CACHE_PATH.read_text())
        return data.get("players") or [], data.get("season")
    except (json.JSONDecodeError, OSError):
        return [], None


def photo_url_for_row(name: str, club: str, records: list[dict]) -> str:
    """Match one dataframe row to cached API records."""
    if not records:
        return ""
    cands = [r for r in records if _names_match(r.get("name") or "", name)]
    if not cands:
        return ""
    if len(cands) == 1:
        return str(cands[0].get("photo") or "")
    for r in cands:
        if _api_team_matches_our_club(r.get("team") or "", club):
            return str(r.get("photo") or "")
    return str(cands[0].get("photo") or "")


def build_photo_urls_for_dataframe(df: pd.DataFrame) -> list[str]:
    """Parallel list of image URLs (same order as df rows)."""
    records, _ = load_cache_records()
    if not records and os.environ.get("APISPORTS_AUTO_FETCH") == "1":
        key = os.environ.get("APISPORTS_KEY") or os.environ.get("API_FOOTBALL_KEY")
        if key:
            try:
                season = int(os.environ.get("APISPORTS_SEASON", "2025"))
                rec = fetch_epl_player_photos(key, season=season)
                save_cache(rec, season)
                records = rec
            except Exception:
                pass
    urls: list[str] = []
    for _, row in df.iterrows():
        csv_url = str(row.get("imageUrl") or "").strip()
        urls.append(csv_url or photo_url_for_row(str(row["name"]), str(row["club"]), records))
    return urls


def refresh_cache_from_api() -> int:
    key = os.environ.get("APISPORTS_KEY") or os.environ.get("API_FOOTBALL_KEY")
    if not key:
        raise RuntimeError(
            "Set APISPORTS_KEY (or API_FOOTBALL_KEY) to your api-football.com key, then run:\n"
            "  python -m ml.fetch_player_photos"
        )
    season = int(os.environ.get("APISPORTS_SEASON", "2025"))
    records = fetch_epl_player_photos(key, season=season)
    save_cache(records, season)
    return len(records)
