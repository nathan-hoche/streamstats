export type YearMap = Record<string, [msPlayed: number, plays: number]>

export interface MiniArtist {
  id: string
  name: string
  msPlayed: number
  plays: number
}

export interface MiniTrack {
  id: string
  title: string
  artist: string
  album: string
  msPlayed: number
  plays: number
}

export interface MiniAlbum {
  id: string
  title: string
  artist: string
  msPlayed: number
  plays: number
}

export interface YearSummary {
  year: number
  msPlayed: number
  plays: number
  skippedPlays: number
  tracks: number
  artists: number
  albums: number
  activeDays: number
  topArtist: MiniArtist | null
  topTrack: MiniTrack | null
  topAlbum: MiniAlbum | null
  topMonth: number | null
  peakDay: { date: string; msPlayed: number; plays: number } | null
}

export interface Summary {
  source: 'mock' | 'spotify-export'
  generatedAt: string
  profile: { name: string }
  totals: {
    msPlayed: number
    plays: number
    skippedPlays: number
    tracks: number
    artists: number
    albums: number
    activeDays: number
    firstPlay: string | null
    lastPlay: string | null
    platforms: number
    countries: number
  }
  years: YearSummary[]
}

export interface Timeline {
  daily: { date: string; msPlayed: number; plays: number }[]
  monthly: { month: string; msPlayed: number; plays: number }[]
  hourly: { year: number; hour: number; msPlayed: number }[]
  weekdays: { year: number; weekday: number; msPlayed: number }[]
}

export interface Artist {
  id: string
  name: string
  msPlayed: number
  plays: number
  tracks: number
  topTrack: string | null
  uri?: string | null
  image?: string | null
  years: YearMap
}

export interface Track {
  id: string
  title: string
  artist: string
  album: string
  uri: string | null
  image?: string | null
  msPlayed: number
  plays: number
  skipped: number
  years: YearMap
}

export interface Album {
  id: string
  title: string
  artist: string
  msPlayed: number
  plays: number
  tracks: number
  uri?: string | null
  image?: string | null
  years: YearMap
}

export interface Habits {
  platforms: { name: string; msPlayed: number; plays: number }[]
  countries: { code: string; msPlayed: number; plays: number }[]
  reasonsStart: { reason: string; plays: number }[]
  reasonsEnd: { reason: string; plays: number }[]
  shuffle: { msPlayed: number; plays: number }
  offline: { msPlayed: number; plays: number }
  incognito: { msPlayed: number; plays: number }
  sessions: { count: number; avgMs: number; longestMs: number }
  streaks: { current: number; longest: number; longestStart: string | null; longestEnd: string | null }
  busiestDay: { date: string; msPlayed: number; plays: number } | null
  countriesIncluded: boolean
}

export interface Catalogs {
  artists: Artist[]
  tracks: Track[]
  albums: Album[]
}

export type CatalogKind = keyof Catalogs

export interface DashboardData {
  summary: Summary
  timeline: Timeline
  /** Small highlight lists used by the overview and wrapped pages. */
  artists: { all: Artist[] }
  tracks: { all: Track[] }
  albums: { all: Album[] }
  habits: Habits
  /** Complete catalogs (all tracks/artists/albums). Present for in-browser imports. */
  catalogs?: Catalogs
}

export type YearFilter = number | 'all'
