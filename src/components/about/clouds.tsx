import { motion, useTransform, type MotionValue } from 'motion/react'

import { palette } from '#/components/scene-kit/palette'
import type { PointerParallax } from '#/components/scene-kit/parallax'
import { Circle, Rect, Shift } from '#/components/scene-kit/rough'

/** [cx, cy, r] */
const lobes = [
  [0, 0, 46],
  [52, -26, 58],
  [118, -8, 50],
  [168, 12, 38],
  [-46, 18, 34],
] as const

function Cumulus({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <Shift x={x} y={y}>
      <g transform={`scale(${s})`}>
        {lobes.map(([cx, cy, r]) => (
          <Circle key={cx} cx={cx} cy={cy + 8} r={r} fill={palette.cloudShade} />
        ))}
        <Rect x={-80} y={20} width={290} height={36} rx={18} fill={palette.cloudShade} />
        {lobes.map(([cx, cy, r]) => (
          <Circle key={cx} cx={cx} cy={cy} r={r} fill={palette.cloud} />
        ))}
        <Rect x={-80} y={14} width={290} height={30} rx={15} fill={palette.cloud} />
      </g>
    </Shift>
  )
}

// offsets from the screen's side (`edge`) and its top or bottom (`at`), in `--cu`
const sides = [
  {
    from: -1,
    depth: 16,
    drift: -90,
    clouds: [
      { x: -40, y: 300, s: 1.5, edge: -255, v: 'top', at: 84 },
      { x: 120, y: 760, s: 0.9, edge: -41, v: 'bottom', at: 85 },
    ],
  },
  {
    from: 1,
    depth: 26,
    drift: -150,
    clouds: [
      { x: 1470, y: 170, s: 1.7, edge: -316, v: 'top', at: 15 },
      { x: 1380, y: 640, s: 1.1, edge: -97, v: 'bottom', at: 150 },
    ],
  },
] as const

const settle = { type: 'spring', stiffness: 60, damping: 16, mass: 1.2 } as const

// transform only, so the paper shadow is never redrawn
function Side({
  side,
  shown,
  pointer,
  rise,
}: {
  side: (typeof sides)[number]
  shown: boolean
  pointer: PointerParallax
  rise: MotionValue<number>
}) {
  const x = useTransform(pointer.x, [-1, 1], [side.depth, -side.depth])
  const y = useTransform(() => {
    const [py, r] = [pointer.y.get(), rise.get()]
    return -py * side.depth * 0.4 + r * side.drift
  })
  return (
    <motion.div className="absolute -inset-12" style={{ x, y }}>
      <motion.div
        className="absolute inset-0"
        initial={false}
        animate={shown ? { x: 0, opacity: 1 } : { x: `${side.from * 18}%`, opacity: 0 }}
        transition={shown ? settle : { duration: 0 }}
      >
        {side.clouds.map((c) => (
          <svg
            key={c.x}
            aria-hidden="true"
            viewBox={`${c.x - 90 * c.s} ${c.y - 92 * c.s} ${305 * c.s} ${152 * c.s}`}
            className="pr-paper absolute overflow-visible"
            style={{
              [side.from < 0 ? 'left' : 'right']: `calc(var(--cu) * ${c.edge} + 3rem)`,
              [c.v]: `calc(var(--cu) * ${c.at} + 3rem)`,
              width: `calc(var(--cu) * ${305 * c.s})`,
              height: `calc(var(--cu) * ${152 * c.s})`,
            }}
          >
            <Cumulus x={c.x} y={c.y} s={c.s} />
          </svg>
        ))}
      </motion.div>
    </motion.div>
  )
}

export function AboutClouds({
  shown,
  pointer,
  rise,
}: {
  shown: boolean
  pointer: PointerParallax
  rise: MotionValue<number>
}) {
  // px per unit: the stage's height scale, or smaller on narrow screens
  return (
    <div className="absolute inset-x-0 top-0 h-(--screen) [--cu:min(calc(var(--view-h)/900),calc(100vw/900))]">
      {sides.map((side) => (
        <Side key={side.from} side={side} shown={shown} pointer={pointer} rise={rise} />
      ))}
    </div>
  )
}
