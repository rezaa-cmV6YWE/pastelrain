import { once } from 'node:events'

import { expect, test } from '@playwright/test'
import type { Page, Request } from '@playwright/test'

const intro = 'I’m Rezaa, a software engineer.'
const accessibleTitle = /^Re: Rezaa, software engineer$/i
const model = /\/ellen-scene(?:-[\w-]+)?\.glb(?:\?.*)?$/
const splash = 'Loading the rain…'
const isModelFetch = (request: Request) =>
  request.resourceType() === 'fetch' && model.test(request.url())

async function holdModel(page: Page) {
  const release = new AbortController()
  const waiting = once(release.signal, 'abort')
  await page.route(model, async (route) => {
    if (!isModelFetch(route.request())) return route.fallback()
    await waiting
    return route.abort('failed')
  })
  return () => release.abort()
}

test.describe('phone layout before hydration', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } })

  test('keeps the intro near the title without hiding either', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByText(splash)).toBeHidden()
    const pictures = page.locator('main picture img').filter({ visible: true })
    await expect(pictures).toHaveJSProperty('naturalWidth', 600)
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
  await page.route(model, (route) =>
    isModelFetch(route.request()) ? route.abort('failed') : route.fallback(),
  )
  const failure = page.waitForEvent('requestfailed', isModelFetch)
  await page.goto('/')
  await failure

  await expect(page.getByText(splash)).toBeHidden()
  await expect(page.locator('main picture img')).toHaveJSProperty('naturalWidth', 1440)
  await expect(page.getByRole('heading', { level: 1, name: accessibleTitle })).toBeVisible()
  await expect(page.getByText(intro, { exact: true })).toBeVisible()
  await expect(page.locator('main canvas')).toHaveCount(0)
  await expect(page.getByRole('switch', { name: 'Full motion' })).not.toBeChecked()
})

test('lets keyboard users leave the splash while the model is still loading', async ({ page }) => {
  const release = await holdModel(page)
  try {
    const requested = page.waitForRequest(isModelFetch)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await requested
    const status = page.getByRole('status').filter({ hasText: splash })
    const proceed = page.getByRole('button', { name: 'Continue to site' })
    await expect(status).toBeVisible()
    await expect(page.getByRole('switch', { name: 'Full motion' })).toBeHidden()
    const canceled = page.waitForEvent('requestfailed', isModelFetch)
    await proceed.press('Enter')

    await canceled
    await expect(page.getByText(splash)).toBeHidden()
    await expect(page.locator('main canvas')).toHaveCount(0)
    await expect(page.getByRole('heading', { level: 1, name: accessibleTitle })).toBeFocused()
    await expect(page.getByText(intro, { exact: true })).toBeVisible()
  } finally {
    release()
  }
})

test('reveals the intro after the loading deadline without a model response', async ({ page }) => {
  const release = await holdModel(page)
  try {
    await page.clock.install()
    const requested = page.waitForRequest(isModelFetch)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await requested
    await expect(page.getByText(splash)).toBeVisible()

    const canceled = page.waitForEvent('requestfailed', isModelFetch)
    await page.clock.fastForward(12_000)
    await canceled
    await expect(page.getByText(splash)).toBeHidden()
    await expect(page.locator('main canvas')).toHaveCount(0)
    await expect(page.getByText(intro, { exact: true })).toBeVisible()
  } finally {
    release()
  }
})

test('clears the glass as the model arrives, without a content length', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pr-motion', 'full'))
  // Playwright can only answer whole, so the page's own fetch hands over half a model and waits.
  await page.addInitScript(() => {
    const { fetch } = window
    window.fetch = async (input, init) => {
      const url = input instanceof Request ? input.url : String(input)
      if (!url.includes('ellen-scene')) return fetch(input, init)
      const half = new ReadableStream({
        start: (controller) => controller.enqueue(new Uint8Array(2_400_000)),
      })
      return new Response(half)
    }
  })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  const blur = () =>
    page
      .locator('.pr-rain-glass')
      .evaluate((glass) => Number.parseFloat(getComputedStyle(glass).backdropFilter.slice(5)))
  const fogged = await blur()
  await expect.poll(blur).toBeLessThan(fogged)
  await expect.poll(blur).toBeGreaterThan(10)
  await expect(page.getByText(splash)).toBeVisible()
})

test('flies the title over an opaque live frame, which then keeps it', async ({ page }) => {
  test.setTimeout(45_000)
  await page.setViewportSize({ width: 480, height: 300 })
  await page.addInitScript(() => localStorage.setItem('pr-motion', 'full'))
  const frames: { opacity: string; moves: boolean }[] = []
  await page.exposeFunction('recordRainReveal', (frame: (typeof frames)[number]) =>
    frames.push(frame),
  )
  await page.addInitScript(() => {
    document.addEventListener('transitionrun', (event) => {
      if (!(event.target instanceof Element) || event.propertyName !== 'backdrop-filter') return
      if (!event.target.matches('[data-phase="revealing"] .pr-rain-glass')) return
      const canvas = document.querySelector('main canvas')
      if (!canvas) return
      const mark = document.querySelector('.pr-splash-mark')
      const flight = mark?.getAnimations()[0]?.effect as KeyframeEffect | null
      const frame = {
        opacity: getComputedStyle(canvas).opacity,
        moves: !!flight?.getKeyframes().at(-1)?.transform,
      }
      if ('recordRainReveal' in window && typeof window.recordRainReveal === 'function')
        window.recordRainReveal(frame)
    })
  })

  await page.goto('/')
  // the last loading step's blur can start in the same frame as the reveal's
  await expect.poll(() => frames.at(-1), { timeout: 20_000 }).toEqual({ opacity: '1', moves: true })
  expect(frames.every((frame) => frame.opacity === '1' && frame.moves)).toBe(true)
  await expect(page.getByText(splash)).toBeHidden({ timeout: 12_000 })

  // The canvas covers the HTML title, so only a painted one shows: pink is red over blue sky.
  await page.waitForTimeout(500)
  const box = (await page.locator('h1 > span[aria-hidden]').boundingBox())!
  const shot = await page.screenshot({ clip: box })
  const pink = await page.evaluate(
    async (png) => {
      const image = await createImageBitmap(await (await fetch(png)).blob())
      const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d')!
      ctx.drawImage(image, 0, 0)
      const { data } = ctx.getImageData(0, 0, image.width, image.height)
      let count = 0
      for (let i = 0; i < data.length; i += 4)
        if (data[i] > 215 && data[i] > data[i + 2] + 8) count++
      return count / (data.length / 4)
    },
    `data:image/png;base64,${shot.toString('base64')}`,
  )
  expect(pink).toBeGreaterThan(0.08)
})

test('uses moving drizzle over the still in reduced mode and loads 3D only in full mode', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 480, height: 300 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const modelRequests: string[] = []
  page.on('request', (request) => {
    if (isModelFetch(request)) modelRequests.push(request.url())
  })
  await page.goto('/')
  const canvas = page.locator('main canvas')
  const motion = page.getByRole('switch', { name: 'Full motion' })
  const drizzle = page.locator('main .pr-drizzle')
  await expect(page.getByText(splash)).toBeHidden()
  await expect(motion).not.toBeChecked()
  await expect(page.locator('main picture img')).toHaveJSProperty('naturalWidth', 1440)
  await expect(canvas).toHaveCount(0)
  await expect(drizzle).toBeVisible()
  const position = (await drizzle.boundingBox())!.y
  await expect.poll(async () => (await drizzle.boundingBox())!.y).not.toBe(position)
  expect(modelRequests).toEqual([])

  // Sample the sky above the title, away from the switch and devtools.
  const frame = () =>
    page.screenshot({ animations: 'disabled', clip: { x: 90, y: 4, width: 230, height: 30 } })

  await motion.press('Space')
  await expect(motion).toBeChecked()
  await expect(canvas).toHaveClass(/\bopacity-100\b/, { timeout: 40_000 })
  await expect(drizzle).toHaveCount(0)
  expect(modelRequests).toHaveLength(1)
  const playing = await frame()
  await expect.poll(async () => (await frame()).equals(playing), { timeout: 25_000 }).toBe(false)

  await motion.press('Space')
  await expect(motion).not.toBeChecked()
  await expect(canvas).toHaveCount(0)
  await expect(drizzle).toBeVisible()

  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(motion).not.toBeChecked({ timeout: 15_000 })
  await expect(drizzle).toBeVisible()
  expect(modelRequests).toHaveLength(1)
})
