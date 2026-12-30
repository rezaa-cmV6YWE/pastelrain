import { cn } from 'cn'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'

import { pastel } from '#/components/rain-scene/pastel'
import {
  calmOf,
  chooseMotion,
  dismissNotice,
  useMotionMode,
  type MotionModeState,
} from '#/components/scene-kit/motion-mode'

const noticeMs = 8000

function noteOf({ choice, system, slow }: MotionModeState) {
  if (choice) return null
  if (system) return 'Following your system’s reduced-motion setting.'
  if (slow)
    return 'Turned down automatically: this device struggled to play the animations smoothly.'
  return null
}

/** Open in full motion, furled in reduced motion. */
function Umbrella({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-6.5"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d={
          open
            ? 'M12 2.5V4M3 13a9 9 0 0 1 18 0c-1.4-1.5-3.1-1.5-4.5 0-1.4-1.5-3.1-1.5-4.5 0-1.4-1.5-3.1-1.5-4.5 0-1.4-1.5-3.1-1.5-4.5 0ZM12 13v6a2 2 0 0 0 4 0'
            : 'M12 2v2M12 4 9 16h6ZM12 16v3.5a2 2 0 0 0 4 0'
        }
      />
    </svg>
  )
}

const bubble = 'pointer-events-none absolute top-full right-0 mt-2 rounded-lg'
const bubbleColours = { backgroundColor: pastel.night, color: pastel.cloud }

/** Top right of the home page: full or minimal motion, with a one-off note when the device was too slow. */
export function MotionToggle({ deferred, resume }: { deferred: boolean; resume: () => void }) {
  const mode = useMotionMode()
  const full = !deferred && !calmOf(mode)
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
        aria-label="Full motion"
        aria-checked={full}
        aria-describedby={note ? 'motion-note' : undefined}
        onClick={() => {
          if (!full) resume()
          chooseMotion(full ? 'minimal' : 'full')
        }}
        data-umami-event="motion"
        data-umami-event-mode={full ? 'minimal' : 'full'}
        // two rings: one of them shows on any scene
        className="peer grid size-11 cursor-pointer place-items-center rounded-full text-(--cloud) outline-offset-2 outline-(--night) focus-visible:ring-2 focus-visible:ring-(--cloud) focus-visible:outline-2"
        style={{ '--night': pastel.night, '--cloud': pastel.cloud } as React.CSSProperties}
      >
        <Umbrella open={full} />
      </button>
      {!mode.notice && (
        <span
          aria-hidden
          className={cn(
            bubble,
            'px-3 py-1.5 text-[13px] font-bold whitespace-nowrap opacity-0 transition-opacity duration-150 peer-hover:opacity-100 peer-focus-visible:opacity-100',
          )}
          style={bubbleColours}
        >
          Motion: {full ? 'full' : 'reduced'}
        </span>
      )}
      {note && (
        <p id="motion-note" className="sr-only">
          {note}
        </p>
      )}
      <div aria-live="polite" className={cn(bubble, 'w-[min(19rem,calc(100vw-1.5rem))]')}>
        <AnimatePresence>
          {mode.notice && (
            <motion.p
              key="notice"
              className="m-0 rounded-lg px-4 py-3 text-[14px] leading-snug"
              style={bubbleColours}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
            >
              Animations turned down: this device was struggling to play them smoothly. Press the
              umbrella to bring them back.
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
