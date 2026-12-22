import { expect, test, type Page } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const FIXTURE_PATH = path.resolve(
  __dirname,
  '../fixtures/Streaming_History_Audio_2024_smoke.json',
)

const pageErrors = new WeakMap<Page, string[]>()

test.beforeEach(async ({ page }) => {
  const errors: string[] = []
  pageErrors.set(page, errors)
  page.on('pageerror', (error) => errors.push(error.message))

  // Keep the smoke test hermetic: allow only the local preview server and
  // abort third-party artwork/oEmbed requests so the UI exercises its fallbacks.
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') {
      return route.continue()
    }
    return route.abort()
  })
})

test.afterEach(async ({ page }) => {
  expect(pageErrors.get(page) ?? []).toEqual([])
})

test('overview renders demo totals, lazy chart and artwork fallback', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'Your listening story' })).toBeVisible()
  await expect(page.getByText('82,150 streams')).toBeVisible()

  // The chart is lazy-loaded after the overview shell renders.
  await expect(page.locator('.recharts-surface').first()).toBeVisible()

  // Remote artwork is blocked above, so covers must fall back to initials.
  await expect(page.locator('div[aria-hidden="true"] span').first()).toBeVisible()
})

test('explorer loads the full catalog, paginates and searches', async ({ page }) => {
  await page.goto('/explorer')

  await expect(page.getByText('Showing 1–12 of 1,715')).toBeVisible()
  await expect(page.locator('tbody tr')).toHaveCount(12)

  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByText('Showing 13–24 of 1,715')).toBeVisible()

  await page.getByPlaceholder('Search tracks, artists or albums…').fill('Useless')
  await expect(page.getByText(/Showing 1–\d+ of \d+/)).toBeVisible()
  await expect(page.locator('tbody tr').first()).toContainText('Useless')
})

test('try your data imports a synthetic export and resets to demo data', async ({ page }) => {
  await page.goto('/import')
  await expect(page.getByRole('heading', { name: 'Try your own Spotify data' })).toBeVisible()

  await page
    .locator('input[type="file"][accept=".json,application/json"]')
    .setInputFiles(FIXTURE_PATH)

  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByText('2 streams')).toBeVisible()
  await expect(page.getByText('Smoke Test Track One').first()).toBeVisible()
  await expect(page.getByText('Browser session').first()).toBeVisible()

  await page.locator('a[href="/import"]:visible').first().click()
  await expect(page.getByRole('heading', { name: 'Your data is loaded' })).toBeVisible()
  await page.getByRole('button', { name: 'Back to demo data' }).click()

  await expect(page.getByRole('heading', { name: 'Try your own Spotify data' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Your data is loaded' })).not.toBeVisible()

  await page.locator('a[href="/"]:visible').first().click()
  await expect(page.getByText('82,150 streams')).toBeVisible()
})
