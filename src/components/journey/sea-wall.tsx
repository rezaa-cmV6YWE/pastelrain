import { motion, useTransform, type MotionValue } from 'motion/react'

import { palette } from '#/components/scene-kit/palette'
import type { PointerParallax } from '#/components/scene-kit/parallax'
import { Path, Rect, Shift } from '#/components/scene-kit/rough'
import { SkylineSvg, useSkylineRow } from '#/components/scene-kit/skyline'

import { CoastTrain } from './train'

const pads: [number, number, number][] = [
  [-6, -40, 84],
  [10, -66, 62],
  [-14, -88, 46],
  [6, -106, 30],
]

function Tree({ pad }: { pad: string }) {
  return (
    <>
      <Path d="M-4 0 C-2 -30 6 -50 2 -86 L10 -86 C14 -50 6 -30 6 0 Z" fill={palette.navy} />
      {pads.map(([dx, dy, w]) => (
        <Rect key={dy} x={dx - w / 2} y={dy} width={w} height={20} rx={10} fill={pad} />
      ))}
    </>
  )
}

function Pine({ x, s }: { x: number; s: number }) {
  return (
    <Shift x={x} y={140}>
      <g transform={`scale(${s})`}>
        <g transform="translate(-3 4)" opacity={0.22}>
          <Tree pad={palette.navy} />
        </g>
        <Tree pad={palette.seaGlint} />
      </g>
    </Shift>
  )
}

const pines: [number, number][] = [
  [330, 1.15],
  [1090, 0.85],
  [1400, 1.2],
]

const poles = [90, 330, 570, 810, 1050, 1290, 1530]
const wires = poles
  .slice(1)
  .map((x, i) => `M${poles[i] + 2} 66 Q${(poles[i] + x) / 2} 80 ${x + 2} 66`)
  .join(' ')

const sleepers = Array.from({ length: 64 }, (_, i) => i * 26 - 20)
const seams = Array.from({ length: 9 }, (_, i) => i * 200 - 20)

const rows = {
  back: { lead: 0.5, swayX: 6, swayY: 2 },
  mid: { lead: 0.2, swayX: 12, swayY: 3 },
  front: { lead: 0, swayX: 18, swayY: 0 },
} as const

/** Pines and poles behind a coastal line on a sea wall; `run` 0 → 1 brings the train in. */
export function SeaWall({
  pointer,
  roll,
  run,
}: {
  pointer: PointerParallax
  roll: MotionValue<number>
  run: MotionValue<number>
}) {
  const back = useSkylineRow(rows.back, pointer, roll)
  const mid = useSkylineRow(rows.mid, pointer, roll)
  const front = useSkylineRow(rows.front, pointer, roll)
  const trainX = useTransform(run, (r) => `calc(${r - 1} * (50cqw + 160 * var(--s)))`)
  return (
    <div aria-hidden className="absolute -inset-x-10 top-0 h-(--jh)">
      <motion.div className="absolute inset-0" style={back}>
        <SkylineSvg h={200}>
          {pines.map(([x, s]) => (
            <Pine key={x} x={x} s={s} />
          ))}
        </SkylineSvg>
      </motion.div>
      <motion.div className="absolute inset-0" style={mid}>
        <SkylineSvg h={200}>
          {poles.map((x) => (
            <g key={x} fill={palette.navy}>
              <Rect x={x} y={58} width={5} height={82} />
              <Rect x={x - 12} y={64} width={29} height={4} />
            </g>
          ))}
          <path d={wires} fill="none" stroke={palette.navy} strokeWidth={1.4} opacity={0.55} />
        </SkylineSvg>
      </motion.div>
      <motion.div className="@container-size absolute inset-0" style={front}>
        <SkylineSvg h={200}>
          <Path d="M-80 320 V150 H1680 V320 Z" fill={palette.road} />
          <Rect x={-80} y={140} width={1760} height={12} fill={palette.platform} />
          <g fill={palette.cloudShade}>
            {sleepers.map((x) => (
              <rect key={x} x={x} y={143} width={12} height={8} />
            ))}
            {seams.map((x) => (
              <rect key={x} x={x} y={162} width={3} height={60} />
            ))}
          </g>
          <Rect x={-80} y={139} width={1760} height={3} fill={palette.navy} />
          <Rect x={-80} y={152} width={1760} height={10} fill={palette.cloud} />
        </SkylineSvg>
        {/* only the train's box moves; `--s` is the row's slice scale */}
        <motion.svg
          viewBox="632 80 320 66"
          aria-hidden="true"
          className="absolute top-[calc(100%-120*var(--s))] left-[calc(50%-168*var(--s))] h-[calc(66*var(--s))] w-[calc(320*var(--s))] overflow-visible [--s:max(100cqw/1600,100cqh/200)]"
          style={{ x: trainX }}
        >
          <CoastTrain />
        </motion.svg>
      </motion.div>
    </div>
  )
}
