import { readFile } from 'node:fs/promises'

import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

const splash = 'Loading the rain…'
const about = (page: Page) => page.locator('#about')
const hello = (page: Page) => about(page).getByRole('link', { name: 'Say hello' })
const resume = (page: Page) => about(page).getByRole('link', { name: 'Download résumé' })
const inAbout = (page: Page) =>
  page.evaluate(() => document.querySelector('#about')!.contains(document.activeElement))

async function openCalm(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.getByText(splash)).toBeHidden()
}

/** Waits out the fade of a link's colour. */
const settled = (link: Locator) =>
  link.evaluate((el) =>
    Promise.allSettled(el.getAnimations({ subtree: true }).map((fade) => fade.finished)),
  )

/** The text's contrast with the brightest pixel behind it, as rendered. */
async function contrast(page: Page, text: Locator) {
  await settled(text)
  const { colour, clip } = await text.evaluate((el) => {
    const range = document.createRange()
    range.selectNodeContents(el)
    const { x, y, width, height } = range.getBoundingClientRect()
    return { colour: getComputedStyle(el).color, clip: { x, y, width, height } }
  })
  const hidden = await page.addStyleTag({
    content: '#about * { color: transparent !important; transition: none !important }',
  })
  const shot = await page.screenshot({ clip })
  await hidden.evaluate((style) => (style as Element).remove())
  return page.evaluate(
    async ([png, ink]) => {
      const image = await createImageBitmap(await (await fetch(png)).blob())
      const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d')!
      const brightest = () => {
        const { data } = ctx.getImageData(0, 0, image.width, image.height)
        let most = 0
        for (let i = 0; i < data.length; i += 4) {
          const [r, g, b] = [data[i], data[i + 1], data[i + 2]].map((byte) =>
            byte <= 10 ? byte / 255 / 12.92 : ((byte / 255 + 0.055) / 1.055) ** 2.4,
          )
          most = Math.max(most, 0.2126 * r + 0.7152 * g + 0.0722 * b)
        }
        return most
      }
      ctx.drawImage(image, 0, 0)
      const behind = brightest()
      ctx.fillStyle = ink
      ctx.fillRect(0, 0, image.width, image.height)
      return (brightest() + 0.05) / (behind + 0.05)
    },
    [`data:image/png;base64,${shot.toString('base64')}`, colour],
  )
}

for (const [width, height] of [
  [1440, 900],
  [1024, 768],
  [844, 390],
  [390, 844],
  [320, 568],
  // a folded phone
  [280, 653],
]) {
  test(`fits the slip beside her and keeps it readable at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await openCalm(page)
    await about(page).evaluate((section) => section.scrollIntoView())
    await expect(page.locator('main img[src*="shy"]')).toHaveCSS('opacity', '1')

    // her face is in the left half of a wide screen, the upper half of a tall one
    const slip = (await about(page).locator('.pr-slip').boundingBox())!
    if (width > height) expect(slip.x).toBeGreaterThan(width / 2)
    else expect(slip.y).toBeGreaterThanOrEqual(height / 2 - 1)
    expect(slip.x + slip.width).toBeLessThanOrEqual(width)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)

    const heading = about(page).getByRole('heading', { level: 2 })
    await heading.scrollIntoViewIfNeeded()
    expect(await contrast(page, heading)).toBeGreaterThan(4.5)
    const paragraph = about(page).getByRole('paragraph')
    await paragraph.scrollIntoViewIfNeeded()
    expect(await contrast(page, paragraph)).toBeGreaterThan(4.5)

    await resume(page).scrollIntoViewIfNeeded()
    const first = (await hello(page).boundingBox())!
    const second = (await resume(page).boundingBox())!
    // side by side, or one below the other
    const apart = Math.max(second.x - (first.x + first.width), second.y - (first.y + first.height))
    expect(apart).toBeGreaterThanOrEqual(0)
    for (const link of [hello(page), resume(page)]) {
      await expect(link).toBeInViewport({ ratio: 1 })
      await page.mouse.move(0, 0)
      expect(await contrast(page, link)).toBeGreaterThan(4.5)
      const plain = await link.evaluate((el) => getComputedStyle(el).color)
      await link.hover()
      await settled(link)
      await expect(link).not.toHaveCSS('color', plain)
      expect(await contrast(page, link)).toBeGreaterThan(4.5)
    }
  })
}

test('downloads the résumé as a PDF and opens an email', async ({ page }) => {
  await openCalm(page)
  await expect(hello(page)).toHaveAttribute('href', /^mailto:[^@\s]+@[^@\s]+$/)
  const downloading = page.waitForEvent('download')
  await resume(page).click()
  const download = await downloading
  expect(download.suggestedFilename()).toMatch(/\.pdf$/)
  const file = await readFile(await download.path())
  expect(file.subarray(0, 5).toString()).toBe('%PDF-')
})

test('keeps the keyboard out of About under the splash, then lets it in', async ({ page }) => {
  // never answered: the splash stays until it is skipped
  await page.route(/\/ellen-scene(?:-[\w-]+)?\.glb/, (route) =>
    route.request().resourceType() === 'fetch' ? undefined : route.fallback(),
  )
  const requested = page.waitForRequest(
    (request) => request.resourceType() === 'fetch' && request.url().includes('ellen-scene'),
  )
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await requested
  const proceed = page.getByRole('button', { name: 'Continue to site' })
  await proceed.focus()
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab')
    expect(await inAbout(page)).toBe(false)
  }

  await proceed.press('Enter')
  await expect(page.getByText(splash)).toBeHidden()
  await expect(async () => {
    await page.keyboard.press('Tab')
    expect(await inAbout(page)).toBe(true)
  }).toPass({ intervals: [50] })
  await expect(hello(page)).toBeFocused()
  await expect(hello(page)).toBeInViewport({ ratio: 1 })
})

test('counts reaching About once', async ({ page }) => {
  const events: string[] = []
  await page.exposeFunction('count', (event: string) => events.push(event))
  await page.addInitScript({ content: 'window.umami = { track: (event) => window.count(event) }' })
  await openCalm(page)
  const line = page.getByText('I’m Rezaa, a software engineer.', { exact: true })
  expect(events).toEqual([])
  for (let i = 0; i < 2; i++) {
    await about(page).evaluate((section) => section.scrollIntoView())
    await expect(line).toHaveCSS('opacity', '0')
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect(line).toHaveCSS('opacity', '1')
  }
  expect(events).toEqual(['reach-about'])
})

test.describe('on a touch screen', () => {
  test.use({ viewport: { width: 300, height: 480 }, isMobile: true, hasTouch: true })

  test('one swipe plays on to About, and one swipe back returns to the opening', async ({
    page,
  }) => {
    test.setTimeout(150_000)
    await page.addInitScript(() => localStorage.setItem('pr-motion', 'full'))
    await page.goto('/')
    // the loading and the software renderer's stall
    await expect(page.getByText(splash)).toBeHidden({ timeout: 60_000 })
    await expect(page.locator('main canvas')).toHaveClass(/\bopacity-100\b/)

    const client = await page.context().newCDPSession(page)
    const swipe = async (from: number, to: number) => {
      const at = (part: number) => [{ x: 150, y: from + (to - from) * part }]
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) })
      for (const part of [0.25, 0.5, 0.75, 1])
        await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(part) })
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    const scrolled = () => page.evaluate(() => window.scrollY)

    await swipe(360, 240)
    await expect.poll(scrolled, { timeout: 15_000 }).toBe(480)
    await expect(about(page).getByRole('heading', { level: 2 })).toBeInViewport()
    await swipe(120, 240)
    await expect.poll(scrolled, { timeout: 15_000 }).toBe(0)
  })
})
