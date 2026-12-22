import { cn } from 'cn'
import { motion } from 'motion/react'

import { useCalm } from '#/components/scene-kit/motion-mode'
import { palette } from '#/components/scene-kit/palette'
import { RevealText } from '#/components/scene-kit/reveal-text'
import { Path } from '#/components/scene-kit/rough'

import { titleLine, titleSpot } from './title'

/** Seconds after the camera lands, once "Re:" has mostly come into focus. */
const delay = 1.6

/** The line under the title, inside its parallax layer; it fades with the title. */
export function ScrollHint({ show }: { show: boolean }) {
  // minimal motion has no train
  const text = useCalm() ? 'Scroll down to look around' : 'Scroll down to catch the train'
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-x-0 flex flex-col items-center px-6',
        titleSpot,
      )}
    >
      {/* the letters hang about 0.2em below their line box */}
      <div className={cn(titleLine, 'mb-[0.42em]')} />
      <RevealText
        key={text}
        text={text}
        active={show}
        delay={delay}
        className="pr-cut-text m-0 text-center font-title text-[clamp(1.05rem,1.8vw,1.35rem)] leading-snug font-semibold"
        style={{ color: palette.navy }}
      />
      <motion.div
        className="mt-3"
        initial={{ opacity: 0 }}
        animate={{ opacity: show ? 1 : 0 }}
        transition={{ duration: 0.8, delay: show ? delay + 1 : 0 }}
      >
        <div className="pr-nudge">
          <svg viewBox="0 0 60 68" className="pr-paper block h-6 overflow-visible">
            <Path d="M24 2H36V38L48 26L57 35L30 64L3 35L12 26L24 38Z" fill={palette.navy} />
          </svg>
        </div>
      </motion.div>
    </div>
  )
}
