/**
 * Enrich generated data with real Spotify cover art / artist images.
 *
 * Uses Spotify's public oEmbed endpoint (no API key / client secret needed):
 *   - track oEmbed → album cover thumbnail
 *   - artist oEmbed → artist profile photo (artist URI resolved from the track
 *     embed page's public __NEXT_DATA__ metadata)
 *
 * Results are cached in data/image-cache.json (gitignored) and written as
 * optional `image` URLs on tracks/artists/albums in the given data directory.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import path from 'node:path'

const DEFAULT_CONCURRENCY = 4
const REQUEST_TIMEOUT_MS = 8_000
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function normalizeName(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

function trackIdFromUri(uri) {
  if (!uri) return null
  const match = String(uri).match(/^spotify:track:([A-Za-z0-9]+)$/) || String(uri).match(/track\/([A-Za-z0-9]+)/)
  return match ? match[1] : null
}

function artistIdFromUri(uri) {
  if (!uri) return null
  const match = String(uri).match(/^spotify:artist:([A-Za-z0-9]+)$/) || String(uri).match(/artist\/([A-Za-z0-9]+)/)
  return match ? match[1] : null
}

class NonRetryableHttpError extends Error {}

async function fetchText(url) {
  let lastError = null
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: {
          accept: 'application/json, text/html;q=0.9, */*;q=0.8',
        },
      })
      if (res.ok) return await res.text()
      if (res.status === 429) {
        // Brief single retry, then bail — Spotify's rate limit can last a while
        // and the caller stops early instead of hammering the endpoint.
        if (attempt < 1) {
          await sleep(1500)
          continue
        }
        throw new NonRetryableHttpError('HTTP 429 (rate limited)')
      }
      if (res.status >= 500) {
        lastError = new Error(`HTTP ${res.status}`)
        await sleep(600 * (attempt + 1))
        continue
      }
      throw new NonRetryableHttpError(`HTTP ${res.status} for ${url}`)
    } catch (err) {
      if (err instanceof NonRetryableHttpError) throw err
      lastError = err
      if (attempt < 2) await sleep(500 * (attempt + 1))
    }
  }
  throw lastError ?? new Error(`Failed to fetch ${url}`)
}

async function fetchOEmbedThumbnail(spotifyUri) {
  const url = `https://open.spotify.com/oembed?url=${encodeURIComponent(spotifyUri)}`
  const data = JSON.parse(await fetchText(url))
  return typeof data.thumbnail_url === 'string' && data.thumbnail_url.startsWith('https://')
    ? data.thumbnail_url
    : null
}

/** Resolve the artists listed on a track from the public Spotify embed page. */
async function fetchTrackArtists(trackUri) {
  const id = trackIdFromUri(trackUri)
  if (!id) return []
  const html = await fetchText(`https://open.spotify.com/embed/track/${id}`)
  const scriptMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/)
  if (!scriptMatch) return []
  try {
    const nextData = JSON.parse(scriptMatch[1])
    const entity = nextData?.props?.pageProps?.state?.data?.entity
    const artists = entity?.artists
    if (Array.isArray(artists)) {
      return artists
        .filter((a) => a && typeof a.uri === 'string' && artistIdFromUri(a.uri))
        .map((a) => ({ name: String(a.name ?? ''), uri: a.uri }))
    }
  } catch {
    // fall through to regex fallback
  }
  const fallback = []
  const regex = /"name":"([^"]+)","uri":"(spotify:artist:[A-Za-z0-9]+)"/g
  let match
  while ((match = regex.exec(html)) !== null) {
    fallback.push({ name: match[1], uri: match[2] })
  }
  return fallback
}

async function mapLimit(items, limit, worker, onError, stopAfterErrors = Infinity) {
  const results = new Array(items.length)
  let nextIndex = 0
  let consecutiveErrors = 0
  let stopped = false
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (!stopped) {
      const index = nextIndex++
      if (index >= items.length) return
      try {
        results[index] = await worker(items[index], index)
        consecutiveErrors = 0
      } catch (err) {
        results[index] = null
        consecutiveErrors += 1
        if (consecutiveErrors >= stopAfterErrors) stopped = true
        onError?.(err, items[index])
      }
    }
  })
  await Promise.all(workers)
  return { results, stopped }
}

async function readJsonIfExists(file, fallback) {
  try {
    return JSON.parse(await readFile(file, 'utf8'))
  } catch {
    return fallback
  }
}

/**
 * @param {{ dataDir: string, cacheFile?: string, concurrency?: number, log?: (msg: string) => void }} options
 */
export async function enrichImages(options) {
  const { dataDir } = options
  const log = options.log ?? ((msg) => console.log(msg))
  const concurrency = options.concurrency ?? DEFAULT_CONCURRENCY
  const offline = Boolean(options.offline)
  const cacheFile = options.cacheFile ?? path.resolve('data/image-cache.json')

  const tracksFile = path.join(dataDir, 'tracks.json')
  const artistsFile = path.join(dataDir, 'artists.json')
  const albumsFile = path.join(dataDir, 'albums.json')
  const catalogTracksFile = path.join(dataDir, 'catalog-tracks.json')
  const catalogArtistsFile = path.join(dataDir, 'catalog-artists.json')
  const catalogAlbumsFile = path.join(dataDir, 'catalog-albums.json')

  const [
    tracksJson,
    artistsJson,
    albumsJson,
    catalogTracksJson,
    catalogArtistsJson,
    catalogAlbumsJson,
  ] = await Promise.all([
    readJsonIfExists(tracksFile, { all: [] }),
    readJsonIfExists(artistsFile, { all: [] }),
    readJsonIfExists(albumsFile, { all: [] }),
    readJsonIfExists(catalogTracksFile, null),
    readJsonIfExists(catalogArtistsFile, null),
    readJsonIfExists(catalogAlbumsFile, null),
  ])

  const tracks = tracksJson.all ?? []
  const artists = artistsJson.all ?? []
  const albums = albumsJson.all ?? []
  const catalogTracks = catalogTracksJson?.all ?? []
  const catalogArtists = catalogArtistsJson?.all ?? []
  const catalogAlbums = catalogAlbumsJson?.all ?? []

  const cache = await readJsonIfExists(cacheFile, {})
  cache.trackImages = cache.trackImages ?? {}
  cache.artistUris = cache.artistUris ?? {}
  cache.artistImages = cache.artistImages ?? {}

  const saveCache = async () => {
    if (offline) return
    await mkdir(path.dirname(cacheFile), { recursive: true })
    await writeFile(cacheFile, JSON.stringify(cache))
  }

  // Track URIs needed for album art: all top tracks + representative track
  // URIs stored on albums/artists.
  const trackUris = new Set()
  for (const track of tracks) if (trackIdFromUri(track.uri)) trackUris.add(track.uri)
  for (const album of albums) if (trackIdFromUri(album.uri)) trackUris.add(album.uri)
  for (const artist of artists) if (trackIdFromUri(artist.uri)) trackUris.add(artist.uri)
  for (const track of catalogTracks) if (trackIdFromUri(track.uri)) trackUris.add(track.uri)
  for (const album of catalogAlbums) if (trackIdFromUri(album.uri)) trackUris.add(album.uri)
  for (const artist of catalogArtists) if (trackIdFromUri(artist.uri)) trackUris.add(artist.uri)

  const missingTrackUris = [...trackUris].filter((uri) => !cache.trackImages[uri])
  if (!offline && missingTrackUris.length > 0) {
    log(`Fetching ${missingTrackUris.length} Spotify album covers…`)
    let errors = 0
    const { results: fetched, stopped } = await mapLimit(
      missingTrackUris,
      concurrency,
      async (uri) => {
        const url = await fetchOEmbedThumbnail(uri)
        if (url) cache.trackImages[uri] = url
        return url
      },
      () => {
        errors += 1
      },
      8,
    )
    const found = fetched.filter(Boolean).length
    log(
      `  found ${found}/${missingTrackUris.length} covers` +
        (errors > 0
          ? ` (${errors} request errors${stopped ? ', stopped early — likely rate limited' : ''}; re-run \`npm run enrich:images\` later)`
          : ''),
    )
    await saveCache()
  }
  const cachedCovers = Object.keys(cache.trackImages).length
  if (!offline && missingTrackUris.length === 0 && cachedCovers > 0) {
    log(`Using ${cachedCovers} cached album covers`)
  }

  // Resolve artist URIs from each artist's top track embed page (cached).
  const artistEntries = artists.filter((artist) => artist.name)
  const allArtistEntriesForCache = [...artists, ...catalogArtists].filter((artist) => artist.name)
  const missingArtistUriEntries = offline
    ? []
    : artistEntries.filter((artist) => {
        const key = normalizeName(artist.name)
        return !cache.artistUris[key] && trackIdFromUri(artist.uri)
      })
  const artistUrisResolved = new Map()
  for (const artist of allArtistEntriesForCache) {
    const key = normalizeName(artist.name)
    if (cache.artistUris[key]) artistUrisResolved.set(artist.name, cache.artistUris[key])
  }
  if (!offline && missingArtistUriEntries.length > 0) {
    log(`Resolving ${missingArtistUriEntries.length} Spotify artist profiles…`)
    let errors = 0
    const { stopped } = await mapLimit(
      missingArtistUriEntries,
      concurrency,
      async (artist) => {
        const trackArtistList = await fetchTrackArtists(artist.uri)
        if (trackArtistList.length === 0) return null
        const key = normalizeName(artist.name)
        const exact = trackArtistList.find((entry) => normalizeName(entry.name) === key)
        const resolved = exact ?? (trackArtistList.length === 1 ? trackArtistList[0] : null)
        if (!resolved) return null
        cache.artistUris[key] = resolved.uri
        artistUrisResolved.set(artist.name, resolved.uri)
        return resolved.uri
      },
      () => {
        errors += 1
      },
      8,
    )
    if (errors > 0) {
      log(
        `  ${errors} profile requests failed${stopped ? ' (stopped early — likely rate limited)' : ''}; re-run \`npm run enrich:images\` later`,
      )
    }
    log(`  resolved ${Object.keys(cache.artistUris).length} artist profiles`)
    await saveCache()
  }

  const artistUrisToResolveImages = []
  const seenArtistUris = new Set()
  if (!offline) {
    for (const artist of artistEntries) {
      const artistUri = artistUrisResolved.get(artist.name) ?? cache.artistUris[normalizeName(artist.name)]
      if (!artistUri) continue
      if (!cache.artistImages[artistUri] && !seenArtistUris.has(artistUri)) {
        seenArtistUris.add(artistUri)
        artistUrisToResolveImages.push(artistUri)
      }
    }
  }
  if (!offline && artistUrisToResolveImages.length > 0) {
    log(`Fetching ${artistUrisToResolveImages.length} Spotify artist photos…`)
    let errors = 0
    const { results: fetched, stopped } = await mapLimit(
      artistUrisToResolveImages,
      concurrency,
      async (artistUri) => {
        const url = await fetchOEmbedThumbnail(artistUri)
        if (url) cache.artistImages[artistUri] = url
        return url
      },
      () => {
        errors += 1
      },
      8,
    )
    log(
      `  found ${fetched.filter(Boolean).length}/${artistUrisToResolveImages.length} artist photos` +
        (errors > 0
          ? ` (${errors} request errors${stopped ? ', stopped early — likely rate limited' : ''}; re-run \`npm run enrich:images\` later)`
          : ''),
    )
    await saveCache()
  }

  const attachImages = (trackList, artistList, albumList) => {
    let trackCount = 0
    let albumCount = 0
    let artistCount = 0
    for (const track of trackList) {
      const url = track.uri ? cache.trackImages[track.uri] : null
      if (url) {
        track.image = url
        trackCount += 1
      }
    }
    const trackImageByAlbum = new Map()
    for (const track of trackList) {
      if (track.image) trackImageByAlbum.set(`${normalizeName(track.album)}||${normalizeName(track.artist)}`, track.image)
    }
    for (const album of albumList) {
      const url =
        (album.uri && cache.trackImages[album.uri]) ||
        trackImageByAlbum.get(`${normalizeName(album.title)}||${normalizeName(album.artist)}`) ||
        null
      if (url) {
        album.image = url
        albumCount += 1
      }
    }
    for (const artist of artistList) {
      const artistUri =
        artistUrisResolved.get(artist.name) ?? cache.artistUris[normalizeName(artist.name)] ?? null
      const url = artistUri ? cache.artistImages[artistUri] : null
      if (url) {
        artist.image = url
        artistCount += 1
      }
    }
    return { trackCount, albumCount, artistCount }
  }

  const highlightCounts = attachImages(tracks, artists, albums)
  const catalogCounts = catalogTracksJson
    ? attachImages(catalogTracks, catalogArtists, catalogAlbums)
    : { trackCount: 0, albumCount: 0, artistCount: 0 }
  const trackImagesCount = highlightCounts.trackCount + catalogCounts.trackCount
  const albumImagesCount = highlightCounts.albumCount + catalogCounts.albumCount
  const artistImagesCount = highlightCounts.artistCount + catalogCounts.artistCount

  const writes = [
    writeFile(tracksFile, JSON.stringify(tracksJson)),
    writeFile(artistsFile, JSON.stringify(artistsJson)),
    writeFile(albumsFile, JSON.stringify(albumsJson)),
  ]
  if (catalogTracksJson) writes.push(writeFile(catalogTracksFile, JSON.stringify(catalogTracksJson)))
  if (catalogArtistsJson) writes.push(writeFile(catalogArtistsFile, JSON.stringify(catalogArtistsJson)))
  if (catalogAlbumsJson) writes.push(writeFile(catalogAlbumsFile, JSON.stringify(catalogAlbumsJson)))
  await Promise.all(writes)
  await saveCache()

  log(`Images attached: ${trackImagesCount} tracks, ${albumImagesCount} albums, ${artistImagesCount} artists`)
  return { tracks: trackImagesCount, albums: albumImagesCount, artists: artistImagesCount }
}
