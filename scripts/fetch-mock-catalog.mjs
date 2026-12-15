#!/usr/bin/env node
/**
 * One-time helper: fetch a curated snapshot of real music metadata from the
 * public Deezer API into scripts/mock-catalog.json. The mock history generator
 * reads that committed snapshot, so regenerating mock data needs no network.
 *
 * Usage: node scripts/fetch-mock-catalog.mjs
 */
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const OUT_FILE = path.resolve('scripts/mock-catalog.json')
const MAX_TRACKS_PER_ARTIST = 30
const MAX_ALBUMS_PER_ARTIST = 6
const MAX_TRACKS_PER_ALBUM = 6

const ARTISTS = [
  'Daft Punk', 'The Weeknd', 'Taylor Swift', 'Drake', 'Billie Eilish', 'Bad Bunny',
  'Kendrick Lamar', 'Beyoncé', 'Rihanna', 'Coldplay', 'Arctic Monkeys', 'Tame Impala',
  'Radiohead', 'Pink Floyd', 'Queen', 'Michael Jackson', 'Madonna', 'David Bowie',
  'Prince', 'Fleetwood Mac', 'ABBA', 'Dua Lipa', 'Harry Styles', 'Olivia Rodrigo',
  'Sabrina Carpenter', 'SZA', 'Frank Ocean', 'Tyler, the Creator', 'Travis Scott',
  'Kanye West', 'JAY-Z', 'Eminem', 'Dr. Dre', 'Snoop Dogg', 'Nicki Minaj', 'Doja Cat',
  'Ariana Grande', 'Bruno Mars', 'Ed Sheeran', 'Adele', 'Sam Smith', 'Lana Del Rey',
  'Lorde', 'Hozier', 'Imagine Dragons', 'Maroon 5', 'Linkin Park', 'Green Day',
  'Nirvana', 'Metallica', 'Red Hot Chili Peppers', 'Muse', 'Gorillaz', 'Depeche Mode',
  'The Cure', 'Stromae', 'Angèle', 'Aya Nakamura', 'Justice', 'Air', 'Phoenix', 'M83',
  'Orelsan', 'Lomepal', 'Ninho', 'PNL', 'Damso', 'Rosalía', 'Karol G', 'Shakira',
  'J Balvin', 'Rauw Alejandro', 'BTS', 'BLACKPINK', 'NewJeans', 'Burna Boy', 'Wizkid',
  'Tems', 'Rema', 'The Strokes', 'Vampire Weekend', 'Phoebe Bridgers', 'Clairo',
  'Mitski', 'FKA twigs', 'James Blake', 'Bon Iver', 'Fred again..', 'Flume',
  'Disclosure', 'KAYTRANADA', 'Solange', 'Daniel Caesar', 'Steve Lacy', 'Mac Miller',
  'J. Cole', 'Post Malone', 'SZA', 'Rosalía',
]

const UNIQUE_ARTISTS = [...new Set(ARTISTS)]
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function normalize(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

async function fetchJson(url) {
  let lastError = null
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(12_000),
        headers: { accept: 'application/json' },
      })
      if (res.ok) {
        const json = await res.json()
        if (json?.error) {
          const message = json.error.message || `API error ${json.error.code}`
          if (/quota|limit|too many/i.test(message)) {
            lastError = new Error(message)
            await sleep(2200 * (attempt + 1))
            continue
          }
          throw new Error(message)
        }
        return json
      }
      lastError = new Error(`HTTP ${res.status} for ${url}`)
    } catch (err) {
      lastError = err
    }
    await sleep(900 * (attempt + 1))
  }
  throw lastError ?? new Error(`Failed to fetch ${url}`)
}

async function mapLimit(items, limit, worker) {
  const results = new Array(items.length)
  let nextIndex = 0
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const index = nextIndex++
      if (index >= items.length) return
      try {
        results[index] = await worker(items[index], index)
      } catch (err) {
        console.error(`  ! ${items[index]}: ${err.message}`)
        results[index] = null
      }
      await sleep(350)
    }
  })
  await Promise.all(workers)
  return results
}

async function fetchArtist(name) {
  const search = await fetchJson(
    `https://api.deezer.com/search/artist?q=${encodeURIComponent(name)}&limit=5`,
  )
  const candidates = (search?.data ?? []).filter((a) => a && a.id)
  if (candidates.length === 0) throw new Error('artist not found')
  const target = normalize(name)
  const match =
    candidates.find((a) => normalize(a.name) === target) ??
    candidates.find((a) => normalize(a.name).startsWith(target)) ??
    candidates[0]

  const [details, top] = await Promise.all([
    fetchJson(`https://api.deezer.com/artist/${match.id}`),
    fetchJson(`https://api.deezer.com/artist/${match.id}/top?limit=${MAX_TRACKS_PER_ARTIST}`),
  ])
  const topTracks = Array.isArray(top?.data) ? top.data : []
  if (topTracks.length === 0) throw new Error('no top tracks')

  const seenTitles = new Set()
  const albumMap = new Map()
  for (const t of topTracks) {
    if (!t || !t.album || !t.title) continue
    const title = (t.title_short || t.title).trim()
    if (!title) continue
    const titleKey = normalize(title)
    if (seenTitles.has(titleKey)) continue
    const durationMs = Math.round((Number(t.duration) || 0) * 1000)
    if (durationMs < 45_000 || durationMs > 900_000) continue
    seenTitles.add(titleKey)

    const albumKey = String(t.album.id ?? normalize(t.album.title))
    if (!albumMap.has(albumKey)) {
      albumMap.set(albumKey, {
        title: String(t.album.title ?? 'Unknown album').trim(),
        image: t.album.cover_big || t.album.cover_xl || t.album.cover_medium || null,
        rankTotal: 0,
        tracks: [],
      })
    }
    const album = albumMap.get(albumKey)
    const rank = Math.max(1, Number(t.rank) || 1)
    album.rankTotal += rank
    album.tracks.push({
      title,
      durationMs,
      rank,
    })
  }

  const albums = [...albumMap.values()]
    .sort((a, b) => b.rankTotal - a.rankTotal)
    .slice(0, MAX_ALBUMS_PER_ARTIST)
    .map((album) => ({
      title: album.title,
      image: album.image,
      tracks: album.tracks
        .sort((a, b) => b.rank - a.rank)
        .slice(0, MAX_TRACKS_PER_ALBUM)
        .map((tr) => ({ title: tr.title, durationMs: tr.durationMs, rank: tr.rank })),
    }))
    .filter((album) => album.tracks.length > 0)

  if (albums.length === 0) throw new Error('no usable albums')

  return {
    name: String(details?.name ?? match.name ?? name),
    fans: Number(details?.nb_fan) || 0,
    image: details?.picture_big || details?.picture_xl || details?.picture_medium || null,
    albums,
  }
}

let existing = { artists: [] }
try {
  existing = JSON.parse(await readFile(OUT_FILE, 'utf8'))
} catch {
  // start fresh
}
const artistByKey = new Map()
for (const artist of existing.artists ?? []) artistByKey.set(normalize(artist.name), artist)
const missingArtists = UNIQUE_ARTISTS.filter((name) => !artistByKey.has(normalize(name)))
console.log(
  `Catalog: ${artistByKey.size} existing artists; fetching ${missingArtists.length} remaining from Deezer…`,
)

const orderedArtists = () => {
  const present = existing.artists ?? []
  for (let i = 0; i < UNIQUE_ARTISTS.length; i++) {
    const found = artistByKey.get(normalize(UNIQUE_ARTISTS[i]))
    if (found) present[i] = found
  }
  return UNIQUE_ARTISTS.map((name) => artistByKey.get(normalize(name))).filter(Boolean)
}
let saveChain = Promise.resolve()
const saveCatalog = () => {
  const catalog = {
    source: 'Deezer public API',
    fetchedAt: new Date().toISOString(),
    note: 'Factual music metadata only (artist/album/track names, durations, artwork URLs). Listening history is simulated.',
    artists: orderedArtists(),
  }
  saveChain = saveChain
    .then(() => writeFile(OUT_FILE, JSON.stringify(catalog)))
    .catch((err) => console.error('save failed:', err.message))
  return saveChain
}

let completed = 0
await mapLimit(missingArtists, 2, async (name, index) => {
  const artist = await fetchArtist(name)
  artistByKey.set(normalize(artist.name), artist)
  completed += 1
  const trackCount = artist.albums.reduce((acc, album) => acc + album.tracks.length, 0)
  console.log(
    `${String(completed).padStart(2, '0')}/${missingArtists.length} ${artist.name} — ${artist.albums.length} albums, ${trackCount} tracks`,
  )
  if (completed % 3 === 0) await saveCatalog()
  return artist
})
await saveCatalog()
const artists = orderedArtists()

const trackTotal = artists.reduce(
  (acc, a) => acc + a.albums.reduce((sum, al) => sum + al.tracks.length, 0),
  0,
)
const albumTotal = artists.reduce((acc, a) => acc + a.albums.length, 0)
console.log(
  `Wrote ${path.relative(process.cwd(), OUT_FILE)}: ${artists.length} artists, ${albumTotal} albums, ${trackTotal} tracks (${(JSON.stringify({ artists }).length / 1024).toFixed(0)} KB)`,
)
