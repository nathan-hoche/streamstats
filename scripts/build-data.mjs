#!/usr/bin/env node
/**
 * Builds the static dashboard data from a real Spotify export folder.
 *
 * Usage:
 *   node scripts/build-data.mjs "/path/to/my_spotify_data/Spotify Extended Streaming History" \
 *     --include-countries --name "Your Name"
 *
 * Raw files are read locally and never copied to the repository. Only the
 * sanitized aggregates in public/data/ are written.
 */
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { aggregateEvents } from './lib/aggregate.mjs'

const args = process.argv.slice(2)
const inputDir = args.find((a) => !a.startsWith('--'))
const includeCountries = args.includes('--include-countries')
const nameIdx = args.indexOf('--name')
const profileName = nameIdx >= 0 ? args[nameIdx + 1] : 'Spotify Listener'

if (!inputDir) {
  console.error(
    'Usage: node scripts/build-data.mjs "<export folder>" [--include-countries] [--name "Name"]',
  )
  process.exit(1)
}

const files = (await readdir(inputDir)).filter((f) => /^Streaming_History_(Audio|Video).*\.json$/i.test(f)).sort()
if (files.length === 0) {
  console.error(`No Streaming_History_*.json files found in: ${inputDir}`)
  process.exit(1)
}

const rawEvents = []
const seen = new Set()
let duplicates = 0
let skippedFiles = 0

for (const file of files) {
  let rows
  try {
    rows = JSON.parse(await readFile(path.join(inputDir, file), 'utf8'))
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

const result = aggregateEvents(rawEvents, {
  source: 'spotify-export',
  profileName,
  includeCountries,
})

const OUT_DIR = path.resolve('public/data')
await mkdir(OUT_DIR, { recursive: true })
const outputs = {
  'summary.json': result.summary,
  'timeline.json': result.timeline,
  'artists.json': { all: result.artists },
  'tracks.json': { all: result.tracks },
  'albums.json': { all: result.albums },
  'habits.json': result.habits,
}
for (const [name, data] of Object.entries(outputs)) {
  await writeFile(path.join(OUT_DIR, name), JSON.stringify(data))
}

const hours = (result.summary.totals.msPlayed / 3_600_000).toFixed(1)
console.log(`Built sanitized data from ${files.length - skippedFiles} files:`)
console.log(`  ${rawEvents.length} events (${duplicates} duplicates removed), ~${hours}h listened`)
console.log(`  Countries ${includeCountries ? 'included' : 'excluded (use --include-countries to include)'}`)
console.log(`  Wrote public/data/{summary,timeline,artists,tracks,albums,habits}.json`)
