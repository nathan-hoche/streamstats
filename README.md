# StreamStats

<p align="center">
  <img src="docs/banner.svg" alt="StreamStats — your listening history, beautifully analyzed" width="100%" />
</p>

**StreamStats** is a fully static, Spotify-inspired dashboard for exploring an extended Spotify
streaming history. Built with **Vite + React + TypeScript + Tailwind CSS v4 + shadcn-style components + Recharts**, with
**English / French** support and a **deterministic demo dataset** built from real music metadata but
simulated listening events, so the public repository contains no personal listening data.

> Unofficial fan project — not affiliated with, endorsed by, or sponsored by Spotify or Deezer.

## Features

- **Overview** — listening hours, streams, unique artists/tracks/albums, active days, daily average, skip rate, monthly activity, top artists and top tracks
- **Timeline** — monthly trend, GitHub-style daily listening heatmap (use Tab to enter, arrows to move, and Home/End to jump), listening clock (hours), weekday breakdown, year-over-year chart, streaks and busiest day
- **Top charts** — full artists / tracks / albums catalogs with podium, sortable by hours or streams, respects the selected year
- **Explorer** — searchable, sortable, paginated tables over **all** tracks, artists and albums (lazy-loaded full catalogs)
- **Habits & devices** — skip rate, shuffle/offline/incognito shares, sessions, streak stats, platforms, listening locations (optional), how tracks end
- **Year in review** — Wrapped-style yearly recap cards + top 5 tracks/artists
- **Try your data** — live browser import: visitors can load their own Spotify export directly on the static site, processed 100% in-browser
- **Real artwork on demand** — album covers and artist photos are resolved lazily when displayed (public Spotify oEmbed for real exports, cached locally), with procedural gradient fallback
- **Realistic demo** — the committed mock dataset simulates a listening history over **real music metadata** (97 real artists, 572 albums, 1,715 tracks with real album covers and artist photos from Deezer's public API); the play counts and stats themselves are simulated
- **Global year filter** and **EN / FR language switch** (persisted in `localStorage`)

## Screenshots

Captured from the simulated mock dataset with real album artwork:

| Overview | Timeline |
| --- | --- |
| ![Overview — listening totals, KPIs and activity chart](docs/screenshots/overview.jpg) | ![Timeline — monthly activity, heatmap and listening clock](docs/screenshots/timeline.jpg) |
| **Top charts** | **Year in review** |
| ![Top charts — ranked tracks and podium](docs/screenshots/charts.jpg) | ![Year in review — yearly recap cards](docs/screenshots/wrapped.jpg) |

## Get started

Requirements: **Node 22+**, **Git**.

### 1. Clone and install

```bash
git clone https://github.com/nathan-hoche/streamstats.git
cd streamstats
npm install
```

### 2. Add your Spotify export

Request your data from Spotify at **Account → Privacy → Extended streaming history** (Spotify emails you when the export is ready), then unzip it into the `data/` folder at the root of the repo:

```text
streamstats/
└── data/                                   # gitignored
    └── my_spotify_data/
        └── Spotify Extended Streaming History/
            ├── Streaming_History_Audio_2024.json
            └── ...
```

The folder structure is flexible: put either the `Spotify Extended Streaming History` folder directly in `data/`, or the whole exported folder (like `my_spotify_data/`) inside `data/`. Nested folders and symlinks are detected automatically. Only the `Streaming_History_Audio_*.json` files (and optional video history) are read — the large `Spotify Technical Log Information` folder is ignored.

### 3. Build the stats and run the site

```bash
npm run build:data   # auto-detects Streaming_History_*.json under ./data/
npm run dev
```

Open the URL printed by Vite (usually **http://localhost:5173**). The dashboard now shows your real stats and the sidebar displays **“Sanitized export”**.

`build:data` exports the **complete catalogs** (all 15k+ tracks, 4k+ artists, 10k+ albums for a real export) alongside small highlight lists for the overview. Catalogs are only downloaded lazily when you open Top charts or Explorer, so the home page stays fast.

Covers and artist photos are **not downloaded upfront**. When a cover is displayed, the browser resolves it on demand from Spotify's public oEmbed endpoint (no API key needed) and caches the URL in `localStorage`; the remaining covers keep the procedural gradient fallback. `build:data` only re-attaches any artwork already present in `data/image-cache.json` (offline, instant). If you want to prefill top artist photos in the cache, you can optionally run `npm run enrich:images` later — it is never required, and covers still load live in the browser.

How it stays private and clean:
- Your raw export in `data/` and the sanitized aggregates in `data/generated/` are **gitignored**.
- `public/data/` (the committed simulated demo dataset) is **never modified**; its simulated listening history and artwork URLs remain untouched.
- A Vite plugin automatically serves `data/generated/*.json` over the mock files in dev and local builds. Delete `data/generated/` to go back to the mock data.
- Route-level code splitting loads secondary pages on demand, and Recharts is lazy-loaded on the Overview page with a matching skeleton, keeping the initial entry bundle small.
- On-demand artwork requests only send the Spotify track/album URI of the cover being displayed to `open.spotify.com/oembed`; no account data or credentials are sent. Real images load from Spotify's image CDN; without network or image URLs the UI falls back to generated covers.

### Try it live in the browser (no install)

The deployed site (and local dev server) includes a **“Try your data”** page. It accepts a Spotify export folder or `Streaming_History_Audio_*.json` files, parses them with the exact same aggregation logic in your browser, and gives you the full dashboard with complete catalogs. Nothing is uploaded and nothing persists after refresh — ideal for visitors trying their own data on the public GitHub Pages site.

**Useful options:**

```bash
# Your export is somewhere else on disk (no need to copy it into data/)
npm run build:data -- "$HOME/Downloads/my_spotify_data/Spotify Extended Streaming History" --name "Me"

# Include country statistics (excluded by default for privacy)
npm run build:data -- --include-countries

# Skip attaching cached artwork metadata (covers still load lazily in the browser)
npm run build:data -- --no-images

# Optional: prefill artist photos / covers for top highlights into the local cache
npm run enrich:images

# Production build + preview (uses data/generated/ when present)
npm run build
npm run preview
```

**No export yet?** Just run `npm install && npm run dev` to explore the simulated demo dataset committed in `public/data/` (real music metadata with simulated plays).

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start Vite dev server |
| `npm test` | Run unit tests with the Node test runner |
| `npm run test:e2e` | Build the site and run the Playwright browser smoke tests (mock dataset + synthetic import fixture) |
| `npm run build` | Validate data, type-check, build static site, create `dist/404.html` for GitHub Pages routing |
| `npm run preview` | Preview production build |
| `npm run generate:mock` | Regenerate the deterministic mock dataset in `public/data/` using the committed real-music metadata snapshot (offline) |
| `npm run fetch:mock-catalog` | Optional: refresh `scripts/mock-catalog.json` from Deezer's public API (real artist/album/track metadata + artwork URLs) |
| `npm run build:data` | Auto-detect a Spotify export inside `data/` (or pass `-- "<folder>"`), sanitize + deduplicate, write full catalogs + highlights to `data/generated/`, and attach any cached images offline |
| `npm run enrich:images` | Optional: prefetch Spotify album covers / artist photos for the top highlight lists into `data/image-cache.json` (no API key; not needed for lazy browser covers) |
| `npm run validate:data` | Schema + privacy guard for `public/data/*.json` and, when present, `data/generated/*.json` (runs in CI) |

## Privacy & public GitHub Pages

The public repository only ever contains **aggregated, sanitized JSON** in `public/data/`:

- The committed dataset is **mock data**: a simulated listening history (fictional plays, dates, platforms, countries) built from a snapshot of real public music metadata (`scripts/mock-catalog.json`: artist/album/track names, durations and artwork URLs). No personal Spotify data is included.
- Raw Spotify exports are **gitignored** under `/data/` (plus `my_spotify_data/`, `Streaming_History_*.json`, `Spotify Extended Streaming History/`, `Spotify Technical Log Information/`).
- Locally built real aggregates go to `data/generated/`, which is also gitignored. The committed `public/data/` is never modified by `build:data`.
- `scripts/validate-data.mjs` fails if forbidden raw fields (`ip_addr`, `conn_country`, episode/audiobook metadata, emails, tokens…) appear in `public/data/` or `data/generated/`.
- `scripts/build-data.mjs` never copies raw files into the repo. It reads your export locally, deduplicates overlapping export windows, strips IP addresses, normalizes platforms, and excludes countries by default (`--include-countries` opts in).
- The downloaded **Spotify Technical Log Information** is intentionally not used (286 MB of telemetry with high privacy risk and little statistical value).
- Public pages display a "Mock data" badge when `summary.source === "mock"`, "Sanitized export" for local builds, and "Browser session" for data imported live in the browser.
- The **Try your data** page uses `FileReader`/`File.text()` and the shared aggregator in `src/lib/aggregate.mjs` entirely client-side — raw files never touch a server and are not stored after refresh.
- In dev and local builds, `data/generated/` automatically overrides the committed mock files via the Vite plugin — so accidental commits of real data are far less likely. `git status` stays clean after using your own export.

The dashboard automatically switches to the sanitized data (`summary.source === "spotify-export"`).
The GitHub Pages workflow always builds from the committed mock `public/data/` unless you
intentionally publish real aggregates. To deploy your real data on your own Pages site, either run
`npm run build` locally with `data/generated/` present and publish `dist/`, or consciously commit
sanitized aggregates into `public/data/` (you can regenerate the mock later with `npm run generate:mock`).

Fields normalized by the pipeline: timestamp, play duration, track/artist/album names, Spotify track
URI (for links), normalized platform category, skip/shuffle/offline flags, and end/start reason.
Duplicate events across boundary windows are removed on `(ts, uri, ms_played, platform)`.

## Project structure

```
public/data/                 Committed simulated demo aggregates, incl. full mock catalogs
data/                        Gitignored: drop your raw Spotify export here
  generated/                 Gitignored: sanitized aggregates + full catalogs built from your export
scripts/
  mock-catalog.json          Committed snapshot of real music metadata + artwork URLs
  fetch-mock-catalog.mjs     Optional Deezer public API catalog fetcher
  generate-mock-data.mjs     Deterministic simulated listening-history generator
  build-data.mjs             Sanitizing pipeline for real Spotify exports (uses src/lib/aggregate.mjs)
  enrich-images.mjs          Optional cached cover/artist-photo prefetch for top highlights
  lib/enrich-images.mjs      Shared cache-based image attachment
  validate-data.mjs          Schema + privacy guard
  postbuild.mjs              Copies index.html → 404.html, ensures .nojekyll
src/
  components/                AppShell, Cover (lazy artwork), charts, shared UI primitives (shadcn-style)
  context/                   Data loader, lazy catalog loader, browser import, global year filter
  i18n/                      EN/FR dictionaries + provider
  lib/
    aggregate.mjs            Shared aggregation logic (Node scripts + in-browser import + mock)
    browserImport.ts         Parse selected Spotify export files in the browser
    spotifyImages.ts         Lazy oEmbed cover resolver + localStorage cache/rate-limit queue
    ...                      Types, formatting, stats helpers
  pages/                     Overview, Timeline, TopCharts, Explorer, Habits, Wrapped, Import
```

## Data schema (generated files)

- `summary.json` — totals, profile, per-year summaries (top artist/track/album, peak day, counts)
- `timeline.json` — daily, monthly, hourly and weekday aggregates
- `artists.json`, `tracks.json`, `albums.json` — small highlight lists for fast initial load (top entities with per-year `[msPlayed, plays]` maps, optional representative track `uri`, optional cached Spotify `image` URL)
- `catalog-artists.json`, `catalog-tracks.json`, `catalog-albums.json` — complete catalogs of every track/artist/album ever played (lazy-loaded by Top charts and Explorer; generated for both mock and real data)
- `habits.json` — platforms, countries (optional), reasons, shuffle/offline/incognito, sessions, streaks

All timestamps from Spotify are UTC; the listening clock uses UTC hours.

## Customizing

- **Translations**: edit `src/i18n/translations.ts` (typed keys ensure EN/FR parity).
- **Theme**: tweak the CSS variables in `src/index.css` (`@theme` block).
- **Mock data**: edit the catalog/simulation in `scripts/generate-mock-data.mjs`, then run `npm run generate:mock`.

## Contributing

Contributions are welcome! Please read:

- [CONTRIBUTING.md](./CONTRIBUTING.md) — local setup, scripts, PR checklist and data/artwork rules
- [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md) — our community standards
- [SECURITY.md](./SECURITY.md) — how to report vulnerabilities privately

CI runs `npm test`, `npm run validate:data`, `npm run build` and the Playwright browser smoke tests on every pull request. Please never include raw Spotify exports, personal listening data, IP addresses, tokens or rehosted artwork in issues, PRs or commits — use the mock dataset or synthetic examples.

## Credits & attributions

This is a free, unofficial **fan project**. It is not affiliated with, endorsed by, or sponsored by Spotify or Deezer.

- **Demo dataset**: `scripts/mock-catalog.json` is a snapshot of real, publicly available music metadata — artist, album and track names, durations, and artwork URLs — fetched from the **Deezer public API** (`scripts/fetch-mock-catalog.mjs`). The listening history, play counts, dates and stats are **simulated** for demonstration and tests.
- **Artwork**: album covers and artist photos are copyrighted by their respective artists, labels and rights holders. The demo site loads them from Deezer's image CDN; real-export data resolves them on demand through **Spotify's public oEmbed endpoint** and loads them from Spotify's CDN. Artwork is not bundled as dataset files in this repository; the screenshots under `docs/screenshots/` are illustrative UI captures of the demo.
- **Spotify**: real-export stats use your own downloaded Spotify extended streaming history; links open on `open.spotify.com`. No Spotify logos are used and no Spotify account credentials are required.
- **Trademarks**: Spotify is a trademark of Spotify AB. Deezer is a trademark of Deezer. These names are used only to identify the services whose data/artwork is displayed; no affiliation, sponsorship or endorsement is implied.
- **Open-source software**: built with [Vite](https://vite.dev), [React](https://react.dev), [Tailwind CSS](https://tailwindcss.com), [Radix UI](https://www.radix-ui.com) primitives (shadcn-style components), [Recharts](https://recharts.org), [lucide-react](https://lucide.dev), and the [Inter](https://rsms.me/inter/) typeface (SIL Open Font License).
- If you fork or deploy this project, please keep the unofficial-fan-project disclaimer and these credits visible on the website and README. For commercial use, review Spotify's and Deezer's current terms and design guidelines, or replace third-party artwork with your own.

## License

The **source code** in this repository is released under the [MIT License](./LICENSE) — Copyright (c) 2026 Nathan Hoche.

The MIT license covers the code only. Third-party API services, trademarks, artist/album names, cover art, artist photos and other external content remain the property of their respective owners and are subject to Spotify's / Deezer's terms. The mock catalog's artwork URLs are links to third-party CDN assets, not bundled files.

## Public release checklist

The repo is ready to be switched to public:

1. Confirm the working tree only contains mock data and code — raw exports live in the gitignored `data/` folder, and `public/data/` contains only the simulated demo dataset. Run:
   ```bash
   npm run validate:data
   npm run build
   git status
   ```
2. On GitHub open **Settings → General → Danger Zone → Change repository visibility → Make public**.
3. In **Settings → Pages**, set **Source** to **GitHub Actions**. The workflow in `.github/workflows/deploy.yml` runs on every push to `main`: it installs dependencies, validates the data, computes the base path automatically, builds the site with the committed mock dataset, and publishes `dist/` to GitHub Pages.
4. The site will be available at `https://<username>.github.io/<repo-name>/`. `dist/404.html` mirrors `index.html` so deep links work, and `public/.nojekyll` prevents Jekyll from stripping assets. Set `VITE_REPO_URL` to override the GitHub icon link if needed.
5. In **Settings → General → Social preview**, upload `docs/social-preview.png` (1280×640) for link previews.
6. Keep the footer credits/disclaimer visible and link back to the LICENSE and README when sharing the project.
