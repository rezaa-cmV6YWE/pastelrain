import { useLayoutEffect, useRef, type CSSProperties } from 'react'

import { MotionToggle } from '#/components/motion-toggle'
import { pastel } from '#/components/rain-scene/pastel'
import { resume } from '#/content/contacts'

/** Top right of the home page: the résumé and the motion switch. */
export function TopBar({
  open,
  deferred,
  resumeMotion,
}: {
  open: boolean
  deferred: boolean
  resumeMotion: () => void
}) {
  const bar = useRef<HTMLDivElement>(null)

  // An effect rather than a prop: without JavaScript the résumé has to work.
  useLayoutEffect(() => {
    if (bar.current) bar.current.inert = !open
  }, [open])

  return (
    <div
      ref={bar}
      className="fixed top-2 right-2 z-30 flex items-center md:right-4 md:gap-2 md:[@media(min-height:30rem)]:top-4"
      style={{ '--night': pastel.night, '--cloud': pastel.cloud } as CSSProperties}
    >
      <a
        href={resume.href}
        download={resume.filename}
        aria-label="Download résumé"
        data-umami-event="resume"
        className="group flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-2 text-[0.9375rem] font-bold whitespace-nowrap text-(--cloud) outline-(--night) transition-colors duration-200 hover:text-(--tint) focus-visible:ring-2 focus-visible:ring-(--cloud) focus-visible:outline-2 focus-visible:outline-offset-2 active:text-(--tint) md:px-3"
        style={{ '--tint': pastel.mint } as CSSProperties}
      >
        {/* on a folded phone it would be over her white cap */}
        <span className="max-[20rem]:hidden">Résumé</span>
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          fill="currentColor"
          // the sections' titles need its room on the narrowest phones
          className="size-5.5 transition-transform duration-200 group-hover:translate-y-0.5 max-[22.5rem]:min-[20rem]:hidden"
        >
          <path d={resume.icon} />
        </svg>
      </a>
      {/* keeps its room, so the résumé stays put when it appears */}
      <div className={open ? undefined : 'invisible'}>
        <MotionToggle deferred={deferred} resume={resumeMotion} />
      </div>
    </div>
  )
}
