import { expect, test, type Page } from '@playwright/test'

import { ring } from '../src/components/projects/ring'
import { contrast, jumpTo, openCalm, openFull, scrolled, settled, swiper } from './page'

// Node can't import `projects.ts`, which imports its pictures
const repos = [
  'summer',
  'pastelrain-lite',
  'performai-api',
  'elix-mobile',
  'maimai-charting',
  'cosmic-bunny',
  'me',
].map((name) => `https://github.com/rezaa-cmV6YWE/${name}`)
/** What each card opens: its site if it is live, or else its repo. */
const opens = [
  'https://summer.pastelrain.com',
  'https://re.pastelrain.com',
  repos[2],
  repos[3],
  repos[4],
  'https://cosmic-bunny.rezaa.me',
  'https://rezaa.me',
]

const section = (page: Page) => page.locator('#projects')
const cards = (page: Page) => section(page).locator('.pr-card')
const top = (page: Page) =>
  section(page).evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY))

/** Where the first card is, across the screen. */
const across = (page: Page) =>
  cards(page)
    .first()
    .evaluate((el) => el.getBoundingClientRect().x)
/** How far it goes in half a second. */
async function drift(page: Page) {
  const from = await across(page)
  await page.waitForTimeout(500)
  return Math.abs((await across(page)) - from)
}
const frontCard = (page: Page) =>
  cards(page).evaluateAll((all) =>
    all.findIndex((card) => (card as HTMLElement).style.zIndex === `${all.length}`),
  )

async function openRing(page: Page) {
  await openFull(page)
  await jumpTo(page, section(page))
  await expect.poll(() => drift(page), { timeout: 20_000 }).toBeGreaterThan(1)
}

for (const [width, height] of [
  [1440, 900],
  [1024, 768],
  [844, 390],
  [768, 1024],
  [390, 844],
  [280, 653],
]) {
  test(`shows every project readably at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await openCalm(page)
    await section(page).evaluate((el) => el.scrollIntoView())
    await expect(page.locator('main img[src*="thinking"]')).toHaveCSS('opacity', '1')
    await expect(cards(page)).toHaveCount(opens.length)

    for (const [i, href] of opens.entries()) {
      const card = cards(page).nth(i)
      await card.scrollIntoViewIfNeeded()
      await expect(card.getByRole('heading').getByRole('link')).toHaveAttribute('href', href)
      const more = card.getByRole('link', { name: /^Read more about .+ on GitHub$/ })
      await expect(more).toHaveAttribute('href', repos[i])
      expect((await more.boundingBox())!.height).toBeGreaterThanOrEqual(24)
      // the title's link, which covers the card, doesn't cover it
      await more.click({ trial: true })
      // that left the mouse there, its raindrop over the text
      await page.mouse.move(0, 0)
      await expect(page.locator('.pr-raindrop')).toHaveCount(0)
      const box = (await card.boundingBox())!
      const texts = card.locator('.pr-card-row span, .pr-card a, .pr-card-summary')
      for (const el of await texts.filter({ visible: true }).all()) {
        const text = (await el.textContent())!
        const at = (await el.boundingBox())!
        expect(at.x, text).toBeGreaterThan(box.x)
        expect(at.x + at.width, text).toBeLessThan(box.x + box.width)
        expect(at.y + at.height, text).toBeLessThan(box.y + box.height)
        expect(await contrast(page, el), text).toBeGreaterThan(4.5)
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  })
}

test('a raindrop stands in for the mouse over a card’s links', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await openCalm(page)
  await section(page).evaluate((el) => el.scrollIntoView())
  const drop = page.locator('.pr-raindrop')
  // the right card, whose link is near the edge of the screen
  const title = cards(page).nth(5).getByRole('heading').getByRole('link')
  const more = cards(page)
    .nth(5)
    .getByRole('link', { name: /GitHub/ })

  await title.hover({ position: { x: 20, y: 5 } })
  await expect(drop).toHaveText('visit site')
  await expect(title).toHaveCSS('cursor', 'none')
  await more.hover()
  await expect(drop).toHaveText('view on GitHub')
  await settled(drop)
  const { x, width } = (await drop.boundingBox())!
  expect(x + width).toBeLessThanOrEqual(1024)

  await page.mouse.move(512, 400)
  await expect(drop).toHaveCount(0)
  await expect(title).toHaveCSS('cursor', 'pointer')
})

test('circles her by itself, rests under the mouse, follows a drag and opens on a click', async ({
  page,
}) => {
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 480, height: 420 })
  const events: unknown[][] = []
  await page.exposeFunction('count', (...event: unknown[]) => events.push(event))
  await page.addInitScript({
    content: 'window.umami = { track: (...args) => window.count(...args) }',
  })
  await openRing(page)

  await page.mouse.move(240, 200)
  await page.mouse.move(250, 200)
  await expect.poll(() => drift(page), { timeout: 20_000 }).toBeLessThan(0.5)

  const before = await across(page)
  await page.mouse.down()
  await page.mouse.move(330, 200, { steps: 6 })
  await expect.poll(() => across(page)).not.toBeCloseTo(before, 0)
  // held still, so it stays where it was let go
  await page.waitForTimeout(400)
  await page.mouse.up()
  await expect.poll(() => drift(page), { timeout: 20_000 }).toBeLessThan(0.5)
  expect(page.context().pages()).toHaveLength(1)
  // the click a drag ends with is not a visit
  expect(events.filter(([event]) => event === 'project-link')).toEqual([])

  await page.mouse.move(5, 5)
  await expect.poll(() => drift(page), { timeout: 20_000 }).toBeGreaterThan(1)

  // a focused project comes to the front; each has two links
  await section(page).getByRole('link').nth(3).focus()
  await page.keyboard.press('Tab')
  await expect.poll(() => frontCard(page), { timeout: 20_000 }).toBe(2)
  await page.context().route('https://github.com/**', (route) => route.fulfill({ body: '' }))
  const opened = page.waitForEvent('popup')
  await page.keyboard.press('Enter')
  await expect(await opened).toHaveURL(opens[2])
  expect(events.filter(([event]) => event === 'project-link')).toEqual([
    ['project-link', { project: expect.any(String), link: 'code' }],
  ])
})

// by its own clock: a slow machine can't look twice before the rest is over
test('glides on once a finger lets go, rests for four seconds and goes on by itself', () => {
  let now = 0
  const clock = performance.now
  performance.now = () => now
  Object.assign(globalThis, { window: globalThis })
  const finger = (x: number) =>
    ({
      pointerType: 'touch',
      isPrimary: true,
      button: 0,
      clientX: x,
      clientY: 0,
      timeStamp: now,
      currentTarget: { setPointerCapture() {} },
    }) as unknown as React.PointerEvent
  /** How far it turns in this many seconds. */
  const turned = (seconds: number) => {
    const from = ring.angle
    for (const end = now + seconds * 1000; now < end; now += 10) ring.step(0.01)
    return ring.angle - from
  }
  try {
    ring.reach = 300
    ring.press(finger(240))
    for (let x = 220; x >= 40; x -= 20) {
      now += 16
      ring.move(finger(x))
    }
    expect(ring.angle).toBeCloseTo(-200 / 300)
    ring.release(finger(40))
    expect(turned(0.5)).toBeLessThan(-0.5)
    turned(2.5)
    expect(Math.abs(turned(0.9))).toBeLessThan(0.01)
    turned(2)
    expect(turned(1)).toBeGreaterThan(0.05)
  } finally {
    performance.now = clock
    Reflect.deleteProperty(globalThis, 'window')
    ring.reach = 0
  }
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 300, height: 600 }, hasTouch: true, isMobile: true })

  test('turns under a finger across it, and leaves for Skills on a swipe down', async ({
    page,
  }) => {
    test.setTimeout(180_000)
    await openRing(page)
    const at = await top(page)
    const client = await page.context().newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
      client.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
      })
    await touch('touchStart', 240, 400)
    // further down than what leaves the section
    for (let i = 1; i <= 8; i++) await touch('touchMove', 240 - i * 25, 400 + i * 10)
    // it stays with the finger, where it would have gone on by itself
    await expect.poll(() => drift(page), { timeout: 20_000 }).toBeLessThan(0.5)
    await touch('touchEnd')
    expect(await scrolled(page)).toBe(at)

    // on the way the cards' text stays pinned over the canvas, which doesn't scroll
    const slipped = page.evaluate(async () => {
      const view = document.querySelector('.pr-ring-view')!
      const canvas = document.querySelector('main canvas')!
      const [from, screen] = [window.scrollY, window.innerHeight]
      let most = 0
      while (window.scrollY > from - screen) {
        const apart = view.getBoundingClientRect().top - canvas.getBoundingClientRect().top
        most = Math.max(most, Math.abs(apart))
        await new Promise(requestAnimationFrame)
      }
      return most
    })
    const swipe = await swiper(page)
    await swipe(200, 420)
    await expect.poll(() => scrolled(page), { timeout: 20_000 }).toBe(at - 600)
    expect(await slipped).toBeLessThan(1)
  })
})
