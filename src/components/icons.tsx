import { cn } from 'cn'
import { useId } from 'react'

import type { Logo } from '#/content/logos'

export function LogoMark({ logo, className = 'size-[1em]' }: { logo: Logo; className?: string }) {
  const mask = useId()
  const box = logo.box ?? 24
  const ds = typeof logo.d === 'string' ? [logo.d] : logo.d
  const paths = ds.map((d) => <path key={d} d={d} />)
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${box} ${box}`} className={cn('shrink-0', className)}>
      {logo.gap ? (
        <>
          <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width={box} height={box}>
            <g fill="white" stroke="black" strokeWidth={logo.gap} paintOrder="stroke">
              {paths}
            </g>
            {logo.cut && <path d={logo.cut} fill="black" />}
          </mask>
          <rect width={box} height={box} fill="currentColor" mask={`url(#${mask})`} />
        </>
      ) : logo.line ? (
        <g
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {paths}
        </g>
      ) : (
        <g fill="currentColor" fillRule={logo.evenOdd ? 'evenodd' : undefined}>
          {paths}
        </g>
      )}
    </svg>
  )
}

function Arrow({ d }: { d: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="size-[1em] shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  )
}

export const DownloadArrow = () => <Arrow d="M8 2.5v10M3.5 8.5 8 13l4.5-4.5" />
/** a link that opens elsewhere */
export const OutArrow = () => <Arrow d="M5 11 11 5M6 5h5v5" />
export const NextArrow = () => <Arrow d="M2.5 8h10M8.5 3.5 13 8l-4.5 4.5" />
export const BackArrow = () => <Arrow d="M13.5 8h-10M7.5 3.5 3 8l4.5 4.5" />
