#!/usr/bin/env node
/**
 * Enrich sanitized data in data/generated/ with Spotify album covers and
 * artist photos using Spotify's public oEmbed endpoints (no API key needed).
 *
 * Usage: npm run enrich:images [-- --no-images? no] [--dir data/generated]
 */
import path from 'node:path'
import { enrichImages } from './lib/enrich-images.mjs'

const args = process.argv.slice(2)
const dirIdx = args.indexOf('--dir')
const dataDir = path.resolve(dirIdx >= 0 ? args[dirIdx + 1] : 'data/generated')

try {
  await enrichImages({ dataDir })
} catch (err) {
  console.error(`Image enrichment failed: ${err.message}`)
  process.exit(1)
}
