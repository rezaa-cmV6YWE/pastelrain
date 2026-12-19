import { motion, type MotionValue } from 'motion/react'

import { Drifting } from '#/components/scene-kit/drifting'
import { palette } from '#/components/scene-kit/palette'
import type { PointerParallax } from '#/components/scene-kit/parallax'
import { Path } from '#/components/scene-kit/rough'
import { SkylineSvg, useSkylineRow } from '#/components/scene-kit/skyline'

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

// the front row stays put, the sheet starts behind it
const rows = {
  back: { lead: 0.42, swayX: 8, swayY: 3 },
  mid: { lead: 0.17, swayX: 14, swayY: 4 },
  front: { lead: 0, swayX: 20, swayY: 0 },
} as const

export function Waves({ pointer, roll }: { pointer: PointerParallax; roll: MotionValue<number> }) {
  const back = useSkylineRow(rows.back, pointer, roll)
  const mid = useSkylineRow(rows.mid, pointer, roll)
  const front = useSkylineRow(rows.front, pointer, roll)
  return (
    <div aria-hidden className="absolute -inset-x-10 top-0 h-(--eh)">
      <motion.div className="absolute inset-0" style={back}>
        <SkylineSvg h={170}>
          <Path d={scallops(56, 12, 160, 30)} fill={palette.seaBright} />
        </SkylineSvg>
      </motion.div>
      <motion.div className="absolute inset-0" style={mid}>
        <SkylineSvg h={170}>
          <Path d={scallops(84, 10, 120, 0)} fill={palette.sea} />
        </SkylineSvg>
        <Drifting drift="24px" duration="9s" delay="-3s">
          <SkylineSvg h={170}>
            <g fill={palette.foam}>
              {crests.map((d) => (
                <path key={d} d={d} />
              ))}
            </g>
          </SkylineSvg>
        </Drifting>
      </motion.div>
      <motion.div className="absolute inset-0" style={front}>
        <SkylineSvg h={170}>
          <Path d={scallops(140, 8, 200, 60, 320)} fill={palette.seaDeep} />
        </SkylineSvg>
      </motion.div>
    </div>
  )
}
