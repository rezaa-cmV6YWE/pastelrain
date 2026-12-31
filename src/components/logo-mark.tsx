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
          strokeWidth={1.8}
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
