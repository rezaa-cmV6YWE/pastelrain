import { Link } from '@tanstack/react-router'
import { motion, MotionConfig, type Variants } from 'motion/react'

import { BackArrow, OutArrow } from '#/components/icons'
import { CutBox } from '#/components/scene-kit/cut-box'
import { palette } from '#/components/scene-kit/palette'
import { Rect } from '#/components/scene-kit/rough'
import { PaperGrain, SceneDefs } from '#/components/scene-kit/scene-svg'
import { Polaroid } from '#/components/work/polaroid'
import type { Project } from '#/content/projects'

import type { Readme } from './readme'

const readmeColors = {
  '--stripe': palette.stripe,
  '--shade': palette.cloudShade,
  '--navy': palette.navy,
  '--cloud': palette.cloud,
} as React.CSSProperties

const focusRing = 'outline-offset-3 outline-(--fg) focus-visible:outline-2'
const sleepers = Array.from({ length: 62 }, (_, i) => i * 26)

const column: Variants = {
  hidden: {},
  shown: { transition: { staggerChildren: 0.08, delayChildren: 0.1 } },
}
const rise: Variants = {
  hidden: { opacity: 0, y: 24 },
  shown: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 170, damping: 20 } },
}
const photo: Variants = {
  hidden: { opacity: 0, y: -40, rotate: 5 },
  shown: {
    opacity: 1,
    y: 0,
    rotate: -1.6,
    transition: { type: 'spring', stiffness: 140, damping: 13 },
  },
}

function Rails() {
  return (
    <svg
      viewBox="0 0 1600 22"
      preserveAspectRatio="xMinYMid slice"
      aria-hidden="true"
      className="absolute inset-x-0 -bottom-px h-[22px] w-full"
    >
      <Rect x={-10} y={10} width={1620} height={14} fill={palette.seaDeep} />
      <g fill={palette.navy}>
        {sleepers.map((x) => (
          <rect key={x} x={x} y={5} width={12} height={8} />
        ))}
      </g>
      <Rect x={-10} y={1} width={1620} height={4} fill={palette.sky} />
    </svg>
  )
}

/** `/projects/<slug>`: the polaroid and the links, then the repos' READMEs. */
export function ProjectPage({
  project,
  readmes,
}: {
  project: Project
  readmes: readonly Readme[]
}) {
  return (
    <MotionConfig reducedMotion="user">
      <SceneDefs />
      <main style={{ backgroundColor: palette.cloud, color: palette.navy }}>
        <header
          className="relative pb-20"
          style={
            {
              backgroundColor: palette.stripe,
              color: palette.cloud,
              '--fg': palette.cloud,
            } as React.CSSProperties
          }
        >
          <div className="mx-auto w-[min(1200px,calc(100%-3rem))] pt-8">
            <Link
              to="/"
              hash="work"
              className={`inline-flex h-11 items-center gap-2 text-[15px] font-bold ${focusRing}`}
            >
              <BackArrow />
              Things I’ve built
            </Link>
            <motion.div
              className="mt-8 grid items-center gap-x-[clamp(2rem,6vw,6rem)] gap-y-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
              variants={column}
              initial="hidden"
              animate="shown"
            >
              <motion.div variants={photo} className="mx-auto w-full max-w-[36rem]">
                <Polaroid project={project} />
              </motion.div>
              <div>
                <motion.h1
                  variants={rise}
                  className="font-title text-[clamp(2.5rem,5vw,4.5rem)] leading-[1.04] font-bold tracking-[-0.01em]"
                >
                  {project.title}
                </motion.h1>
                <motion.p
                  variants={rise}
                  className="mt-4 max-w-[34em] text-lg leading-[1.65]"
                  style={{ color: palette.cloudShade }}
                >
                  {project.summary}
                </motion.p>
                <motion.p
                  variants={rise}
                  className="mt-3 text-sm font-medium"
                  style={{ color: palette.sky }}
                >
                  {project.stack.join(' · ')}
                </motion.p>
                <motion.div variants={rise} className="mt-7 flex flex-wrap gap-x-6 gap-y-4">
                  {project.links.map((l) => (
                    <a
                      key={l.href}
                      href={l.href}
                      target="_blank"
                      rel="noreferrer"
                      data-umami-event="project-link"
                      data-umami-event-project={project.title}
                      data-umami-event-link={l.label}
                      data-umami-event-from="page"
                      className={`relative isolate inline-flex h-11 items-center gap-2 px-4.5 text-[15px] font-bold transition-transform duration-200 hover:-translate-y-0.5 ${focusRing}`}
                      style={{ color: palette.navy }}
                    >
                      {l.label}
                      <OutArrow />
                      <CutBox fill={palette.cloud} w={l.label.length * 9 + 64} h={44} />
                    </a>
                  ))}
                </motion.div>
              </div>
            </motion.div>
          </div>
          <Rails />
        </header>
        <div
          className="mx-auto w-[min(46rem,calc(100%-3rem))] py-16 md:py-24"
          style={{ '--fg': palette.navy } as React.CSSProperties}
        >
          {readmes.map((r) => (
            <section
              key={r.repo}
              aria-label={readmes.length > 1 ? undefined : 'README'}
              className="mb-20 last:mb-0"
            >
              {readmes.length > 1 && (
                <h2 className="mb-8 font-title text-3xl font-bold">{r.label}</h2>
              )}
              {r.html ? (
                // sanitised on the server (rehype-sanitize, GitHub's schema)
                <div
                  className="readme"
                  style={readmeColors}
                  dangerouslySetInnerHTML={{ __html: r.html }}
                />
              ) : (
                <p className="text-lg leading-[1.7]">
                  The README didn’t load just now.{' '}
                  <a
                    href={`https://github.com/${r.repo}#readme`}
                    target="_blank"
                    rel="noreferrer"
                    className={`font-bold underline underline-offset-4 ${focusRing}`}
                  >
                    Read it on GitHub
                  </a>
                  .
                </p>
              )}
            </section>
          ))}
        </div>
      </main>
      <PaperGrain />
    </MotionConfig>
  )
}
