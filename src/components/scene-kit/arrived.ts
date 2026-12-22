import { useMotionValueEvent, type MotionValue } from 'motion/react'
import { useState } from 'react'

/** On once `value` reaches `on`, off only back at `off`, so an entrance never replays on the way out. */
export function useArrived(value: MotionValue<number>, on: number, off: number) {
  const [arrived, setArrived] = useState(() => value.get() >= on)
  // the motion mode swaps `value` for one already in place
  const [source, setSource] = useState(value)
  if (source !== value) {
    setSource(value)
    setArrived(value.get() >= on)
  }
  useMotionValueEvent(value, 'change', (v) => {
    if (v >= on) setArrived(true)
    else if (v <= off) setArrived(false)
  })
  return arrived
}
