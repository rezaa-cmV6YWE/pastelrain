import { expect, test, type Locator, type Page } from '@playwright/test'

import { contacts } from '../src/content/contacts'
import { contrast, jumpTo, openCalm, openFull, scrolled } from './page'

const section = (page: Page) => page.locator('#contact')
const sayHi = (page: Page) => section(page).getByRole('link', { name: 'Say hi by email' })
const list = (page: Page) => section(page).locator('ul').getByRole('link')
const still = (page: Page) =>
  page.locator('main picture').filter({ has: page.locator('img[src*="waiting"]') })

/** The box around all of `items`; what holds them can be as wide as the screen. */
async function around(items: Locator) {
  const boxes = await items.evaluateAll((all) =>
    all.map((el) => el.getBoundingClientRect().toJSON()),
  )
  const x = Math.min(...boxes.map((box) => box.left))
  const y = Math.min(...boxes.map((box) => box.top))
  return {
    x,
    y,
    width: Math.max(...boxes.map((box) => box.right)) - x,
    height: Math.max(...boxes.map((box) => box.bottom)) - y,
  }
}

const email = contacts.find(({ label }) => label === 'Email')!
const links = contacts.filter((contact) => contact !== email)

async function openContact(page: Page) {
  await openCalm(page)
  await section(page).evaluate((el) => el.scrollIntoView())
  await expect(still(page)).toHaveCSS('opacity', '1')
}

for (const [width, height] of [
  [1440, 900],
  [1024, 768],
  [844, 390],
  [568, 320],
  [768, 1024],
  [390, 844],
  [320, 568],
  [360, 740],
  // the widest with the phones' layout
  [639, 960],
  [480, 300],
  [300, 480],
  // a folded phone
  [280, 653],
]) {
  test(`has every link, readable and clear of the others, at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    await openContact(page)

    await expect(sayHi(page)).toHaveAttribute('href', email.href)
    expect(await section(page).textContent()).not.toContain('@')
    await expect(list(page)).toHaveCount(links.length)
    for (const [i, { label, href }] of links.entries()) {
      const link = list(page).nth(i)
      await expect(link).toHaveText(label)
      await expect(link).toHaveAttribute('href', href)
      await expect(link).toHaveAttribute('target', '_blank')
    }

    for (const link of await list(page).all()) {
      const target = (await link.boundingBox())!
      expect(target.width).toBeGreaterThanOrEqual(44)
      expect(target.height).toBeGreaterThanOrEqual(36)
    }
    const print = section(page).locator('.pr-contact-print span')
    const parts = [
      await around(section(page).locator('h2')),
      await around(list(page)),
      await around(print),
    ]
    for (const [i, a] of parts.entries()) {
      expect(a.x).toBeGreaterThanOrEqual(0)
      expect(a.y).toBeGreaterThanOrEqual(0)
      expect(a.x + a.width).toBeLessThanOrEqual(width)
      expect(a.y + a.height).toBeLessThanOrEqual(height)
      for (const b of parts.slice(i + 1)) {
        const apart =
          a.x + a.width <= b.x ||
          b.x + b.width <= a.x ||
          a.y + a.height <= b.y ||
          b.y + b.height <= a.y
        expect(apart, `${JSON.stringify(a)} over ${JSON.stringify(b)}`).toBe(true)
      }
    }
    // the contacts are in two columns; at the right with the small print in the middle, or all in line on a phone
    const [title, contactsBox, printBox] = parts
    const columns = await list(page).evaluateAll((all) =>
      all.map((el) => el.getBoundingClientRect().x),
    )
    expect(new Set(columns).size).toBe(2)
    if (width < 640 && width / height <= 0.9) {
      const inset = await list(page)
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).paddingLeft))
      const prints = await print.evaluateAll((all) => all.map((el) => el.getBoundingClientRect().x))
      expect(contactsBox.y).toBeGreaterThanOrEqual(title.y + title.height)
      expect(Math.abs(printBox.x - title.x)).toBeLessThan(4)
      for (const [i, x] of [...new Set(columns)].entries())
        expect(Math.abs(x + inset - prints[i])).toBeLessThan(1)
    } else {
      expect(contactsBox.x).toBeGreaterThanOrEqual(title.x + title.width)
      expect(Math.abs(printBox.x + printBox.width / 2 - width / 2)).toBeLessThan(2)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)

    for (const text of await print.all())
      expect(await contrast(page, text), (await text.textContent())!).toBeGreaterThan(4.5)
    for (const link of await list(page).all()) {
      const name = (await link.getAttribute('href'))!
      await page.mouse.move(0, 0)
      expect(await contrast(page, link), name).toBeGreaterThan(4.5)
      await link.hover()
      expect(await contrast(page, link), `${name}, hovered`).toBeGreaterThan(4.5)
    }
  })
}

test('goes from “Say hi” through the list by keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openContact(page)
  await sayHi(page).focus()
  for (const link of await list(page).all()) {
    await page.keyboard.press('Tab')
    await expect(link).toBeFocused()
    await expect(link).toBeInViewport({ ratio: 1 })
  }
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    test(`has all the links at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.goto('/')
      await sayHi(page).click({ trial: true })
      await expect(list(page).filter({ visible: true })).toHaveCount(links.length)
    })
  }
})

test('counts reaching each section once, in order', async ({ page }) => {
  const events: string[] = []
  await page.exposeFunction('count', (event: string) => events.push(event))
  await page.addInitScript({ content: 'window.umami = { track: (event) => window.count(event) }' })
  await openCalm(page)
  const sections = ['about', 'skills', 'projects', 'experience', 'contact']
  for (let i = 0; i < 2; i++) {
    for (const id of sections) {
      await page.locator(`#${id}`).evaluate((el) => el.scrollIntoView())
      if (i === 0) await expect.poll(() => events.at(-1)).toBe(`reach-${id}`)
    }
  }
  await expect(still(page)).toHaveCSS('opacity', '1')
  expect(events).toEqual(sections.map((id) => `reach-${id}`))
})

test('plays on from Experience to where she waits, and back', async ({ page }) => {
  test.setTimeout(240_000)
  await page.setViewportSize({ width: 480, height: 300 })
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  await openFull(page)
  const last = await page
    .locator('#contact')
    .evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY))
  await jumpTo(page, page.locator('#experience'))
  // it is taller than this screen, so a key plays on only from its end
  await page.evaluate((y) => window.scrollTo(0, y), last - 300)
  await expect.poll(() => scrolled(page)).toBe(last - 300)
  // it has to rest before a key counts again
  await page.waitForTimeout(400)
  await page.keyboard.press('ArrowDown')
  await expect.poll(() => scrolled(page), { timeout: 20_000 }).toBe(last)
  const at = await page.screenshot()
  await page.waitForTimeout(1500)
  expect((await page.screenshot()).equals(at)).toBe(false)

  // back to where Experience ends
  await page.keyboard.press('ArrowUp')
  await expect.poll(() => scrolled(page), { timeout: 20_000 }).toBe(last - 300)
  expect(errors).toEqual([])
})
