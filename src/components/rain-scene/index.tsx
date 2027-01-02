import { motion, useScroll, useTransform, type MotionStyle } from 'motion/react'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'

import { track } from '#/analytics'
import glimpseLandscape from '#/assets/rain-glimpse-landscape.webp'
import glimpsePortrait from '#/assets/rain-glimpse-portrait.webp'
import landscape from '#/assets/rain-landscape.webp'
import portrait from '#/assets/rain-portrait.webp'
import showcaseStill from '#/assets/showcase.webp'
import shyStill from '#/assets/shy.webp'
import thinkingStill from '#/assets/thinking.webp'
import waitingLandscape from '#/assets/waiting-landscape.webp'
import waitingPortrait from '#/assets/waiting-portrait.webp'
import walkingLandscape from '#/assets/walking-landscape.webp'
import walkingPortrait from '#/assets/walking-portrait.webp'
import { isCalm, useCalm } from '#/components/scene-kit/motion-mode'
import { TopBar } from '#/components/top-bar'
import { role } from '#/content/profile'

import { Glass } from './glass'
import { lightsBackground } from './lights'
import { LiveRain } from './live'
import { pastel } from './pastel'
import { usePlayedScroll } from './play'
import { useStageProgress } from './scroll'

const job = role.toLowerCase()
const ground = `linear-gradient(${pastel.night}, ${pastel.dusk})`
/** the colour the scene ends in at the foot, as drawn: under the clouds, and on Experience's wet floor */
const foot = { sky: '#475a92', floor: '#576998' }
const splashLimit = 12_000
const titleTravel = 740
/** the events sent the first time the scroll gets this far, in order */
const milestones = [
  { at: 0.9, event: 'reach-about' },
  { at: 1.9, event: 'reach-skills' },
  { at: 2.9, event: 'reach-projects' },
  { at: 3.9, event: 'reach-experience' },
  { at: 4.9, event: 'reach-contact' },
]

/**
 * The opening: a girl under a clear umbrella in pastel rain, in front of the mark. It stays pinned
 * while `children`, one section each, scroll over it: the rain stops and she turns around into a
 * close-up beside the first, shows her left side and her tail beside the second, stands thinking in the
 * middle of the third, walks off under her umbrella in the fourth, as the rain comes back, and waits
 * under it, close up, behind the last.
 */
export function RainOpening({ children }: { children: ReactNode }) {
  const stage = useRef<HTMLElement>(null)
  const below = useRef<HTMLDivElement>(null)
  const poster = useRef<HTMLImageElement>(null)
  const mark = useRef<HTMLSpanElement>(null)
  const words = useRef<HTMLDivElement>(null)
  const splash = useRef<HTMLDivElement>(null)
  const splashMark = useRef<HTMLSpanElement>(null)
  const splashBar = useRef<HTMLProgressElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const continueButton = useRef<HTMLButtonElement>(null)
  const [phase, setPhase] = useState<'loading' | 'revealing' | 'open'>('loading')
  const [deferred, setDeferred] = useState(false)
  const calm = useCalm()
  // the sections' poses as images; kept once shown, so the canvas has something to fade in over
  const [still, setStill] = useState(false)
  if (!still && phase === 'open' && (calm || deferred)) setStill(true)
  const [live, setLive] = useState(false)
  if (live && (calm || deferred)) setLive(false)

  const progress = useStageProgress(stage, below)
  const { scrollY } = useScroll()
  const footColour = useTransform(
    progress,
    [3.35, 3.9, 4.05, 4.9],
    [foot.sky, foot.floor, foot.floor, pastel.night],
  )
  usePlayedScroll(stage, below, live && phase === 'open')
  const intro = useTransform(progress, [0.02, 0.3], [1, 0])
  // the stills change hands halfway, where the mist is solid
  const shown = useTransform(() => Math.round(progress.get()))
  const opening = useTransform(() => (shown.get() === 0 ? 1 : 0))
  // the walk's picture has the lights in it, and at the end they are out
  const lit = useTransform(() => (shown.get() === 0 || shown.get() >= 4 ? 0 : 1))
  const shy = useTransform(() => (shown.get() === 1 ? 1 : 0))
  const showcase = useTransform(() => (shown.get() === 2 ? 1 : 0))
  const thinking = useTransform(() => (shown.get() === 3 ? 1 : 0))
  const walk = useTransform(() => (shown.get() === 4 ? 1 : 0))
  const wait = useTransform(() => (shown.get() === 5 ? 1 : 0))
  const wordOpacity = useTransform(() => shy.get() / 2)
  const nextWordOpacity = useTransform(() => showcase.get() / 2)
  const lastWordOpacity = useTransform(() => thinking.get() / 2)
  const rainfall = useTransform(progress, [0.02, 0.4, 3.6, 3.9], [1, 0, 0, 1])
  const mist = useTransform(
    progress,
    [0, 1, 2, 3, 4].flatMap((leg) => [0.12, 0.45, 0.55, 0.85].map((at) => leg + at)),
    [0, 1, 2, 3, 4].flatMap(() => [0, 1, 1, 0]),
  )

  // An effect rather than a prop: without JavaScript the links have to work.
  useLayoutEffect(() => {
    if (below.current) below.current.inert = phase !== 'open'
  }, [phase])

  const reached = useRef(0)
  useEffect(() => {
    const check = (part: number) => {
      while (reached.current < milestones.length && part >= milestones[reached.current].at)
        track(milestones[reached.current++].event)
    }
    check(progress.get())
    return progress.on('change', check)
  }, [progress])

  const showProgress = useCallback((part: number) => {
    splash.current?.style.setProperty('--fog', `${1 - part}`)
    if (splashBar.current) splashBar.current.value = part
  }, [])

  const reveal = useCallback(() => {
    if (document.activeElement === continueButton.current)
      heading.current?.focus({ preventScroll: true })
    const next = isCalm() ? 'open' : 'revealing'
    setPhase((current) => (current === 'loading' ? next : current))
  }, [])

  const showLive = useCallback(() => {
    setLive(true)
    reveal()
  }, [reveal])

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
    // a reload restored further down: the title has nowhere to land
    const away = progress.get() > 0.1
    if (calm || away || !splashMark.current || !mark.current) {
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
  }, [phase, calm, progress])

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
          <div className="absolute top-1/2 mt-9 sm:mt-12">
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
            <div className="pr-splash-bar relative mt-3.5 h-[3px] overflow-hidden rounded-full bg-current/25">
              <progress
                ref={splashBar}
                value={0}
                aria-label="Loading the rain"
                className="sr-only"
              />
              <div className="size-full rounded-full" style={{ background: pastel.pink }} />
            </div>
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
      {/* Safari's clear toolbar shows the page behind it but not the sticky stage, so the stage's foot goes on here.
          It follows the scroll by a transform, as a sticky one would be cut off too, and only at the foot: the
          status bar is clear as well */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-clip">
        <motion.div
          className="absolute inset-x-0 top-[calc(var(--screen)-6rem)] h-[calc(var(--view-h)-var(--screen)+14rem)]"
          style={{ y: scrollY, backgroundColor: footColour }}
        />
      </div>
      <TopBar open={phase === 'open'} deferred={deferred} resumeMotion={() => setDeferred(false)} />
      <section
        ref={stage}
        className="sticky top-0 isolate h-(--view-h) overflow-hidden"
        style={{ background: ground }}
      >
        <div className="@container-size relative h-(--screen)">
          <motion.picture style={{ opacity: opening }}>
            <source media="(max-aspect-ratio: 9/10)" srcSet={portrait} width="600" height="1100" />
            <img
              ref={poster}
              src={landscape}
              width="1440"
              height="900"
              alt=""
              className="absolute inset-x-0 top-0 h-(--view-h) w-full object-cover object-top"
              onLoad={onPosterSettled}
              onError={onPosterSettled}
            />
          </motion.picture>
          {still && (
            <motion.picture style={{ opacity: walk }}>
              <source
                media="(max-aspect-ratio: 9/10)"
                srcSet={walkingPortrait}
                width="600"
                height="1100"
              />
              <img
                src={walkingLandscape}
                width="1440"
                height="900"
                alt=""
                loading="lazy"
                className="absolute inset-x-0 top-0 h-(--view-h) w-full object-cover object-top"
              />
            </motion.picture>
          )}
          {still && (
            <motion.picture style={{ opacity: wait }}>
              <source
                media="(max-aspect-ratio: 9/10)"
                srcSet={waitingPortrait}
                width="600"
                height="1100"
              />
              <img
                src={waitingLandscape}
                width="1440"
                height="900"
                alt=""
                loading="lazy"
                className="absolute inset-x-0 top-0 h-(--view-h) w-full object-cover object-top"
              />
            </motion.picture>
          )}
          {phase !== 'open' && (
            <picture className="pr-rain-glimpse" hidden={deferred}>
              <source media="(max-aspect-ratio: 9/10)" srcSet={glimpsePortrait} />
              <img
                src={glimpseLandscape}
                alt=""
                className="absolute inset-x-0 top-0 h-(--view-h) w-full"
              />
            </picture>
          )}
          {calm && phase === 'open' && (
            <motion.div
              className="pointer-events-none absolute inset-x-0 top-0 h-(--view-h)"
              style={{ opacity: rainfall }}
            >
              <Drizzle />
            </motion.div>
          )}
          <motion.h1
            ref={heading}
            tabIndex={-1}
            className="absolute top-[12cqh] left-[5.5cqw] m-0 text-[min(36cqw,72cqh)] leading-none font-semibold tracking-tight whitespace-nowrap [font-kerning:none] tall:top-[8cqh] tall:left-[7cqw] tall:text-[56cqw]"
            style={{ color: pastel.pink, opacity: opening }}
          >
            <span className="sr-only">{`Re: Rezaa, ${job}`}</span>
            <span ref={mark} aria-hidden className="pr-rain-mark inline-block">
              Re:
            </span>
          </motion.h1>
          {/* the live canvas draws these instead, over them */}
          <div ref={words} lang="ja" aria-hidden className="contents">
            {/* yokogao, “side face”: a profile */}
            <motion.span
              data-section={1}
              className="pr-rain-word absolute font-title leading-none font-semibold whitespace-nowrap [writing-mode:vertical-rl]"
              style={{ '--pink': pastel.pink, opacity: live ? 0 : wordOpacity } as MotionStyle}
            >
              横顔
            </motion.span>
            {/* udemae, skill, written with “arm” */}
            <motion.span
              data-section={2}
              className="pr-rain-word pr-rain-word-skills absolute font-title leading-none font-semibold whitespace-nowrap [writing-mode:vertical-rl]"
              style={{ '--pink': pastel.pink, opacity: live ? 0 : nextWordOpacity } as MotionStyle}
            >
              腕前
            </motion.span>
            {/* sakuhin, works: a character on either side of her */}
            <motion.span
              data-section={3}
              className="pr-rain-word pr-rain-word-projects absolute font-title leading-none font-semibold whitespace-nowrap [font-kerning:none]"
              style={{ '--pink': pastel.pink, opacity: live ? 0 : lastWordOpacity } as MotionStyle}
            >
              作品
            </motion.span>
            {/* ashiato, footprints; the still has it painted in */}
            <span
              data-section={4}
              className="pr-rain-word pr-rain-word-experience absolute font-title leading-none font-semibold whitespace-nowrap opacity-0 [writing-mode:vertical-rl]"
              style={{ '--pink': pastel.pink } as CSSProperties}
            >
              足跡
            </span>
            {/* his own line, in two halves on either side of her; the still has it painted in */}
            <span
              data-section={5}
              lang="en"
              className="pr-rain-word pr-rain-word-contact absolute font-title leading-none font-semibold whitespace-nowrap opacity-0 [font-kerning:none]"
              style={{ '--pink': pastel.pink } as CSSProperties}
            >
              light <br className="hidden tall:inline" />
              fades
            </span>
            <span
              data-section={5}
              lang="en"
              className="pr-rain-word pr-rain-word-contact absolute font-title leading-none font-semibold whitespace-nowrap opacity-0 [font-kerning:none]"
              style={{ '--pink': pastel.pink } as CSSProperties}
            >
              to <br className="hidden tall:inline" />
              rain
            </span>
          </div>
          {!live && (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 mix-blend-plus-lighter tall:opacity-50"
            >
              <motion.div
                className="size-full"
                style={{ background: lightsBackground, opacity: lit }}
              />
            </div>
          )}
          {still && (
            <div className="absolute inset-x-0 top-0 h-(--view-h)">
              <motion.img
                src={shyStill}
                width="1192"
                height="1600"
                alt=""
                loading="lazy"
                // where the canvas's camera puts her (`frameCamera`)
                className="absolute top-[-2%] left-[27%] h-[188%] w-auto max-w-none -translate-x-1/2 upright:top-[1%] upright:left-1/2 upright:h-[92.2%]"
                style={{ opacity: shy }}
              />
              <motion.img
                src={showcaseStill}
                width="1200"
                height="1600"
                alt=""
                loading="lazy"
                className="absolute top-0 left-[27%] h-[min(153.8%,102.6cqw)] w-auto max-w-none -translate-x-1/2 -translate-y-[8.1%] upright:left-1/2 upright:h-[min(177.8cqw,123.1%)] upright:-translate-y-[0.6%]"
                style={{ opacity: showcase }}
              />
              <motion.img
                src={thinkingStill}
                width="1100"
                height="1600"
                alt=""
                loading="lazy"
                className="absolute top-0 left-1/2 h-full w-auto max-w-none -translate-x-1/2"
                style={{ opacity: thinking }}
              />
            </div>
          )}
          {!calm && !deferred && (
            <LiveRain
              mark={mark}
              words={words}
              landed={phase === 'open'}
              progress={showProgress}
              scroll={progress}
              reveal={showLive}
              fail={useStill}
            />
          )}
          <motion.p
            className="absolute bottom-[8cqh] left-[7.2cqw] z-20 m-0 text-[clamp(1.125rem,1.8cqw,1.75rem)] leading-[1.4] font-medium tall:top-[max(3.25rem,8cqh)] tall:bottom-auto tall:left-[9.4cqw] tall:text-[1.0625rem]"
            style={{ color: pastel.cloud, opacity: intro }}
          >
            {`I’m Rezaa, a ${job}.`}
          </motion.p>
        </div>
        {/* between two stills: the sky's own colours, so one seems to dissolve into it */}
        {!live && (
          <motion.div
            aria-hidden
            className="pointer-events-none absolute inset-0 z-30"
            style={{ background: ground, opacity: mist }}
          />
        )}
      </section>
      {/* at least the stage's height, or a page seen without a phone's toolbar ends before the scroll over it does */}
      {/* no anchoring: the browser followed Skills' menu as it grew upward, which played the scroll back to About */}
      <div
        ref={below}
        data-live={live || undefined}
        className="relative z-10 min-h-(--view-h) [overflow-anchor:none]"
      >
        {children}
      </div>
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
