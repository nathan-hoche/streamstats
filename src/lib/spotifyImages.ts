/**
 * Lazy, on-demand Spotify artwork resolver.
 *
 * Instead of downloading thousands of covers upfront, covers are fetched only
 * when a Cover component actually renders with a Spotify URI. Results are
 * cached in memory + localStorage, and requests are queued/deduplicated to be
 * gentle on Spotify's public oEmbed endpoint.
 */

const STORAGE_KEY = 'spotify-stats-cover-cache-v1'
const MAX_CACHE_ENTRIES = 800
const MAX_CONCURRENT = 3
const COOLDOWN_MS = 20_000

const memoryCache = new Map<string, string>()
let cacheLoaded = false
let persistTimer: number | null = null
const inFlight = new Map<string, Promise<string | null>>()
const queue: Array<{ uri: string; resolve: (url: string | null) => void }> = []
let activeRequests = 0
let cooldownUntil = 0

function loadCache() {
  if (cacheLoaded || typeof window === 'undefined') return
  cacheLoaded = true
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw) as Record<string, unknown>
    for (const [uri, url] of Object.entries(parsed)) {
      if (typeof url === 'string' && url.startsWith('https://')) memoryCache.set(uri, url)
    }
  } catch {
    // ignore storage/parse errors (private mode, quota, etc.)
  }
}

function schedulePersist() {
  if (typeof window === 'undefined' || persistTimer !== null) return
  persistTimer = window.setTimeout(() => {
    persistTimer = null
    try {
      const entries = [...memoryCache.entries()].slice(-MAX_CACHE_ENTRIES)
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)))
    } catch {
      // ignore storage quota errors
    }
  }, 400)
}

export function getCachedSpotifyCover(uri?: string | null): string | null {
  if (!uri) return null
  loadCache()
  return memoryCache.get(uri) ?? null
}

async function fetchCover(uri: string): Promise<string | null> {
  try {
    const endpoint = `https://open.spotify.com/oembed?url=${encodeURIComponent(uri)}`
    const res = await fetch(endpoint, {
      signal: AbortSignal.timeout(8000),
      headers: { accept: 'application/json' },
    })
    if (res.status === 429) {
      cooldownUntil = Date.now() + COOLDOWN_MS
      return null
    }
    if (!res.ok) return null
    const data = (await res.json()) as { thumbnail_url?: unknown }
    if (typeof data.thumbnail_url !== 'string' || !data.thumbnail_url.startsWith('https://')) return null
    memoryCache.set(uri, data.thumbnail_url)
    schedulePersist()
    return data.thumbnail_url
  } catch {
    return null
  }
}

function pump() {
  while (activeRequests < MAX_CONCURRENT && queue.length > 0) {
    const task = queue.shift()!
    if (Date.now() < cooldownUntil) {
      task.resolve(null)
      continue
    }
    activeRequests += 1
    fetchCover(task.uri)
      .then(task.resolve)
      .finally(() => {
        activeRequests -= 1
        pump()
      })
  }
}

/** Resolve a Spotify cover URL for the given Spotify URI (lazy, cached, rate-limit aware). */
export function resolveSpotifyCover(uri?: string | null): Promise<string | null> {
  if (!uri) return Promise.resolve(null)
  const cached = getCachedSpotifyCover(uri)
  if (cached) return Promise.resolve(cached)
  if (Date.now() < cooldownUntil) return Promise.resolve(null)
  const existing = inFlight.get(uri)
  if (existing) return existing
  const promise = new Promise<string | null>((resolve) => {
    queue.push({ uri, resolve })
    pump()
  }).finally(() => {
    inFlight.delete(uri)
  })
  inFlight.set(uri, promise)
  return promise
}
