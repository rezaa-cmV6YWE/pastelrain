import { cn } from 'cn'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import { getMotionMode, isCalm, markSlow, probeFrames } from '#/components/scene-kit/motion-mode'

import type { RainScene } from './weather'

export function LiveRain({
  load,
  landed,
  reveal,
  fail,
}: {
  /** prepares the scene on the canvas; null if `left` was aborted first */
  load: (canvas: HTMLCanvasElement, left: AbortSignal) => Promise<RainScene | null>
  landed: boolean
  reveal?: () => void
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
    const prepare = async () => {
      if (!canvas.current) return
      prepared = await load(canvas.current, left.signal)
      if (left.signal.aborted) prepared?.dispose()
      else if (prepared) {
        setScene(prepared)
        reveal?.()
      }
    }
    void prepare().catch((error: unknown) => {
      if (left.signal.aborted) return
      console.error(error)
      fail()
    })
    return () => {
      left.abort()
      prepared?.dispose()
    }
  }, [load, reveal, fail])

  return (
    <canvas
      ref={canvas}
      aria-hidden
      className={cn(
        'absolute inset-x-0 top-0 z-10 h-(--view-h) w-full',
        scene ? 'opacity-100' : 'opacity-0',
        fades && 'transition-opacity duration-500',
      )}
    />
  )
}
