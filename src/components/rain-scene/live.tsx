import { cn } from 'cn'
import type { MotionValue } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

import { getMotionMode, isCalm, markSlow, probeFrames } from '#/components/scene-kit/motion-mode'

import type { RainScene } from './scene'

export function LiveRain({
  mark,
  word,
  nextWord,
  landed,
  progress,
  scroll,
  reveal,
  fail,
}: {
  mark: RefObject<HTMLSpanElement | null>
  /** the word behind About's slip of glass */
  word: RefObject<HTMLSpanElement | null>
  /** and the one behind Skills' */
  nextWord: RefObject<HTMLSpanElement | null>
  landed: boolean
  progress: (part: number) => void
  /** 0 at the opening, 1 at About, 2 at Skills */
  scroll: MotionValue<number>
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
      if (!word.current || !nextWord.current) return
      prepared = await createRainScene(
        canvas.current,
        mark.current,
        [word.current, nextWord.current],
        left.signal,
        progress,
        () => scroll.get(),
      )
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
  }, [mark, word, nextWord, progress, scroll, reveal, fail])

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
