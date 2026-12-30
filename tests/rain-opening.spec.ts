import { expect, test } from '@playwright/test'
import type { Request } from '@playwright/test'

const intro = 'I’m Rezaa, a software engineer.'
const accessibleTitle = /^Re: Rezaa, software engineer$/i
const model = /\/ellen-scene(?:-[\w-]+)?\.glb(?:\?.*)?$/

test.describe('phone layout before hydration', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } })

  test('keeps the intro near the title without hiding either', async ({ page }) => {
    await page.goto('/')
    const heading = page.getByRole('heading', { level: 1, name: accessibleTitle })
    const paragraph = page.getByText(intro, { exact: true })
    await expect(heading).toBeInViewport()
    await expect(paragraph).toBeInViewport()
    const title = (await heading.boundingBox())!
    const line = (await paragraph.boundingBox())!

    expect(Math.abs(title.y - line.y)).toBeLessThan(line.height)
  })
})

test('keeps the opening readable when the model download fails', async ({ page }) => {
  const isModelFetch = (request: Request) =>
    request.resourceType() === 'fetch' && model.test(request.url())
  await page.route(model, (route) =>
    isModelFetch(route.request()) ? route.abort('failed') : route.fallback(),
  )
  const failure = page.waitForEvent('requestfailed', isModelFetch)
  await page.goto('/')
  await failure

  await expect(page.getByRole('heading', { level: 1, name: accessibleTitle })).toBeVisible()
  await expect(page.getByText(intro, { exact: true })).toBeVisible()
  await expect(page.locator('main canvas')).toHaveCSS('opacity', '0')
})

test('plays rain only with motion on and remembers turning it off', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 480, height: 300 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const canvas = page.locator('main canvas')
  const motion = page.getByRole('switch', { name: 'Motion' })
  await expect(canvas).toHaveClass(/\bopacity-100\b/, { timeout: 40_000 })
  await expect(motion).not.toBeChecked()

  // Sample the sky above the title, away from the switch and devtools.
  const frame = () =>
    page.screenshot({ animations: 'disabled', clip: { x: 90, y: 4, width: 230, height: 30 } })
  const still = await frame()
  expect((await frame()).equals(still)).toBe(true)

  await motion.press('Space')
  await expect(motion).toBeChecked()
  const playing = await frame()
  await expect.poll(async () => (await frame()).equals(playing), { timeout: 25_000 }).toBe(false)

  await motion.press('Space')
  await expect(motion).not.toBeChecked()
  const paused = await frame()
  expect((await frame()).equals(paused)).toBe(true)

  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(motion).not.toBeChecked()
})
