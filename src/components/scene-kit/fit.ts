import { useEffect, type RefObject } from 'react'

const breathing = 16

/** Scales `content` down to fit `area`'s height; `area` must centre it with flex. */
export function useFitHeight(
  area: RefObject<HTMLElement | null>,
  content: RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    const a = area.current
    const c = content.current
    if (!a || !c) return
    const fit = () => {
      // layout size, unaffected by `scale`
      const s = Math.min(1, (a.clientHeight - breathing) / c.offsetHeight)
      c.style.scale = s < 1 ? String(s) : ''
    }
    const observer = new ResizeObserver(fit)
    observer.observe(a)
    observer.observe(c)
    return () => observer.disconnect()
  }, [area, content])
}
