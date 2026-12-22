import { useLenis } from 'lenis/react'
import type { MotionValue } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

import { isCalm, useCalm } from './motion-mode'
import { scrollToY } from './scroll'
import { stepY } from './steps'

/**
 * In minimal motion the sections are plain page flow (`calm:` in their classes) and scroll natively.
 * This keeps `handoff` and `step` on the section in view there, and the reader's place when the
 * mode changes. `ids` are the opening's, then each step's.
 */
export function useFlow({
  ids,
  track,
  step,
  handoff,
}: {
  /** stable (module scope) */
  ids: readonly string[]
  track: RefObject<HTMLElement | null>
  step: MotionValue<number>
  handoff: MotionValue<number>
}) {
  const calm = useCalm()
  const lenis = useLenis()

  const mode = useRef<boolean | null>(null)
  useLayoutEffect(() => {
    // the hydration render is always full, over a page already laid out right (`calmScript`)
    if (calm !== isCalm()) return
    const was = mode.current
    mode.current = calm
    if (was === null || was === calm) return
    const i = handoff.get() < 0.5 ? -1 : Math.round(step.get())
    handoff.jump(i < 0 ? 0 : 1)
    step.jump(Math.max(0, i))
    if (i < 0) return scrollToY(0, lenis)
    if (!calm) return void (track.current && scrollToY(stepY(track.current, i), lenis))
    const el = document.getElementById(ids[i + 1])
    if (el) scrollToY(el.getBoundingClientRect().top + window.scrollY, lenis)
  }, [calm, ids, track, step, handoff, lenis])

  useEffect(() => {
    if (!calm) return
    // the section across the middle of the screen
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          const i = ids.indexOf(e.target.id) - 1
          handoff.set(i < 0 ? 0 : 1)
          step.set(Math.max(0, i))
        }
      },
      { rootMargin: '-50% 0px' },
    )
    for (const id of ids) {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    }
    return () => observer.disconnect()
  }, [calm, ids, step, handoff])
}
