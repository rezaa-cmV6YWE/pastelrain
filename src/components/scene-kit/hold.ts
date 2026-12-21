import type Lenis from 'lenis'

let holds = 0

/** Stops scrolling until every hold taken is released, so no owner lets go of another's. */
export function holdScroll(lenis: Lenis | undefined) {
  if (!lenis) return () => {}
  if (holds++ === 0) lenis.stop()
  let held = true
  return () => {
    if (!held) return
    held = false
    if (--holds === 0) lenis.start()
  }
}
