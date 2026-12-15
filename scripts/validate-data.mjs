#!/usr/bin/env node
/**
 * Privacy + schema guard for the generated public data.
 * Run automatically before builds / in CI.
 */
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'

const DATA_DIR = path.resolve('public/data')
const REQUIRED_FILES = ['summary.json', 'timeline.json', 'artists.json', 'tracks.json', 'albums.json', 'habits.json']
const FORBIDDEN_KEYS = new Set([
  'ip_addr',
  'ip',
  'conn_country',
  'episode_name',
  'episode_show_name',
  'spotify_episode_uri',
  'audiobook_title',
  'audiobook_uri',
  'audiobook_chapter_uri',
  'audiobook_chapter_title',
  'email',
  'username',
  'password',
  'token',
])

function hasForbiddenKey(value, keyPath = '') {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const hit = hasForbiddenKey(value[i], `${keyPath}[${i}]`)
      if (hit) return hit
    }
  } else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) return `${keyPath}.${key}`
      const hit = hasForbiddenKey(child, `${keyPath}.${key}`)
      if (hit) return hit
    }
  }
  return null
}

let errors = 0
const fail = (msg) => {
  console.error(`✗ ${msg}`)
  errors += 1
}

try {
  const files = await readdir(DATA_DIR)
  for (const required of REQUIRED_FILES) {
    if (!files.includes(required)) fail(`Missing public/data/${required}`)
  }

  for (const file of files.filter((f) => f.endsWith('.json'))) {
    const raw = await readFile(path.join(DATA_DIR, file), 'utf8')
    let json
    try {
      json = JSON.parse(raw)
    } catch {
      fail(`${file} is not valid JSON`)
      continue
    }
    const hit = hasForbiddenKey(json)
    if (hit) fail(`${file} contains forbidden key: ${hit}`)
  }

  const summary = JSON.parse(await readFile(path.join(DATA_DIR, 'summary.json'), 'utf8'))
  if (summary.source !== 'mock' && summary.source !== 'spotify-export') {
    fail('summary.json source must be "mock" or "spotify-export"')
  }
  if (!Array.isArray(summary.years) || summary.years.length === 0) fail('summary.json has no years')
  const habits = JSON.parse(await readFile(path.join(DATA_DIR, 'habits.json'), 'utf8'))
  if (summary.source === 'spotify-export' && !habits.countriesIncluded && habits.countries?.length > 0) {
    fail('Countries must be empty when countriesIncluded is false')
  }
} catch (err) {
  fail(err.message)
}

if (errors > 0) {
  console.error(`\nData validation failed with ${errors} error(s).`)
  process.exit(1)
}
console.log('✓ Data validation passed (schema + privacy checks).')
