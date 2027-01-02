import { expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

export const splash = 'Loading the rain…'

export async function openCalm(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.getByText(splash)).toBeHidden()
}

/** Needs a long test timeout: the software renderer stalls on its first frames. */
export async function openFull(page: Page) {
  await page.addInitScript(() => localStorage.setItem('pr-motion', 'full'))
  await page.goto('/')
  await expect(page.getByText(splash)).toBeHidden({ timeout: 60_000 })
  await expect(page.locator('main canvas')).toHaveClass(/\bopacity-100\b/)
}

export const scrolled = (page: Page) => page.evaluate(() => window.scrollY)

/** Jumps to the section: a slow machine drops many of the key presses that scroll through a tall one. */
export async function jumpTo(page: Page, section: Locator) {
  const top = await section.evaluate((el) => {
    const y = Math.round(el.getBoundingClientRect().top + window.scrollY)
    window.scrollTo({ top: y, behavior: 'instant' })
    return y
  })
  await expect.poll(() => scrolled(page), { timeout: 15_000 }).toBe(top)
}

/** Drags one finger up or down the middle of a 300 px wide screen. */
export async function swiper(page: Page) {
  const client = await page.context().newCDPSession(page)
  return async (from: number, to: number) => {
    const at = (part: number) => [{ x: 150, y: from + (to - from) * part }]
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) })
    for (const part of [0.25, 0.5, 0.75, 1])
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(part) })
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
}

/** Waits out the animations of `el` and what is in it. */
export const settled = (locator: Locator) =>
  locator.evaluate((el) =>
    Promise.allSettled(el.getAnimations({ subtree: true }).map((fade) => fade.finished)),
  )

/** The text's contrast with the brightest pixel behind it, as rendered. */
export async function contrast(page: Page, text: Locator) {
  await settled(text)
  const { colour, clip } = await text.evaluate((el) => {
    const range = document.createRange()
    range.selectNodeContents(el)
    const { x, y, width, height } = range.getBoundingClientRect()
    return { colour: getComputedStyle(el).color, clip: { x, y, width, height } }
  })
  // the fixed controls and the devtools' badge are over the text, not behind it
  const hidden = await page.addStyleTag({
    content:
      '#about *, #skills :not(h2), #projects :not(h2), #experience :not(h2), #contact :not(h2), .pr-halt-note * { color: transparent !important; transition: none !important } .fixed, [data-testid="tanstack_devtools"] { opacity: 0 !important }',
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

/** How much of `box` is the mark's pink: red over the blue sky. */
export async function pinkPart(
  page: Page,
  box: { x: number; y: number; width: number; height: number },
) {
  const shot = await page.screenshot({ clip: box })
  return page.evaluate(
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
}
