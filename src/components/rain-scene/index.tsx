import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

import glimpseLandscape from '#/assets/rain-glimpse-landscape.webp'
import glimpsePortrait from '#/assets/rain-glimpse-portrait.webp'
import landscape from '#/assets/rain-landscape.webp'
import portrait from '#/assets/rain-portrait.webp'
import { MotionToggle } from '#/components/motion-toggle'
import { isCalm, useCalm } from '#/components/scene-kit/motion-mode'
import { role } from '#/content/profile'

import { Glass } from './glass'
import { LiveRain } from './live'
import { pastel } from './pastel'

const job = role.toLowerCase()
const ground = `linear-gradient(${pastel.night}, ${pastel.dusk})`
const splashLimit = 12_000
const titleTravel = 740

/** The opening: a girl under a clear umbrella in pastel rain, in front of the mark. */
export function RainOpening() {
  const poster = useRef<HTMLImageElement>(null)
  const mark = useRef<HTMLSpanElement>(null)
  const splash = useRef<HTMLDivElement>(null)
  const splashMark = useRef<HTMLSpanElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const continueButton = useRef<HTMLButtonElement>(null)
  const [phase, setPhase] = useState<'loading' | 'revealing' | 'open'>('loading')
  const [deferred, setDeferred] = useState(false)
  const calm = useCalm()

  const clearGlass = useCallback((part: number) => {
    splash.current?.style.setProperty('--fog', `${1 - part}`)
  }, [])

  const reveal = useCallback(() => {
    if (document.activeElement === continueButton.current)
      heading.current?.focus({ preventScroll: true })
    const next = isCalm() ? 'open' : 'revealing'
    setPhase((current) => (current === 'loading' ? next : current))
  }, [])

  const useStill = useCallback(() => {
    setDeferred(true)
    reveal()
  }, [reveal])

  useEffect(() => {
    if (phase !== 'loading') return
    const deadline = window.setTimeout(useStill, splashLimit)
    return () => window.clearTimeout(deadline)
  }, [phase, useStill])

  useLayoutEffect(() => {
    if (phase !== 'revealing') return
    const finish = () => setPhase('open')
    if (calm || !splashMark.current || !mark.current) {
      finish()
      return
    }

    const from = splashMark.current.getBoundingClientRect()
    const to = mark.current.getBoundingClientRect()
    const flight = splashMark.current.animate(
      [
        { transform: 'none' },
        {
          transform: `translate(${to.x - from.x}px, ${to.y - from.y}px) scale(${to.width / from.width})`,
        },
      ],
      { duration: titleTravel, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', fill: 'forwards' },
    )
    // A stalled animation timeline must not leave the splash on screen.
    const deadline = window.setTimeout(finish, titleTravel + 80)
    void flight.finished.then(finish, () => {})
    window.addEventListener('resize', finish, { once: true })
    return () => {
      window.clearTimeout(deadline)
      window.removeEventListener('resize', finish)
      flight.cancel()
    }
  }, [phase, calm])

  useEffect(() => {
    if (calm && poster.current?.complete) reveal()
  }, [calm, reveal])

  function onPosterSettled() {
    if (isCalm()) reveal()
  }

  return (
    <>
      <div
        ref={splash}
        className="pr-rain-splash fixed inset-0 z-40"
        data-phase={phase}
        inert={phase !== 'loading'}
        style={{ color: pastel.cloud }}
      >
        <Glass />
        <div className="pr-splash-note absolute inset-0 grid justify-items-center">
          <div className="absolute top-1/2 mt-9 flex items-center gap-2.5 sm:mt-12">
            <svg aria-hidden width="18" height="20" viewBox="0 0 18 20" fill="none">
              <g className="pr-splash-rain" strokeWidth="1.25" strokeLinecap="round">
                <path d="m5.5 2-2 8" stroke={pastel.sky} />
                <path d="m10.5 7-2 8" stroke={pastel.pink} />
                <path d="m16 4-2 8" stroke={pastel.mint} />
              </g>
            </svg>
            <output className="text-sm font-medium">Loading the rain…</output>
          </div>
          <button
            ref={continueButton}
            type="button"
            onClick={useStill}
            className="absolute bottom-6 min-h-11 cursor-pointer rounded-full px-4 text-sm underline decoration-current/45 underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            Continue to site
          </button>
        </div>
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 grid -translate-y-4 place-items-center"
        >
          <span
            ref={splashMark}
            className="pr-splash-mark origin-top-left font-title text-7xl leading-none font-semibold tracking-tight whitespace-nowrap [font-kerning:none] sm:text-8xl"
            style={{ color: pastel.pink }}
          >
            Re:
          </span>
        </div>
      </div>
      <div hidden={phase !== 'open'}>
        <MotionToggle deferred={deferred} resume={() => setDeferred(false)} />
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
        {phase !== 'open' && (
          <picture className="pr-rain-glimpse" hidden={deferred}>
            <source media="(max-aspect-ratio: 9/10)" srcSet={glimpsePortrait} />
            <img src={glimpseLandscape} alt="" className="absolute inset-0 size-full" />
          </picture>
        )}
        {calm && phase === 'open' && <Drizzle />}
        <h1
          ref={heading}
          tabIndex={-1}
          className="absolute top-[12cqh] left-[5.5cqw] m-0 text-[min(36cqw,72cqh)] leading-none font-semibold tracking-tight whitespace-nowrap [font-kerning:none] tall:top-[8cqh] tall:left-[7cqw] tall:text-[56cqw]"
          style={{ color: pastel.pink }}
        >
          <span className="sr-only">{`Re: Rezaa, ${job}`}</span>
          <span ref={mark} aria-hidden className="pr-rain-mark inline-block">
            Re:
          </span>
        </h1>
        {!calm && !deferred && (
          <LiveRain
            mark={mark}
            landed={phase === 'open'}
            progress={clearGlass}
            reveal={reveal}
            fail={useStill}
          />
        )}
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
