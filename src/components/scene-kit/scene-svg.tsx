import { cn } from 'cn'
import type { ReactNode } from 'react'

export function SceneSvg({ children, paper = true }: { children: ReactNode; paper?: boolean }) {
  return (
    <svg
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      className={cn('absolute inset-0 size-full', paper && 'pr-paper')}
    >
      {children}
    </svg>
  )
}

export function SceneDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <defs>
        <filter id="pr-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="2" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
      </defs>
    </svg>
  )
}

/**
 * Paper texture over the whole page. `--view-h` tall rather than `inset-0`,
 * which follows a phone's toolbar: every resize redrew the full-screen noise
 * filter.
 */
export function PaperGrain() {
  return (
    <div className="pointer-events-none fixed top-0 left-0 z-20 h-(--view-h) w-full opacity-[0.16] mix-blend-multiply">
      <svg className="absolute inset-0 size-full" aria-hidden="true">
        <rect width="100%" height="100%" filter="url(#pr-grain)" />
      </svg>
    </div>
  )
}
