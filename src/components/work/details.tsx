import { Link } from '@tanstack/react-router'
import { motion, type Variants } from 'motion/react'

import { NextArrow, OutArrow } from '#/components/icons'
import { CutBox } from '#/components/scene-kit/cut-box'
import { palette } from '#/components/scene-kit/palette'
import type { Project } from '#/content/projects'

const focusRing = 'outline-offset-3 outline-(--fg) focus-visible:outline-2'

const rise: Variants = {
  hidden: { opacity: 0, y: 26 },
  shown: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 170, damping: 20 } },
}

/** A project's title, summary, stack and links; each part rises when a parent plays `shown`. */
export function ProjectDetails({ project }: { project: Project }) {
  return (
    <>
      <motion.h3
        variants={rise}
        className="font-title text-[clamp(2.25rem,4.6vw,4rem)] leading-[1.04] font-bold tracking-[-0.01em] short:text-[1.75rem]"
      >
        {project.title}
      </motion.h3>
      <motion.p
        variants={rise}
        className="mt-4 max-w-[34em] text-base leading-[1.65] md:text-lg short:mt-2 short:text-sm"
        style={{ color: palette.cloudShade }}
      >
        {project.summary}
      </motion.p>
      <motion.p
        variants={rise}
        className="mt-3 text-sm font-medium short:hidden"
        style={{ color: palette.sky }}
      >
        {project.stack.join(' · ')}
      </motion.p>
      <motion.div
        variants={rise}
        className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4 short:mt-3 short:gap-y-2"
      >
        {project.links.map((l) => (
          <a
            key={l.href}
            href={l.href}
            target="_blank"
            rel="noreferrer"
            data-umami-event="project-link"
            data-umami-event-project={project.title}
            data-umami-event-link={l.label}
            data-umami-event-from="card"
            className={`relative isolate inline-flex h-11 items-center gap-2 px-4.5 text-[15px] font-bold transition-transform duration-200 hover:-translate-y-0.5 short:h-9 ${focusRing}`}
            style={{ color: palette.navy }}
          >
            {l.label}
            <OutArrow />
            <CutBox fill={palette.cloud} w={l.label.length * 9 + 64} h={44} />
          </a>
        ))}
        <Link
          to="/projects/$slug"
          params={{ slug: project.slug }}
          data-umami-event="project-more"
          data-umami-event-project={project.title}
          className={`inline-flex h-11 items-center gap-2 border-b-2 border-current text-[15px] font-bold short:h-9 ${focusRing}`}
        >
          More about it
          <NextArrow />
        </Link>
      </motion.div>
    </>
  )
}
