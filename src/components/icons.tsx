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

export function DownloadArrow() {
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
      <path d="M8 2.5v10M3.5 8.5 8 13l4.5-4.5" />
    </svg>
  )
}
