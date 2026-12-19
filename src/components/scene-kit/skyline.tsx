import { useTransform, type MotionValue } from 'motion/react'
import type { ReactNode } from 'react'

import type { PointerParallax } from './parallax'

/** A section's skyline sizes: `--sky-top` is the strip left above a band, `--eh` its skyline. */
export const bandSizes =
  '[--eh:6rem] [--sky-top:3.5rem] md:[--eh:clamp(6rem,19cqh,10.625rem)] md:[--sky-top:clamp(3.5rem,10.7cqh,6rem)] short:[--eh:4rem] short:[--sky-top:1rem]'

/** One row of a skyline, in a 1600-wide box drawn past its bottom. */
export function SkylineSvg({ h, children }: { h: number; children: ReactNode }) {
  return (
    <svg
      viewBox={`0 0 1600 ${h}`}
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-0 size-full overflow-visible"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

/** `lead` in `--eh`, how far the row leads as the band rolls in; sway in px. */
export type SkylineRow = { lead: number; swayX: number; swayY: number }

export function useSkylineRow(
  row: SkylineRow,
  pointer: PointerParallax,
  roll: MotionValue<number>,
) {
  const x = useTransform(pointer.x, [-1, 1], [row.swayX, -row.swayX])
  const y = useTransform(() => {
    const [py, r] = [pointer.y.get(), roll.get()]
    return `calc(var(--eh) * ${-row.lead * r} + ${-py * row.swayY}px)`
  })
  return { x, y }
}
