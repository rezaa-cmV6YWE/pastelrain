import type Lenis from 'lenis'
import { useLenis } from 'lenis/react'
import { animate, type AnimationPlaybackControls, type MotionValue } from 'motion/react'
import { useEffect, type RefObject } from 'react'

import { holdScroll } from './hold'
import { whenWheelQuiet } from './wheel'

/** No overshoot: each section's entrance brings the bounce. */
export const stepSpring = { type: 'spring', visualDuration: 0.85, bounce: 0 } as const

function screenOf(track: HTMLElement) {
  return (track.firstElementChild as HTMLElement | null)?.offsetHeight || window.innerHeight
}

function scrollToY(y: number, lenis: Lenis | undefined) {
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true })
  else window.scrollTo({ top: y, behavior: 'instant' })
}

/** One scroll plays one step to the next fixed screen; runs only once `handoff` is 1. */
export function useSteps({
  track,
  count,
  step,
  handoff,
  calm,
}: {
  track: RefObject<HTMLElement | null>
  count: number
  /** The sections' position, 0 → `count − 1`; fractional while a step plays. */
  step: MotionValue<number>
  handoff: MotionValue<number>
  calm: boolean
}) {
  const lenis = useLenis()

  useEffect(() => {
    const el = track.current
    if (!el) return
    const top = () => el.getBoundingClientRect().top + window.scrollY
    const at = (i: number) => top() + i * screenOf(el)
    const pos = () => (window.scrollY - top()) / screenOf(el)
    const nearest = (p: number) => Math.min(count - 1, Math.max(0, Math.round(p)))

    let current = nearest(pos())
    let playing: AnimationPlaybackControls | null = null
    let held = false
    let release = () => {}
    let cancelRelease = () => {}
    const play = (to: number) => {
      current = to
      if (!held) release = holdScroll(lenis)
      held = true
      const flight = animate(step, to, calm ? { duration: 0.4, ease: 'easeOut' } : stepSpring)
      playing = flight
      scrollToY(at(to), lenis)
      void flight.finished.then(() => {
        if (playing !== flight) return
        playing = null
        cancelRelease = whenWheelQuiet(() => {
          scrollToY(at(current), lenis)
          held = false
          release()
        })
      })
    }
    const check = () => {
      // a gesture the browser already owns (a trackpad's momentum) keeps scrolling through the hold
      if (held) {
        if (Math.abs(window.scrollY - at(current)) > 1) scrollToY(at(current), lenis)
        return
      }
      if (handoff.get() < 1) return
      const p = pos()
      if (p < 0 && current === 0) return
      const d = p - current
      if (Math.abs(d) > 1.5) {
        current = nearest(p)
        step.set(current)
      } else if (d > 0.002 && current < count - 1) play(current + 1)
      else if (d < -0.002 && current > 0) play(current - 1)
      // e.g. a restored position the crossing only now handed over
      else step.set(current)
    }

    check()
    window.addEventListener('scroll', check, { passive: true })
    // a jump past the crossing's end lands the hand-off after the scroll event
    const unsubscribe = handoff.on('change', (h) => h >= 1 && check())
    const observer = new ResizeObserver(() => {
      if (!held && handoff.get() >= 1) scrollToY(at(current), lenis)
    })
    observer.observe(el)

    return () => {
      window.removeEventListener('scroll', check)
      unsubscribe()
      observer.disconnect()
      cancelRelease()
      playing?.stop()
      release()
    }
  }, [track, count, step, handoff, calm, lenis])

  return (i: number) => {
    const el = track.current
    const to = Math.min(count - 1, Math.max(0, i))
    if (el) scrollToY(el.getBoundingClientRect().top + window.scrollY + to * screenOf(el), lenis)
  }
}
