#!/usr/bin/env python3
"""
Download Stitch screen HTML + screenshots for LinkUp.

Requires a Stitch API key from https://stitch.withgoogle.com/settings

Usage:
  export STITCH_API_KEY="your_key"
  python scripts/fetch_stitch_assets.py

Assets land in mobile/stitch-assets/{screen-id}/screenshot.png and index.html
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

PROJECT_ID = "10293909549937507001"
SCREENS = [
    ("design-system", "asset-stub-assets-40f76114173b48859ef8e84548672c07-1779094491659"),
    ("dashboard", "446dce24d3f54eb1b0314a61ecb3f1ae"),
    ("player-dna", "0a762c8c4da5415c9be6defeb77209f2"),
    ("duo-chemistry", "5d5cdb7dd6c549c4af49dd9c7e51c26e"),
    ("front-three", "f68e9cab4ee445a0a5bd27249c79c539"),
    ("coach-fit", "35d3d8446f8140609b25e3142f187d69"),
]

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "mobile" / "stitch-assets"
API = "https://stitch.googleapis.com/mcp"


def stitch_call(api_key: str, tool: str, arguments: dict) -> dict:
    payload = {
        "jsonrpc": "2.0",
        "id": 1,
        "method": "tools/call",
        "params": {"name": tool, "arguments": arguments},
    }
    import urllib.request

    req = urllib.request.Request(
        API,
        data=json.dumps(payload).encode(),
        headers={
            "Content-Type": "application/json",
            "X-Goog-Api-Key": api_key,
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        body = json.loads(resp.read().decode())
    if "error" in body:
        raise RuntimeError(body["error"])
    return body.get("result") or body


def curl_download(url: str, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["curl", "-fsSL", url, "-o", str(dest)], check=True)


def main() -> int:
    key = os.environ.get("STITCH_API_KEY") or os.environ.get("GOOGLE_STITCH_API_KEY")
    if not key:
        print("Set STITCH_API_KEY from https://stitch.withgoogle.com/settings", file=sys.stderr)
        return 1

    for slug, screen_id in SCREENS:
        print(f"Fetching {slug} ({screen_id})…")
        try:
            result = stitch_call(
                key,
                "get_screen",
                {"projectId": PROJECT_ID, "screenId": screen_id},
            )
        except Exception as e:
            print(f"  skip: {e}")
            continue

        # MCP may wrap content in structuredContent / content blocks
        screen = result
        if isinstance(result, dict) and "structuredContent" in result:
            screen = result["structuredContent"]
        if isinstance(screen, dict) and "content" in screen:
            for block in screen.get("content") or []:
                if isinstance(block, dict) and block.get("type") == "text":
                    try:
                        screen = json.loads(block["text"])
                    except (json.JSONDecodeError, KeyError):
                        pass

        dest = OUT / slug
        dest.mkdir(parents=True, exist_ok=True)
        meta_path = dest / "screen.json"
        meta_path.write_text(json.dumps(screen, indent=2))

        html_url = None
        img_url = None
        if isinstance(screen, dict):
            html_url = (screen.get("htmlCode") or {}).get("downloadUrl")
            img_url = (screen.get("screenshot") or {}).get("downloadUrl")

        if html_url:
            curl_download(html_url, dest / "index.html")
            print(f"  html -> {dest / 'index.html'}")
        if img_url:
            curl_download(img_url, dest / "screenshot.png")
            print(f"  png  -> {dest / 'screenshot.png'}")

    print(f"\nDone. Reference assets in {OUT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
