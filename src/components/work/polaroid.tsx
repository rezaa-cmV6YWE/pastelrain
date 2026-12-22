import { cn } from 'cn'

import { CutBox } from '#/components/scene-kit/cut-box'
import { palette } from '#/components/scene-kit/palette'
import type { Project } from '#/content/projects'

/** A cut-paper polaroid: the screenshot, then the title and kind · year on its caption. */
export function Polaroid({
  project,
  lazy = false,
  className,
}: {
  project: Project
  /** below the fold, or not shown at all */
  lazy?: boolean
  className?: string
}) {
  return (
    <div
      className={cn('relative isolate p-[3.5%] pb-0', className)}
      style={{ color: palette.navy }}
    >
      <CutBox fill={palette.cloud} w={620} h={470} />
      {project.image && (
        <img
          src={project.image.src}
          alt={project.image.alt}
          fetchPriority="low"
          loading={lazy ? 'lazy' : undefined}
          className="block aspect-[16/10] w-full object-cover"
          style={{ backgroundColor: palette.cloudShade }}
        />
      )}
      <p className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-[0.9em] text-[clamp(1.25rem,2.2vw,1.75rem)]">
        <span className="font-title leading-none font-bold whitespace-nowrap">{project.title}</span>
        <span
          className="text-xs font-bold tracking-[0.2em] whitespace-nowrap uppercase"
          style={{ color: palette.stripe }}
        >
          {project.kind} · {project.year}
        </span>
      </p>
    </div>
  )
}
