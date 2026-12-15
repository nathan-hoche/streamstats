import { aggregateEvents } from '@/lib/aggregate.mjs'
import type { DashboardData } from './types'

export interface ImportProgress {
  phase: 'reading' | 'aggregating'
  fileIndex: number
  fileCount: number
  fileName: string
  eventCount: number
}

const EXPORT_FILE_RE = /^Streaming_History_(Audio|Video).*\.json$/i

interface RawSpotifyRow {
  ts?: string
  ms_played?: number
  master_metadata_track_name?: string | null
  master_metadata_album_artist_name?: string | null
  master_metadata_album_album_name?: string | null
  spotify_track_uri?: string | null
  episode_name?: string | null
  spotify_episode_uri?: string | null
  platform?: string | null
  conn_country?: string | null
  skipped?: boolean
  shuffle?: boolean
  offline?: boolean
  incognito_mode?: boolean
  reason_start?: string | null
  reason_end?: string | null
}

const tick = () => new Promise<void>((resolve) => window.setTimeout(resolve, 0))

/**
 * Parse selected Spotify export files entirely in the browser and aggregate
 * them into the same dashboard shape as the static JSON files. Nothing is
 * uploaded anywhere and nothing is stored permanently.
 */
export async function buildDashboardFromFiles(
  files: File[],
  onProgress?: (progress: ImportProgress) => void,
): Promise<DashboardData> {
  const candidates = files.filter((file) => EXPORT_FILE_RE.test(file.name))
  if (candidates.length === 0) throw new Error('NO_EXPORT_FILES')

  const rawEvents: unknown[] = []
  const seen = new Set<string>()

  for (let i = 0; i < candidates.length; i++) {
    const file = candidates[i]
    onProgress?.({
      phase: 'reading',
      fileIndex: i + 1,
      fileCount: candidates.length,
      fileName: file.name,
      eventCount: rawEvents.length,
    })
    await tick()

    let rows: RawSpotifyRow[]
    try {
      const parsed: unknown = JSON.parse(await file.text())
      if (!Array.isArray(parsed)) continue
      rows = parsed as RawSpotifyRow[]
    } catch {
      continue
    }

    for (const row of rows) {
      if (typeof row?.ts !== 'string') continue
      // Boundary windows between exports can overlap — drop exact duplicates.
      const key = `${row.ts}|${row.spotify_track_uri ?? row.spotify_episode_uri ?? ''}|${row.ms_played}|${row.platform ?? ''}`
      if (seen.has(key)) continue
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

    await tick()
  }

  if (rawEvents.length === 0) throw new Error('NO_EXPORT_EVENTS')

  onProgress?.({
    phase: 'aggregating',
    fileIndex: candidates.length,
    fileCount: candidates.length,
    fileName: '',
    eventCount: rawEvents.length,
  })
  await tick()

  const result = aggregateEvents(rawEvents, {
    source: 'spotify-export',
    profileName: 'Spotify Listener',
    includeCountries: false,
    generatedAt: new Date().toISOString(),
  })

  return {
    summary: result.summary,
    timeline: result.timeline,
    artists: { all: result.artists },
    tracks: { all: result.tracks },
    albums: { all: result.albums },
    habits: result.habits,
    catalogs: result.catalogs,
  }
}
