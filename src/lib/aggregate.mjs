/**
 * Shared aggregation logic used by both the mock-data generator and the
 * real Spotify export pipeline. Input events are normalized and sanitized
 * before reaching this module — raw IP addresses, countries (optional) and
 * Spotify technical logs never make it into the output.
 */

function hashString(input) {
  let hash = 5381
  for (let i = 0; i < input.length; i++) {
    hash = ((hash << 5) + hash + input.charCodeAt(i)) | 0
  }
  return (hash >>> 0).toString(36).padStart(6, '0')
}

export function makeId(prefix, key) {
  return `${prefix}_${hashString(key)}`
}

export function normalizePlatform(raw) {
  if (!raw) return 'Other'
  const s = String(raw).toLowerCase()
  if (s.includes('web_player') || s.includes('web player') || s === 'web') return 'Web'
  if (s.includes('android') && !s.includes('auto')) return 'Android'
  if (s.includes('ios') || s.includes('iphone') || s.includes('ipad')) return 'iOS'
  if (s.includes('carplay') || s.includes('androidauto') || s.includes('android auto') || s.includes('car')) return 'Car'
  if (
    s.includes('partner') ||
    s.includes('cast') ||
    s.includes('sonos') ||
    s.includes('speaker') ||
    s.includes('alexa')
  ) {
    return 'Smart speaker'
  }
  if (s.includes('tv') || s.includes('playstation') || s.includes('ps4') || s.includes('ps5') || s.includes('xbox')) {
    return 'TV & console'
  }
  if (s === 'desktop' || s.includes('osx') || s.includes('macos') || s.includes('windows') || s.includes('linux')) {
    return 'Desktop'
  }
  return 'Other'
}

const DAY_MS = 86_400_000
const SESSION_GAP_MS = 30 * 60 * 1000

function pairMap(map, sort = true) {
  const entries = [...map.entries()]
  if (sort) entries.sort((a, b) => b[1] - a[1])
  return entries
}

function addToMap(map, key, ms, plays = 1) {
  const cur = map.get(key)
  if (cur) {
    cur.ms += ms
    cur.plays += plays
  } else {
    map.set(key, { ms, plays })
  }
}

function yearsToObject(map) {
  const out = {}
  for (const year of [...map.keys()].sort()) {
    const cur = map.get(year)
    out[year] = [Math.round(cur.ms), cur.plays]
  }
  return out
}

/**
 * @param {Array<object>} rawEvents
 * @param {{ source: string, profileName: string, includeCountries?: boolean, generatedAt?: string }} options
 */
export function aggregateEvents(rawEvents, options) {
  const { source, profileName, includeCountries = true, generatedAt = new Date().toISOString() } = options

  const events = rawEvents
    .map((e) => ({
      ts: e.ts,
      time: Date.parse(e.ts),
      ms: Math.max(0, Math.round(e.msPlayed ?? 0)),
      trackName: e.trackName ?? null,
      artistName: e.artistName ?? null,
      albumName: e.albumName ?? null,
      uri: e.uri ?? null,
      platform: normalizePlatform(e.platform),
      country: e.country ? String(e.country).toUpperCase() : null,
      skipped: Boolean(e.skipped),
      shuffle: Boolean(e.shuffle),
      offline: Boolean(e.offline),
      incognito: Boolean(e.incognito),
      reasonStart: e.reasonStart ?? null,
      reasonEnd: e.reasonEnd ?? null,
    }))
    .filter((e) => Number.isFinite(e.time))
    .sort((a, b) => a.time - b.time)

  const totals = {
    msPlayed: 0,
    plays: 0,
    skippedPlays: 0,
  }

  const artistMap = new Map()
  const trackMap = new Map()
  const albumMap = new Map()

  const dailyMap = new Map() // date -> {ms, plays}
  const monthlyMap = new Map() // YYYY-MM -> {ms, plays}
  const hourlyMap = new Map() // `${year}|${hour}` -> ms
  const weekdayMap = new Map() // `${year}|${weekday(Mon=0)}` -> ms

  const platformMap = new Map()
  const countryMap = new Map()
  const reasonStartMap = new Map()
  const reasonEndMap = new Map()

  const shuffle = { ms: 0, plays: 0 }
  const offline = { ms: 0, plays: 0 }
  const incognito = { ms: 0, plays: 0 }

  const yearSetMap = new Map() // year -> { tracks:Set, artists:Set, albums:Set, activeDays:Set }

  let firstPlay = null
  let lastPlay = null

  for (const e of events) {
    const year = String(new Date(e.time).getUTCFullYear())
    const date = e.ts.slice(0, 10)
    const month = e.ts.slice(0, 7)
    const hour = new Date(e.time).getUTCHours()
    const weekday = (new Date(e.time).getUTCDay() + 6) % 7

    totals.msPlayed += e.ms
    totals.plays += 1
    if (e.skipped) totals.skippedPlays += 1

    if (!firstPlay) firstPlay = e.ts
    lastPlay = e.ts

    addToMap(dailyMap, date, e.ms)
    addToMap(monthlyMap, month, e.ms)
    hourlyMap.set(`${year}|${hour}`, (hourlyMap.get(`${year}|${hour}`) ?? 0) + e.ms)
    weekdayMap.set(`${year}|${weekday}`, (weekdayMap.get(`${year}|${weekday}`) ?? 0) + e.ms)

    addToMap(platformMap, e.platform, e.ms)
    if (includeCountries && e.country) addToMap(countryMap, e.country, e.ms)
    if (e.reasonStart) reasonStartMap.set(e.reasonStart, (reasonStartMap.get(e.reasonStart) ?? 0) + 1)
    if (e.reasonEnd) reasonEndMap.set(e.reasonEnd, (reasonEndMap.get(e.reasonEnd) ?? 0) + 1)

    if (e.shuffle) {
      shuffle.ms += e.ms
      shuffle.plays += 1
    }
    if (e.offline) {
      offline.ms += e.ms
      offline.plays += 1
    }
    if (e.incognito) {
      incognito.ms += e.ms
      incognito.plays += 1
    }

    if (!e.trackName || !e.artistName) continue

    const artistKey = e.artistName.toLowerCase()
    const trackKey = e.uri ?? `${e.trackName.toLowerCase()}||${artistKey}`
    const albumKey = `${(e.albumName ?? 'Unknown album').toLowerCase()}||${artistKey}`

    let yearSets = yearSetMap.get(year)
    if (!yearSets) {
      yearSets = { tracks: new Set(), artists: new Set(), albums: new Set(), activeDays: new Set() }
      yearSetMap.set(year, yearSets)
    }
    yearSets.activeDays.add(date)

    let artist = artistMap.get(artistKey)
    if (!artist) {
      artist = {
        id: makeId('ar', artistKey),
        name: e.artistName,
        ms: 0,
        plays: 0,
        tracks: new Set(),
        years: new Map(),
      }
      artistMap.set(artistKey, artist)
    }
    artist.ms += e.ms
    artist.plays += 1
    artist.tracks.add(trackKey)
    addToMap(artist.years, year, e.ms)

    let album = albumMap.get(albumKey)
    if (!album) {
      album = {
        id: makeId('al', albumKey),
        title: e.albumName ?? 'Unknown album',
        artist: e.artistName,
        artistKey,
        ms: 0,
        plays: 0,
        tracks: new Set(),
        years: new Map(),
      }
      albumMap.set(albumKey, album)
    }
    album.ms += e.ms
    album.plays += 1
    album.tracks.add(trackKey)
    addToMap(album.years, year, e.ms)

    let track = trackMap.get(trackKey)
    if (!track) {
      track = {
        id: makeId('tr', trackKey),
        title: e.trackName,
        artist: e.artistName,
        artistKey,
        album: e.albumName ?? 'Unknown album',
        uri: e.uri ?? null,
        ms: 0,
        plays: 0,
        skipped: 0,
        years: new Map(),
      }
      trackMap.set(trackKey, track)
    }
    track.ms += e.ms
    track.plays += 1
    if (e.skipped) track.skipped += 1
    addToMap(track.years, year, e.ms)

    yearSets.tracks.add(trackKey)
    yearSets.artists.add(artistKey)
    yearSets.albums.add(albumKey)
  }

  // Best track per artist / album (for cards, wrapped and cover-art enrichment)
  const bestTrackByArtist = new Map()
  const bestTrackByAlbum = new Map()
  for (const track of trackMap.values()) {
    const curArtist = bestTrackByArtist.get(track.artistKey)
    if (!curArtist || track.ms > curArtist.ms) bestTrackByArtist.set(track.artistKey, track)
    const albumKey = `${track.album.toLowerCase()}||${track.artistKey}`
    const curAlbum = bestTrackByAlbum.get(albumKey)
    if (!curAlbum || track.ms > curAlbum.ms) bestTrackByAlbum.set(albumKey, track)
  }

  // Per-year top lists for selection coverage and wrapped/summary
  const yearsAsc = [...yearSetMap.keys()].sort()
  const perYearTopKeys = new Map()
  const topEntityKeysForYear = (entityMap, year, limit) =>
    [...entityMap.entries()]
      .filter(([, v]) => v.years.has(year))
      .sort((a, b) => b[1].years.get(year).ms - a[1].years.get(year).ms)
      .slice(0, limit)
      .map(([key]) => key)

  for (const year of yearsAsc) {
    perYearTopKeys.set(year, {
      artists: topEntityKeysForYear(artistMap, year, 15),
      tracks: topEntityKeysForYear(trackMap, year, 20),
      albums: topEntityKeysForYear(albumMap, year, 10),
    })
  }

  const serializeArtist = (a) => ({
    id: a.id,
    name: a.name,
    msPlayed: Math.round(a.ms),
    plays: a.plays,
    tracks: a.tracks.size,
    topTrack: bestTrackByArtist.get(a.name.toLowerCase())?.title ?? null,
    uri: bestTrackByArtist.get(a.name.toLowerCase())?.uri ?? null,
    years: yearsToObject(a.years),
  })
  const serializeTrack = (t) => ({
    id: t.id,
    title: t.title,
    artist: t.artist,
    album: t.album,
    uri: t.uri,
    msPlayed: Math.round(t.ms),
    plays: t.plays,
    skipped: t.skipped,
    years: yearsToObject(t.years),
  })
  const serializeAlbum = (a) => ({
    id: a.id,
    title: a.title,
    artist: a.artist,
    msPlayed: Math.round(a.ms),
    plays: a.plays,
    tracks: a.tracks.size,
    uri: bestTrackByAlbum.get(`${a.title.toLowerCase()}||${a.artistKey}`)?.uri ?? null,
    years: yearsToObject(a.years),
  })

  // Complete catalogs (all tracks, artists and albums ever played)
  const allArtistRecords = [...artistMap.values()].sort((a, b) => b.ms - a.ms)
  const allTrackRecords = [...trackMap.values()].sort((a, b) => b.ms - a.ms)
  const allAlbumRecords = [...albumMap.values()].sort((a, b) => b.ms - a.ms)
  const catalogArtists = allArtistRecords.map(serializeArtist)
  const catalogTracks = allTrackRecords.map(serializeTrack)
  const catalogAlbums = allAlbumRecords.map(serializeAlbum)

  // Highlight lists (top all-time + per-year coverage) kept small for fast initial load
  const artistKeys = new Set(allArtistRecords.slice(0, 120).map((a) => a.name.toLowerCase()))
  for (const tops of perYearTopKeys.values()) tops.artists.forEach((key) => artistKeys.add(key))
  const artists = allArtistRecords
    .filter((a) => artistKeys.has(a.name.toLowerCase()))
    .map(serializeArtist)

  const trackKeys = new Set(allTrackRecords.slice(0, 300).map((t) => t.uri ?? `${t.title.toLowerCase()}||${t.artistKey}`))
  for (const tops of perYearTopKeys.values()) tops.tracks.forEach((key) => trackKeys.add(key))
  const tracks = allTrackRecords
    .filter((t) => trackKeys.has(t.uri ?? `${t.title.toLowerCase()}||${t.artistKey}`))
    .map(serializeTrack)

  const albumKeys = new Set(
    allAlbumRecords.slice(0, 120).map((a) => `${a.title.toLowerCase()}||${a.artistKey}`),
  )
  for (const tops of perYearTopKeys.values()) tops.albums.forEach((key) => albumKeys.add(key))
  const albums = allAlbumRecords
    .filter((a) => albumKeys.has(`${a.title.toLowerCase()}||${a.artistKey}`))
    .map(serializeAlbum)

  // Yearly summary
  const years = yearsAsc.map((year) => {
    const sets = yearSetMap.get(year)
    const pickTop = (list, pickFields) => {
      let best = null
      for (const item of list) {
        const y = item.years?.[year] ?? null
        if (!y) continue
        if (!best || y[0] > best.msPlayed) {
          best = pickFields(item, y[0], y[1], year)
        }
      }
      return best
    }
    // Year entries are stored as arrays in the exported lists; compute from raw maps for accuracy.
    const bestFromMap = (map, keyFields) => {
      let best = null
      for (const item of map.values()) {
        const y = item.years.get(year)
        if (!y) continue
        if (!best || y.ms > best.ms) best = { item, ms: y.ms, plays: y.plays }
      }
      if (!best) return null
      return { ...keyFields(best.item), msPlayed: Math.round(best.ms), plays: best.plays }
    }
    const yearDaily = [...dailyMap.entries()].filter(([date]) => date.startsWith(`${year}-`))
    const peak = yearDaily.sort((a, b) => b[1].ms - a[1].ms)[0]
    const topMonthEntry = [...monthlyMap.entries()]
      .filter(([m]) => m.startsWith(`${year}-`))
      .sort((a, b) => b[1].ms - a[1].ms)[0]

    const sumMs = yearDaily.reduce((acc, [, v]) => acc + v.ms, 0)
    const sumPlays = yearDaily.reduce((acc, [, v]) => acc + v.plays, 0)
    const skippedPlays = events.reduce((acc, e) => {
      return e.ts.startsWith(`${year}-`) && e.skipped ? acc + 1 : acc
    }, 0)
    void pickTop

    return {
      year: Number(year),
      msPlayed: Math.round(sumMs),
      plays: sumPlays,
      skippedPlays,
      tracks: sets.tracks.size,
      artists: sets.artists.size,
      albums: sets.albums.size,
      activeDays: sets.activeDays.size,
      topArtist: bestFromMap(artistMap, (a) => ({ id: a.id, name: a.name })),
      topTrack: bestFromMap(trackMap, (t) => ({
        id: t.id,
        title: t.title,
        artist: t.artist,
        album: t.album,
      })),
      topAlbum: bestFromMap(albumMap, (a) => ({ id: a.id, title: a.title, artist: a.artist })),
      topMonth: topMonthEntry ? Number(topMonthEntry[0].slice(5, 7)) : null,
      peakDay: peak ? { date: peak[0], msPlayed: Math.round(peak[1].ms), plays: peak[1].plays } : null,
    }
  })

  // Timeline rows
  const daily = [...dailyMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, v]) => ({ date, msPlayed: Math.round(v.ms), plays: v.plays }))

  const monthly = [...monthlyMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([month, v]) => ({ month, msPlayed: Math.round(v.ms), plays: v.plays }))

  const hourly = []
  for (const year of yearsAsc) {
    for (let hour = 0; hour < 24; hour++) {
      hourly.push({ year: Number(year), hour, msPlayed: Math.round(hourlyMap.get(`${year}|${hour}`) ?? 0) })
    }
  }
  const weekdays = []
  for (const year of yearsAsc) {
    for (let weekday = 0; weekday < 7; weekday++) {
      weekdays.push({
        year: Number(year),
        weekday,
        msPlayed: Math.round(weekdayMap.get(`${year}|${weekday}`) ?? 0),
      })
    }
  }

  // Streaks & sessions
  const activeDates = [...dailyMap.keys()].sort()
  let longest = 0
  let longestStart = null
  let longestEnd = null
  let run = 0
  let runStart = null
  let prevTime = null
  for (const date of activeDates) {
    const t = Date.parse(`${date}T00:00:00Z`)
    if (prevTime !== null && t - prevTime === DAY_MS) {
      run += 1
    } else {
      run = 1
      runStart = date
    }
    if (run > longest) {
      longest = run
      longestStart = runStart
      longestEnd = date
    }
    prevTime = t
  }
  const current = run

  let sessions = 0
  let sessionMs = 0
  let longestSessionMs = 0
  let prevEventTime = null
  for (const e of events) {
    if (prevEventTime === null || e.time - prevEventTime > SESSION_GAP_MS) {
      if (sessionMs > longestSessionMs) longestSessionMs = sessionMs
      sessions += 1
      sessionMs = 0
    }
    sessionMs += e.ms
    prevEventTime = e.time
  }
  if (sessionMs > longestSessionMs) longestSessionMs = sessionMs

  const toPairs = (map, keyName) =>
    [...map.entries()]
      .sort((a, b) => b[1].ms - a[1].ms)
      .map(([key, v]) => ({ [keyName]: key, msPlayed: Math.round(v.ms), plays: v.plays }))

  const platforms = toPairs(platformMap, 'name')
  const countries = includeCountries ? toPairs(countryMap, 'code') : []
  const reasonsStart = pairMap(reasonStartMap).map(([reason, plays]) => ({ reason, plays }))
  const reasonsEnd = pairMap(reasonEndMap).map(([reason, plays]) => ({ reason, plays }))

  const busiestEntry = [...dailyMap.entries()].sort((a, b) => b[1].ms - a[1].ms)[0]

  const summary = {
    source,
    generatedAt,
    profile: { name: profileName },
    totals: {
      msPlayed: Math.round(totals.msPlayed),
      plays: totals.plays,
      skippedPlays: totals.skippedPlays,
      tracks: trackMap.size,
      artists: artistMap.size,
      albums: albumMap.size,
      activeDays: dailyMap.size,
      firstPlay: firstPlay ?? null,
      lastPlay: lastPlay ?? null,
      platforms: platformMap.size,
      countries: includeCountries ? countryMap.size : 0,
    },
    years,
  }

  const timeline = { daily, monthly, hourly, weekdays }

  const habits = {
    platforms,
    countries,
    reasonsStart,
    reasonsEnd,
    shuffle: { msPlayed: Math.round(shuffle.ms), plays: shuffle.plays },
    offline: { msPlayed: Math.round(offline.ms), plays: offline.plays },
    incognito: { msPlayed: Math.round(incognito.ms), plays: incognito.plays },
    sessions: {
      count: sessions,
      avgMs: sessions ? Math.round(totals.msPlayed / sessions) : 0,
      longestMs: Math.round(longestSessionMs),
    },
    streaks: { current, longest, longestStart, longestEnd },
    busiestDay: busiestEntry
      ? { date: busiestEntry[0], msPlayed: Math.round(busiestEntry[1].ms), plays: busiestEntry[1].plays }
      : null,
    countriesIncluded: includeCountries,
  }

  return {
    summary,
    timeline,
    artists,
    tracks,
    albums,
    habits,
    catalogs: { artists: catalogArtists, tracks: catalogTracks, albums: catalogAlbums },
  }
}
