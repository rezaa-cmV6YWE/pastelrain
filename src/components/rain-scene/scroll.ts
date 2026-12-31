import { clamp, useMotionValue, useScroll, useTransform, type MotionValue } from 'motion/react'
import { useEffect, type RefObject } from 'react'

/** The scroll between two rests: at `from` a section has ended, at `to` the next one covers the stage. */
export type Leg = { from: number; to: number }

/** One for each section of `below`, which has to be positioned. */
export function legsOf(stage: HTMLElement, below: HTMLElement): Leg[] {
  const full = stage.offsetHeight
  return Array.from(below.children, (section) => {
    const to = full + (section as HTMLElement).offsetTop
    return { from: to - full, to }
  })
}

/** 0 at the top of the page, and one more each time a section of `below` has scrolled over all of `stage`. */
export function useStageProgress(
  stage: RefObject<HTMLElement | null>,
  below: RefObject<HTMLElement | null>,
): MotionValue<number> {
  const legs = useMotionValue<Leg[]>([])
  const { scrollY } = useScroll()

  useEffect(() => {
    const el = stage.current
    const content = below.current
    if (!el || !content) return
    const observer = new ResizeObserver(() => legs.set(legsOf(el, content)))
    observer.observe(el)
    observer.observe(content)
    return () => observer.disconnect()
  }, [stage, below, legs])

  return useTransform(() => {
    // both are read every time: Motion subscribes to what the first run reads
    const y = scrollY.get()
    let progress = 0
    for (const { from, to } of legs.get()) progress += clamp(0, 1, (y - from) / (to - from))
    return progress
  })
}
