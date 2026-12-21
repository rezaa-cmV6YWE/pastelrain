import type { CSSProperties } from 'react'

import { palette } from '#/components/scene-kit/palette'

/**
 * A burst's place, clear of the text. Landscape: `out` of the half-width from the centre on `side`,
 * at `y` of the way down to the horizon. Portrait: `out` from the centre, at `y` of the band of sky
 * above the text. `s` scales it; `min` (landscape) is its nearest to the centre in px, lower spots
 * further out, as they sit beside the buttons.
 */
type Spot = { side: number; out: number; y: number; s: number; color: string }
type WideSpot = Spot & { min: number }

const wide: WideSpot[] = [
  { side: -1, out: 0.68, min: 280, y: 0.38, s: 0.95, color: palette.sun },
  { side: -1, out: 0.46, min: 360, y: 0.71, s: 0.7, color: palette.firePink },
  { side: 1, out: 0.68, min: 280, y: 0.34, s: 0.95, color: palette.lamp },
  { side: 1, out: 0.8, min: 360, y: 0.73, s: 0.75, color: palette.fireGreen },
]
const narrow: Spot[] = [
  { side: -1, out: 0.6, y: 0.47, s: 0.55, color: palette.firePink },
  { side: 1, out: 0.6, y: 0.38, s: 0.62, color: palette.fireGreen },
  { side: 1, out: 0.04, y: 0.66, s: 0.42, color: palette.sun },
]
const durations = [4.8, 5.4, 4.6, 5.1]
const delays = [0, 0.9, 1.8, 2.6]

// never nearer the centre than `min`, nor past the screen's edge
const wideX = ({ side, out, min }: WideSpot) =>
  `calc(50% + ${side} * clamp(min(${min}px, 50cqw - 3rem), ${out} * 50cqw, 50cqw - 2.5rem))`
const narrowX = ({ side, out }: Spot) => `calc(50% + ${side * out} * 50cqw)`

const petals = Array.from({ length: 12 }, (_, i) => i * 30)
const dots = Array.from({ length: 8 }, (_, i) => i * 45 + 22.5)

/**
 * One firework: a rocket rises from `launch`, bursts into paper petals and dots that droop as
 * they fade, with a glow in the sky and a glint on the sea below. Angles are rotations, not trig,
 * so SSR and the browser write the same attributes.
 */
function Burst({
  x,
  y,
  launch,
  spot,
  i,
}: {
  x: string
  y: string
  /** where the rocket rises from: the horizon, or in portrait just above the band's foot, clear of the text */
  launch: string
  spot: Spot
  i: number
}) {
  const s = `${spot.s} * var(--fw)`
  const timing = {
    '--burst-duration': `${durations[i]}s`,
    '--burst-delay': `${delays[i]}s`,
  } as CSSProperties
  return (
    <>
      <svg
        viewBox="-100 -100 200 200"
        aria-hidden="true"
        className="absolute -translate-1/2 overflow-visible"
        style={
          {
            ...timing,
            left: x,
            top: y,
            width: `calc(200px * ${s})`,
            height: `calc(200px * ${s})`,
          } as CSSProperties
        }
      >
        <circle className="pr-flash" r={90} fill={spot.color} fillOpacity={0.25} />
        {/* the rocket rises in the svg's units, one per `s` px */}
        <g
          className="pr-rocket"
          style={{ '--rise': `calc((${launch} - ${y}) / (${s}))` } as CSSProperties}
        >
          <rect x={-1.5} y={0} width={3} height={18} rx={1.5} fill={palette.foam} />
        </g>
        <g className="pr-burst">
          {petals.map((a) => (
            <rect
              key={a}
              x={-2}
              y={-54}
              width={4}
              height={24}
              rx={2}
              fill={spot.color}
              transform={`rotate(${a})`}
            />
          ))}
          {dots.map((a) => (
            <circle key={a} cx={0} cy={-26} r={3} fill={palette.foam} transform={`rotate(${a})`} />
          ))}
        </g>
      </svg>
      <div
        aria-hidden="true"
        className="pr-flash absolute h-1.5 -translate-x-1/2 rounded-[50%]"
        style={
          {
            ...timing,
            left: x,
            top: 'calc(var(--horizon) + 0.9rem)',
            width: `calc(110px * ${s})`,
            backgroundColor: spot.color,
          } as CSSProperties
        }
      />
    </>
  )
}

/**
 * Paper fireworks over the night sea, kept clear of the text: beside the column in landscape, in
 * the band of sky above it in portrait. Unfiltered: they animate. Mounted only once they're lit,
 * so they begin with the first rocket; they pause with `--pr-play`. Needs `--horizon` and `--band`
 * from the section, and a size container around it for `short:`.
 */
export function Fireworks() {
  return (
    <div className="pointer-events-none absolute inset-0 [--fw:1] md:portrait:[--fw:1.3] short:[--fw:0.65]">
      <div className="portrait:hidden">
        {wide.map((spot, i) => (
          <Burst
            key={i}
            spot={spot}
            i={i}
            x={wideX(spot)}
            y={`calc(var(--horizon) * ${spot.y})`}
            launch="var(--horizon)"
          />
        ))}
      </div>
      <div className="landscape:hidden">
        {narrow.map((spot, i) => (
          <Burst
            key={i}
            spot={spot}
            i={i}
            x={narrowX(spot)}
            y={`calc(var(--band) * ${spot.y})`}
            launch="calc(var(--band) - 1rem)"
          />
        ))}
      </div>
    </div>
  )
}
