# Spotify Stats

A fully static, Spotify-inspired dashboard for exploring an extended Spotify streaming history.
Built with **Vite + React + TypeScript + Tailwind CSS v4 + shadcn-style components + Recharts**, with
**English / French** support and a **deterministic mock dataset** so the public repository contains
no personal listening data.

> Unofficial project — not affiliated with Spotify.

## Features

- **Overview** — listening hours, streams, unique artists/tracks/albums, active days, daily average, skip rate, monthly activity, top artists and top tracks
- **Timeline** — monthly trend, GitHub-style daily listening heatmap, listening clock (hours), weekday breakdown, year-over-year chart, streaks and busiest day
- **Top charts** — artists / tracks / albums with podium, sortable by hours or streams, respects the selected year
- **Explorer** — searchable, sortable, paginated tables for tracks, artists and albums
- **Habits & devices** — skip rate, shuffle/offline/incognito shares, sessions, streak stats, platforms, listening locations (optional), how tracks end
- **Year in review** — Wrapped-style yearly recap cards + top 5 tracks/artists
- **Global year filter** and **EN / FR language switch** (persisted in `localStorage`)
- Procedural album covers — no external image requests, works offline

## Quick start

Requires Node 22+.

```bash
npm install
npm run dev
```

Open the URL printed by Vite. The default dataset in `public/data/` is fictional mock data.

### Load your own Spotify data (folder-based)

1. Clone the repo and run `npm install`.
2. Unzip your Spotify export into the gitignored `data/` folder. Either put the
   `Spotify Extended Streaming History` folder directly inside `data/`, or put the whole
   export folder (e.g. `my_spotify_data/`) inside `data/` — nested folders and symlinks are detected automatically.
3. Build the sanitized aggregates and start the site:

```bash
npm run build:data   # auto-detects Streaming_History_*.json under ./data/
npm run dev
```

`build:data` writes sanitized files to `data/generated/` (also gitignored). In dev mode the Vite
plugin automatically serves `data/generated/*.json` instead of the committed mock files in
`public/data/`, so your real data overrides the demo without touching tracked files. The same
override is applied when you run `npm run build` locally. Delete `data/generated/` to return to mock data.

You can also pass a folder explicitly (anywhere on disk, without copying into `data/`):

```bash
npm run build:data -- "$HOME/Downloads/my_spotify_data/Spotify Extended Streaming History" --name "Me"
```

Optional flags: `--include-countries` (off by default for privacy), `--name "Your Name"`, `--out <folder>`.

```bash
npm run build      # validate + type-check + build to dist/ + write 404.html
npm run preview    # preview the production build
```

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start Vite dev server |
| `npm run build` | Type-check, build static site, create `dist/404.html` for GitHub Pages routing |
| `npm run preview` | Preview production build |
| `npm run generate:mock` | Regenerate the deterministic mock dataset in `public/data/` |
| `npm run build:data` | Auto-detect a Spotify export inside `data/` (or pass `-- "<folder>"`), sanitize + deduplicate, and write aggregates to `data/generated/` |
| `npm run validate:data` | Schema + privacy guard for `public/data/*.json` and, when present, `data/generated/*.json` (runs in CI) |

## Privacy & public GitHub Pages

The public repository only ever contains **aggregated, sanitized JSON** in `public/data/`:

- The committed dataset is **mock data** (fictional artists, tracks, albums, countries, etc.).
- Raw Spotify exports are **gitignored** under `/data/` (plus `my_spotify_data/`, `Streaming_History_*.json`, `Spotify Extended Streaming History/`, `Spotify Technical Log Information/`).
- Locally built real aggregates go to `data/generated/`, which is also gitignored. The committed `public/data/` is never modified by `build:data`.
- `scripts/validate-data.mjs` fails if forbidden raw fields (`ip_addr`, `conn_country`, episode/audiobook metadata, emails, tokens…) appear in `public/data/` or `data/generated/`.
- `scripts/build-data.mjs` never copies raw files into the repo. It reads your export locally, deduplicates overlapping export windows, strips IP addresses, normalizes platforms, and excludes countries by default (`--include-countries` opts in).
- The downloaded **Spotify Technical Log Information** is intentionally not used (286 MB of telemetry with high privacy risk and little statistical value).
- Public pages display a "Mock data" badge when `summary.source === "mock"`, and a "Sanitized export" label when local data is active (`summary.source === "spotify-export"`).
- In dev and local builds, `data/generated/` automatically overrides the committed mock files via the Vite plugin — so accidental commits of real data are far less likely. `git status` stays clean after using your own export.

### Using your own export locally

1. Request your data from Spotify (Account → Privacy → Extended streaming history).
2. Unzip the export into `data/` — for example `data/Spotify Extended Streaming History/Streaming_History_Audio_*.json` or `data/my_spotify_data/Spotify Extended Streaming History/...`.
3. Run:

```bash
npm run build:data
npm run validate:data
npm run dev
```

If your export folder lives elsewhere, pass it explicitly:
`npm run build:data -- "$HOME/Downloads/my_spotify_data/Spotify Extended Streaming History" --name "Me"`.

The dashboard automatically switches to the sanitized data (`summary.source === "spotify-export"`).
The GitHub Pages workflow always builds from the committed mock `public/data/` unless you
intentionally publish real aggregates. To deploy your real data on your own Pages site, either run
`npm run build` locally with `data/generated/` present and publish `dist/`, or consciously commit
sanitized aggregates into `public/data/` (you can regenerate the mock later with `npm run generate:mock`).

Fields normalized by the pipeline: timestamp, play duration, track/artist/album names, Spotify track
URI (for links), normalized platform category, skip/shuffle/offline flags, and end/start reason.
Duplicate events across boundary windows are removed on `(ts, uri, ms_played, platform)`.

## Deploying to GitHub Pages

1. Create a public GitHub repository and push this project to `main`.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
3. The workflow in `.github/workflows/deploy.yml` runs on every push to `main`:
   - installs dependencies,
   - validates the data,
   - builds with `BASE_PATH=/<repo-name>/` (required for project pages),
   - publishes `dist/` to GitHub Pages.
4. Your site will be available at `https://<username>.github.io/<repo-name>/`.

`dist/404.html` is a copy of `index.html` so deep links work on GitHub Pages, and `public/.nojekyll`
prevents Jekyll from stripping assets. Set `VITE_REPO_URL` (or use the workflow default) to change the
GitHub icon link.

## Project structure

```
public/data/                 Committed mock aggregates (fictional)
data/                        Gitignored: drop your raw Spotify export here
  generated/                 Gitignored: sanitized aggregates built from your export
scripts/
  lib/aggregate.mjs          Shared normalization/aggregation (used by mock + real pipeline)
  generate-mock-data.mjs     Deterministic fictional dataset generator
  build-data.mjs             Sanitizing pipeline for real Spotify exports
  validate-data.mjs          Schema + privacy guard
  postbuild.mjs              Copies index.html → 404.html, ensures .nojekyll
src/
  components/                AppShell, Cover, charts, shared UI primitives (shadcn-style)
  context/                   Data loader and global year filter
  i18n/                      EN/FR dictionaries + provider
  lib/                       Types, formatting, stats helpers, data schema helpers
  pages/                     Overview, Timeline, TopCharts, Explorer, Habits, Wrapped
```

## Data schema (generated files)

- `summary.json` — totals, profile, per-year summaries (top artist/track/album, peak day, counts)
- `timeline.json` — daily, monthly, hourly and weekday aggregates
- `artists.json`, `tracks.json`, `albums.json` — top entities with per-year `[msPlayed, plays]` maps
- `habits.json` — platforms, countries (optional), reasons, shuffle/offline/incognito, sessions, streaks

All timestamps from Spotify are UTC; the listening clock uses UTC hours.

## Customizing

- **Translations**: edit `src/i18n/translations.ts` (typed keys ensure EN/FR parity).
- **Theme**: tweak the CSS variables in `src/index.css` (`@theme` block).
- **Mock data**: edit the catalog/simulation in `scripts/generate-mock-data.mjs`, then run `npm run generate:mock`.
