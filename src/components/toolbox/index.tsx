import { cn } from 'cn'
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

import { LogoMark } from '#/components/icons'
import { CutBox } from '#/components/scene-kit/cut-box'
import { useFitHeight } from '#/components/scene-kit/fit'
import { palette } from '#/components/scene-kit/palette'
import { usePointerParallax } from '#/components/scene-kit/parallax'
import { bandSizes } from '#/components/scene-kit/skyline'
import { skillGroups } from '#/content/skills'

import { Waves } from './waves'

const column: Variants = {
  hidden: { transition: { duration: 0 } },
  shown: { transition: { staggerChildren: 0.12, delayChildren: 0.05 } },
}
const rise: Variants = {
  hidden: { opacity: 0, y: 48, transition: { duration: 0 } },
  shown: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 150, damping: 19 } },
}
const group: Variants = {
  hidden: { transition: { duration: 0 } },
  shown: { transition: { staggerChildren: 0.035 } },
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

/** Step 1: a deep-sea sheet rising over About, stopping `--sky-top` short of the top. */
export function Toolbox({ step }: { step: MotionValue<number> }) {
  const calm = useReducedMotion() ?? false
  const arrive = useTransform(step, [0, 1], [0, 1])
  const y = useTransform(arrive, (a) => `calc(${(1 - a) * 100}% + var(--sky-top) * ${a})`)
  const roll = useTransform(arrive, (a) => Math.sin(Math.PI * a))
  const still = useMotionValue(0)
  const shownStyle = useTransform(step, (s) => (s > 0 && s < 3 ? 'visible' : 'hidden'))
  const play = useTransform(step, (s) => (s > 0 && s < 3 ? 'running' : 'paused'))
  const leave = useTransform(step, [1, 2], [0, 1])
  const leaveY = useTransform(leave, [0, 1], [0, calm ? 0 : -60])
  const leaveOpacity = useTransform(leave, [0, 0.9], [1, 0])

  // off only at 0, so the entrance never replays on the way back out
  const [shown, setShown] = useState(false)
  useMotionValueEvent(step, 'change', (s) => {
    if (s >= 0.6) setShown(true)
    else if (s <= 0) setShown(false)
  })

  const pointer = usePointerParallax()
  const area = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  useFitHeight(area, content)

  return (
    <MotionConfig reducedMotion="user">
      <motion.section
        id="toolbox"
        aria-labelledby="toolbox-title"
        data-lenis-prevent
        className="fixed top-0 left-0 h-(--view-h) w-full"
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
        <div className="@container-size absolute inset-x-0 top-0 h-(--screen)">
          <motion.div
            className={cn('absolute inset-x-0 top-0 h-(--view-h)', bandSizes)}
            style={{ y: calm ? 'var(--sky-top)' : y }}
          >
            <div
              className="absolute inset-x-0 top-[calc(var(--eh)-0.75rem)] -bottom-(--sky-top)"
              style={{ backgroundColor: palette.seaDeep }}
            />
            <Waves pointer={pointer} roll={calm ? still : roll} />
            <div
              ref={area}
              className="absolute inset-x-0 top-(--eh) flex h-[calc(var(--screen)-var(--sky-top)-var(--eh))] flex-col items-center justify-center"
            >
              <motion.div
                ref={content}
                className="w-[min(760px,calc(100%-3rem))] shrink-0"
                style={{ y: leaveY, opacity: leaveOpacity }}
                variants={column}
                initial="hidden"
                animate={shown ? 'shown' : 'hidden'}
              >
                <motion.h2
                  id="toolbox-title"
                  className="font-title text-[clamp(2.25rem,5vw,4.25rem)] leading-[1.06] font-bold tracking-[-0.01em] text-balance short:text-[2rem]"
                  variants={rise}
                >
                  What I build with.
                </motion.h2>
                <motion.p
                  className="mt-4 max-w-[30em] text-base leading-[1.7] md:max-w-[40em] md:text-[19px] short:hidden"
                  style={{ color: palette.sky }}
                  variants={rise}
                >
                  The tools I know by heart, from the page you see to the server behind it.
                </motion.p>
                <motion.dl
                  className="mt-6 grid gap-4 md:mt-8 short:mt-3.5 short:gap-2"
                  variants={column}
                >
                  {skillGroups.map((g) => (
                    <motion.div
                      key={g.name}
                      className="grid gap-2 sm:grid-cols-[7rem_1fr] sm:gap-4.5 short:gap-1.5"
                      variants={group}
                    >
                      <motion.dt
                        className="text-xs leading-none font-bold tracking-[0.22em] uppercase sm:leading-8.5 short:sm:leading-7"
                        style={{ color: palette.sky }}
                        variants={rise}
                      >
                        {g.name}
                      </motion.dt>
                      <dd className="flex flex-wrap gap-x-3 gap-y-2.5 short:gap-y-1.5">
                        {g.skills.map((s) => (
                          <motion.span
                            key={s.name}
                            className="relative isolate inline-flex h-8 items-center gap-2 px-3 text-[13px] font-medium md:h-8.5 md:px-3.5 md:text-sm short:h-7 short:gap-1.5 short:px-2.5 short:text-xs"
                            style={{ color: palette.navy }}
                            variants={pop}
                          >
                            <LogoMark logo={s.logo} className="size-4 short:size-3.5" />
                            {s.name}
                            <CutBox fill={palette.cloud} w={s.name.length * 8 + 52} h={34} />
                          </motion.span>
                        ))}
                      </dd>
                    </motion.div>
                  ))}
                </motion.dl>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </motion.section>
    </MotionConfig>
  )
}
