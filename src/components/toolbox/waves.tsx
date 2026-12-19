import { motion, useTransform, type MotionValue } from 'motion/react'
import type { ReactNode } from 'react'

import { Drifting } from '#/components/scene-kit/drifting'
import { palette } from '#/components/scene-kit/palette'
import type { PointerParallax } from '#/components/scene-kit/parallax'
import { Path } from '#/components/scene-kit/rough'

/** Filled down to `bottom`, below the box, so a row's rough bottom never shows. */
function scallops(y: number, amp: number, period: number, phase: number, bottom = 260) {
  let d = `M-80 ${bottom} V${y}`
  for (let x = -80 - phase; x < 1680; x += period) {
    d += ` Q${x + period / 2} ${y - amp} ${x + period} ${y}`
  }
  return `${d} V${bottom} Z`
}

function crest(x: number, y: number, w: number) {
  return `M${x} ${y} Q${x + w / 2} ${y - w * 0.42} ${x + w} ${y} Q${x + w / 2} ${y - w * 0.18} ${x} ${y} Z`
}

const crests = Array.from({ length: 26 }, (_, i) =>
  crest(-72 + i * 72 + (i % 3) * 11, 112 + (i % 4) * 9, 40),
)

function Row({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 1600 170"
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-0 size-full overflow-visible"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

/** `lead` in `--eh`, sway in px; the front row stays put, the sheet starts behind it. */
const rows = {
  back: { lead: 0.42, swayX: 8, swayY: 3 },
  mid: { lead: 0.17, swayX: 14, swayY: 4 },
  front: { lead: 0, swayX: 20, swayY: 0 },
} as const

function useRow(
  row: (typeof rows)[keyof typeof rows],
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

export function Waves({ pointer, roll }: { pointer: PointerParallax; roll: MotionValue<number> }) {
  const back = useRow(rows.back, pointer, roll)
  const mid = useRow(rows.mid, pointer, roll)
  const front = useRow(rows.front, pointer, roll)
  return (
    <div aria-hidden className="absolute -inset-x-10 top-0 h-(--eh)">
      <motion.div className="absolute inset-0" style={back}>
        <Row>
          <Path d={scallops(56, 12, 160, 30)} fill={palette.seaBright} />
        </Row>
      </motion.div>
      <motion.div className="absolute inset-0" style={mid}>
        <Row>
          <Path d={scallops(84, 10, 120, 0)} fill={palette.sea} />
        </Row>
        <Drifting drift="24px" duration="9s" delay="-3s">
          <Row>
            <g fill={palette.foam}>
              {crests.map((d) => (
                <path key={d} d={d} />
              ))}
            </g>
          </Row>
        </Drifting>
      </motion.div>
      <motion.div className="absolute inset-0" style={front}>
        <Row>
          <Path d={scallops(140, 8, 200, 60, 320)} fill={palette.seaDeep} />
        </Row>
      </motion.div>
    </div>
  )
}
