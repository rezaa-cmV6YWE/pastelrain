import { palette } from './palette'
import { Rect } from './rough'

/** A rough paper sheet behind HTML in a `relative isolate` parent; `w`/`h` only set the wobble's density. */
export function CutBox({ fill, w, h }: { fill: string; w: number; h: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox={`-4 -4 ${w + 8} ${h + 8}`}
      preserveAspectRatio="none"
      className="pointer-events-none absolute -inset-1 -z-10 size-[calc(100%+0.5rem)] overflow-visible"
    >
      <g transform="translate(-3 4)" opacity={0.22}>
        <Rect width={w} height={h} fill={palette.navy} />
      </g>
      <Rect width={w} height={h} fill={fill} />
    </svg>
  )
}
