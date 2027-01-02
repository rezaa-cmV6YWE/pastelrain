import { once } from 'node:events'
import { statSync } from 'node:fs'

import { expect, test } from '@playwright/test'
import type { Page, Request } from '@playwright/test'
import sharp from 'sharp'

import { openCalm, openFull, pinkPart, scrolled, splash } from './page'

const intro = 'I’m Rezaa, a software engineer.'
const accessibleTitle = /^Re: Rezaa, software engineer$/i
const model = /\/ellen-scene(?:-[\w-]+)?\.glb(?:\?.*)?$/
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

  test('has the About text and a résumé link that can be clicked', async ({ page }) => {
    await page.goto('/')
    const title = page.getByRole('heading', { level: 2, name: /^A software engineer who/ })
    await title.scrollIntoViewIfNeeded()
    await expect(title).toBeInViewport()
    const link = page.locator('#about').getByRole('link', { name: 'Download résumé' })
    await expect(link).toHaveAttribute('href', '/resume.pdf')
    await link.click({ trial: true })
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
  await expect(page.locator('main picture img[src*="rain-landscape"]')).toHaveJSProperty(
    'naturalWidth',
    1440,
  )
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

test('clears the glass and fills the bar as the model arrives, without a content length', async ({
  page,
}) => {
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
  const bar = page.getByRole('progressbar', { name: 'Loading the rain' })
  /** how much of it is filled */
  const filled = () =>
    page.locator('.pr-splash-bar').evaluate((track) => {
      const { left, width } = track.getBoundingClientRect()
      return (track.lastElementChild!.getBoundingClientRect().right - left) / width
    })
  const fogged = await blur()
  await expect.poll(blur).toBeLessThan(fogged)
  await expect.poll(blur).toBeGreaterThan(10)
  const loaded = () => bar.evaluate((progress: HTMLProgressElement) => progress.value)
  // three quarters of the bar are the download
  const half = (2_400_000 / statSync('src/assets/ellen-scene.glb').size) * 0.75
  await expect.poll(loaded).toBeCloseTo(half, 3)
  await expect.poll(filled).toBeCloseTo(half, 2)
  await expect(page.getByText(splash)).toBeVisible()
})

test('flies the title over an opaque live frame, which then keeps it', async ({ page }) => {
  test.setTimeout(90_000)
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
  // the software renderer stalls on its first frames, for up to 25 s on a busy machine
  await expect(page.getByText(splash)).toBeHidden({ timeout: 30_000 })

  // The canvas covers the HTML title, so only a painted one shows.
  await page.waitForTimeout(500)
  const box = (await page.locator('h1 > span[aria-hidden]').boundingBox())!
  expect(await pinkPart(page, box)).toBeGreaterThan(0.08)
})

test('one scroll plays the turn into About, and one scroll back up returns the title', async ({
  page,
}) => {
  test.setTimeout(150_000)
  await page.setViewportSize({ width: 480, height: 300 })
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  await openFull(page)
  const box = (await page.locator('h1 > span[aria-hidden]').boundingBox())!
  // the stem of the “R”: below the devtools' button, and clear of her pink skin and hair at About
  const letter = { x: box.x, y: 72, width: box.width * 0.18, height: 48 }

  await page.mouse.move(240, 150)
  await page.mouse.wheel(0, 100)
  await expect.poll(() => scrolled(page), { timeout: 15_000 }).toBe(300)
  await expect(page.getByText(intro, { exact: true })).toHaveCSS('opacity', '0')
  await expect.poll(() => pinkPart(page, letter), { timeout: 15_000 }).toBeLessThan(0.01)
  // left of the panel
  const close = () => page.screenshot({ clip: { x: 0, y: 0, width: 192, height: 300 } })
  const before = await close()
  await page.waitForTimeout(1500)
  expect((await close()).equals(before)).toBe(false)

  await page.mouse.wheel(0, -100)
  await expect.poll(() => scrolled(page), { timeout: 15_000 }).toBe(0)
  await expect.poll(() => pinkPart(page, letter), { timeout: 15_000 }).toBeGreaterThan(0.08)
  expect(errors).toEqual([])
})

test('lets a phone scroll all the way to the last section with its toolbar collapsed', async ({
  page,
}) => {
  await page.setViewportSize({ width: 430, height: 932 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.getByText(splash)).toBeHidden()
  const past = await page.evaluate(() => {
    const { style } = document.documentElement
    style.setProperty('--screen', '800px')
    style.setProperty('--view-h', '932px')
    window.scrollTo(0, document.documentElement.scrollHeight)
    return document.querySelector('#contact')!.getBoundingClientRect().top
  })
  expect(past).toBeLessThanOrEqual(0)
})

test('hides the next section’s title behind Safari’s clear toolbar until it scrolls in', async ({
  page,
}) => {
  // an iPhone's: the page shows on down to the foot of the screen, 58px past a section
  await page.setViewportSize({ width: 402, height: 812 })
  await openCalm(page)
  await page.addStyleTag({
    content: ':root { --screen: 714px !important; --view-h: 754px !important }',
  })
  const title = (name: string) => page.getByRole('heading', { level: 2, name, exact: true })
  const rest = (id: string) => page.locator(id).evaluate((section) => section.scrollIntoView())

  await rest('#skills')
  await expect(title('Projects')).toBeInViewport()
  await expect(title('Projects')).toHaveCSS('opacity', '0')
  // the scene's colour goes on there, and not the page's darker one
  const strip = await sharp(
    await page.screenshot({ clip: { x: 0, y: 760, width: 402, height: 50 } }),
  ).stats()
  const [red, green, blue] = strip.channels.map(({ mean }) => Math.round(mean))
  expect([red, green, blue]).toEqual([71, 90, 146])
  await rest('#projects')
  await expect(title('Projects')).toHaveCSS('opacity', '1')
  await expect(title('Experience')).toBeInViewport()
  await expect(title('Experience')).toHaveCSS('opacity', '0')
  await rest('#experience')
  await expect(title('Experience')).toHaveCSS('opacity', '1')
})

test('shows the close-up as an image in reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const modelRequests: string[] = []
  page.on('request', (request) => {
    if (isModelFetch(request)) modelRequests.push(request.url())
  })
  await page.goto('/')
  await expect(page.getByText(splash)).toBeHidden()
  const image = page.locator('main img[src*="shy"]')
  const line = page.getByText(intro, { exact: true })

  await page.locator('#about').evaluate((about) => about.scrollIntoView())
  await expect(image).toHaveCSS('opacity', '1')
  await expect(image).toHaveJSProperty('naturalWidth', 1192)
  await expect(line).toHaveCSS('opacity', '0')
  await expect(page.locator('main canvas')).toHaveCount(0)
  expect(modelRequests).toEqual([])

  await page.evaluate(() => window.scrollTo(0, 0))
  await expect(line).toHaveCSS('opacity', '1')
  await expect(image).toHaveCSS('opacity', '0')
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
  await expect(page.locator('main picture img[src*="rain-landscape"]')).toHaveJSProperty(
    'naturalWidth',
    1440,
  )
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
