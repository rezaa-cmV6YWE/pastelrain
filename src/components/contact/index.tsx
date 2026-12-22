import {
  motion,
  useMotionValue,
  useTransform,
  type MotionStyle,
  type MotionValue,
  type Variants,
} from 'motion/react'
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'

import { DownloadArrow } from '#/components/icons'
import { useArrived } from '#/components/scene-kit/arrived'
import { usePaperBlur } from '#/components/scene-kit/camera'
import { CutBox } from '#/components/scene-kit/cut-box'
import { useFitHeight } from '#/components/scene-kit/fit'
import { palette } from '#/components/scene-kit/palette'
import { usePointerParallax, type PointerParallax } from '#/components/scene-kit/parallax'
import { contacts, resume } from '#/content/contacts'
import { versions } from '#/content/versions'

import { DuskSky, Dunes, horizon, NightSky, Sea, Shore, Sun, sunR } from './beach'
import { Fireworks } from './fireworks'

const at = 4
const focusRing = 'outline-offset-3 outline-(--fg) focus-visible:outline-2'

const email = contacts.find((c) => c.label === 'Email')!
const socials = contacts.filter((c) => c !== email)
const address = email.href.replace('mailto:', '')

/*
 * The art hangs from the top, 3rem past every edge for the sway: as tall as the view, or on wide
 * screens as tall as the stage is at that width, so they show the sky and lose the dunes.
 */
const frame = 'max(var(--view-h) + 6rem, (100cqw + 6rem) * 9 / 16)'
const art = {
  '--frame': frame,
  '--horizon': `calc(${frame} * ${horizon / 900} - 3rem)`,
  '--band': 'clamp(4.5rem, 13cqh, 9rem)',
} as CSSProperties

const column: Variants = {
  hidden: { transition: { duration: 0 } },
  shown: { transition: { staggerChildren: 0.12, delayChildren: 0.1 } },
}
const rise: Variants = {
  hidden: { opacity: 0, y: 40, transition: { duration: 0 } },
  shown: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 150, damping: 19 } },
}
const row: Variants = {
  hidden: { transition: { duration: 0 } },
  shown: { transition: { staggerChildren: 0.06 } },
}
const pop: Variants = {
  hidden: { opacity: 0, y: 14, scale: 0.8, transition: { duration: 0 } },
  shown: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: 'spring', stiffness: 380, damping: 17 },
  },
}

const corner: Variants = {
  hidden: { opacity: 0, transition: { duration: 0 } },
  shown: { opacity: 1, transition: { duration: 0.6, delay: 0.9 } },
}

/** Coming from Work, the camera pulls back from the sun: slower than a step, both ways. */
export const pullBack = { duration: 2.6, ease: [0.45, 0, 0.2, 1] } as const

/**
 * One plane of the beach: it sways `depth` px with the pointer, divided by the camera's `zoom` so
 * the sway stays the same size on screen, and rises into place by `lift`.
 */
function Plane({
  pointer,
  zoom,
  depth,
  lift,
  children,
}: {
  pointer: PointerParallax
  zoom: MotionValue<number>
  depth: number
  lift?: MotionValue<string>
  children: ReactNode
}) {
  const x = useTransform(() => {
    const [px, z] = [pointer.x.get(), zoom.get()]
    return (-px * depth) / z
  })
  const y = useTransform(() => {
    const [py, z] = [pointer.y.get(), zoom.get()]
    return (-py * depth * 0.4) / z
  })
  return (
    <motion.div className="absolute inset-0" style={{ x, y }}>
      <motion.div className="absolute inset-0" style={{ y: lift }}>
        {children}
      </motion.div>
    </motion.div>
  )
}

/** A plane's rise from below over its part of the step in; it starts out of sight. */
function useLift(step: MotionValue<number>, from: number, to: number) {
  return useTransform(step, [at - 1 + from, at - 1 + to], ['60%', '0%'])
}

/**
 * Step 4, the last: the old beach scene's pull-back. Work sinks away below the dusk sun, and the
 * camera pulls back from the sun as night falls, the sun sets and the shore and dunes rise into
 * frame; once it lands, fireworks go off over the sea.
 */
export function Contact({ step }: { step: MotionValue<number> }) {
  const progress = useTransform(step, [at - 1, at], [0, 1])
  const night = useTransform(step, [at - 0.5, at - 0.02], [0, 1])
  const sunset = useTransform(step, [at - 0.5, at], [0, 80])
  const shownStyle = useTransform(step, (s) => (s > at - 1 ? 'visible' : 'hidden'))
  const play = useTransform(step, (s) => (s > at - 1 ? 'running' : 'paused'))
  const shore = useLift(step, 0.45, 0.92)
  const dunes = useLift(step, 0.55, 1)

  // the sun's radius starts at 30% of the screen's shorter side
  const root = useRef<HTMLElement>(null)
  const deep = useMotionValue(1)
  useEffect(() => {
    const el = root.current
    if (!el) return
    const fit = () => {
      const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
      const [w, h] = [el.clientWidth, el.clientHeight]
      const unit = Math.max(h + 6 * rem, ((w + 6 * rem) * 9) / 16) / 900
      deep.set(Math.max(1, (0.3 * Math.min(w, h)) / (sunR * unit)))
    }
    const observer = new ResizeObserver(fit)
    observer.observe(el)
    return () => observer.disconnect()
  }, [deep])
  // exponential, so the pull-back keeps one pace on screen
  const zoom = useTransform(() => {
    const [p, z] = [progress.get(), deep.get()]
    return z ** (1 - Math.min(1, p / 0.95))
  })
  const paperBlur = usePaperBlur(progress)

  const shown = useArrived(step, at - 0.25, at - 1)
  const lit = useArrived(step, at - 0.02, at - 0.5)

  const pointer = usePointerParallax()
  const area = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  useFitHeight(area, content)

  return (
    <motion.section
      ref={root}
      id="contact"
      aria-labelledby="contact-title"
      data-lenis-prevent
      className="fixed top-0 left-0 h-(--view-h) w-full overflow-clip calm:relative calm:h-(--screen)"
      style={
        {
          visibility: shownStyle,
          '--pr-paper-blur': paperBlur,
          color: palette.cloud,
          '--pr-play': play,
          '--fg': palette.cloud,
        } as MotionStyle
      }
    >
      {/* `--screen` tall, so `short:` ignores the phone's toolbar */}
      <div className="@container-size absolute inset-x-0 top-0 h-(--screen)" style={art}>
        {/* the camera: scaled about the sun, which sits at the frame's centre on the horizon */}
        <motion.div
          aria-hidden
          className="absolute -inset-x-12 -top-12 h-(--frame) origin-[50%_calc(var(--horizon)+3rem)]"
          style={{ scale: zoom }}
        >
          <DuskSky />
          <Sun sunset={sunset} />
          <motion.div className="absolute inset-0" style={{ opacity: night }}>
            <NightSky />
          </motion.div>
          <Plane pointer={pointer} zoom={zoom} depth={4}>
            <Sea />
          </Plane>
          <Plane pointer={pointer} zoom={zoom} depth={9} lift={shore}>
            <Shore />
          </Plane>
          <Plane pointer={pointer} zoom={zoom} depth={16} lift={dunes}>
            <Dunes />
          </Plane>
        </motion.div>
        {lit && <Fireworks />}
        <div
          ref={area}
          className="absolute inset-x-0 flex flex-col items-center justify-center portrait:top-(--band) portrait:h-[calc(var(--horizon)-var(--band)-1rem)] landscape:top-6 landscape:h-[calc(var(--horizon)-2.5rem)]"
        >
          <motion.div
            ref={content}
            className="flex w-[min(760px,calc(100%-3rem))] shrink-0 flex-col items-center text-center"
            variants={column}
            initial="hidden"
            animate={shown ? 'shown' : 'hidden'}
          >
            <h2
              id="contact-title"
              className="font-title text-[2rem] leading-[1.08] font-bold tracking-[-0.005em] md:text-[clamp(2.25rem,4.6vw,4rem)] short:text-[1.75rem]"
            >
              <motion.span className="block" variants={rise}>
                Thanks for
              </motion.span>{' '}
              <motion.span className="block" variants={rise}>
                riding to the end.
              </motion.span>
            </h2>
            <motion.p
              className="mt-2 text-[15px] leading-[1.6] md:mt-3 md:text-[19px] short:mt-1.5 short:text-sm tiny:hidden"
              style={{ color: palette.nightMist }}
              variants={rise}
            >
              If something here sparked an idea, say hello.
            </motion.p>
            <motion.div
              className="mt-6 flex flex-wrap justify-center gap-x-4 gap-y-3 md:mt-7 short:mt-3.5 short:gap-y-2.5"
              variants={row}
            >
              <motion.a
                href={email.href}
                data-umami-event="contact"
                data-umami-event-contact={email.label}
                className={`relative isolate inline-flex h-12 items-center gap-2.5 px-5 text-[15px] font-bold transition-transform duration-200 hover:-translate-y-0.5 short:h-10 short:text-sm ${focusRing}`}
                style={{ color: palette.navy }}
                variants={pop}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4.5 fill-current">
                  <path d={email.icon} fillRule="evenodd" />
                </svg>
                {address}
                <CutBox fill={palette.duskSun} w={250} h={48} />
              </motion.a>
              <motion.a
                href={resume.href}
                download={resume.filename}
                data-umami-event="resume"
                className={`relative isolate inline-flex h-12 items-center gap-2.5 px-5 text-[15px] font-bold transition-transform duration-200 hover:-translate-y-0.5 short:h-10 short:text-sm ${focusRing}`}
                style={{ color: palette.navy }}
                variants={pop}
              >
                <DownloadArrow />
                Download résumé
                <CutBox fill={palette.cloud} w={190} h={48} />
              </motion.a>
            </motion.div>
            <motion.ul
              className="mt-3 flex gap-2.5 md:mt-4 short:mt-2 short:gap-1.5"
              variants={row}
            >
              {socials.map(({ label, href, icon, evenOdd }) => (
                <motion.li key={href} variants={pop}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    data-umami-event="contact"
                    data-umami-event-contact={label}
                    className={`grid size-11 place-items-center transition-transform duration-200 hover:-translate-y-0.5 tiny:size-10 ${focusRing}`}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5.5 fill-current">
                      <path d={icon} fillRule={evenOdd ? 'evenodd' : undefined} />
                    </svg>
                  </a>
                </motion.li>
              ))}
            </motion.ul>
          </motion.div>
        </div>
        <motion.nav
          aria-labelledby="versions-title"
          className="absolute right-4 bottom-3 text-right text-[13px] md:right-8 md:bottom-6"
          style={{ color: palette.nightMist }}
          variants={corner}
          initial="hidden"
          animate={shown ? 'shown' : 'hidden'}
        >
          <p id="versions-title" className="mb-0.5">
            Other versions
          </p>
          {/* one row on a phone on its side, below the foam */}
          <ul className="tiny:landscape:flex tiny:landscape:gap-4">
            {versions.map((host) => (
              <li key={host}>
                <a
                  href={`https://${host}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-umami-event="version"
                  data-umami-event-version={host}
                  className={`inline-flex h-7 items-center font-bold underline-offset-4 hover:underline ${focusRing}`}
                  style={{ color: palette.cloud }}
                >
                  {host}
                </a>
              </li>
            ))}
          </ul>
        </motion.nav>
      </div>
    </motion.section>
  )
}
