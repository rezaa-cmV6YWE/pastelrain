import { motion, useTransform, type MotionValue } from 'motion/react'
import type { CSSProperties } from 'react'

import { lampsOf, SignalArt, type Signal } from '#/components/crossing-scene/crossing'
import { TrainCar } from '#/components/journey/train'
import { palette } from '#/components/scene-kit/palette'
import { Circle, Rect, Shift } from '#/components/scene-kit/rough'
import { projects } from '#/content/projects'

const signal: Signal = { x: 60, base: 330, scale: 1, dir: 1, facing: 'front' }
const lamps = lampsOf(signal)
const sleepers = Array.from({ length: 62 }, (_, i) => i * 26)
const windows = {
  '--win-off': palette.seaBright,
  '--win-on': palette.duskLampGlow,
} as CSSProperties

function CrossingSignal() {
  return (
    <svg viewBox="0 0 140 330" className="h-full w-auto overflow-visible" aria-hidden="true">
      <SignalArt signal={signal} />
      {lamps.map(({ cx, cy, lit, glow, phase }) => (
        <g key={cy} className={phase}>
          <circle cx={cx} cy={cy} r={glow} fill={palette.lamp} opacity={0.3} />
          <circle cx={cx} cy={cy} r={lit} fill={palette.lamp} />
        </g>
      ))}
    </svg>
  )
}

/** Every project as a car of one train; the current one, windows lit, stops beside the signal. */
export function Track({
  pos,
  roll,
  current,
  goTo,
}: {
  pos: MotionValue<number>
  /** 1 → 0: the cars roll in from the right */
  roll: MotionValue<number>
  current: number
  goTo: (i: number) => void
}) {
  const x = useTransform(() => `calc(${-pos.get()} * var(--car-gap) + ${roll.get()} * 100cqw)`)
  return (
    <div
      className="relative h-[calc(var(--car-w)*0.36+4.5rem)] shrink-0 [--car-gap:calc(var(--car-w)*1.027)] [--sig:clamp(2.5rem,22cqw,20rem)] short:h-[calc(var(--car-w)*0.36+3rem)]"
      style={windows}
    >
      <svg
        viewBox="0 0 1600 22"
        preserveAspectRatio="xMinYMid slice"
        aria-hidden="true"
        className="absolute inset-x-0 bottom-4 h-[22px] w-full short:bottom-1"
      >
        <Rect x={-10} y={10} width={1620} height={14} fill={palette.seaDeep} />
        <g fill={palette.navy}>
          {sleepers.map((sx) => (
            <rect key={sx} x={sx} y={5} width={12} height={8} />
          ))}
        </g>
        <Rect x={-10} y={1} width={1620} height={4} fill={palette.sky} />
      </svg>
      <motion.ol
        aria-label="Projects"
        className="absolute bottom-[calc(1rem+21px)] left-[calc(var(--sig)+4rem)] flex gap-[calc(var(--car-w)*0.027)] short:bottom-[calc(0.25rem+21px)]"
        style={{ x }}
      >
        {projects.map((p, i) => (
          <li key={p.slug} className="w-(--car-w) shrink-0">
            <button
              type="button"
              title={p.title}
              aria-label={`Show ${p.title}`}
              aria-current={i === current}
              onClick={() => goTo(i)}
              className="block w-full outline-offset-4 outline-(--fg) [--win:var(--win-off)] hover:[--win:var(--win-on)] focus-visible:outline-2 aria-[current=true]:[--win:var(--win-on)]"
            >
              <svg
                viewBox={`${i * 154} 0 150 54`}
                className="block w-full overflow-visible"
                aria-hidden="true"
              >
                <Shift x={i * 154}>
                  <TrainCar windows="var(--win)" />
                  {i === 0 && (
                    <>
                      <Rect x={-8} y={6} width={10} height={30} rx={5} fill={palette.cloud} />
                      <Circle cx={-3} cy={30} r={3} fill={palette.foam} />
                    </>
                  )}
                  {i < projects.length - 1 ? (
                    <Rect x={149} y={35} width={6} height={5} fill={palette.navy} />
                  ) : (
                    <Circle cx={147} cy={30} r={3} fill={palette.lamp} />
                  )}
                </Shift>
              </svg>
            </button>
          </li>
        ))}
      </motion.ol>
      {/* on the near side: the cars pass behind it */}
      <div className="pointer-events-none absolute bottom-[calc(1rem+4px)] left-(--sig) h-[calc(100%-1.5rem)] -translate-x-[43%] short:bottom-[calc(0.25rem+4px)]">
        <CrossingSignal />
      </div>
    </div>
  )
}
