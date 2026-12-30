import { cn } from 'cn'
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

import { getMotionMode, isCalm, markSlow, probeFrames } from '#/components/scene-kit/motion-mode'

import type { RainScene } from './scene'

export function LiveRain({
  mark,
  landed,
  progress,
  reveal,
  fail,
}: {
  mark: RefObject<HTMLSpanElement | null>
  landed: boolean
  progress: (part: number) => void
  reveal: () => void
  fail: () => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [scene, setScene] = useState<RainScene | null>(null)
  // turned on after the splash: no glass hides the change from the still
  const [fades] = useState(landed)

  useLayoutEffect(() => {
    if (landed) scene?.revealTitle()
  }, [scene, landed])

  useEffect(() => {
    if (!landed || !scene || getMotionMode().choice !== null) return
    return probeFrames({ delay: 750, duration: 1500, minFps: () => 30 }, () => true, markSlow)
  }, [scene, landed])

  useEffect(() => {
    if (isCalm()) return

    const left = new AbortController()
    let prepared: RainScene | null = null
    const load = async () => {
      const { createRainScene } = await import('./scene')
      if (left.signal.aborted || !canvas.current || !mark.current) return
      prepared = await createRainScene(canvas.current, mark.current, left.signal, progress)
      if (left.signal.aborted) prepared?.dispose()
      else if (prepared) {
        setScene(prepared)
        reveal()
      }
    }
    void load().catch((error: unknown) => {
      if (left.signal.aborted) return
      console.error(error)
      fail()
    })
    return () => {
      left.abort()
      prepared?.dispose()
    }
  }, [mark, progress, reveal, fail])

  return (
    <canvas
      ref={canvas}
      aria-hidden
      className={cn(
        'absolute inset-0 z-10 size-full',
        scene ? 'opacity-100' : 'opacity-0',
        fades && 'transition-opacity duration-500',
      )}
    />
  )
}
