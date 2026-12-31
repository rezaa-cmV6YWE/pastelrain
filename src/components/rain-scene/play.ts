import { useLenis } from 'lenis/react'
import { animate, type AnimationPlaybackControls } from 'motion/react'
import { useEffect, type RefObject } from 'react'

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

/**
 * While `active`, one wheel swipe, touch swipe or key press plays the whole scroll between the top of
 * the page and the end of `stage`, either way, so the scene never rests halfway. Past it the page
 * scrolls natively, except for a finger on its way back up: a native touch scroll can't be stopped at
 * the content's top without fighting it, so the page is dragged from here.
 */
export function usePlayedScroll(stage: RefObject<HTMLElement | null>, active: boolean) {
  const lenis = useLenis()

  useEffect(() => {
    const el = stage.current
    if (!active || !el) return
    const root = document.documentElement
    /** the scroll position at which the content has covered the stage */
    let full = el.offsetHeight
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
      const duration = Math.max(0.6, move.duration * Math.min(1, Math.abs(to - from) / full))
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
      if (dir > 0) return y < full - 1 ? full : null
      return y > 0 && y < full * 1.1 ? 0 : null
    }

    let lastInput = -Infinity
    let lastWheel = -Infinity
    const recent = [Infinity, Infinity, Infinity]
    let slot = 0
    // captured, so Lenis never sees what is handled here
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? full : 1)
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
    let touch: {
      /** where the finger and the page were, and when and how fast the finger last moved, in px/ms */
      y: number
      from: number
      at: number
      time: number
      speed: number
      ours: boolean | null
    } | null = null
    const onTouchStart = (e: TouchEvent) => {
      fingers = e.touches.length
      glide?.stop()
      const y = e.touches[0].clientY
      touch =
        fingers === 1
          ? { y, from: window.scrollY, at: y, time: e.timeStamp, speed: 0, ours: null }
          : null
    }
    const onTouchMove = (e: TouchEvent) => {
      lastInput = performance.now()
      if (flight) {
        if (e.cancelable) e.preventDefault()
        touch = null
        return
      }
      // a second finger zooms
      if (e.touches.length > 1) touch = null
      if (!touch) return
      const at = e.touches[0].clientY
      const dy = touch.y - at
      if (touch.ours === null) {
        if (dy === 0) return
        // The browser keeps a scroll it was let start, the way on down, and any more than a screen in,
        // for its own fling. Zoomed in, a finger pans.
        const { from } = touch
        const zoomed = (window.visualViewport?.scale ?? 1) > 1.01
        touch.ours =
          e.cancelable && !zoomed && (dy > 0 ? from < full - 1 : from > 0 && from < full * 2)
      }
      if (!touch.ours) return
      e.preventDefault()
      const elapsed = e.timeStamp - touch.time
      if (elapsed > 0) touch.speed = lerp(touch.speed, (touch.at - at) / elapsed, 0.6)
      touch.at = at
      touch.time = e.timeStamp

      const y = touch.from + dy
      const opening = touch.from < full - 1
      if (opening ? dy >= touchIntent : y <= full - touchIntent) {
        touch = null
        play(opening ? full : 0)
      } else if (!opening) scrollTo(Math.max(full, y))
    }
    const onTouchEnd = (e: TouchEvent) => {
      fingers = e.touches.length
      const ended = touch
      touch = null
      // held still before it left
      const speed = ended && e.timeStamp - ended.time < 80 ? ended.speed : 0
      if (ended?.ours && ended.from >= full - 1 && Math.abs(speed) > 0.1) {
        const from = window.scrollY
        glide = animate(from, Math.max(full, from + speed * glideMs), {
          duration: 0.9,
          ease: [0.1, 0.7, 0.2, 1],
          onUpdate: scrollTo,
        })
      }
      if (fingers) return
      // the browser's own scroll was let into the scene while it had the finger: pulled past the
      // content's top it plays back, like a drag
      const y = window.scrollY
      if (ended && ended.from >= full - 1 && !flight && y > 0 && y < full - 1) {
        still(move.duration * 1000)
        play(y <= full - touchIntent ? 0 : full)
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

    // what no handler caught: a scrollbar, a focused link, a fling out of the content below
    const onScroll = () => {
      const y = window.scrollY
      const before = last
      last = y
      if (flight || fingers || y <= 0 || y >= full - 1) return
      if (before >= full - 1 && performance.now() - lastInput < flingMs) {
        // the fling ends at the content's top; the next swipe leaves it
        armed = false
        still(300)
        jump(full)
      } else {
        still(move.duration * 1000)
        play(y > before ? full : y < before ? 0 : y > full / 2 ? full : 0)
      }
    }

    const observer = new ResizeObserver(() => {
      const was = full
      full = el.offsetHeight
      const y = window.scrollY
      if (flight || y <= 0 || y > was + 1) return
      jump(y < was / 2 ? 0 : full)
    })
    observer.observe(el)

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
  }, [stage, active, lenis])
}
