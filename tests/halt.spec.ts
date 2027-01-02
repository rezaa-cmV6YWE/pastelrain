import { expect, test, type Page } from '@playwright/test'

import { contrast, pinkPart } from './page'

const lost = '/no/such/page'
const heading = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name, exact: true })
const home = (page: Page) => page.getByRole('link', { name: 'Back to the start' })
const motion = (page: Page) => page.getByRole('switch', { includeHidden: true })

type Box = { x: number; y: number; width: number; height: number }

const apart = (a: Box, b: Box) =>
  a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y

/** The mark, the umbrella and the text are on the screen and clear of each other, and the page doesn't scroll. */
async function expectFit(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  const [mark, still, note, bar] = await Promise.all(
    ['.pr-halt-mark span', '.pr-halt-spot img', '.pr-halt-note', 'main > .fixed'].map(
      async (selector) => (await page.locator(selector).boundingBox())!,
    ),
  )
  const { width, height } = page.viewportSize()!
  for (const box of [mark, still, note, bar]) {
    const inside =
      box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height
    expect(inside, `${JSON.stringify(box)} on the screen`).toBe(true)
  }
  expect(apart(note, mark), 'text and mark').toBe(true)
  expect(apart(note, still), 'text and umbrella').toBe(true)
  expect(apart(mark, bar), 'mark and top bar').toBe(true)
  expect(still.width).toBeGreaterThan(100)
  expect(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight)).toBe(false)
}

test('answers 404 and keeps the page out of search results', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const response = await page.goto(lost)
  expect(response!.status()).toBe(404)
  await expect(page).toHaveTitle('Nothing here but rain · Re:')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
})

for (const [width, height] of [
  [1440, 900],
  [1024, 768],
  [844, 390],
  [568, 320],
  [480, 300],
  [768, 1024],
  [390, 844],
  [320, 568],
  [280, 653],
]) {
  test(`fits the still page and keeps it readable at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(lost)
    await expect(motion(page)).toBeVisible()
    await expect(page.locator('.pr-drizzle')).toBeVisible()
    await expect(page.locator('main canvas')).toHaveCount(0)
    await expectFit(page)
    for (const text of [
      heading(page, 'Nothing here but rain.'),
      page.getByText('This page is gone, or it was never here.'),
      home(page),
    ])
      expect.soft(await contrast(page, text)).toBeGreaterThan(4.5)
    const resume = page.getByRole('link', { name: 'Download résumé' })
    expect.soft(await contrast(page, resume)).toBeGreaterThan(3)
  })
}

test('rains over the umbrella in full motion, without loading the girl', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 480, height: 300 })
  await page.addInitScript(() => localStorage.setItem('pr-motion', 'full'))
  const girl: string[] = []
  page.on('request', (request) => {
    if (/ellen-(scene|toon)|GLTFLoader/.test(request.url())) girl.push(request.url())
  })
  await page.goto(lost)
  await expect(page.locator('main canvas')).toHaveClass(/\bopacity-100\b/, { timeout: 60_000 })
  await expect(page.locator('main canvas')).toHaveCSS('opacity', '1')
  const box = (await page.locator('.pr-halt-mark span').boundingBox())!
  expect(await pinkPart(page, box)).toBeGreaterThan(0.08)
  const before = await page.screenshot()
  await page.waitForTimeout(1500)
  expect((await page.screenshot()).equals(before)).toBe(false)
  for (const text of [heading(page, 'Nothing here but rain.'), home(page)])
    expect.soft(await contrast(page, text)).toBeGreaterThan(4.5)
  expect(girl).toEqual([])
})

test('keeps the picture when the scene does not load', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pr-motion', 'full'))
  await page.route('**/halt-scene/scene.ts*', (route) => route.abort('failed'))
  await page.goto(lost)
  await expect(motion(page)).not.toBeChecked()
  await expect(page.locator('main canvas')).toHaveCount(0)
  await expect(page.locator('.pr-halt-spot img')).toHaveJSProperty('naturalWidth', 1020)
  await expect(heading(page, 'Nothing here but rain.')).toBeVisible()
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('has the text, the umbrella, the way back and the résumé', async ({ page }) => {
    await page.goto(lost)
    await expect(heading(page, 'Nothing here but rain.')).toBeVisible()
    await expect(page.locator('.pr-halt-spot img')).toBeVisible()
    await expect(home(page)).toHaveAttribute('href', '/')
    await home(page).click({ trial: true })
    await page.getByRole('link', { name: 'Download résumé' }).click({ trial: true })
    await expect(motion(page)).toBeHidden()
  })
})

test('shows the error page when a page breaks, and recovers on “Try again”', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(lost)
  await expect(motion(page)).toBeVisible()
  // the home page's component, broken until the window is dry
  await page.route(/routes\/index\.tsx\?.*tsr-split=component/, (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `export const component = () => { if (!window.dry) throw new Error('wet'); return 'dry' }`,
    }),
  )
  await home(page).click()
  await expect(heading(page, 'The rain got in.')).toBeVisible()
  await expect(page.locator('.pr-halt-mark')).toHaveText('500')
  await expect(home(page)).toBeVisible()
  for (const [width, height] of [
    [280, 653],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    await expectFit(page)
  }
  await page.evaluate(() => Object.assign(window, { dry: true }))
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.locator('body')).toContainText('dry', { useInnerText: true })
  await expect(heading(page, 'The rain got in.')).toHaveCount(0)
})
