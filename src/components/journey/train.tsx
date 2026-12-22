import { palette } from '#/components/scene-kit/palette'
import { Circle, Rect, Shift } from '#/components/scene-kit/rough'

/** One 150×54 car; `windows` is a CSS fill, so it can be a variable. */
export function TrainCar({ x = 0, windows = palette.seaBright }: { x?: number; windows?: string }) {
  return (
    <Shift x={x}>
      <g transform="translate(-3 4)" opacity={0.22}>
        <Rect width={150} height={46} rx={7} fill={palette.navy} />
      </g>
      <Rect width={150} height={46} rx={7} fill={palette.cloud} />
      <Rect width={150} height={7} rx={3} fill={palette.cloudShade} />
      <Rect y={14} width={150} height={16} fill={palette.stripe} />
      <g style={{ fill: windows }} className="transition-[fill] duration-300">
        {[12, 42, 72, 102].map((wx) => (
          <Rect key={wx} x={wx} y={16} width={22} height={11} rx={2} />
        ))}
      </g>
      <Rect x={128} y={14} width={12} height={28} rx={2} fill={palette.navy} />
      <Rect y={36} width={150} height={4} fill={palette.lamp} />
      {[22, 46, 104, 128].map((wx) => (
        <Circle key={wx} cx={wx} cy={48} r={6} fill={palette.navy} />
      ))}
    </Shift>
  )
}

/** Two cars facing right, wheels on the rail at y 139 of a 1600×200 skyline. */
export function CoastTrain() {
  return (
    <Shift x={640} y={85}>
      <TrainCar />
      <TrainCar x={154} />
      <Rect x={298} y={6} width={10} height={30} rx={5} fill={palette.cloud} />
      <Circle cx={303} cy={30} r={3} fill={palette.foam} />
      <Circle cx={2} cy={30} r={3} fill={palette.lamp} />
    </Shift>
  )
}
