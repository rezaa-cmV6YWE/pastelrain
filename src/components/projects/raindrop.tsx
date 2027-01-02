import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useVelocity,
} from 'motion/react'
import { useState, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'

import { pastel } from '#/components/rain-scene/pastel'
import { useCalm } from '#/components/scene-kit/motion-mode'

/** px the widest label takes beside the pointer */
const room = 170

type Drop = { label: string; tint: string; left: boolean }

/**
 * The mouse's cursor over the links inside: a raindrop whose point is where it points, with the link's
 * `data-drop` on it. `follow` and `lift` go on the element around the links.
 */
export function useRaindrop() {
  const calm = useCalm()
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const lean = useSpring(useTransform(useVelocity(x), [-1600, 1600], [16, -16]), {
    stiffness: 260,
    damping: 18,
  })
  const [drop, setDrop] = useState<Drop | null>(null)

  const lift = () => setDrop(null)
  const follow = (e: PointerEvent) => {
    // a pressed button turns the ring
    const free = e.pointerType === 'mouse' && e.buttons === 0
    const link = free && e.target instanceof Element && e.target.closest<HTMLElement>('[data-drop]')
    if (!link) return lift()
    if (drop) {
      x.set(e.clientX)
      y.set(e.clientY)
    } else {
      // it appears here, so it hasn't moved here
      x.jump(e.clientX)
      y.jump(e.clientY)
    }
    const label = link.dataset.drop ?? ''
    const left = e.clientX > window.innerWidth - room
    if (drop?.label === label && drop.left === left) return
    setDrop({ label, left, tint: getComputedStyle(link).getPropertyValue('--tint') })
  }

  const raindrop =
    typeof document === 'undefined'
      ? null
      : createPortal(
          <AnimatePresence>
            {drop && (
              <motion.div
                key="raindrop"
                aria-hidden
                className="pointer-events-none fixed top-0 left-0 z-50 will-change-transform"
                style={{ x, y }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
              >
                <motion.span
                  className="pr-raindrop"
                  data-left={drop.left || undefined}
                  style={{
                    backgroundColor: drop.tint,
                    color: pastel.night,
                    rotate: calm ? 0 : lean,
                    originX: drop.left ? 1 : 0,
                    originY: 0,
                  }}
                  initial={{ opacity: 0, scale: 0.3 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: 'spring', bounce: 0.35, visualDuration: 0.25 }}
                >
                  {drop.label}
                </motion.span>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )

  return { follow, lift, raindrop, falling: drop !== null }
}
