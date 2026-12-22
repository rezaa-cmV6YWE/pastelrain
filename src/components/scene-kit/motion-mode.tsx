import { useLenis } from 'lenis/react'
import { MotionConfig } from 'motion/react'
import { useEffect, useSyncExternalStore, type ReactNode } from 'react'

import { track } from '#/analytics'

export type MotionChoice = 'full' | 'minimal'
export type MotionModeState = {
  /** the toggle's saved choice; beats everything */
  choice: MotionChoice | null
  /** prefers-reduced-motion: reduce */
  system: boolean
  /** this session's probe found the device too slow */
  slow: boolean
  /** the probe just turned motion down: the toggle's one-off tooltip */
  notice: boolean
}

const choiceKey = 'pr-motion'
const slowKey = 'pr-motion-slow'
const hitchMs = 100
const maxHitches = 3

const server: MotionModeState = { choice: null, system: false, slow: false, notice: false }
let state = server
let started = false
const listeners = new Set<() => void>()

/** The same verdict before the first paint (`__root.tsx`), so the layout and a restored scroll fit it. */
export const calmScript = `(() => {
  let choice, slow
  try {
    choice = localStorage.getItem('${choiceKey}')
    slow = sessionStorage.getItem('${slowKey}') === '1'
  } catch {}
  const system = matchMedia('(prefers-reduced-motion: reduce)').matches
  const calm = choice === 'minimal' || (choice !== 'full' && (system || slow))
  document.documentElement.classList.toggle('pr-calm', calm)
})()`

/** `pr-calm` on <html>: the page flow and the still loops in CSS. */
function apply(next: MotionModeState) {
  state = next
  document.documentElement.classList.toggle('pr-calm', calmOf(next))
}

function set(next: MotionModeState) {
  apply(next)
  for (const listener of listeners) listener()
}

function start() {
  if (started || typeof window === 'undefined') return
  started = true
  const query = window.matchMedia('(prefers-reduced-motion: reduce)')
  let choice: MotionChoice | null = null
  let slow = false
  // storage throws when the browser blocks it
  try {
    const saved = localStorage.getItem(choiceKey)
    choice = saved === 'full' || saved === 'minimal' ? saved : null
    slow = sessionStorage.getItem(slowKey) === '1'
  } catch {}
  apply({ choice, system: query.matches, slow, notice: false })
  query.addEventListener('change', (e) => set({ ...state, system: e.matches }))
}

function subscribe(listener: () => void) {
  start()
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getMotionMode(): MotionModeState {
  start()
  return state
}

export function useMotionMode() {
  return useSyncExternalStore(subscribe, getMotionMode, () => server)
}

export const calmOf = (s: MotionModeState) =>
  s.choice ? s.choice === 'minimal' : s.system || s.slow
export const useCalm = () => calmOf(useMotionMode())
/** For effects that shouldn't re-run on a toggle: read at the moment an animation starts. */
export const isCalm = () => calmOf(getMotionMode())

export function chooseMotion(choice: MotionChoice) {
  try {
    localStorage.setItem(choiceKey, choice)
  } catch {}
  set({ ...state, choice, notice: false })
}

export function markSlow(fps: number) {
  try {
    sessionStorage.setItem(slowKey, '1')
  } catch {}
  set({ ...state, slow: true, notice: true })
  track('motion-slow', { fps: Math.round(fps) })
}

export function dismissNotice() {
  if (state.notice) set({ ...state, notice: false })
}

/**
 * Samples the frame rate over `duration` ms of motion, from `delay` after the page and its fonts
 * have loaded (a slow load isn't a slow device); calls `slow` with the median frame's fps (one
 * long hiccup sinks an average) when it is under `minFps()` or it hitches too often. `moving` is
 * asked once a frame: a still scene is smooth on any device, so its frames don't count. A hidden
 * tab (throttled rAF) gives no verdict.
 */
export function probeFrames(
  { delay, duration, minFps }: { delay: number; duration: number; minFps: () => number },
  moving: () => boolean,
  slow: (fps: number) => void,
) {
  let stopped = false
  let timer: number | undefined
  let raf = 0
  let last = 0
  let time = 0
  const gaps: number[] = []
  const stop = () => {
    stopped = true
    window.clearTimeout(timer)
    cancelAnimationFrame(raf)
    window.removeEventListener('load', onLoad)
    document.removeEventListener('visibilitychange', onVisibility)
  }
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') stop()
  }
  const tick = (t: number) => {
    const gap = last && t - last
    last = t
    if (moving() && gap) {
      time += gap
      gaps.push(gap)
    }
    if (time < duration) {
      raf = requestAnimationFrame(tick)
      return
    }
    stop()
    gaps.sort((a, b) => a - b)
    const fps = 1000 / gaps[gaps.length >> 1]
    const hitches = gaps.filter((g) => g > hitchMs).length
    if (fps < minFps() || hitches >= maxHitches) slow(fps)
  }
  const begin = () => {
    if (document.visibilityState === 'hidden') return stop()
    raf = requestAnimationFrame(tick)
  }
  const onLoad = () => {
    void document.fonts.ready.then(() => {
      if (!stopped) timer = window.setTimeout(begin, delay)
    })
  }
  if (document.readyState === 'complete') onLoad()
  else window.addEventListener('load', onLoad)
  document.addEventListener('visibilitychange', onVisibility)
  return stop
}

/** The site's motion mode: Motion's reduced motion and Lenis's wheel smoothing. */
export function MotionMode({ children }: { children: ReactNode }) {
  const calm = useCalm()
  const lenis = useLenis()
  useEffect(() => {
    if (!lenis) return
    // Lenis reads it on every wheel event, so this switches smoothing live (an instance, not React state)
    // oxlint-disable-next-line react/immutability
    lenis.options.smoothWheel = !calm
  }, [lenis, calm])
  return <MotionConfig reducedMotion={calm ? 'always' : 'never'}>{children}</MotionConfig>
}
