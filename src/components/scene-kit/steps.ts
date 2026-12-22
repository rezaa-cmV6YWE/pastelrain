import { useLenis } from 'lenis/react'
import {
  animate,
  type AnimationPlaybackControls,
  type MotionValue,
  type Transition,
} from 'motion/react'
import { useEffect, type RefObject } from 'react'

import { glassFade } from './handoff'
import { holdScroll } from './hold'
import { isCalm, useCalm } from './motion-mode'
import { scrollToY } from './scroll'
import { whenWheelQuiet } from './wheel'

/** No overshoot: each section's entrance brings the bounce. */
export const stepSpring = { type: 'spring', visualDuration: 0.85, bounce: 0 } as const

/** How far one gesture must go to play a step: a wheel's px (a mouse notch is 40–100) … */
export const wheelIntent = 40
/** … or a finger's travel on a screen this tall. */
export const touchIntent = (screen: number) => Math.max(56, screen * 0.09)

const wheelGap = 180
/**
 * A wheel delta this size that jumps by this much over the smallest of the last three is a new
 * swipe, not momentum (above 2: a busy browser merges two momentum events into one twice the size).
 */
const swipeRise = { min: 16, by: 2.2 }
const scrollKeys = { next: ['ArrowDown', 'PageDown'], prev: ['ArrowUp', 'PageUp'] }

function screenOf(track: HTMLElement) {
  return (track.firstElementChild as HTMLElement | null)?.offsetHeight || window.innerHeight
}

/** The scroll position of step `i`. */
export const stepY = (track: HTMLElement, i: number) =>
  track.getBoundingClientRect().top + window.scrollY + i * screenOf(track)

/**
 * One deliberate gesture plays one step to the next fixed screen; runs only once `handoff` is 1, and
 * never in minimal motion, where the sections scroll natively (`./flow.ts`).
 * The wheel, a finger and the keys are read here and cancelled, so a nudge or a fling's momentum
 * moves nothing; pinches pass. Each section carries `data-lenis-prevent` so Lenis leaves them to
 * this. A section reading its own gestures (Work) cancels them first, and they're skipped here.
 */
export function useSteps({
  track,
  count,
  step,
  handoff,
  between,
}: {
  track: RefObject<HTMLElement | null>
  count: number
  /** A move of its own between step i − 1 and step i, both ways, keyed by i; stable (module scope). */
  between?: Partial<Record<number, Transition>>
  /** The sections' position, 0 → `count − 1`; fractional while a step plays. */
  step: MotionValue<number>
  handoff: MotionValue<number>
}) {
  const lenis = useLenis()
  const calm = useCalm()

  useEffect(() => {
    const el = track.current
    // the store too: the hydration render is always full
    if (!el || calm || isCalm()) return
    const at = (i: number) => stepY(el, i)
    const pos = () => (window.scrollY - at(0)) / screenOf(el)
    const nearest = (p: number) => Math.min(count - 1, Math.max(0, Math.round(p)))

    let current = nearest(pos())
    let playing: AnimationPlaybackControls | null = null
    // while a step plays
    let held = false
    let release = () => {}
    const owned = () => handoff.get() >= 1

    // The wheel that played a step (or carried the page into the rush) keeps coming as a trackpad's
    // momentum, so it waits for quiet, or for a new swipe: momentum only fades, a swipe's deltas rise.
    let armed = owned()
    let cancelArm = () => {}
    const disarm = () => {
      cancelArm()
      armed = false
      cancelArm = whenWheelQuiet(() => (armed = true))
    }

    const play = (to: number) => {
      const move = between?.[Math.max(current, to)] ?? stepSpring
      current = to
      if (!held) release = holdScroll(lenis)
      held = true
      disarm()
      const flight = animate(step, to, move)
      playing = flight
      scrollToY(at(to), lenis)
      void flight.finished.then(() => {
        if (playing !== flight) return
        playing = null
        scrollToY(at(current), lenis)
        held = false
        release()
      })
    }
    // a spring's last pixels take a while: within 1% of its place a step has arrived
    const busy = () => held && Math.abs(step.get() - current) > 0.01
    const go = (dir: number) => {
      if (busy()) return
      if (dir > 0 && current < count - 1) play(current + 1)
      else if (dir < 0 && current > 0) play(current - 1)
      // above About is the crossing: its rush plays back out
      else if (dir < 0) scrollToY(at(0) - 2, lenis)
    }
    // About shows through the train window well before the rush lands: a swipe started once its glass
    // has cleared plays on landing (an earlier one is the fast scroll that played the rush)
    let landing = false
    let queued = 0
    const seen = () => landing && handoff.get() >= glassFade[1]
    const want = (dir: number) => {
      if (owned()) go(dir)
      else if (landing) queued = Math.sign(dir)
    }
    // Work cancels the gestures it reads; during the rush Lenis cancels everything and Work is away
    const theirs = (e: Event) => owned() && e.defaultPrevented
    const check = () => {
      // a gesture the browser already owns (a trackpad's momentum) keeps scrolling through the hold
      if (held) {
        if (Math.abs(window.scrollY - at(current)) > 1) scrollToY(at(current), lenis)
        return
      }
      if (handoff.get() < 1) return
      const p = pos()
      // above About is the crossing's (Home, a scroll back up): its rush takes it from here
      if (p < 0) {
        current = 0
        return step.set(0)
      }
      const to = nearest(p)
      // between two steps: a fling's momentum (one out of the crossing ran on past About), a scrollbar
      if (Math.abs(window.scrollY - at(to)) > 2) return scrollToY(at(current), lenis)
      const d = to - current
      if (Math.abs(d) > 1) {
        current = to
        step.set(current)
      } else if (d !== 0) play(to)
      // e.g. a restored position the crossing only now handed over
      else step.set(current)
    }

    let sum = 0
    let lastWheel = 0
    const recent = [Infinity, Infinity, Infinity]
    let slot = 0
    const onWheel = (e: WheelEvent) => {
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? screenOf(el) : 1)
      const now = performance.now()
      const size = Math.abs(delta)
      const quiet = now - lastWheel > wheelGap
      if (quiet) recent.fill(Infinity)
      const floor = Math.min(recent[0], recent[1], recent[2])
      const rise = size >= swipeRise.min && size > floor * swipeRise.by
      const fresh = quiet || rise
      lastWheel = now
      recent[slot] = size
      slot = (slot + 1) % recent.length
      if (!(owned() || landing) || e.ctrlKey || theirs(e)) return
      if (e.cancelable) e.preventDefault()
      if (fresh) sum = 0
      if (busy()) return
      if (!owned()) {
        // during the rush only a new trackpad swipe counts: a mouse turned on into it would skip About
        if (!(rise && seen())) return
      } else if (!armed) {
        if (!fresh) return
        cancelArm()
        armed = true
      }
      sum += delta
      if (Math.abs(sum) < wheelIntent) return
      want(sum)
      sum = 0
    }

    let touch: { y: number; done: boolean } | null = null
    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0]
      touch =
        (owned() || seen()) && t && e.touches.length === 1 ? { y: t.clientY, done: false } : null
    }
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0]
      if (!touch || !t || theirs(e)) return
      // a second finger zooms
      if (e.touches.length > 1) return void (touch = null)
      if (e.cancelable) e.preventDefault()
      const dy = touch.y - t.clientY
      if (touch.done || Math.abs(dy) < touchIntent(screenOf(el))) return
      touch.done = true
      want(dy)
    }

    const onKey = (e: KeyboardEvent) => {
      if (!owned() || e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey) return
      // Space on a control presses it
      const control =
        e.target instanceof Element && e.target.closest('a, button, input, textarea, select')
      const space = e.key === ' ' && !control
      if (scrollKeys.next.includes(e.key) || (space && !e.shiftKey)) go(1)
      else if (scrollKeys.prev.includes(e.key) || (space && e.shiftKey)) go(-1)
      else if (e.key === 'Home') scrollToY(0, lenis)
      else if (e.key === 'End') scrollToY(at(count - 1), lenis)
      else return
      e.preventDefault()
    }

    const still = (on: boolean) => document.documentElement.classList.toggle('pr-still', on)
    still(owned())
    check()
    window.addEventListener('scroll', check, { passive: true })
    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('keydown', onKey)
    // a jump past the crossing's end lands the hand-off after the scroll event
    let lastHandoff = handoff.get()
    const unsubscribe = handoff.on('change', (h) => {
      landing = h > lastHandoff && h < 1
      if (h < lastHandoff) queued = 0
      lastHandoff = h
      disarm()
      still(h >= 1)
      if (h < 1) return
      check()
      if (queued) go(queued)
      queued = 0
    })
    const observer = new ResizeObserver(() => {
      if (!held && handoff.get() >= 1) scrollToY(at(current), lenis)
    })
    observer.observe(el)

    return () => {
      window.removeEventListener('scroll', check)
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('keydown', onKey)
      unsubscribe()
      cancelArm()
      still(false)
      observer.disconnect()
      // cleared first: stopping settles `finished`, which would snap the scroll
      const flight = playing
      playing = null
      flight?.stop()
      release()
    }
  }, [track, count, step, handoff, between, lenis, calm])

  return (i: number) => {
    const el = track.current
    const to = Math.min(count - 1, Math.max(0, i))
    if (el) scrollToY(stepY(el, to), lenis)
  }
}
