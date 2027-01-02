import { pastel } from './pastel'

const tile = { width: 830, height: 710 }

/** The drops resting on the glass: many specks, a few fat ones. Seeded, so the server draws the same. */
function restingDrops() {
  let seed = 11
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  return Array.from({ length: 130 }, () => {
    const r = 0.7 + 6.3 * random() ** 5
    return {
      r: r.toFixed(1),
      tall: (r * (1.05 + random() * 0.35)).toFixed(1),
      // whole drops only: a tile clips what crosses its edge
      x: Math.round(10 + random() * (tile.width - 20)),
      y: Math.round(10 + random() * (tile.height - 20)),
    }
  })
}
const resting = restingDrops()

/** left in %, width in px, seconds to run down, seconds into it at the start */
const running = [
  [7, 7, 7.5, 2.1],
  [21, 5, 9, 6.4],
  [34, 8, 6.5, 4.2],
  [47, 5, 10, 1.2],
  [63, 7, 8, 5.6],
  [78, 6, 7, 0.8],
  [92, 8, 9.5, 7.3],
] as const

/** The splash's window: fogged over what is behind it, and clearing as `--fog` goes from 1 to 0. */
export function Glass() {
  return (
    <div
      aria-hidden
      className="pr-rain-glass absolute inset-0 overflow-hidden"
      style={{ '--night': pastel.night, '--bead': pastel.cloud } as React.CSSProperties}
    >
      <div className="pr-glass-shade absolute inset-0" />
      <svg className="absolute inset-0 size-full">
        <defs>
          {/* a drop shows the view upside down: the lighter sky ends up at its foot */}
          <linearGradient id="pr-glass-drop" x1="0.3" y1="0" x2="0.6" y2="1">
            <stop offset="0" stopColor={pastel.night} stopOpacity=".7" />
            <stop offset=".55" stopColor={pastel.sky} stopOpacity=".18" />
            <stop offset="1" stopColor={pastel.cloud} stopOpacity=".75" />
          </linearGradient>
          <pattern id="pr-glass-tile" {...tile} patternUnits="userSpaceOnUse">
            <g fill="url(#pr-glass-drop)">
              {resting.map(({ x, y, r, tall }) => (
                <ellipse key={`${x} ${y}`} cx={x} cy={y} rx={r} ry={tall} />
              ))}
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#pr-glass-tile)" />
      </svg>
      {running.map(([left, width, duration, into]) => (
        <span
          key={left}
          className="pr-glass-run absolute inset-y-0"
          style={{
            left: `${left}%`,
            width,
            animationDuration: `${duration}s`,
            animationDelay: `${-into}s`,
          }}
        />
      ))}
    </div>
  )
}
