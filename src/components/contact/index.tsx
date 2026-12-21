import {
  motion,
  MotionConfig,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
  type MotionStyle,
  type MotionValue,
  type Variants,
} from 'motion/react'
import { useRef, useState, type CSSProperties, type ReactNode } from 'react'

import { DownloadArrow } from '#/components/icons'
import { CutBox } from '#/components/scene-kit/cut-box'
import { useFitHeight } from '#/components/scene-kit/fit'
import { palette } from '#/components/scene-kit/palette'
import { usePointerParallax, type PointerParallax } from '#/components/scene-kit/parallax'
import { contacts, resume } from '#/content/contacts'

import { DuskSky, Dunes, horizon, NightSky, Sea, Shore } from './beach'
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

/** One plane of the beach: it sways `depth` px with the pointer and rises into place by `lift`. */
function Plane({
  pointer,
  depth,
  lift,
  children,
}: {
  pointer: PointerParallax
  depth: number
  lift: MotionValue<string>
  children: ReactNode
}) {
  const x = useTransform(pointer.x, [-1, 1], [depth, -depth])
  const y = useTransform(pointer.y, [-1, 1], [depth * 0.4, -depth * 0.4])
  return (
    <motion.div className="absolute inset-0" style={{ x, y }}>
      <motion.div className="absolute inset-0" style={{ y: lift }}>
        {children}
      </motion.div>
    </motion.div>
  )
}

/** A plane's rise from below over its part of the step in; it starts out of sight. */
function useLift(step: MotionValue<number>, from: number, to: number, calm: boolean) {
  return useTransform(step, [at - 1 + from, at - 1 + to], calm ? ['0%', '0%'] : ['60%', '0%'])
}

/**
 * Step 4, the last: night falls on the beach. Work's blue turns to dusk and then to night as the
 * sea, the shore and the dunes rise into place; once it lands, fireworks go off over the sea.
 */
export function Contact({ step }: { step: MotionValue<number> }) {
  const calm = useReducedMotion() ?? false
  const arrive = useTransform(step, [at - 1, at], [0, 1])
  const dusk = useTransform(step, [at - 1, at - 0.6], [0, 1])
  const night = useTransform(step, [at - 0.75, at - 0.1], [0, 1])
  const shownStyle = useTransform(step, (s) => (s > at - 1 ? 'visible' : 'hidden'))
  const play = useTransform(step, (s) => (s > at - 1 ? 'running' : 'paused'))
  const sea = useLift(step, 0.1, 0.75, calm)
  const shore = useLift(step, 0.2, 0.85, calm)
  const dunes = useLift(step, 0.3, 0.95, calm)
  const still = useMotionValue(1)

  // off only once it is back below, so the entrance never replays on the way out
  const [shown, setShown] = useState(false)
  const [lit, setLit] = useState(false)
  useMotionValueEvent(step, 'change', (s) => {
    if (s >= at - 0.4) setShown(true)
    else if (s <= at - 1) setShown(false)
    if (s >= at - 0.02) setLit(true)
    else if (s < at - 0.5) setLit(false)
  })

  const pointer = usePointerParallax()
  const area = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  useFitHeight(area, content)

  return (
    <MotionConfig reducedMotion="user">
      <motion.section
        id="contact"
        aria-labelledby="contact-title"
        data-lenis-prevent
        className="fixed top-0 left-0 h-(--view-h) w-full overflow-clip"
        style={
          {
            opacity: calm ? arrive : 1,
            visibility: shownStyle,
            color: palette.cloud,
            '--pr-play': play,
            '--fg': palette.cloud,
          } as MotionStyle
        }
      >
        {/* `--screen` tall, so `short:` ignores the phone's toolbar */}
        <div
          className="@container-size absolute inset-x-0 top-0 h-(--screen) [--fw:1] md:portrait:[--fw:1.3] short:[--fw:0.65]"
          style={art}
        >
          <div aria-hidden className="absolute -inset-x-12 -top-12 h-(--frame)">
            <motion.div className="absolute inset-0" style={{ opacity: calm ? still : dusk }}>
              <DuskSky />
            </motion.div>
            <motion.div className="absolute inset-0" style={{ opacity: calm ? still : night }}>
              <NightSky />
            </motion.div>
            <Plane pointer={pointer} depth={4} lift={sea}>
              <Sea />
            </Plane>
            <Plane pointer={pointer} depth={9} lift={shore}>
              <Shore />
            </Plane>
            <Plane pointer={pointer} depth={16} lift={dunes}>
              <Dunes />
            </Plane>
          </div>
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
        </div>
      </motion.section>
    </MotionConfig>
  )
}
