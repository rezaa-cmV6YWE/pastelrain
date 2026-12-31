import { useLenis } from 'lenis/react'
import { animate, clamp, type AnimationPlaybackControls } from 'motion/react'
import { useEffect, type RefObject } from 'react'

import { legsOf } from './scroll'

const move = { duration: 1.9, ease: [0.5, 0, 0.2, 1] } as const
/** How far a gesture has to go to count: a wheel's px (a mouse's notch is 40 to 120), a finger's. */
const wheelIntent = 40
const touchIntent = 48
/** A wheel silent for this long, or a delta this much over the last ones, is a new swipe and not momentum. */
const quietMs = 180
const swipeRise = { min: 16, by: 2.2 }
/** a phone's fling can go on this long after the finger has left */
const flingMs = 1000
/** how far the content glides on, as this long at the finger's last speed */
const glideMs = 300
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const keys = { down: ['ArrowDown', 'PageDown', 'End'], up: ['ArrowUp', 'PageUp', 'Home'] }

/** A section at rest: its place in `below`, and the scroll from its top to its end. */
type Rest = { i: number; top: number; end: number }

/**
 * While `active`, one wheel swipe, touch swipe or key press plays the whole scroll from the opening or
 * a section of `below` to the next, either way, so the scene never rests halfway. Within a section the
 * page scrolls natively, except for a finger that can reach its edge: a native touch scroll can't be
 * stopped there without fighting it, so the page is dragged from here.
 */
export function usePlayedScroll(
  stage: RefObject<HTMLElement | null>,
  below: RefObject<HTMLElement | null>,
  active: boolean,
) {
  const lenis = useLenis()

  useEffect(() => {
    const el = stage.current
    const content = below.current
    if (!active || !el || !content) return
    const root = document.documentElement
    let legs = legsOf(el, content)
    /** one leg's length, the same for all */
    const full = () => legs[0].to
    const legAt = (y: number) => legs.find(({ from, to }) => y > from + 1 && y < to - 1)
    /** The section showing at `y`, or null at the opening. */
    const restAt = (y: number): Rest | null => {
      const i = legs.filter(({ to }) => y >= to - 1).length - 1
      return i < 0 ? null : { i, top: legs[i].to, end: legs[i + 1]?.from ?? Infinity }
    }
    let last = window.scrollY
    let flight: AnimationPlaybackControls | null = null
    /** the content running on after a finger has let go of it */
    let glide: AnimationPlaybackControls | null = null
    let hold = 0

    const scrollTo = (top: number) => window.scrollTo({ top, behavior: 'instant' })

    const jump = (y: number) => {
      // drops the smoothing Lenis may still be playing
      lenis?.scrollTo(y, { immediate: true, force: true })
      scrollTo(y)
      last = y
    }
    // stops a phone's fling, which would carry on over the jump
    const still = (ms: number) => {
      window.clearTimeout(hold)
      root.classList.add('pr-playing')
      hold = window.setTimeout(() => root.classList.remove('pr-playing'), ms)
    }

    // the wheel that started a move goes on as momentum, so it has to rest before it counts again
    let armed = true
    let sum = 0
    const play = (to: number) => {
      armed = false
      sum = 0
      glide?.stop()
      const from = window.scrollY
      jump(from)
      const duration = Math.max(0.6, move.duration * Math.min(1, Math.abs(to - from) / full()))
      flight = animate(from, to, {
        duration,
        ease: move.ease,
        onUpdate: scrollTo,
        onComplete: () => {
          flight = null
          jump(to)
        },
      })
    }
    /** Where a gesture this way leads, or null when the page scrolls it natively. */
    const goal = (dir: number) => {
      const y = window.scrollY
      if (dir > 0) return legs.find(({ from, to }) => y >= from - 1 && y < to - 1)?.to ?? null
      const reach = full() * 0.1
      return legs.filter(({ from, to }) => y > from + 1 && y < to + reach).at(-1)?.from ?? null
    }

    let lastInput = -Infinity
    let lastWheel = -Infinity
    const recent = [Infinity, Infinity, Infinity]
    let slot = 0
    // captured, so Lenis never sees what is handled here
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? full() : 1)
      const size = Math.abs(delta)
      const now = performance.now()
      const quiet = now - lastWheel > quietMs
      if (quiet) recent.fill(Infinity)
      const floor = Math.min(recent[0], recent[1], recent[2])
      const fresh = quiet || (size >= swipeRise.min && size > floor * swipeRise.by)
      lastWheel = lastInput = now
      recent[slot] = size
      slot = (slot + 1) % recent.length

      if (fresh && !flight) {
        armed = true
        sum = 0
      }
      const to = goal(delta)
      if (armed && !flight && to === null) return
      if (e.cancelable) e.preventDefault()
      e.stopPropagation()
      if (!armed || flight || to === null) return
      sum += delta
      if (Math.abs(sum) >= wheelIntent) play(to)
    }

    let fingers = 0
    /** this finger has played a move, or met one, so it has to lift before it counts again */
    let spent = false
    let touch: {
      /** where the finger and the page were, and when and how fast the finger last moved, in px/ms */
      y: number
      from: number
      at: number
      time: number
      speed: number
      rest: Rest | null
      ours: boolean | null
    } | null = null
    const onTouchStart = (e: TouchEvent) => {
      fingers = e.touches.length
      if (fingers === 1) spent = false
      glide?.stop()
      const y = e.touches[0].clientY
      const from = window.scrollY
      touch =
        fingers === 1
          ? { y, from, at: y, time: e.timeStamp, speed: 0, rest: restAt(from), ours: null }
          : null
    }
    const onTouchMove = (e: TouchEvent) => {
      lastInput = performance.now()
      if (flight || spent) {
        if (e.cancelable) e.preventDefault()
        spent = true
        touch = null
        return
      }
      // a second finger zooms
      if (e.touches.length > 1) touch = null
      if (!touch) return
      const at = e.touches[0].clientY
      const dy = touch.y - at
      const { from, rest } = touch
      if (touch.ours === null) {
        if (dy === 0) return
        // The browser keeps a scroll it was let start, the way on down the last section, and the way up
        // from more than a screen into one, for its own fling. Zoomed in, a finger pans.
        const zoomed = (window.visualViewport?.scale ?? 1) > 1.01
        touch.ours =
          e.cancelable &&
          !zoomed &&
          (dy > 0 ? !rest || rest.end < Infinity : from > 0 && (!rest || from < rest.top + full()))
      }
      if (!touch.ours) return
      e.preventDefault()
      const elapsed = e.timeStamp - touch.time
      if (elapsed > 0) touch.speed = lerp(touch.speed, (touch.at - at) / elapsed, 0.6)
      touch.at = at
      touch.time = e.timeStamp

      const y = from + dy
      let to: number | null = null
      if (!rest) to = dy >= touchIntent ? full() : null
      else if (y <= rest.top - touchIntent) to = legs[rest.i].from
      else if (y >= rest.end + touchIntent) to = legs[rest.i + 1].to
      if (to !== null) {
        touch = null
        spent = true
        play(to)
      } else if (rest) scrollTo(clamp(rest.top, rest.end, y))
    }
    const onTouchEnd = (e: TouchEvent) => {
      fingers = e.touches.length
      const ended = touch
      const rest = ended?.rest
      touch = null
      // held still before it left
      const speed = ended && e.timeStamp - ended.time < 80 ? ended.speed : 0
      if (ended?.ours && rest && Math.abs(speed) > 0.1) {
        const from = window.scrollY
        glide = animate(from, clamp(rest.top, rest.end, from + speed * glideMs), {
          duration: 0.9,
          ease: [0.1, 0.7, 0.2, 1],
          onUpdate: scrollTo,
        })
      }
      if (fingers) return
      // the browser's own scroll was let between two sections while it had the finger: pulled past
      // the section's edge it plays on, like a drag
      const y = window.scrollY
      const leg = legAt(y)
      if (rest && leg && !flight) {
        still(move.duration * 1000)
        if (leg.to === rest.top) play(y <= leg.to - touchIntent ? leg.from : leg.to)
        else play(y >= leg.from + touchIntent ? leg.to : leg.from)
      } else onScroll()
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey) return
      // Space on a control presses it
      const control =
        e.target instanceof Element && e.target.closest('a, button, input, textarea, select')
      const space = e.key === ' ' && !control
      let dir = 0
      if (keys.down.includes(e.key) || (space && !e.shiftKey)) dir = 1
      else if (keys.up.includes(e.key) || (space && e.shiftKey)) dir = -1
      if (!dir) return
      const to = goal(dir)
      if (!flight && to === null) return
      e.preventDefault()
      if (!flight && to !== null) play(to)
    }

    // what no handler caught: a scrollbar, a focused link, a fling out of a section
    const onScroll = () => {
      const y = window.scrollY
      const before = last
      last = y
      const leg = legAt(y)
      if (!leg || flight || fingers) return
      const { from, to } = leg
      let edge: number | null = null
      if (before >= to - 1) edge = to
      else if (from > 0 && before <= from + 1) edge = from
      if (edge !== null && performance.now() - lastInput < flingMs) {
        // the fling ends at the section's edge; the next swipe leaves it
        armed = false
        still(300)
        jump(edge)
      } else {
        still(move.duration * 1000)
        const nearer = y - from > to - y ? to : from
        play(y > before ? to : y < before ? from : nearer)
      }
    }

    const observer = new ResizeObserver(() => {
      const y = window.scrollY
      const leg = legAt(y)
      const rest = restAt(y)
      const at = leg ? legs.indexOf(leg) : -1
      legs = legsOf(el, content)
      if (flight || y <= 1) return
      if (leg) jump(y - leg.from > leg.to - y ? legs[at].to : legs[at].from)
      else if (rest && legs[rest.i].to !== rest.top) jump(legs[rest.i].to + y - rest.top)
    })
    observer.observe(el)
    observer.observe(content)

    const eager = { capture: true, passive: false }
    window.addEventListener('wheel', onWheel, eager)
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    window.addEventListener('touchcancel', onTouchEnd, { passive: true })
    window.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      flight?.stop()
      glide?.stop()
      window.clearTimeout(hold)
      root.classList.remove('pr-playing')
      observer.disconnect()
      window.removeEventListener('wheel', onWheel, eager)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('touchcancel', onTouchEnd)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll)
    }
  }, [stage, below, active, lenis])
}
