/**
 * GitHub Pages helper: copies index.html to 404.html so client-side routes
 * work when refreshing deep links, and makes sure .nojekyll is present.
 */
import { copyFile, writeFile, access } from 'node:fs/promises'

await copyFile('dist/index.html', 'dist/404.html')
try {
  await access('dist/.nojekyll')
} catch {
  await writeFile('dist/.nojekyll', '')
}
console.log('Postbuild: wrote dist/404.html and verified dist/.nojekyll')
