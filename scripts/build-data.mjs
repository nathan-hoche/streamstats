#!/usr/bin/env node
/**
 * Builds the static dashboard data from a real Spotify export folder.
 *
 * The easiest workflow:
 *   1. Unzip your Spotify export into the gitignored ./data/ folder
 *      (e.g. data/Spotify Extended Streaming History/Streaming_History_Audio_*.json).
 *   2. Run `npm run build:data`
 *
 * The script auto-detects the export folder under ./data/ and writes sanitized
 * aggregates to ./data/generated/ (also gitignored). The Vite dev/build pipeline
 * automatically prefers ./data/generated/ over the committed mock data in
 * ./public/data/, so raw exports never need to touch tracked files.
 *
 * By default it also enriches album covers and artist photos from Spotify's
 * public oEmbed endpoints (no API key needed, cached in data/image-cache.json).
 * Pass --no-images to skip that network step.
 *
 * You can also pass an explicit folder:
 *   node scripts/build-data.mjs "/path/to/Spotify Extended Streaming History" \
 *     [--include-countries] [--name "Your Name"] [--out data/generated] [--no-images]
 */
import { readFile, readdir, mkdir, writeFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { aggregateEvents } from '../src/lib/aggregate.mjs'
import { enrichImages } from './lib/enrich-images.mjs'

const args = process.argv.slice(2)
const inputArg = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--name' && args[args.indexOf(a) - 1] !== '--out')
const includeCountries = args.includes('--include-countries')
const noImages = args.includes('--no-images')
const nameIdx = args.indexOf('--name')
const profileName = nameIdx >= 0 ? args[nameIdx + 1] : 'Spotify Listener'
const outIdx = args.indexOf('--out')
const OUT_DIR = path.resolve(outIdx >= 0 ? args[outIdx + 1] : 'data/generated')

const EXPORT_FILE_RE = /^Streaming_History_(Audio|Video).*\.json$/i

async function listExportFiles(dir) {
  try {
    const entries = await readdir(dir, { withFileTypes: true })
    return entries
      .filter((entry) => entry.isFile() && EXPORT_FILE_RE.test(entry.name))
      .map((entry) => entry.name)
      .sort()
  } catch {
    return []
  }
}

async function isDirectory(target) {
  try {
    return (await stat(target)).isDirectory()
  } catch {
    return false
  }
}

/** Recursively find directories containing Streaming_History_*.json files. */
async function findExportDirs(dir, depth = 0) {
  const files = await listExportFiles(dir)
  if (files.length > 0) return [{ dir, files }]
  if (depth >= 5) return []

  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return []
  }

  const results = []
  for (const entry of entries) {
    const childPath = path.join(dir, entry.name)
    const isDir = entry.isDirectory() || (entry.isSymbolicLink() && (await isDirectory(childPath)))
    if (isDir) results.push(...(await findExportDirs(childPath, depth + 1)))
  }
  return results
}

function pickBestExportDir(dirs) {
  if (dirs.length === 0) return null
  return [...dirs].sort((a, b) => {
    const score = (entry) => {
      const hasAudio = entry.files.some((f) => /^Streaming_History_Audio/i.test(f)) ? 1000 : 0
      const nameBonus = /extended/i.test(entry.dir) ? 100 : 0
      return hasAudio + nameBonus + entry.files.length
    }
    return score(b) - score(a)
  })[0]
}

function usage() {
  console.error(
    [
      'No Spotify streaming history files found.',
      '',
      'Put your Spotify export inside the gitignored ./data/ folder, for example:',
      '  data/Spotify Extended Streaming History/Streaming_History_Audio_2024.json',
      '',
      'Or pass a folder explicitly:',
      '  npm run build:data -- "/path/to/Spotify Extended Streaming History" [--include-countries] [--name "Name"]',
    ].join('\n'),
  )
}

const searchRoot = inputArg ? path.resolve(inputArg) : path.resolve('data')

if (!(await isDirectory(searchRoot))) {
  if (!inputArg) {
    console.error(`Folder not found: ${searchRoot}`)
    console.error('Create it and unzip your Spotify export inside it, then run `npm run build:data` again.')
  } else {
    console.error(`Input folder not found: ${searchRoot}`)
  }
  process.exit(1)
}

const found = await findExportDirs(searchRoot)
const selected = pickBestExportDir(found)
if (!selected) {
  usage()
  process.exit(1)
}

const files = selected.files
console.log(`Reading export from: ${selected.dir}`)

const rawEvents = []
const seen = new Set()
let duplicates = 0
let skippedFiles = 0

for (const file of files) {
  let rows
  try {
    rows = JSON.parse(await readFile(path.join(selected.dir, file), 'utf8'))
  } catch (err) {
    console.error(`Skipping unreadable file ${file}: ${err.message}`)
    skippedFiles += 1
    continue
  }
  if (!Array.isArray(rows)) continue
  for (const row of rows) {
    // Boundary windows between exports can overlap — drop exact duplicates.
    const key = `${row.ts}|${row.spotify_track_uri ?? row.spotify_episode_uri ?? ''}|${row.ms_played}|${row.platform ?? ''}`
    if (seen.has(key)) {
      duplicates += 1
      continue
    }
    seen.add(key)

    if (row.master_metadata_track_name) {
      rawEvents.push({
        ts: row.ts,
        msPlayed: row.ms_played,
        trackName: row.master_metadata_track_name,
        artistName: row.master_metadata_album_artist_name,
        albumName: row.master_metadata_album_album_name,
        uri: row.spotify_track_uri,
        platform: row.platform,
        country: row.conn_country,
        skipped: row.skipped,
        shuffle: row.shuffle,
        offline: row.offline,
        incognito: row.incognito_mode,
        reasonStart: row.reason_start,
        reasonEnd: row.reason_end,
      })
    } else if (row.episode_name) {
      // Podcast events are counted as plays/time but not in music top lists.
      rawEvents.push({
        ts: row.ts,
        msPlayed: row.ms_played,
        trackName: null,
        artistName: null,
        albumName: null,
        uri: row.spotify_episode_uri,
        platform: row.platform,
        country: row.conn_country,
        skipped: row.skipped,
        shuffle: row.shuffle,
        offline: row.offline,
        incognito: row.incognito_mode,
        reasonStart: row.reason_start,
        reasonEnd: row.reason_end,
      })
    }
  }
}

if (rawEvents.length === 0) {
  console.error('No playable streaming events found in the export folder.')
  process.exit(1)
}

const result = aggregateEvents(rawEvents, {
  source: 'spotify-export',
  profileName,
  includeCountries,
})

await mkdir(OUT_DIR, { recursive: true })
const outputs = {
  'summary.json': result.summary,
  'timeline.json': result.timeline,
  'artists.json': { all: result.artists },
  'tracks.json': { all: result.tracks },
  'albums.json': { all: result.albums },
  'catalog-artists.json': { all: result.catalogs.artists },
  'catalog-tracks.json': { all: result.catalogs.tracks },
  'catalog-albums.json': { all: result.catalogs.albums },
  'habits.json': result.habits,
}
for (const [name, data] of Object.entries(outputs)) {
  await writeFile(path.join(OUT_DIR, name), JSON.stringify(data))
}

const hours = (result.summary.totals.msPlayed / 3_600_000).toFixed(1)
const relOut = path.relative(process.cwd(), OUT_DIR) || '.'
console.log(`Built sanitized data from ${files.length - skippedFiles} files:`)
console.log(`  ${rawEvents.length} events (${duplicates} duplicates removed), ~${hours}h listened`)
console.log(`  Countries ${includeCountries ? 'included' : 'excluded (use --include-countries to include)'}`)
console.log(`  Full catalog: ${result.catalogs.tracks.length} tracks, ${result.catalogs.artists.length} artists, ${result.catalogs.albums.length} albums`)
console.log(`  Wrote ${relOut}/{summary,timeline,artists,tracks,albums,catalog-*,habits}.json`)

if (noImages) {
  console.log('  Skipped attaching cached Spotify cover/artist images (--no-images); covers will load live in the browser.')
} else {
  try {
    // Attach any images already present in the local cache — never downloads anything here.
    // All other covers/artist images are resolved lazily in the browser when displayed.
    await enrichImages({ dataDir: OUT_DIR, cacheFile: path.resolve('data/image-cache.json'), offline: true })
  } catch (err) {
    console.warn(`  Could not attach cached images (${err.message}); covers will load live in the browser.`)
  }
}

console.log('  Run `npm run dev` (or `npm run build`) — local data overrides the mock dataset automatically.')
console.log('  Your raw export and data/generated/ are gitignored; the committed public/data/ stays mock.')
