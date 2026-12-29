import { cn } from 'cn'
import { useEffect, useRef, useState } from 'react'

import { getMotionMode, markSlow, probeFrames, useCalm } from '#/components/scene-kit/motion-mode'
import { role } from '#/content/profile'

import { pastel } from './pastel'
import type { Rain } from './scene'

const job = role.toLowerCase()

/** The opening: a girl under a clear umbrella in pastel rain, in front of the mark. */
export function RainOpening() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const mark = useRef<HTMLSpanElement>(null)
  const [rain, setRain] = useState<Rain | null>(null)
  const calm = useCalm()

  useEffect(() => {
    const left = new AbortController()
    let scene: Rain | null = null
    const load = async () => {
      // its own chunk: three.js would hold up the page's first paint
      const { createRainScene } = await import('./scene')
      if (left.signal.aborted || !canvas.current || !mark.current) return
      scene = await createRainScene(canvas.current, mark.current, left.signal)
      if (left.signal.aborted) scene?.dispose()
      else setRain(scene)
    }
    // no WebGL, or the model didn't load: the HTML underneath is the whole section
    load().catch(console.error)
    return () => {
      left.abort()
      scene?.dispose()
    }
  }, [])

  useEffect(() => rain?.setCalm(calm), [rain, calm])

  useEffect(() => {
    if (!rain || calm || getMotionMode().choice !== null) return
    return probeFrames({ delay: 500, duration: 1500, minFps: () => 30 }, () => true, markSlow)
  }, [rain, calm])

  return (
    <section
      className="@container-size relative isolate h-(--screen) overflow-hidden"
      style={{ background: `linear-gradient(${pastel.night}, ${pastel.dusk})` }}
    >
      <h1
        className="absolute top-[12cqh] left-[5.5cqw] m-0 text-[min(36cqw,72cqh)] leading-none font-semibold tracking-tight whitespace-nowrap [font-kerning:none] tall:top-[8cqh] tall:left-[7cqw] tall:text-[56cqw]"
        style={{ color: pastel.pink }}
      >
        <span className="sr-only">{`Re: Rezaa, ${job}`}</span>
        <span ref={mark} aria-hidden>
          Re:
        </span>
      </h1>
      <canvas
        ref={canvas}
        aria-hidden
        className={cn(
          'absolute inset-0 size-full transition-opacity duration-700',
          rain ? 'opacity-100' : 'opacity-0',
        )}
      />
      <p
        className="absolute bottom-[8cqh] left-[7.2cqw] m-0 text-[clamp(1.125rem,1.8cqw,1.75rem)] leading-[1.4] font-medium tall:top-[max(1rem,3.2cqh)] tall:bottom-auto tall:left-[9.4cqw] tall:text-[1.0625rem]"
        style={{ color: pastel.cloud }}
      >
        {`I’m Rezaa, a ${job}.`}
      </p>
    </section>
  )
}
