import { cn } from 'cn'
import { useEffect, useRef, useState, type RefObject } from 'react'

import { getMotionMode, isCalm, markSlow, probeFrames } from '#/components/scene-kit/motion-mode'

export function LiveRain({
  mark,
  reveal,
}: {
  mark: RefObject<HTMLSpanElement | null>
  reveal: () => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (isCalm()) return

    const left = new AbortController()
    let dispose: (() => void) | null = null
    let stopProbe: (() => void) | undefined
    const load = async () => {
      const { createRainScene } = await import('./scene')
      if (left.signal.aborted || !canvas.current || !mark.current) return
      dispose = await createRainScene(canvas.current, mark.current, left.signal)
      if (left.signal.aborted) dispose?.()
      else if (dispose) {
        setReady(true)
        if (getMotionMode().choice === null)
          stopProbe = probeFrames(
            { delay: 750, duration: 1500, minFps: () => 30 },
            () => true,
            markSlow,
          )
      }
    }
    void load()
      .catch((error: unknown) => {
        if (!left.signal.aborted) console.error(error)
      })
      .finally(() => {
        if (!left.signal.aborted) reveal()
      })
    return () => {
      left.abort()
      stopProbe?.()
      dispose?.()
    }
  }, [mark, reveal])

  return (
    <canvas
      ref={canvas}
      aria-hidden
      className={cn(
        'absolute inset-0 z-10 size-full transition-opacity duration-700',
        ready ? 'opacity-100' : 'opacity-0',
      )}
    />
  )
}
