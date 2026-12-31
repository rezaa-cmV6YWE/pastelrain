import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { skillGroups } from '../src/content/skills'
import { contrast, openCalm, openFull, pinkPart, scrolled, settled, swiper } from './page'

const section = (page: Page) => page.locator('#skills')
const category = (page: Page, name: string) => section(page).getByRole('button', { name })
/** the skills showing */
const shown = (page: Page) => section(page).locator('.pr-skill-list li').filter({ visible: true })
const namesIn = (name: string) =>
  skillGroups.find((group) => group.name === name)!.skills.map((skill) => skill.name)

/** The scroll positions at About's top, About's end and Skills' top. */
const rests = (page: Page) =>
  page.evaluate(() => {
    const [about, skills] = ['#about', '#skills'].map((id) =>
      Math.round(document.querySelector(id)!.getBoundingClientRect().top + window.scrollY),
    )
    return [about, skills - window.innerHeight, skills]
  })

async function openSkills(page: Page) {
  await openCalm(page)
  await section(page).evaluate((el) => el.scrollIntoView())
  await expect(page.locator('main img[src*="showcase"]')).toHaveCSS('opacity', '1')
}

for (const [width, height] of [
  [1440, 900],
  [1024, 768],
  [844, 390],
  // the narrowest screen with room for the second pane
  [800, 600],
  [768, 1024],
  [390, 844],
  [320, 568],
  // a folded phone
  [280, 653],
]) {
  test(`opens every category readably at ${width}x${height}`, async ({ page }) => {
    test.setTimeout(60_000)
    await page.setViewportSize({ width, height })
    await openSkills(page)
    await expect(shown(page)).toHaveCount(0)
    const beside = width >= 800 && width > height * 0.9

    for (const { name, skills } of skillGroups) {
      const button = category(page, name)
      if (beside) await button.hover()
      else await button.click()
      await expect(shown(page)).toHaveText(skills.map((skill) => skill.name))
      await settled(section(page))

      const glass = section(page).locator(beside ? '.pr-skill-glass' : '.pr-slip')
      const pane = (await glass.boundingBox())!
      expect(pane.x).toBeGreaterThanOrEqual(0)
      expect(pane.x + pane.width).toBeLessThanOrEqual(width)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)

      await button.scrollIntoViewIfNeeded()
      expect(await contrast(page, button), name).toBeGreaterThan(4.5)
      for (const skill of await shown(page).all()) {
        await skill.scrollIntoViewIfNeeded()
        const inside = (await glass.boundingBox())!
        const label = await skill.evaluate((el) => {
          const range = document.createRange()
          range.selectNodeContents(el)
          return range.getBoundingClientRect().toJSON() as DOMRect
        })
        expect(label.left).toBeGreaterThan(inside.x)
        expect(label.right).toBeLessThan(inside.x + inside.width)
        expect(label.top).toBeGreaterThanOrEqual(inside.y)
        expect(label.bottom).toBeLessThanOrEqual(inside.y + inside.height)
        expect(await contrast(page, skill), (await skill.textContent())!).toBeGreaterThan(4.5)
      }
    }
  })
}

/** How far the title is below the section's top edge, which clips it. */
const titleRoom = (page: Page) =>
  section(page).evaluate(
    (el) => el.querySelector('h2')!.getBoundingClientRect().top - el.getBoundingClientRect().top,
  )

test('keeps the whole title above a menu taller than the screen', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 })
  await openSkills(page)
  await category(page, 'Web').click()
  await expect(shown(page)).toHaveText(namesIn('Web'))
  await settled(section(page))
  expect((await section(page).locator('.pr-slip').boundingBox())!.height).toBeGreaterThan(375)
  expect(await titleRoom(page)).toBeGreaterThanOrEqual(0)
})

test('shows the skills of the category under the mouse until it leaves', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openSkills(page)
  await category(page, 'Web').hover()
  await expect(shown(page)).toHaveText(namesIn('Web'))
  await category(page, 'Tools').hover()
  await expect(shown(page)).toHaveText(namesIn('Tools'))
  await category(page, 'Tools').click()
  await expect(shown(page)).toHaveText(namesIn('Tools'))

  // across the gap, pixel by pixel
  const row = (await category(page, 'Tools').boundingBox())!
  const pane = (await section(page).locator('.pr-skill-glass').boundingBox())!
  await page.mouse.move(pane.x + 40, row.y + row.height / 2, { steps: 80 })
  await expect(shown(page)).toHaveText(namesIn('Tools'))

  await page.mouse.move(400, 300)
  await expect(shown(page)).toHaveCount(0)
})

test('works from the keyboard, one category at a time', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openSkills(page)
  const [languages, web] = [category(page, 'Languages'), category(page, 'Web')]
  await languages.focus()
  await page.keyboard.press('Tab')
  await expect(web).toBeFocused()
  await expect(web).toHaveAttribute('aria-expanded', 'false')
  await page.keyboard.press('Enter')
  await expect(web).toHaveAttribute('aria-expanded', 'true')
  await expect(shown(page)).toHaveText(namesIn('Web'))

  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Enter')
  await expect(web).toHaveAttribute('aria-expanded', 'false')
  await expect(shown(page)).toHaveText(namesIn('Languages'))
  await page.keyboard.press('Enter')
  await expect(shown(page)).toHaveCount(0)

  await page.keyboard.press('Enter')
  await expect(shown(page)).toHaveText(namesIn('Languages'))
  await page.keyboard.press('Escape')
  await expect(languages).toHaveAttribute('aria-expanded', 'false')
  await expect(shown(page)).toHaveCount(0)
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })
  test.setTimeout(60_000)

  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    test(`lists every skill at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.goto('/')
      await expect(shown(page)).toHaveText(
        skillGroups.flatMap((group) => group.skills.map((skill) => skill.name)),
      )
      expect(await titleRoom(page)).toBeGreaterThanOrEqual(0)
    })
  }
})

test('counts reaching About and Skills once each', async ({ page }) => {
  const events: string[] = []
  await page.exposeFunction('count', (event: string) => events.push(event))
  await page.addInitScript({ content: 'window.umami = { track: (event) => window.count(event) }' })
  await openCalm(page)
  const still = (name: string) => page.locator(`main img[src*="${name}"]`)
  for (let i = 0; i < 2; i++) {
    await page.locator('#about').evaluate((el) => el.scrollIntoView())
    await expect(still('shy')).toHaveCSS('opacity', '1')
    await section(page).evaluate((el) => el.scrollIntoView())
    await expect(still('showcase')).toHaveCSS('opacity', '1')
  }
  expect(events).toEqual(['reach-about', 'reach-skills'])
})

test('plays on to Skills with a second scroll, and back to the title with two', async ({
  page,
}) => {
  test.setTimeout(200_000)
  await page.setViewportSize({ width: 480, height: 300 })
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  await openFull(page)
  const box = (await page.locator('h1 > span[aria-hidden]').boundingBox())!
  // the stem of the “R”, below the devtools' button
  const letter = { x: box.x, y: 72, width: box.width * 0.18, height: 48 }

  // About is taller than this screen, so it scrolls to its end by itself first
  const [about, end, skills] = await rests(page)
  expect(end - about).toBeGreaterThan(20)
  const wheel = async (by: number, top: number) => {
    await page.mouse.wheel(0, by)
    await expect.poll(() => scrolled(page), { timeout: 15_000 }).toBe(top)
    // it has to rest before it counts again
    await page.waitForTimeout(400)
  }
  await page.mouse.move(240, 150)
  await wheel(100, about)
  await wheel(end - about, end)
  await wheel(100, skills)
  // left of the menu
  const her = () => page.screenshot({ clip: { x: 0, y: 0, width: 192, height: 300 } })
  const before = await her()
  await page.waitForTimeout(1500)
  expect((await her()).equals(before)).toBe(false)

  await wheel(-100, end)
  await wheel(about - end, about)
  await wheel(-100, 0)
  await expect.poll(() => pinkPart(page, letter), { timeout: 15_000 }).toBeGreaterThan(0.08)
  expect(errors).toEqual([])
})

test.describe('on a touch screen', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test('a tap opens a category, another swaps it, and a second closes it', async ({ page }) => {
    await openSkills(page)
    await category(page, 'Web').tap()
    await expect(shown(page)).toHaveText(namesIn('Web'))
    await category(page, 'Servers').tap()
    await expect(shown(page)).toHaveText(namesIn('Servers'))
    await category(page, 'Servers').tap()
    await expect(shown(page)).toHaveCount(0)
  })

  for (const mode of ['full', 'minimal']) {
    test(`stays at Skills as a category opens under a phone's toolbar, in ${mode} motion`, async ({
      page,
    }) => {
      test.setTimeout(150_000)
      // tall enough for the menu to have room to grow upward
      await page.setViewportSize({ width: 390, height: 744 })
      if (mode === 'full') await openFull(page)
      else await openCalm(page)
      await page.evaluate(() => {
        const { style } = document.documentElement
        style.setProperty('--screen', '744px')
        style.setProperty('--view-h', '844px')
      })
      const top = await page.evaluate(
        () =>
          document.querySelector<HTMLElement>('#skills')!.offsetTop +
          document.querySelector<HTMLElement>('main section')!.offsetHeight,
      )
      // from the opening, a scroll this long plays or jumps to Skills
      await page.evaluate((y) => window.scrollTo(0, y), top)
      await expect.poll(() => scrolled(page), { timeout: 15_000 }).toBe(top)
      await category(page, 'Web').tap()
      await expect(shown(page)).toHaveText(namesIn('Web'))
      // long enough for a wrong turn to show
      await page.waitForTimeout(1000)
      expect(await scrolled(page)).toBe(top)
    })
  }
})

test.describe('swiping', () => {
  test.use({ viewport: { width: 300, height: 480 }, isMobile: true, hasTouch: true })

  test('stops at each end of a section that is taller than the screen, there and back', async ({
    page,
  }) => {
    test.setTimeout(200_000)
    await openFull(page)
    const swipe = await swiper(page)
    const [about, end, skills] = await rests(page)
    // too long for one swipe to cross and leave
    expect(end - about).toBeGreaterThan(120)
    for (const [from, to, top] of [
      [360, 240, about],
      [440, 40, skills],
      [120, 240, end],
      [40, 440, 0],
    ]) {
      await swipe(from, to)
      await expect.poll(() => scrolled(page), { timeout: 15_000 }).toBe(top)
      await page.waitForTimeout(400)
    }
  })
})
