import { expect, test, type Page } from '@playwright/test'

import { experience } from '../src/content/experience'
import { contrast, openCalm, openFull, scrolled, settled } from './page'

const section = (page: Page) => page.locator('#experience')
const job = (page: Page, i: number) => section(page).locator('.pr-job').nth(i)
const button = (page: Page, i: number) =>
  section(page).getByRole('button', { name: experience[i].name })
/** the lines showing, of both jobs */
const shown = (page: Page) => section(page).locator('.pr-job-list li').filter({ visible: true })
const linesOf = (i: number) =>
  experience[i].did.map(({ name, text }) => (name ? `${name} ${text}` : text))
const top = (page: Page, id: string) =>
  page.locator(id).evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY))

async function openExperience(page: Page) {
  await openCalm(page)
  await section(page).evaluate((el) => el.scrollIntoView())
  const still = page.locator('main picture').filter({ has: page.locator('img[src*="walking"]') })
  await expect(still).toHaveCSS('opacity', '1')
}

for (const [width, height] of [
  [1440, 900],
  [1280, 720],
  [1024, 768],
  [844, 390],
  [768, 1024],
  [390, 844],
  [320, 568],
  // a folded phone
  [280, 653],
]) {
  test(`opens every job readably at ${width}x${height}`, async ({ page }) => {
    test.setTimeout(60_000)
    await page.setViewportSize({ width, height })
    await openExperience(page)
    await expect(shown(page)).toHaveCount(0)
    const wide = width > height * 0.9

    for (const i of experience.keys()) {
      if (wide) await job(page, i).hover()
      else await button(page, i).click()
      await expect(shown(page)).toHaveText(linesOf(i))
      await settled(section(page))

      const card = (await job(page, i).boundingBox())!
      expect(card.x).toBeGreaterThanOrEqual(0)
      expect(card.x + card.width).toBeLessThanOrEqual(width)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      if (wide && height > 700) expect(card.y + card.height).toBeLessThan(height)

      const texts = job(page, i).locator(
        'button, .pr-job-row span, .pr-job-what, .pr-job-list :is(li, strong)',
      )
      for (const el of await texts.filter({ visible: true }).all()) {
        await el.scrollIntoViewIfNeeded()
        expect(await contrast(page, el), (await el.textContent())!).toBeGreaterThan(4.5)
      }
    }
  })
}

test('shows what he did at the job under the mouse until it leaves, or for good on a click', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openExperience(page)
  await job(page, 0).hover()
  await expect(shown(page)).toHaveText(linesOf(0))
  await page.mouse.move(700, 100)
  await expect(shown(page)).toHaveCount(0)

  await button(page, 1).hover()
  await expect(shown(page)).toHaveText(linesOf(1))
  await button(page, 1).click()
  await page.mouse.move(700, 100)
  // longer than it takes to fold away
  await page.waitForTimeout(500)
  await expect(shown(page)).toHaveText(linesOf(1))
  await button(page, 1).click()
  await expect(shown(page)).toHaveCount(0)
})

test('works from the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openExperience(page)
  const [first, second] = [button(page, 0), button(page, 1)]
  await first.focus()
  await page.keyboard.press('Tab')
  await expect(second).toBeFocused()
  await expect(second).toHaveAttribute('aria-expanded', 'false')
  await page.keyboard.press('Enter')
  await expect(second).toHaveAttribute('aria-expanded', 'true')
  await expect(shown(page)).toHaveText(linesOf(1))
  await page.keyboard.press('Enter')
  await expect(second).toHaveAttribute('aria-expanded', 'false')
  await expect(shown(page)).toHaveCount(0)

  await page.keyboard.press('Enter')
  await expect(shown(page)).toHaveText(linesOf(1))
  await page.keyboard.press('Escape')
  await expect(second).toHaveAttribute('aria-expanded', 'false')
  await expect(shown(page)).toHaveCount(0)
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    test(`lists all he did at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.goto('/')
      await expect(shown(page)).toHaveText([...experience.keys()].flatMap(linesOf))
    })
  }
})

test.describe('on a touch screen', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test('a tap anywhere on a job opens it and one on its name closes it, in place', async ({
    page,
  }) => {
    await openExperience(page)
    const at = await scrolled(page)
    const { x, y, width, height } = (await section(page)
      .getByText(experience[0].role, { exact: true })
      .boundingBox())!
    await page.touchscreen.tap(x + width / 2, y + height / 2)
    await expect(shown(page)).toHaveText(linesOf(0))
    await settled(section(page))
    await button(page, 0).tap()
    await expect(shown(page)).toHaveCount(0)
    expect(await scrolled(page)).toBe(at)
  })
})

test('plays on from Projects, whose cards stay on their glass, and back', async ({ page }) => {
  test.setTimeout(200_000)
  await page.setViewportSize({ width: 480, height: 300 })
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  await openFull(page)
  const [projects, last] = [await top(page, '#projects'), await top(page, '#experience')]
  await expect(async () => {
    if ((await scrolled(page)) < projects) await page.keyboard.press('ArrowDown')
    await expect.poll(() => scrolled(page), { timeout: 4000 }).toBe(projects)
  }).toPass({ timeout: 90_000 })
  // it has to rest before a key counts again
  await page.waitForTimeout(400)

  const slipped = page.evaluate(async (end) => {
    const view = document.querySelector('.pr-ring-view')!
    const canvas = document.querySelector('main canvas')!
    let most = 0
    while (window.scrollY < end) {
      const apart = view.getBoundingClientRect().top - canvas.getBoundingClientRect().top
      most = Math.max(most, Math.abs(apart))
      await new Promise(requestAnimationFrame)
    }
    return most
  }, last)
  await page.keyboard.press('ArrowDown')
  await expect.poll(() => scrolled(page), { timeout: 20_000 }).toBe(last)
  expect(await slipped).toBeLessThan(1)

  const before = await page.screenshot()
  await page.waitForTimeout(1500)
  expect((await page.screenshot()).equals(before)).toBe(false)

  await page.keyboard.press('ArrowUp')
  await expect.poll(() => scrolled(page), { timeout: 20_000 }).toBe(projects)
  const readable = () =>
    page
      .locator('.pr-card')
      .evaluateAll((all) => Math.max(...all.map((card) => Number(getComputedStyle(card).opacity))))
  await expect.poll(readable, { timeout: 20_000 }).toBeGreaterThan(0.5)
  expect(errors).toEqual([])
})
