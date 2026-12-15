import type { Album, Artist, Habits, Summary, Timeline, Track } from './types'

export interface AggregateOptions {
  source: string
  profileName: string
  includeCountries?: boolean
  generatedAt?: string
}

export interface AggregateResult {
  summary: Summary
  timeline: Timeline
  artists: Artist[]
  tracks: Track[]
  albums: Album[]
  habits: Habits
  catalogs: {
    artists: Artist[]
    tracks: Track[]
    albums: Album[]
  }
}

export function aggregateEvents(rawEvents: unknown[], options: AggregateOptions): AggregateResult
export function normalizePlatform(raw: string | null | undefined): string
