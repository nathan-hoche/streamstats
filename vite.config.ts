import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const GENERATED_DATA_DIR = path.resolve(ROOT, 'data/generated')

/**
 * If the user ran `npm run build:data`, sanitized aggregates live in
 * data/generated/ (gitignored). Serve them in dev and copy them into the
 * built dist/data/ so local builds use the real data while the committed
 * mock dataset in public/data/ stays untouched.
 */
function localDataOverride(): Plugin {
  let outDir = 'dist'
  return {
    name: 'local-data-override',
    configResolved(config) {
      outDir = config.build.outDir
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? '').split('?')[0]
        const match = url.match(/\/data\/([^/]+\.json)$/)
        if (!match) return next()
        const fileName = path.basename(decodeURIComponent(match[1]))
        const candidate = path.join(GENERATED_DATA_DIR, fileName)
        if (!existsSync(candidate)) return next()
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.setHeader('Cache-Control', 'no-store')
        res.end(readFileSync(candidate))
      })
    },
    closeBundle() {
      if (!existsSync(GENERATED_DATA_DIR)) return
      const outData = path.resolve(ROOT, outDir, 'data')
      mkdirSync(outData, { recursive: true })
      let copied = 0
      for (const file of readdirSync(GENERATED_DATA_DIR)) {
        if (!file.endsWith('.json')) continue
        copyFileSync(path.join(GENERATED_DATA_DIR, file), path.join(outData, file))
        copied += 1
      }
      if (copied > 0) {
        console.log(`\nLocal data override: copied ${copied} files from data/generated/ into dist/data/`)
      }
    },
  }
}

// BASE_PATH is set by the GitHub Pages workflow (e.g. /spotify-data-stats/).
export default defineConfig({
  plugins: [react(), tailwindcss(), localDataOverride()],
  base: process.env.BASE_PATH || '/',
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
