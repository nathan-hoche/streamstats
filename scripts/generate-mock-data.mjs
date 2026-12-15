#!/usr/bin/env node
/**
 * Generates a deterministic, fictional listening history and aggregates it
 * into public/data/*.json. No real person's data is involved.
 *
 * Usage: node scripts/generate-mock-data.mjs
 */
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { aggregateEvents } from '../src/lib/aggregate.mjs'

const OUT_DIR = path.resolve('public/data')
const SEED = 20261215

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
const pick = (arr) => arr[Math.floor(rand() * arr.length)]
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

const ARTIST_NAMES = [
  'Nova Waves', 'Lunar Arcade', 'Mila Sol', 'The Velvet Static', 'Kaito Drift', 'Sable & Co',
  'Neon Orchard', 'Iris Bloom', 'Casa Lumen', 'Marcel & The Tides', 'Peach Static', 'Onyx Youth',
  'Léa Verne', 'Static Bloom', 'Golden Hour Club', 'Wren', 'Low Tide Radio', 'Atlas June',
  'Sienna Vale', 'Echo Park', 'Violet Cinema', 'Harbor Lights', 'The Paper Moons', 'Cosmo Daze',
  'Nuit Blanche', 'Amber Run', 'Salty Hearts', 'Juniper Fox', 'Blue Motel', 'Lévitation',
  'Sunset Cartel', 'Mirage Club', 'Polaroid Summer', 'Tessellate', 'Halcyon Days', 'Ocean Child',
  'Palm Static', 'Velours', 'Electric Fern', "Kepler's Dream", 'Mellow Drama', 'Silver Kite',
  'Sora', 'Matin Calme', 'The Night Owls', 'Cactus Club', 'Lune Rouge', 'Daydreamer',
]

const ALBUM_NAMES = [
  'Midnight Cinema', 'Golden Static', 'Soft Focus', 'After Hours', 'Paper Sun', 'Neon Tides',
  'Blue Hour', 'Slow Motion', 'Velvet Skies', 'Echoes', 'Parallel Lines', 'Late Summer',
  'Low Light', 'Mirage', 'Saudade', 'Open Roads', 'Silver Lining', 'Night Swim', 'Daybreak',
  'Fever Dream', 'Lucid', 'Horizon', 'Sundial', 'Polaroid', 'Other Side', 'Warm Static',
  'Little Revolutions', 'Electric Bloom', 'Coastline', 'Quiet Hours',
]

const TITLE_A = [
  'Slow', 'Burning', 'Midnight', 'Neon', 'Paper', 'Golden', 'Silent', 'Velvet', 'Dancing',
  'Lost', 'Wild', 'Afterglow', 'Oceans', 'Runaway', 'Daydream', 'Echo', 'Fading', 'Electric',
  'Summer', 'Rain', 'Honey', 'Hollow', 'Crystal', 'Fever', 'Northern', 'Lazy', 'Floating',
  'Stolen', 'Bright', 'Hazy', 'Modern', 'Fading', 'City', 'Salt', 'Glass', 'Pastel',
]
const TITLE_B = [
  'Hearts', 'Lights', 'Dreams', 'Nights', 'Waves', 'Streets', 'Fire', 'Skies', 'Hours',
  'Signals', 'Motion', 'Memory', 'Weather', 'Gardens', 'Static', 'Cinema', 'Tides', 'Ghosts',
  'Rivers', 'Rooms', 'Summer', 'Wires', 'Horizons', 'Mirage', 'Eyes', 'Bones', 'Radio',
  'Silhouette', 'Skyline', 'Letters',
]

function noise(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967295
}

const FIRST_NAMES = [
  'Mika', 'Juno', 'Lior', 'Noé', 'Sami', 'Tessa', 'Elio', 'Nora', 'Romy', 'Yael', 'Cleo', 'Milo',
  'Inès', 'Luca', 'Zoé', 'Aris', 'Nell', 'Ivo', 'Maya', 'Sacha', 'Lou', 'Nino', 'Alba', 'Cyan',
  'Théo', 'Ida', 'Rémi', 'June', 'Soline', 'Marceau', 'Naïa', 'Eliott',
]
const LAST_NAMES = [
  'Vale', 'Mira', 'Solace', 'Harbor', 'Rivers', 'Bloom', 'Lake', 'Fable', 'North', 'Moss', 'Skye',
  'Haze', 'Lane', 'Dune', 'Vega', 'Kite', 'Noir', 'Solis',
]
const extraNames = []
for (let i = 0; i < 72; i++) {
  const first = FIRST_NAMES[i % FIRST_NAMES.length]
  const last =
    LAST_NAMES[(i * 7 + Math.floor(i / FIRST_NAMES.length) * 3) % LAST_NAMES.length]
  const name = `${first} ${last}`
  if (!ARTIST_NAMES.includes(name) && !extraNames.includes(name)) extraNames.push(name)
}
const ALL_ARTIST_NAMES = [...ARTIST_NAMES, ...extraNames]

// Build a fictional catalog with heavy-tail artist popularity.
const artists = ALL_ARTIST_NAMES.map((name, index) => {
  const rank = index + 1
  const baseWeight = 1 / Math.pow(rank, 0.55)
  const trend = 0.35 + rand() * 1.0
  const peakYear = randInt(2020, 2026)
  const albums = []
  const albumCount = randInt(3, 5)
  const usedAlbumNames = new Set()
  for (let a = 0; a < albumCount; a++) {
    let albumTitle
    do {
      albumTitle = pick(ALBUM_NAMES)
    } while (usedAlbumNames.has(albumTitle))
    usedAlbumNames.add(albumTitle)
    const trackCount = randInt(5, 8)
    const tracks = []
    const usedTitles = new Set()
    for (let t = 0; t < trackCount; t++) {
      let title
      do {
        title = rand() < 0.6 ? `${pick(TITLE_A)} ${pick(TITLE_B)}` : `${pick(TITLE_B)} of ${pick(TITLE_A)}`
      } while (usedTitles.has(title))
      usedTitles.add(title)
      const durationMs = randInt(145, 285) * 1000
      tracks.push({
        title,
        durationMs,
        weight: 0.4 + rand() * 1.6 + (t === 0 ? 0.8 : 0),
      })
    }
    albums.push({ title: albumTitle, weight: 0.5 + rand() * 1.5, tracks })
  }
  return { name, baseWeight, trend, peakYear, albums }
})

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
  generatedAt: '2026-12-15T00:00:00.000Z',
})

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
    `${result.timeline.daily.length} active days`,
)
for (const [name, data] of Object.entries(files)) {
  console.log(`  public/data/${name} — ${(JSON.stringify(data).length / 1024).toFixed(1)} KB`)
}
