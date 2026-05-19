# LinkUp iOS (Expo)

Native iPhone app for **LinkUp Soccer Chemistry Platform**, mirroring the Stitch screens:

| Tab / screen | Stitch screen |
|--------------|---------------|
| Dashboard | LinkUp \| Dashboard |
| Player DNA (`/dna/[id]`) | LinkUp \| Player DNA |
| Duo | LinkUp \| Duo Chemistry |
| Front 3 | LinkUp \| Front Three Builder |
| Coach | LinkUp \| Coach Fit |

Design tokens live in `constants/theme.ts` (pitch green `#06120b`, accent `#42f56f`, gold `#f5c84c`).

## Prerequisites

- Node 18+
- Xcode + iOS Simulator (for `npm run ios`)
- LinkUp **backend** running on port **8000**

## Setup

```bash
cd mobile
npm install
cp .env.example .env   # optional: set EXPO_PUBLIC_API_URL for a physical device
```

## Run on iPhone Simulator

```bash
# Terminal 1 — API
cd ../backend && source .venv/bin/activate && uvicorn app.main:app --host 0.0.0.0 --port 8000

# Terminal 2 — mobile
cd mobile && npm run ios
```

The app auto-targets `http://<your-mac-ip>:8000` when using Expo Go / simulator via `expo-constants`. On a **physical iPhone**, set in `.env`:

```bash
EXPO_PUBLIC_API_URL=http://192.168.x.x:8000
```

## Download Stitch design assets (optional)

Get an API key from [stitch.withgoogle.com/settings](https://stitch.withgoogle.com/settings), then:

```bash
export STITCH_API_KEY="your_key"
python scripts/fetch_stitch_assets.py
```

This uses `curl -L` to save each screen’s HTML and screenshot under `mobile/stitch-assets/`.

## App Store build (later)

```bash
npx eas build --platform ios
```

Configure `bundleIdentifier` in `app.json` (`com.linkup.soccerchemistry`).
