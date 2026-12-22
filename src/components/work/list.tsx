import { cn } from 'cn'
import type { CSSProperties } from 'react'

import { palette } from '#/components/scene-kit/palette'
import { projects } from '#/content/projects'

import { ProjectDetails } from './details'
import { Polaroid } from './polaroid'

/** Work in minimal motion: every project, one under the other, as tall as they are. */
export function WorkList() {
  return (
    <section
      id="projects-list"
      aria-labelledby="projects-list-title"
      className="relative hidden py-20 md:py-28 calm:block"
      style={
        {
          backgroundColor: palette.stripe,
          color: palette.cloud,
          '--fg': palette.cloud,
        } as CSSProperties
      }
    >
      <div className="mx-auto w-[min(1200px,calc(100%-3rem))]">
        <h2
          id="projects-list-title"
          className="font-title text-[clamp(2.25rem,5vw,4.25rem)] leading-[1.06] font-bold tracking-[-0.01em]"
        >
          Things I’ve built.
        </h2>
        <ul className="mt-12 grid gap-20 md:mt-16 md:gap-28">
          {projects.map((p, i) => (
            <li
              key={p.slug}
              className="grid items-center gap-x-[clamp(2rem,6vw,6rem)] gap-y-8 md:grid-cols-2"
            >
              <Polaroid
                project={p}
                lazy
                className={cn(
                  'w-full max-w-[34rem]',
                  i % 2 ? 'rotate-[1.2deg]' : '-rotate-[1.6deg]',
                )}
              />
              <div>
                <ProjectDetails project={p} />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
