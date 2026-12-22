import { cn } from 'cn'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'

import { CutBox } from '#/components/scene-kit/cut-box'
import {
  calmOf,
  chooseMotion,
  dismissNotice,
  useMotionMode,
  type MotionModeState,
} from '#/components/scene-kit/motion-mode'
import { palette } from '#/components/scene-kit/palette'

const noticeMs = 8000

function noteOf({ choice, system, slow }: MotionModeState) {
  if (choice) return null
  if (system) return 'Following your system’s reduced-motion setting.'
  if (slow)
    return 'Turned down automatically: this device struggled to play the animations smoothly.'
  return null
}

/** A paper pinwheel, turning while motion is on; half light, half navy, so it reads on any scene. */
function Pinwheel({ on }: { on: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="-14 -14 28 28"
      className={cn('size-8 overflow-visible', on && 'pr-spin')}
    >
      {[0, 90, 180, 270].map((turn) => (
        <g key={turn} transform={`rotate(${turn})`}>
          <path d="M0 0C-3-5-1-11 6-12.5L9-8.5Z" fill={palette.cloud} />
          <path d="M0 0L6-12.5C10.5-10 9.5-3.5 0 0Z" fill={palette.navy} />
        </g>
      ))}
      <circle r={2.4} fill={on ? palette.lamp : palette.cloud} />
      {!on && (
        <g strokeLinecap="round">
          <path d="M-10.5 10.5 10.5-10.5" stroke={palette.navy} strokeWidth={6} />
          <path d="M-10.5 10.5 10.5-10.5" stroke={palette.cloud} strokeWidth={2.6} />
        </g>
      )}
    </svg>
  )
}

const bubble = 'pointer-events-none absolute top-full right-0 isolate'

/** Top right of the home page: full or minimal motion, with a one-off note when the device was too slow. */
export function MotionToggle() {
  const mode = useMotionMode()
  const full = !calmOf(mode)
  const note = noteOf(mode)

  useEffect(() => {
    if (!mode.notice) return
    const timer = setTimeout(dismissNotice, noticeMs)
    return () => clearTimeout(timer)
  }, [mode.notice])

  return (
    <div className="fixed top-2 right-2 z-30 md:top-4 md:right-4">
      <button
        type="button"
        role="switch"
        aria-label="Motion"
        aria-checked={full}
        aria-describedby={note ? 'motion-note' : undefined}
        onClick={() => chooseMotion(full ? 'minimal' : 'full')}
        data-umami-event="motion"
        data-umami-event-mode={full ? 'minimal' : 'full'}
        // two rings: one of them shows on any scene
        className="peer grid size-11 cursor-pointer place-items-center rounded-full outline-offset-2 outline-(--navy) focus-visible:ring-2 focus-visible:ring-(--cloud) focus-visible:outline-2"
        style={{ '--navy': palette.navy, '--cloud': palette.cloud } as React.CSSProperties}
      >
        <Pinwheel on={full} />
      </button>
      {!mode.notice && (
        <span
          aria-hidden
          className={cn(
            bubble,
            'mt-2 px-3 py-1.5 text-[13px] font-bold whitespace-nowrap opacity-0 transition-opacity duration-150 peer-hover:opacity-100 peer-focus-visible:opacity-100',
          )}
          style={{ color: palette.cloud }}
        >
          Motion: {full ? 'on' : 'off'}
          <CutBox fill={palette.navy} w={96} h={32} shadow={false} />
        </span>
      )}
      {note && (
        <p id="motion-note" className="sr-only">
          {note}
        </p>
      )}
      <div aria-live="polite" className={cn(bubble, 'mt-2 w-[min(19rem,calc(100vw-1.5rem))]')}>
        <AnimatePresence>
          {mode.notice && (
            <motion.p
              key="notice"
              className="relative isolate px-4 py-3 text-[14px] leading-snug"
              style={{ color: palette.cloud }}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
            >
              Animations turned down: this device was struggling to play them smoothly. Press the
              pinwheel to bring them back.
              <CutBox fill={palette.navy} w={300} h={84} />
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
