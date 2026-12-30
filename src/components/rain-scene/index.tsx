import { useCallback, useEffect, useRef, useState } from 'react'

import landscape from '#/assets/rain-landscape.webp'
import portrait from '#/assets/rain-portrait.webp'
import { MotionToggle } from '#/components/motion-toggle'
import { isCalm, useCalm } from '#/components/scene-kit/motion-mode'
import { role } from '#/content/profile'

import { LiveRain } from './live'
import { pastel } from './pastel'

const job = role.toLowerCase()
const ground = `linear-gradient(${pastel.night}, ${pastel.dusk})`
const splashLimit = 8000

/** The opening: a girl under a clear umbrella in pastel rain, in front of the mark. */
export function RainOpening() {
  const poster = useRef<HTMLImageElement>(null)
  const mark = useRef<HTMLSpanElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const continueButton = useRef<HTMLButtonElement>(null)
  const [loading, setLoading] = useState(true)
  const calm = useCalm()

  const reveal = useCallback(() => {
    if (document.activeElement === continueButton.current)
      heading.current?.focus({ preventScroll: true })
    setLoading(false)
  }, [])

  useEffect(() => {
    if (!loading) return
    const deadline = window.setTimeout(reveal, splashLimit)
    return () => window.clearTimeout(deadline)
  }, [loading, reveal])

  useEffect(() => {
    if (calm && poster.current?.complete) reveal()
  }, [calm, reveal])

  function onPosterSettled() {
    if (isCalm()) reveal()
  }

  return (
    <>
      <div
        className="pr-rain-splash fixed inset-0 z-40 grid place-items-center"
        data-loading={loading ? '' : undefined}
        inert={!loading}
        style={{ background: ground, color: pastel.cloud }}
      >
        <div className="flex flex-col items-center gap-5">
          <span
            aria-hidden
            className="font-title text-7xl leading-none font-semibold sm:text-8xl"
            style={{ color: pastel.pink }}
          >
            Re:
          </span>
          <div className="flex items-center gap-2.5">
            <svg aria-hidden width="18" height="20" viewBox="0 0 18 20" fill="none">
              <g className="pr-splash-rain" strokeWidth="1.25" strokeLinecap="round">
                <path d="m5.5 2-2 8" stroke={pastel.sky} />
                <path d="m10.5 7-2 8" stroke={pastel.pink} />
                <path d="m16 4-2 8" stroke={pastel.mint} />
              </g>
            </svg>
            <output className="text-sm font-medium">Loading the rain…</output>
          </div>
        </div>
        <button
          ref={continueButton}
          type="button"
          onClick={reveal}
          className="absolute bottom-6 min-h-11 cursor-pointer rounded-full px-4 text-sm underline decoration-current/45 underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          Continue to site
        </button>
      </div>
      <div hidden={loading}>
        <MotionToggle />
      </div>
      <section
        className="@container-size relative isolate h-(--screen) overflow-hidden"
        style={{ background: ground }}
      >
        <picture>
          <source media="(max-aspect-ratio: 9/10)" srcSet={portrait} width="600" height="1100" />
          <img
            ref={poster}
            src={landscape}
            width="1440"
            height="900"
            alt=""
            className="absolute inset-0 size-full object-cover object-top"
            onLoad={onPosterSettled}
            onError={onPosterSettled}
          />
        </picture>
        {calm && !loading && <Drizzle />}
        <h1
          ref={heading}
          tabIndex={-1}
          className="absolute top-[12cqh] left-[5.5cqw] m-0 text-[min(36cqw,72cqh)] leading-none font-semibold tracking-tight whitespace-nowrap [font-kerning:none] tall:top-[8cqh] tall:left-[7cqw] tall:text-[56cqw]"
          style={{ color: pastel.pink }}
        >
          <span className="sr-only">{`Re: Rezaa, ${job}`}</span>
          <span ref={mark} aria-hidden>
            Re:
          </span>
        </h1>
        {!calm && <LiveRain mark={mark} reveal={reveal} />}
        <p
          className="absolute bottom-[8cqh] left-[7.2cqw] z-20 m-0 text-[clamp(1.125rem,1.8cqw,1.75rem)] leading-[1.4] font-medium tall:top-[max(1rem,8cqh)] tall:bottom-auto tall:left-[9.4cqw] tall:text-[1.0625rem]"
          style={{ color: pastel.cloud }}
        >
          {`I’m Rezaa, a ${job}.`}
        </p>
      </section>
    </>
  )
}

function Drizzle() {
  return (
    <svg
      aria-hidden
      className="pr-drizzle pointer-events-none absolute inset-x-0 -top-[200px] h-[calc(100%+200px)] w-full"
    >
      <defs>
        <pattern id="pr-drizzle-tile" width="270" height="200" patternUnits="userSpaceOnUse">
          <g fill="none" strokeLinecap="round">
            <path
              d="m24 9-3 15m71 42-2 12m88-40-3 17m58 12-3 15m-94 38-2 13m-75-11-3 16m148 26-2 12"
              stroke={pastel.sky}
              strokeOpacity=".34"
            />
            <path
              d="m47 54-2 12m86-58-3 17m112 62-2 14m-77 11-3 17m-126 22-2 12m74 10-2 12"
              stroke={pastel.lilac}
              strokeOpacity=".24"
            />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#pr-drizzle-tile)" />
    </svg>
  )
}
