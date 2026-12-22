import { palette } from '#/components/scene-kit/palette'

/** The station on the error page's line band: 夕凪, the evening calm when the sea wind dies down. */
export const platformStop = ['ゆうなぎ', 'Yunagi'] as const

/** What a station name board shows; `code` goes in its station-number badge. */
export type Sign = {
  code: string
  kana: string
  name: string
  role: string
  dates: string
  prev: readonly [string, string]
  next: readonly [string, string]
}

/** A piece of the sign's pipe frame: foam over an offset shade back sheet. */
function Pipe(props: { x: number; y: number; width: number; height: number; rx?: number }) {
  return (
    <>
      <rect {...props} x={props.x + 3} y={props.y + 4} fill={palette.cloudShade} />
      <rect {...props} fill={palette.foam} />
    </>
  )
}

/** A station name board on its platform, centred on `cx`: the not-found and error pages' board. */
export function StationSign({ cx, stop }: { cx: number; stop: Sign }) {
  const [prevKana, prevName] = stop.prev
  const [nextKana, nextName] = stop.next
  return (
    // geometricPrecision lays the text out at its own size rather than its
    // on-screen one, so Chrome doesn't lay it out again as the scene scales
    <g className="font-sans" textAnchor="middle" textRendering="geometricPrecision">
      {/* platform */}
      <rect x={cx - 300} y={545} width={600} height={55} fill={palette.platform} />
      <rect x={cx - 300} y={545} width={600} height={8} fill={palette.tactile} />
      <rect x={cx - 300} y={600} width={600} height={6} fill={palette.navy} />

      {/* pipe frame */}
      <Pipe x={cx - 170} y={280} width={12} height={265} />
      <Pipe x={cx + 158} y={280} width={12} height={265} />
      <Pipe x={cx - 170} y={280} width={340} height={12} rx={6} />
      <Pipe x={cx - 158} y={500} width={316} height={10} />

      {/* board */}
      <rect x={cx - 147} y={304} width={300} height={190} fill={palette.cloudShade} />
      <rect x={cx - 150} y={300} width={300} height={190} fill={palette.foam} />

      <text
        x={cx}
        y={352}
        // sized to clear the station-number badge at the right
        fontSize={Math.min(44, 190 / [...stop.kana].length)}
        fontWeight={700}
        fill={palette.navy}
      >
        {stop.kana}
      </text>
      <text x={cx} y={386} fontSize={18} fontWeight={500} fill={palette.navy}>
        {stop.name}
      </text>

      {/* station number badge */}
      <circle cx={cx + 118} cy={334} r={20} fill={palette.lamp} />
      <circle cx={cx + 118} cy={334} r={16} fill={palette.foam} />
      <g fontWeight={700} fill={palette.navy}>
        <text x={cx + 118} y={330} fontSize={11}>
          R
        </text>
        <text x={cx + 118} y={346} fontSize={13}>
          {stop.code}
        </text>
      </g>

      {/* line band with the role */}
      <polygon
        points={`${cx - 138},420 ${cx - 122},405 ${cx + 122},405 ${cx + 138},420 ${cx + 122},435 ${cx - 122},435`}
        fill={palette.lineGreen}
      />
      <circle cx={cx - 112} cy={420} r={6} fill={palette.foam} />
      <circle cx={cx + 112} cy={420} r={6} fill={palette.foam} />
      <text x={cx} y={426} fontSize={16} fontWeight={700} fill={palette.foam}>
        {stop.role}
      </text>

      {/* previous and next stations */}
      <g fill={palette.navy}>
        <g textAnchor="start">
          <text x={cx - 138} y={458} fontSize={13}>
            {prevKana}
          </text>
          <text x={cx - 138} y={474} fontSize={10}>
            {prevName}
          </text>
        </g>
        <g textAnchor="end">
          <text x={cx + 138} y={458} fontSize={13}>
            {nextKana}
          </text>
          <text x={cx + 138} y={474} fontSize={10}>
            {nextName}
          </text>
        </g>
      </g>

      {/* dates plate */}
      <rect x={cx - 90} y={512} width={180} height={26} fill={palette.navy} />
      <text x={cx} y={530} fontSize={13} fill={palette.foam}>
        {stop.dates}
      </text>
    </g>
  )
}
