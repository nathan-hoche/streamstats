import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { aggregateEvents, normalizePlatform } from '../src/lib/aggregate.mjs'

function event(overrides) {
  return {
    ts: '2024-01-01T10:00:00Z',
    msPlayed: 180000,
    trackName: 'Track A',
    artistName: 'Artist A',
    albumName: 'Album A',
    uri: 'spotify:track:aaaaaaaaaaaaaaaaaaaaaa',
    platform: 'osx',
    country: 'FR',
    skipped: false,
    shuffle: false,
    offline: false,
    incognito: false,
    reasonStart: 'trackdone',
    reasonEnd: 'trackdone',
    ...overrides,
  }
}

test('normalizePlatform maps raw Spotify platforms into categories', () => {
  assert.equal(normalizePlatform('web_player linux undefined;chrome 120;desktop'), 'Web')
  assert.equal(normalizePlatform('Android OS 13 API 33 (samsung, SM-G990B)'), 'Android')
  assert.equal(normalizePlatform('osx'), 'Desktop')
  assert.equal(normalizePlatform('Partner google cast_voice;Google_Home;;2.0.0'), 'Smart speaker')
  assert.equal(normalizePlatform('iOS'), 'iOS')
  assert.equal(normalizePlatform(null), 'Other')
  assert.equal(normalizePlatform('something-unknown'), 'Other')
})

test('aggregateEvents computes totals, years, top lists and full catalogs', () => {
  const events = [
    event({ ts: '2023-05-01T20:00:00Z', trackName: 'Alpha', artistName: 'Artist A', albumName: 'Album One', uri: 'spotify:track:1', msPlayed: 200000 }),
    event({ ts: '2023-05-01T20:05:00Z', trackName: 'Beta', artistName: 'Artist B', albumName: 'Album Two', uri: 'spotify:track:2', msPlayed: 150000, skipped: true }),
    event({ ts: '2024-02-02T08:00:00Z', trackName: 'Alpha', artistName: 'Artist A', albumName: 'Album One', uri: 'spotify:track:1', msPlayed: 210000, shuffle: true }),
    event({ ts: '2024-02-03T08:00:00Z', trackName: 'Gamma', artistName: 'Artist C', albumName: 'Album Three', uri: 'spotify:track:3', msPlayed: 250000, platform: 'web_player linux;chrome' }),
    event({ ts: '2024-02-03T08:06:00Z', trackName: 'Delta', artistName: 'Artist C', albumName: 'Album Four', uri: 'spotify:track:4', msPlayed: 240000, offline: true }),
  ]

  const result = aggregateEvents(events, {
    source: 'spotify-export',
    profileName: 'Test Listener',
    includeCountries: false,
  })

  assert.equal(result.summary.source, 'spotify-export')
  assert.equal(result.summary.profile.name, 'Test Listener')
  assert.equal(result.summary.totals.plays, 5)
  assert.equal(result.summary.totals.msPlayed, 1_050_000)
  assert.equal(result.summary.totals.skippedPlays, 1)
  assert.equal(result.summary.totals.tracks, 4)
  assert.equal(result.summary.totals.artists, 3)
  assert.equal(result.summary.totals.albums, 4)
  assert.equal(result.summary.totals.activeDays, 3)
  assert.deepEqual(result.summary.years.map((y) => y.year), [2023, 2024])

  const y2024 = result.summary.years[1]
  assert.equal(y2024.plays, 3)
  assert.equal(y2024.topArtist.name, 'Artist C')
  assert.equal(y2024.topTrack.title, 'Gamma')

  // Full catalogs include every entity, sorted by listening time.
  assert.equal(result.catalogs.tracks.length, 4)
  assert.equal(result.catalogs.artists.length, 3)
  assert.equal(result.catalogs.albums.length, 4)
  assert.equal(result.catalogs.tracks[0].title, 'Alpha')
  assert.equal(result.catalogs.artists[0].name, 'Artist C')
  assert.deepEqual(result.catalogs.tracks.find((tr) => tr.title === 'Alpha').years['2023'], [200000, 1])

  // Highlight lists are a subset for fast initial page load.
  assert.ok(result.tracks.length <= 4)
  assert.ok(result.artists.length <= 3)
  assert.ok(result.albums.length <= 4)

  // Countries are excluded by default for privacy.
  assert.equal(result.habits.countriesIncluded, false)
  assert.deepEqual(result.habits.countries, [])
  assert.equal(result.summary.totals.countries, 0)
  assert.ok(result.habits.platforms.some((p) => p.name === 'Desktop'))
  assert.ok(result.habits.platforms.some((p) => p.name === 'Android' || p.name === 'Web'))

  // Normalized output must never leak raw sensitive fields.
  const serialized = JSON.stringify(result)
  for (const forbidden of ['ip_addr', 'conn_country', 'ipAddress', 'episode_name', 'spotify_episode_uri']) {
    assert.ok(!serialized.includes(forbidden), `output should not contain ${forbidden}`)
  }
})

test('aggregateEvents only emits countries when explicitly requested', () => {
  const result = aggregateEvents([event({ country: 'FR' })], {
    source: 'spotify-export',
    profileName: 'Test',
    includeCountries: true,
  })
  assert.equal(result.habits.countriesIncluded, true)
  assert.deepEqual(
    result.habits.countries.map((c) => c.code),
    ['FR'],
  )
})

test('committed demo data keeps full catalogs aligned with summary totals', () => {
  const summary = JSON.parse(readFileSync('public/data/summary.json', 'utf8'))
  const tracks = JSON.parse(readFileSync('public/data/catalog-tracks.json', 'utf8'))
  const artists = JSON.parse(readFileSync('public/data/catalog-artists.json', 'utf8'))
  const albums = JSON.parse(readFileSync('public/data/catalog-albums.json', 'utf8'))

  assert.equal(summary.source, 'mock')
  assert.equal(tracks.all.length, summary.totals.tracks)
  assert.equal(artists.all.length, summary.totals.artists)
  assert.equal(albums.all.length, summary.totals.albums)

  const forbiddenKeys = ['ip_addr', 'conn_country', 'email', 'token', 'password']
  const serialized = JSON.stringify({ summary, tracks, artists, albums })
  for (const key of forbiddenKeys) {
    assert.ok(!serialized.includes(`"${key}"`), `committed demo data must not contain ${key}`)
  }
})
