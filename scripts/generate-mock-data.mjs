#!/usr/bin/env node
/**
 * Generates a deterministic, fictional listening history using real music
 * metadata from scripts/mock-catalog.json (real artists, albums, tracks,
 * durations, album covers and artist photos fetched from Deezer's public API).
 *
 * The listening events themselves are completely simulated — no real person's
 * streaming history is involved.
 *
 * Usage: node scripts/generate-mock-data.mjs
 */
import { readFileSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { aggregateEvents } from '../src/lib/aggregate.mjs'

const OUT_DIR = path.resolve('public/data')
const SEED = 20261216
const CATALOG = JSON.parse(
  readFileSync(new URL('./mock-catalog.json', import.meta.url), 'utf8'),
)

function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rng = mulberry32(SEED)
const rand = () => rng()
const randInt = (min, max) => Math.floor(rand() * (max - min + 1)) + min

function weightedPick(items, weightOf) {
  let total = 0
  const weights = items.map((it) => {
    const w = Math.max(0, weightOf(it))
    total += w
    return w
  })
  let r = rand() * total
  for (let i = 0; i < items.length; i++) {
    r -= weights[i]
    if (r <= 0) return items[i]
  }
  return items[items.length - 1]
}

function noise(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967295
}

// Build simulation artists from the real-music metadata snapshot.
const artists = CATALOG.artists
  .map((artist) => {
    const baseWeight = Math.pow(Math.max(Number(artist.fans) || 1000, 1000), 0.22)
    const trend = 0.35 + rand() * 1.0
    const peakYear = randInt(2020, 2026)
    const albums = artist.albums
      .map((album) => {
        const tracks = album.tracks.map((tr) => ({
          title: tr.title,
          durationMs: tr.durationMs,
          weight: 0.35 + Math.pow(Math.max(tr.rank, 1) / 1_000_000, 0.5) * 1.8,
        }))
        const avgWeight =
          tracks.length > 0 ? tracks.reduce((acc, t) => acc + t.weight, 0) / tracks.length : 0.5
        return {
          title: album.title,
          image: album.image ?? null,
          weight: 0.5 + avgWeight,
          tracks,
        }
      })
      .filter((album) => album.tracks.length > 0)
    return {
      name: artist.name,
      image: artist.image ?? null,
      baseWeight,
      trend,
      peakYear,
      albums,
    }
  })
  .filter((artist) => artist.albums.length > 0)

const artistImageByKey = new Map(artists.map((a) => [a.name.toLowerCase(), a.image]))
const albumImageByKey = new Map()
const trackImageByKey = new Map()
for (const artist of artists) {
  for (const album of artist.albums) {
    albumImageByKey.set(`${album.title.toLowerCase()}||${artist.name.toLowerCase()}`, album.image)
    for (const track of album.tracks) {
      trackImageByKey.set(`${track.title.toLowerCase()}||${artist.name.toLowerCase()}`, album.image)
    }
  }
}

function artistWeightForYear(artist, year) {
  const distance = Math.abs(year - artist.peakYear)
  const yearShape = Math.exp(-distance * 0.5) * 0.8 + 0.2
  const yearly = 0.45 + 1.1 * noise(`${artist.name}|${year}`)
  return artist.baseWeight * yearShape * yearly * (0.7 + artist.trend * 0.5)
}

const YEAR_FACTOR = {
  2020: 0.72,
  2021: 0.88,
  2022: 0.94,
  2023: 1.12,
  2024: 1.02,
  2025: 1.24,
  2026: 1.28,
}

const PLATFORMS_BY_YEAR = {
  2020: { Web: 30, Android: 42, Desktop: 24, iOS: 4 },
  2021: { Web: 22, Android: 48, Desktop: 22, iOS: 8 },
  2022: { Android: 44, Desktop: 26, Web: 14, iOS: 14, 'Smart speaker': 2 },
  2023: { Android: 34, Desktop: 30, iOS: 20, Web: 10, 'Smart speaker': 4, Car: 2 },
  2024: { Android: 26, Desktop: 32, iOS: 26, Web: 7, 'Smart speaker': 6, Car: 3 },
  2025: { Android: 22, Desktop: 30, iOS: 30, Web: 5, 'Smart speaker': 8, Car: 4, 'TV & console': 1 },
  2026: { Android: 20, Desktop: 28, iOS: 32, Web: 4, 'Smart speaker': 9, Car: 5, 'TV & console': 2 },
}

const COUNTRIES = { FR: 79, DE: 8, GB: 6, SE: 4, US: 1.5, BE: 1, CH: 0.5 }

const HOUR_WEIGHTS = [
  1, 0.5, 0.2, 0.1, 0.1, 0.2, 0.6, 1.6, 3.2, 2.4, 2.0, 2.4,
  2.8, 2.2, 1.8, 2.0, 2.4, 3.2, 4.6, 5.2, 5.6, 4.8, 3.2, 1.6,
]
const WEEKDAY_WEIGHTS = [1.0, 1.06, 1.02, 1.04, 1.12, 1.18, 0.95] // Mon..Sun
const MONTH_WEIGHTS = [1.0, 1.02, 1.05, 1.0, 0.98, 1.02, 0.9, 0.82, 0.96, 1.04, 1.08, 1.15]

const events = []
const LAST_DATE = '2026-12-13'

for (let year = 2020; year <= 2026; year++) {
  const yearArtists = artists.filter((a) => artistWeightForYear(a, year) > 0)
  const platformEntries = Object.entries(PLATFORMS_BY_YEAR[year]).map(([name, weight]) => ({ name, weight }))
  const countryEntries = Object.entries(COUNTRIES).map(([code, weight]) => ({ code, weight }))

  for (let month = 1; month <= 12; month++) {
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
    for (let day = 1; day <= daysInMonth; day++) {
      const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      if (date > LAST_DATE) continue
      const dateObj = new Date(`${date}T00:00:00Z`)
      const weekday = (dateObj.getUTCDay() + 6) % 7
      const seasonal = MONTH_WEIGHTS[month - 1] * WEEKDAY_WEIGHTS[weekday]
      const activeProb = Math.min(0.92, 0.66 * (YEAR_FACTOR[year] > 1.1 ? 1.08 : 1) * seasonal)
      if (rand() > activeProb) continue

      const basePlays = Math.round((20 + Math.pow(rand(), 1.6) * 55) * YEAR_FACTOR[year] * seasonal)
      const playsToday = Math.max(3, basePlays)
      const hasSecondSession = rand() < 0.42
      const sessions = hasSecondSession ? 2 : 1
      const sessionHours = []
      for (let s = 0; s < sessions; s++) {
        sessionHours.push(
          weightedPick(
            HOUR_WEIGHTS.map((w, h) => ({ h, w })),
            (x) => x.w,
          ).h,
        )
      }
      let cursorMinute = sessionHours[0] * 60 + randInt(0, 45)
      let playsDone = 0

      for (let s = 0; s < sessions; s++) {
        const sessionPlays =
          s === sessions - 1 ? playsToday - playsDone : Math.max(1, Math.round(playsToday * (0.35 + rand() * 0.35)))
        if (s > 0) cursorMinute = sessionHours[s] * 60 + randInt(0, 45)
        for (let p = 0; p < sessionPlays && playsDone < playsToday; p++) {
          playsDone += 1
          const artist = weightedPick(yearArtists, (a) => artistWeightForYear(a, year))
          const album = weightedPick(
            artist.albums,
            (al) => al.weight * (0.4 + 1.4 * noise(`${artist.name}|${al.title}|${year}`)),
          )
          const track = weightedPick(
            album.tracks,
            (tr) => tr.weight * (0.35 + 1.5 * noise(`${artist.name}|${album.title}|${tr.title}|${year}`)),
          )
          const skipped = rand() < 0.21
          let msPlayed
          let reasonStart = 'trackdone'
          let reasonEnd = 'trackdone'
          if (skipped) {
            msPlayed = randInt(4, 42) * 1000
            reasonEnd = rand() < 0.78 ? 'fwdbtn' : 'backbtn'
            reasonStart = rand() < 0.35 ? 'fwdbtn' : 'trackdone'
          } else {
            const earlyStop = rand() < 0.11
            msPlayed = earlyStop ? Math.round(track.durationMs * (0.55 + rand() * 0.35)) : track.durationMs
            if (earlyStop) reasonEnd = 'endplay'
            if (rand() < 0.18) reasonStart = 'clickrow'
          }
          const hour = Math.floor(cursorMinute / 60) % 24
          const minute = cursorMinute % 60
          const second = randInt(0, 59)
          const ts = `${date}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}Z`

          events.push({
            ts,
            msPlayed,
            trackName: track.title,
            artistName: artist.name,
            albumName: album.title,
            uri: null,
            platform: weightedPick(platformEntries, (x) => x.weight).name,
            country: weightedPick(countryEntries, (x) => x.weight).code,
            skipped,
            shuffle: rand() < 0.37,
            offline: rand() < 0.045,
            incognito: rand() < 0.0025,
            reasonStart,
            reasonEnd,
          })

          const gap = skipped ? randInt(1, 4) : randInt(0, 3)
          cursorMinute += Math.ceil(msPlayed / 60000) + gap
        }
      }
    }
  }
}

const result = aggregateEvents(events, {
  source: 'mock',
  profileName: 'Demo Listener',
  includeCountries: true,
  generatedAt: '2026-12-16T00:00:00.000Z',
})

// Attach real album covers / artist photos from the metadata snapshot.
function attachImages(trackList, artistList, albumList) {
  for (const track of trackList) {
    const img = trackImageByKey.get(`${track.title.toLowerCase()}||${track.artist.toLowerCase()}`)
    if (img) track.image = img
  }
  for (const artist of artistList) {
    const img = artistImageByKey.get(artist.name.toLowerCase())
    if (img) artist.image = img
  }
  for (const album of albumList) {
    const img = albumImageByKey.get(`${album.title.toLowerCase()}||${album.artist.toLowerCase()}`)
    if (img) album.image = img
  }
}
attachImages(result.tracks, result.artists, result.albums)
attachImages(result.catalogs.tracks, result.catalogs.artists, result.catalogs.albums)

await mkdir(OUT_DIR, { recursive: true })
const files = {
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

for (const [name, data] of Object.entries(files)) {
  await writeFile(path.join(OUT_DIR, name), JSON.stringify(data))
}

const hours = (result.summary.totals.msPlayed / 3_600_000).toFixed(0)
console.log(
  `Mock data generated: ${events.length} plays, ~${hours}h, ` +
    `${result.summary.totals.artists} artists, ${result.summary.totals.tracks} tracks, ` +
    `${result.summary.totals.albums} albums, ${result.timeline.daily.length} active days`,
)
for (const [name, data] of Object.entries(files)) {
  console.log(`  public/data/${name} — ${(JSON.stringify(data).length / 1024).toFixed(1)} KB`)
}
