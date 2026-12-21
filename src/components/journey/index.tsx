import { cn } from 'cn'
import {
  animate,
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
import { useEffect, useRef, useState } from 'react'

import { CutBox } from '#/components/scene-kit/cut-box'
import { useFitHeight } from '#/components/scene-kit/fit'
import { palette } from '#/components/scene-kit/palette'
import { usePointerParallax } from '#/components/scene-kit/parallax'
import { Circle } from '#/components/scene-kit/rough'
import { bandSizes } from '#/components/scene-kit/skyline'
import { experience } from '#/content/experience'

import { SeaWall } from './sea-wall'

const column: Variants = {
  hidden: { transition: { duration: 0 } },
  shown: { transition: { staggerChildren: 0.12, delayChildren: 0.05 } },
}
const rise: Variants = {
  hidden: { opacity: 0, y: 40, transition: { duration: 0 } },
  shown: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 150, damping: 19 } },
}
const stop: Variants = {
  hidden: { transition: { duration: 0 } },
  shown: { transition: { staggerChildren: 0.06 } },
}
const fade: Variants = {
  hidden: { opacity: 0, transition: { duration: 0 } },
  shown: { opacity: 1, transition: { duration: 0.4 } },
}
const pop: Variants = {
  hidden: { opacity: 0, scale: 0.4, transition: { duration: 0 } },
  shown: { opacity: 1, scale: 1, transition: { type: 'spring', stiffness: 420, damping: 14 } },
}

/** easeOutQuad: the train brakes into its stop */
const brake = { duration: 2.4, ease: [0.25, 0.46, 0.45, 0.94] } as const

// the lamp lights the next stop, not a current job
function StationDot({ lamp = false }: { lamp?: boolean }) {
  return (
    <svg viewBox="0 0 40 40" className="size-full overflow-visible" aria-hidden="true">
      <g transform="translate(-3 4)" opacity={0.22}>
        <Circle cx={20} cy={20} r={lamp ? 17 : 15} fill={palette.navy} />
      </g>
      <Circle cx={20} cy={20} r={lamp ? 17 : 15} fill={palette.cloud} />
      <Circle cx={20} cy={20} r={lamp ? 10 : 8} fill={lamp ? palette.lamp : palette.navy} />
    </svg>
  )
}

/** Step 2: a sea wall rising over Toolbox, its line drawn in as the train arrives. */
export function Journey({ step }: { step: MotionValue<number> }) {
  const calm = useReducedMotion() ?? false
  const arrive = useTransform(step, [1, 2], [0, 1])
  const y = useTransform(arrive, (a) => `calc(${(1 - a) * 100}% + var(--j-top) * ${a})`)
  const roll = useTransform(arrive, (a) => Math.sin(Math.PI * a))
  const still = useMotionValue(0)
  const shownStyle = useTransform(step, (s) => (s > 1 && s < 3 ? 'visible' : 'hidden'))
  const leave = useTransform(step, [2, 3], [0, 1])
  const leaveY = useTransform(leave, [0, 1], [0, calm ? 0 : -60])
  const leaveOpacity = useTransform(leave, [0, 0.9], [1, 0])

  // off only once it is back below the screen, so the entrance never replays on the way out
  const [shown, setShown] = useState(false)
  useMotionValueEvent(step, 'change', (s) => {
    if (s >= 1.6) setShown(true)
    else if (s <= 1) setShown(false)
  })

  const run = useMotionValue(0)
  useEffect(() => {
    if (!shown) return run.jump(0)
    if (calm) return run.jump(1)
    const flight = animate(run, 1, brake)
    return () => flight.stop()
  }, [shown, calm, run])

  // stations light up as the line reaches them; the dashed "next stop" last
  const [reached, setReached] = useState(0)
  useMotionValueEvent(run, 'change', (r) => {
    setReached(r <= 0 ? 0 : Math.min(experience.length + 1, Math.floor(r * experience.length) + 1))
  })

  const pointer = usePointerParallax()
  const area = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  useFitHeight(area, content)

  return (
    <MotionConfig reducedMotion="user">
      <motion.section
        id="journey"
        aria-labelledby="journey-title"
        data-lenis-prevent
        className="fixed top-0 left-0 h-(--view-h) w-full"
        style={{
          opacity: calm ? arrive : 1,
          visibility: shownStyle,
          color: palette.navy,
        }}
      >
        <div className="@container-size absolute inset-x-0 top-0 h-(--screen)">
          <motion.div
            className={cn(
              'absolute inset-x-0 top-0 h-(--view-h) [--j-top:calc(var(--sky-top)+var(--eh)*0.42)] [--jh:calc(var(--eh)*1.18)]',
              bandSizes,
            )}
            style={{ y: calm ? 'var(--j-top)' : y }}
          >
            <div
              className="absolute inset-x-0 top-[calc(var(--jh)-0.75rem)] -bottom-(--j-top)"
              style={{ backgroundColor: palette.road }}
            />
            <SeaWall pointer={pointer} roll={calm ? still : roll} run={run} />
            <div
              ref={area}
              className="absolute inset-x-0 top-(--jh) flex h-[calc(var(--screen)-var(--j-top)-var(--jh))] flex-col items-center justify-center"
            >
              <motion.div
                ref={content}
                className="w-[min(880px,calc(100%-3rem))] shrink-0"
                style={{ y: leaveY, opacity: leaveOpacity }}
                variants={column}
                initial="hidden"
                animate={shown ? 'shown' : 'hidden'}
              >
                <motion.h2
                  id="journey-title"
                  className="font-title text-[clamp(2.25rem,5vw,4.25rem)] leading-[1.06] font-bold tracking-[-0.01em] text-balance short:text-[2rem]"
                  variants={rise}
                >
                  Stops along the line.
                </motion.h2>
                <motion.p
                  className="mt-3.5 text-base leading-[1.7] md:text-[19px] short:hidden"
                  style={{ color: palette.stripe }}
                  variants={rise}
                >
                  Two stations so far, and the line runs on.
                </motion.p>
                <div className="relative mt-7 md:mt-11 short:mt-4">
                  <motion.span
                    aria-hidden
                    className="absolute top-1.5 bottom-12 left-[15px] isolate w-2.5 origin-top scale-y-(--run) md:top-[15px] md:right-[9.75rem] md:bottom-auto md:left-1.5 md:h-2.5 md:w-auto md:origin-left md:scale-x-(--run) md:scale-y-100"
                    style={{ '--run': run } as MotionStyle}
                  >
                    <CutBox
                      fill={palette.stripe}
                      w={30}
                      h={400}
                      shadow={false}
                      className="md:hidden"
                    />
                    <CutBox
                      fill={palette.stripe}
                      w={700}
                      h={30}
                      shadow={false}
                      className="max-md:hidden"
                    />
                  </motion.span>
                  <ol className="relative grid gap-5 pl-14 md:grid-cols-[1fr_1fr_9rem] md:gap-7 md:pl-0 short:gap-3">
                    {experience.map((e, i) => (
                      <motion.li
                        key={e.name}
                        className="relative"
                        variants={stop}
                        initial="hidden"
                        animate={reached > i ? 'shown' : 'hidden'}
                      >
                        <motion.span
                          className="absolute -top-1.5 -left-14 block size-10 md:static"
                          variants={pop}
                        >
                          <StationDot />
                        </motion.span>
                        <motion.p
                          className="text-xs font-bold tracking-[0.18em] uppercase md:mt-4"
                          style={{ color: palette.stripe }}
                          variants={rise}
                        >
                          {e.dates}
                        </motion.p>
                        <motion.div variants={rise}>
                          <h3 className="mt-1.5 font-title text-[1.375rem] leading-[1.15] font-bold md:text-[1.625rem] short:mt-0.5 short:text-xl">
                            {e.name}
                          </h3>
                          <p
                            lang="ja"
                            className="mt-0.5 text-[13px] tracking-[0.2em]"
                            style={{ color: palette.stripe }}
                          >
                            {e.kana}
                          </p>
                          <p className="mt-2 text-[15px] font-bold short:mt-1">{e.role}</p>
                          <p className="mt-1 text-sm leading-[1.6] opacity-85 md:text-[15px] short:hidden">
                            {e.what}
                          </p>
                        </motion.div>
                      </motion.li>
                    ))}
                    <motion.li
                      className="relative text-xs font-bold tracking-[0.18em] uppercase md:pt-13.5 md:text-right"
                      style={{ color: palette.stripe }}
                      variants={stop}
                      initial="hidden"
                      animate={reached > experience.length ? 'shown' : 'hidden'}
                    >
                      <motion.span
                        aria-hidden
                        className="absolute -top-7 -left-[2.375rem] h-5 w-1 bg-[repeating-linear-gradient(180deg,currentColor_0_10px,transparent_10px_16px)] md:top-[18px] md:right-10 md:left-auto md:h-1 md:w-[7.25rem] md:bg-[repeating-linear-gradient(90deg,currentColor_0_12px,transparent_12px_20px)]"
                        variants={fade}
                      />
                      <motion.span
                        className="absolute -top-1.5 -left-14 block size-10 md:top-0 md:right-0 md:left-auto"
                        variants={pop}
                      >
                        <StationDot lamp />
                      </motion.span>
                      <motion.span className="block" variants={rise}>
                        Next stop
                      </motion.span>
                    </motion.li>
                  </ol>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </motion.section>
    </MotionConfig>
  )
}
