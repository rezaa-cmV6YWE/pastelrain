import type Lenis from 'lenis'

/**
 * Jumps the page to `top`, past a Lenis hold. Lenis skips a target equal to the one it already
 * has, so a page moved behind its back (a phone's fling while it was stopped) is set directly.
 */
export function scrollToY(top: number, lenis: Lenis | undefined) {
  lenis?.scrollTo(top, { immediate: true, force: true })
  if (Math.abs(window.scrollY - top) > 1) window.scrollTo({ top, behavior: 'instant' })
}
