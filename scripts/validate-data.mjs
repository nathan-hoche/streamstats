#!/usr/bin/env node
/**
 * Privacy + schema guard for generated dashboard data.
 * Validates the committed mock data in public/data/ and, when present,
 * local sanitized data in data/generated/. Runs before every build / in CI.
 */
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'

const DATA_DIR = path.resolve('public/data')
const LOCAL_DATA_DIR = path.resolve('data/generated')
const REQUIRED_FILES = [
  'summary.json',
  'timeline.json',
  'artists.json',
  'tracks.json',
  'albums.json',
  'catalog-artists.json',
  'catalog-tracks.json',
  'catalog-albums.json',
  'habits.json',
]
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

async function exists(dir) {
  try {
    await readdir(dir)
    return true
  } catch {
    return false
  }
}

async function validateDir(dir, label, required) {
  const rel = path.relative(process.cwd(), dir) || '.'
  const files = await readdir(dir)
  if (required) {
    for (const requiredFile of REQUIRED_FILES) {
      if (!files.includes(requiredFile)) fail(`Missing ${rel}/${requiredFile}`)
    }
  }

  for (const file of files.filter((f) => f.endsWith('.json'))) {
    const raw = await readFile(path.join(dir, file), 'utf8')
    let json
    try {
      json = JSON.parse(raw)
    } catch {
      fail(`${rel}/${file} is not valid JSON`)
      continue
    }
    const hit = hasForbiddenKey(json)
    if (hit) fail(`${rel}/${file} contains forbidden key: ${hit}`)
  }

  try {
    const summary = JSON.parse(await readFile(path.join(dir, 'summary.json'), 'utf8'))
    if (summary.source !== 'mock' && summary.source !== 'spotify-export') {
      fail(`${label}: summary.json source must be "mock" or "spotify-export"`)
    }
    if (!Array.isArray(summary.years) || summary.years.length === 0) {
      fail(`${label}: summary.json has no years`)
    }
    const habits = JSON.parse(await readFile(path.join(dir, 'habits.json'), 'utf8'))
    if (summary.source === 'spotify-export' && !habits.countriesIncluded && habits.countries?.length > 0) {
      fail(`${label}: countries must be empty when countriesIncluded is false`)
    }
    console.log(`✓ ${label} valid (${rel}, source: ${summary.source})`)
  } catch (err) {
    fail(`${label}: ${err.message}`)
  }
}

try {
  await validateDir(DATA_DIR, 'Public mock data', true)
  if (await exists(LOCAL_DATA_DIR)) {
    await validateDir(LOCAL_DATA_DIR, 'Local generated data', true)
  }
} catch (err) {
  fail(err.message)
}

if (errors > 0) {
  console.error(`\nData validation failed with ${errors} error(s).`)
  process.exit(1)
}
console.log('✓ Data validation passed (schema + privacy checks).')
