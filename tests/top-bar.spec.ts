import { expect, test, type Page } from '@playwright/test'

import { resume } from '../src/content/contacts'
import { contrast, openCalm } from './page'

const link = (page: Page) =>
  page.locator('.fixed').getByRole('link', { name: 'Download résumé', includeHidden: true })

for (const [width, height] of [
  [1440, 900],
  [1024, 768],
  [844, 390],
  [667, 375],
  [568, 320],
  [480, 300],
  [768, 1024],
  [430, 932],
  [390, 844],
  // the narrowest phone with room for the icon too
  [360, 740],
  [320, 568],
  [300, 700],
  // a folded phone
  [280, 653],
]) {
  test(`keeps the résumé readable and clear of every title at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    await openCalm(page)
    await expect(link(page)).toHaveAttribute('href', resume.href)
    await expect(link(page)).toHaveAttribute('download', resume.filename)
    if (width >= 320) await expect(link(page).getByText('Résumé')).toBeVisible()
    else await expect(link(page).locator('svg')).toBeVisible()
    const bar = (await link(page).boundingBox())!
    expect(Math.min(bar.width, bar.height)).toBeGreaterThanOrEqual(44)
    expect(await contrast(page, link(page))).toBeGreaterThan(3)

    for (const id of ['about', 'skills', 'projects', 'experience', 'contact']) {
      const section = page.locator(`#${id}`)
      await section.evaluate((el) => el.scrollIntoView())
      const title = await section.locator('h2').evaluate((el) => {
        const range = document.createRange()
        range.selectNodeContents(el)
        return range.getBoundingClientRect().toJSON()
      })
      const apart = title.right <= bar.x || title.top >= bar.y + bar.height
      expect(apart, `${id}: ${JSON.stringify(title)} under ${JSON.stringify(bar)}`).toBe(true)
      if (id === 'contact')
        await expect(
          page.locator('main picture').filter({ has: page.locator('img[src*="waiting"]') }),
        ).toHaveCSS('opacity', '1')
      // nothing is laid behind it, so no glass, title or umbrella may rest there
      expect.soft(await contrast(page, link(page)), `over ${id}`).toBeGreaterThan(3)
    }
  })
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('still has the résumé, and not the switch that needs it', async ({ page }) => {
    await page.goto('/')
    await link(page).click({ trial: true })
    await expect(page.getByRole('switch', { includeHidden: true })).toBeHidden()
  })
})
