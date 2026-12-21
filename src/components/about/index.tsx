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
import { useRef, useState } from 'react'

import { DownloadArrow } from '#/components/icons'
import { CutBox } from '#/components/scene-kit/cut-box'
import { useFitHeight } from '#/components/scene-kit/fit'
import { glassFade } from '#/components/scene-kit/handoff'
import { palette } from '#/components/scene-kit/palette'
import { usePointerParallax } from '#/components/scene-kit/parallax'
import { contacts, resume } from '#/content/contacts'
import { role } from '#/content/profile'

import { AboutClouds } from './clouds'

const email = contacts.find((c) => c.label === 'Email')!

const focusRing = 'outline-offset-3 outline-(--fg) focus-visible:outline-2'

const column: Variants = {
  hidden: { transition: { duration: 0 } },
  shown: { transition: { staggerChildren: 0.14, delayChildren: 0.08 } },
}
const rise: Variants = {
  hidden: { opacity: 0, y: 56, transition: { duration: 0 } },
  shown: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 150, damping: 19 } },
}

/** Step 0, beneath the crossing: the rush through the train window lands on it. */
export function About({
  handoff,
  step,
  goTo,
}: {
  handoff: MotionValue<number>
  step: MotionValue<number>
  goTo: (step: number) => void
}) {
  // off only at 0, so the entrance never replays on the way back out
  const [shown, setShown] = useState(false)
  useMotionValueEvent(handoff, 'change', (h) => {
    if (h >= 1) setShown(true)
    else if (h <= 0) setShown(false)
  })

  // the train's navy glass, so the cut-out panes don't flash
  const veil = useTransform(handoff, glassFade, [1, 0])
  const veilShown = useTransform(handoff, (h) => (h > 0 && h < 1 ? 'visible' : 'hidden'))

  const leave = useTransform(step, [0, 1], [0, 1])
  // Work covers everything; don't draw what can't be seen (a child set `visible` would override the section)
  const covered = useTransform(step, (s) => (s >= 3 ? 'hidden' : 'visible'))
  const sky = useTransform(() => (handoff.get() > 0 && step.get() < 3 ? 'visible' : 'hidden'))
  const calm = useReducedMotion() ?? false
  const textY = useTransform(leave, [0, 1], [0, calm ? 0 : -70])
  const textOpacity = useTransform(leave, [0, 0.9], [1, 0])

  const pointer = usePointerParallax()
  const still = useMotionValue(0)
  const area = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  useFitHeight(area, content)

  // a link tabbed to under the crossing: play the rush onto it
  const reveal = () => {
    if (handoff.get() > 0) return
    requestAnimationFrame(() => goTo(0))
  }

  return (
    <MotionConfig reducedMotion="user">
      <motion.section
        id="about"
        aria-labelledby="about-title"
        data-lenis-prevent
        className="fixed top-0 left-0 isolate h-(--view-h) w-full overflow-clip"
        style={
          {
            backgroundColor: palette.sky,
            color: palette.navy,
            visibility: covered,
            '--fg': palette.navy,
          } as MotionStyle
        }
      >
        <motion.div aria-hidden className="absolute inset-0" style={{ visibility: sky }}>
          <AboutClouds shown={shown} pointer={pointer} rise={calm ? still : leave} />
        </motion.div>
        <div ref={area} className="relative flex h-(--screen) flex-col items-center justify-center">
          <motion.div
            className="w-[min(760px,calc(100%-3rem))] shrink-0"
            style={{ y: textY, opacity: textOpacity }}
          >
            <motion.div
              ref={content}
              variants={column}
              initial="hidden"
              animate={shown ? 'shown' : 'hidden'}
            >
              <h2
                id="about-title"
                className="font-title text-[clamp(2.75rem,6vw,5.25rem)] leading-[1.04] font-bold tracking-[-0.012em] text-balance"
              >
                <motion.span className="block" variants={rise}>
                  Hi, I’m Rezaa.
                </motion.span>
                <motion.span className="block" variants={rise} style={{ color: palette.stripe }}>
                  I shape ideas into software that answers.
                </motion.span>
                <span className="sr-only"> {role}.</span>
              </h2>
              <motion.div className="mt-10 flex flex-wrap items-center gap-7" variants={rise}>
                <a
                  href={resume.href}
                  download={resume.filename}
                  data-umami-event="resume"
                  onFocus={reveal}
                  className={`relative isolate inline-flex h-12 items-center gap-2.5 px-5 text-[15px] font-bold tracking-[0.03em] text-white transition-transform duration-200 hover:-translate-y-0.5 ${focusRing}`}
                >
                  Download résumé
                  <DownloadArrow />
                  <CutBox fill={palette.lamp} w={188} h={48} shadow={false} />
                </a>
                <a
                  href={email.href}
                  data-umami-event="contact"
                  data-umami-event-contact={email.label}
                  onFocus={reveal}
                  className={`inline-flex h-12 items-center border-b-2 border-current text-[15px] font-bold ${focusRing}`}
                >
                  Say hello
                </a>
              </motion.div>
            </motion.div>
          </motion.div>
        </div>
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ backgroundColor: palette.navy, opacity: veil, visibility: veilShown }}
        />
      </motion.section>
    </MotionConfig>
  )
}
