import { animate, type MotionValue } from 'motion/react'
import { useEffect, useRef, type RefObject } from 'react'

import { useCalm } from '#/components/scene-kit/motion-mode'
import { touchIntent, wheelIntent } from '#/components/scene-kit/steps'
import { whenWheelQuiet } from '#/components/scene-kit/wheel'

/** Wheel or trackpad delta, in px, that moves the strip one project. */
const wheelUnit = 360
const glide = { type: 'spring', stiffness: 240, damping: 32 } as const
const quietMs = 160

/**
 * Free horizontal scrolling of `pos` while `step` rests on `at`. A fresh gesture out of
 * an end leaves for the next step; one that only reached the end must stop first.
 * Off in minimal motion, which lists the projects instead.
 */
export function useStrip({
  root,
  count,
  step,
  at,
  pos,
  leave,
}: {
  root: RefObject<HTMLElement | null>
  count: number
  step: MotionValue<number>
  at: number
  pos: MotionValue<number>
  /** goes on to the next (1) or previous (-1) step */
  leave: (dir: 1 | -1) => void
}) {
  const go = useRef((_to: number) => {})
  const calm = useCalm()

  useEffect(() => {
    const el = root.current
    if (!el || calm) return
    const last = count - 1
    const clamp = (p: number) => Math.min(last, Math.max(0, p))
    const active = () => step.get() === at
    let target = clamp(Math.round(pos.get()))
    const move = (to: number) => {
      target = clamp(to)
      animate(pos, target, glide)
    }
    go.current = (to) => move(Math.round(to))

    // the momentum that played the step into Work must not slide the strip
    let armed = active()
    let cancelArm = () => {}
    const unsubscribe = step.on('change', (s) => {
      cancelArm()
      armed = false
      if (s === at) cancelArm = whenWheelQuiet(() => (armed = true))
    })

    // wheel and trackpad; past a quarter, a gesture settles on the next project in its direction,
    // so one wheel notch is enough
    let free = true
    let from = target
    let quiet: number | undefined
    let outSum = 0
    let outAt = 0
    const settle = () => {
      free = true
      const moved = target - from
      const by =
        Math.abs(moved) < 0.25 ? 0 : Math.sign(moved) * Math.max(1, Math.round(Math.abs(moved)))
      move(from + by)
    }
    const onWheel = (e: WheelEvent) => {
      if (!active() || e.ctrlKey) return
      if (!armed) return e.preventDefault()
      const raw = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
      const d = raw * (e.deltaMode === 1 ? 16 : 1)
      const out = (d < 0 && target <= 0) || (d > 0 && target >= last)
      e.preventDefault()
      // left to the browser, a trackpad's momentum would scroll the page on through the step
      if (out && free) {
        const now = performance.now()
        if (now - outAt > quietMs) outSum = 0
        outAt = now
        outSum += d
        if (Math.abs(outSum) < wheelIntent) return
        outSum = 0
        return leave(d < 0 ? -1 : 1)
      }
      if (!out) {
        if (free) from = Math.round(target)
        free = false
        move(target + d / wheelUnit)
      }
      window.clearTimeout(quiet)
      quiet = window.setTimeout(settle, quietMs)
    }

    // touch never pans the page here: drag along either axis; a vertical swipe out of an end leaves
    let touch: { x: number; y: number; from: number; axis?: 'x' | 'y'; left?: boolean } | null =
      null
    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0]
      touch = active() && t ? { x: t.clientX, y: t.clientY, from: target } : null
    }
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0]
      if (!touch || !t || e.touches.length > 1) return
      // iOS ignores `touch-action: pinch-zoom`; a second finger still zooms
      e.preventDefault()
      const dx = touch.x - t.clientX
      const dy = touch.y - t.clientY
      if (!touch.axis) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return
        touch.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      }
      const d = touch.axis === 'x' ? dx : dy
      if (touch.axis === 'y' && ((d < 0 && touch.from <= 0) || (d > 0 && touch.from >= last))) {
        if (touch.left || Math.abs(d) < touchIntent(el.clientHeight)) return
        touch.left = true
        return leave(d > 0 ? 1 : -1)
      }
      target = clamp(touch.from + d / (el.clientWidth * 0.45))
      pos.jump(target)
    }
    const onTouchEnd = () => {
      if (touch?.axis && !touch.left) {
        from = Math.round(touch.from)
        settle()
      }
      touch = null
    }

    const onKey = (e: KeyboardEvent) => {
      if (!active() || e.altKey || e.metaKey || e.ctrlKey) return
      // Space on a control presses it
      const space = e.key === ' ' && !(e.target instanceof Element && e.target.closest('a, button'))
      const next = ['ArrowRight', 'ArrowDown', 'PageDown'].includes(e.key) || (space && !e.shiftKey)
      const prev = ['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key) || (space && e.shiftKey)
      const now = Math.round(target)
      if (next && now < last) move(now + 1)
      else if (prev && now > 0) move(now - 1)
      else return
      e.preventDefault()
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('touchend', onTouchEnd, { passive: true })
    el.addEventListener('touchcancel', onTouchEnd, { passive: true })
    // capture: ahead of `useSteps`, which takes the keys Work lets through
    window.addEventListener('keydown', onKey, { capture: true })
    return () => {
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', onTouchEnd)
      el.removeEventListener('touchcancel', onTouchEnd)
      window.removeEventListener('keydown', onKey, { capture: true })
      window.clearTimeout(quiet)
      unsubscribe()
      cancelArm()
    }
  }, [root, count, step, at, pos, leave, calm])

  return (i: number) => go.current(i)
}
