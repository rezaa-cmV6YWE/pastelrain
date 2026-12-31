import { clamp, useMotionValue, useScroll, useTransform, type MotionValue } from 'motion/react'
import { useEffect, type RefObject } from 'react'

/** 0 at the top of the page, 1 once the content after `stage` has scrolled over all of it. */
export function useStageProgress(stage: RefObject<HTMLElement | null>): MotionValue<number> {
  const height = useMotionValue(0)
  const { scrollY } = useScroll()

  useEffect(() => {
    const el = stage.current
    if (!el) return
    const observer = new ResizeObserver(() => height.set(el.offsetHeight))
    observer.observe(el)
    return () => observer.disconnect()
  }, [stage, height])

  return useTransform(() => {
    // both are read every time: Motion subscribes to what the first run reads
    const y = scrollY.get()
    const full = height.get()
    return full ? clamp(0, 1, y / full) : 0
  })
}
