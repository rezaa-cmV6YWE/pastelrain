import { pastel } from './pastel'

/** The rain of minimal motion, over a still. */
export function Drizzle() {
  return (
    <svg
      aria-hidden
      className="pr-drizzle pointer-events-none absolute inset-x-0 -top-[200px] h-[calc(100%+200px)] w-full"
    >
      <defs>
        <pattern id="pr-drizzle-tile" width="270" height="200" patternUnits="userSpaceOnUse">
          <g fill="none" strokeLinecap="round">
            <path
              d="m24 9-3 15m71 42-2 12m88-40-3 17m58 12-3 15m-94 38-2 13m-75-11-3 16m148 26-2 12"
              stroke={pastel.sky}
              strokeOpacity=".34"
            />
            <path
              d="m47 54-2 12m86-58-3 17m112 62-2 14m-77 11-3 17m-126 22-2 12m74 10-2 12"
              stroke={pastel.lilac}
              strokeOpacity=".24"
            />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#pr-drizzle-tile)" />
    </svg>
  )
}
