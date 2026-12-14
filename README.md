# First Chair — Lake Tahoe & California Ski Decision Engine

**First Chair** evaluates 18 Lake Tahoe and California ski resorts in real time across **snow quality**, **summit weather & wind-hold risk**, and **drive time / Sierra highway traffic** so you can decide where to ski before hitting the road.

## Key Features

- **Live Elevation-Aware Snow & Weather Telemetry**: Batched requests to [Open-Meteo](https://open-meteo.com/) at each resort's real summit elevation (`past_days=3`, `forecast_days=7`), computing 24h/72h fresh snowfall, base depth, freezing level vs. base elevation, summit vs. base temperatures, hourly timelines, and 5-day snow outlooks.
- **Sierra Cement vs. Cold Powder Scoring**: Scores snow quality using fresh accumulation, snowpack depth, freezing level margin, and summit temperatures to distinguish dry powder, packed powder, dense Sierra snow, and rain/snow mix.
- **Wind-Hold Risk Modeling**: Adjusts summit wind gusts by each resort's ridge exposure to flag `Low`, `Moderate`, or `High` upper-lift wind-hold risk.
- **Drive Time & California Corridor Traffic**: Uses [OSRM](https://project-osrm.org/) driving distances and durations combined with a Sierra corridor traffic & chain-control (`R1`/`R2`) model for I-80 Donner Pass, US-50 Echo Summit, Hwy 89/267, Hwy 88 Carson Spur, US-395, and SR-18/330.
- **Optional Live Traffic Upgrade**: Set `GOOGLE_MAPS_API_KEY` (with Routes API enabled) in `.env.local` to swap corridor modeling for real-time Google Routes traffic.
- **Interactive Priority Weighting & Filtering**: Switch between presets (`Balanced`, `Powder Chaser`, `Bluebird Cruiser`, `Beat Traffic`) or drag custom Snow / Weather / Traffic sliders to re-rank all 18 resorts instantaneously. Filter by pass (`Ikon`, `Epic`, `Independent`), mountain zone, or max drive time.
- **Interactive Sierra Map & Head-to-Head Compare**: Toggle between the Resort Deep Dive inspector and an interactive California / Lake Tahoe SVG score map, or compare up to 3 resorts side by side.

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Optional Environment Variables

Copy `.env.example` to `.env.local` if you want to enable real-time Google Routes traffic:

```bash
cp .env.example .env.local
```

## Running with Docker

Build and run the multi-stage standalone production image (defaults to port `3080`):

```bash
docker build -t first-chair-ski-app .
docker run --rm -p 3080:3080 first-chair-ski-app
```

Or pass an optional `GOOGLE_MAPS_API_KEY` at runtime:

```bash
docker run --rm -p 3080:3080 -e GOOGLE_MAPS_API_KEY=your_key_here first-chair-ski-app
```

Or use Docker Compose (accessible on port `3080`, or override with `PORT=8080 docker compose up --build`):

```bash
docker compose up --build
```
