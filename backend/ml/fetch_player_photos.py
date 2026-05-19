"""CLI: fetch EPL player photos from API-Football into data/player_photos_cache.json."""

import os

from ml.player_photos import refresh_cache_from_api


def main():
    n = refresh_cache_from_api()
    print(f"Cached {n} player photo records -> data/player_photos_cache.json")
    print("Restart the API to pick up new images (or set APISPORTS_AUTO_FETCH=1 for first-run fetch).")


if __name__ == "__main__":
    main()
