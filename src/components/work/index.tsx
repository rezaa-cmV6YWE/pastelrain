import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useTransform,
  type MotionStyle,
  type MotionValue,
  type Variants,
} from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { useArrived } from '#/components/scene-kit/arrived'
import { useFitHeight } from '#/components/scene-kit/fit'
import { palette } from '#/components/scene-kit/palette'
import { projects } from '#/content/projects'

import { ProjectDetails } from './details'
import { Polaroid } from './polaroid'
import { useStrip } from './strip'
import { Track } from './track'

const at = 3
/** Gone below the screen by here, on the way to Contact. */
const sunk = 3.5

/** easeOutQuad: the cars brake into the crossing */
const brake = { duration: 2, ease: [0.25, 0.46, 0.45, 0.94] } as const

const details: Variants = {
  hidden: { transition: { duration: 0 } },
  shown: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } },
  gone: { opacity: 0, transition: { duration: 0.15 } },
}
const photo: Variants = {
  hidden: { opacity: 0, y: -48, rotate: 5 },
  shown: {
    opacity: 1,
    y: 0,
    x: 0,
    rotate: -1.6,
    transition: { type: 'spring', stiffness: 140, damping: 13 },
  },
  gone: (dir: number) => ({
    opacity: 0,
    x: -110 * dir,
    rotate: -9 * dir,
    transition: { duration: 0.32, ease: [0.55, 0, 1, 0.45] },
  }),
}

/**
 * Step 3: one project close up; the rest ride the rails below and slide past the signal.
 * Minimal motion shows `WorkList` instead.
 */
export function Work({
  step,
  goTo,
}: {
  step: MotionValue<number>
  /** scrolls to a step */
  goTo: (step: number) => void
}) {
  // it rises from below, and sinks back down below Contact's sun on the way on
  const y = useTransform(step, [2, 3, sunk], ['100%', '0%', '100%'])
  const shownStyle = useTransform(step, (s) => (s > 2 && s < sunk ? 'visible' : 'hidden'))
  const play = useTransform(step, (s) => (s > 2 && s < sunk ? 'running' : 'paused'))
  const away = useTransform(step, [3, 3.35], [1, 0])

  const shown = useArrived(step, 2.6, 2)

  const roll = useMotionValue(1)
  useEffect(() => {
    if (!shown) return roll.jump(1)
    const flight = animate(roll, 0, brake)
    return () => flight.stop()
  }, [shown, roll])

  const root = useRef<HTMLElement>(null)
  const pos = useMotionValue(0)
  const latest = useRef(goTo)
  useEffect(() => {
    latest.current = goTo
  })
  const leave = useCallback((d: 1 | -1) => latest.current(at + d), [])
  const show = useStrip({ root, count: projects.length, step, at, pos, leave })
  const [[current, dir], setCurrent] = useState([0, 1])
  useMotionValueEvent(pos, 'change', (p) => {
    const i = Math.min(projects.length - 1, Math.max(0, Math.round(p)))
    setCurrent((prev) => (prev[0] === i ? prev : [i, i > prev[0] ? 1 : -1]))
  })
  const project = projects[current]

  const area = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  useFitHeight(area, content)

  return (
    <motion.section
      ref={root}
      id="projects"
      aria-labelledby="projects-title"
      data-lenis-prevent
      // above Contact, whose sun it sinks below
      className="fixed top-0 left-0 z-1 h-(--view-h) w-full touch-pinch-zoom calm:hidden"
      style={
        {
          y,
          visibility: shownStyle,
          backgroundColor: palette.stripe,
          color: palette.cloud,
          '--pr-play': play,
          '--fg': palette.cloud,
        } as MotionStyle
      }
    >
      <div className="@container-size absolute inset-x-0 top-0 h-(--screen)">
        <motion.div
          className="flex h-full flex-col overflow-clip [--car-w:7.5rem] md:[--car-w:9.5rem] short:[--car-w:4rem]"
          style={{ opacity: away }}
        >
          <div className="mx-auto w-[min(1200px,calc(100%-3rem))] pt-[clamp(1.5rem,6cqh,3.5rem)] short:pt-3">
            <h2
              id="projects-title"
              className="font-title text-[clamp(1.75rem,3vw,2.5rem)] leading-tight font-bold short:text-2xl"
            >
              Things I’ve built.
            </h2>
          </div>
          <div ref={area} className="flex min-h-0 flex-1 flex-col items-center justify-center">
            <div
              ref={content}
              aria-live="polite"
              className="grid w-[min(1200px,calc(100%-3rem))] shrink-0 items-center gap-x-[clamp(2rem,6cqw,6rem)] gap-y-6 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] short:gap-y-3"
            >
              <div className="grid">
                <AnimatePresence initial={false} custom={dir}>
                  <motion.div
                    key={project.slug}
                    custom={dir}
                    variants={photo}
                    initial="hidden"
                    animate={shown ? 'shown' : 'hidden'}
                    exit="gone"
                    className="col-start-1 row-start-1 mx-auto w-full max-w-[19rem] md:max-w-[38rem] short:max-w-[12.5rem]"
                  >
                    <Polaroid project={project} />
                  </motion.div>
                </AnimatePresence>
              </div>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={project.slug}
                  variants={details}
                  initial="hidden"
                  animate={shown ? 'shown' : 'hidden'}
                  exit="gone"
                >
                  <ProjectDetails project={project} />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
          <Track pos={pos} roll={roll} current={current} goTo={show} />
        </motion.div>
      </div>
    </motion.section>
  )
}
