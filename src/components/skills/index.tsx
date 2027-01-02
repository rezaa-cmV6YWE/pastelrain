import { useRef, useState, type CSSProperties } from 'react'

import { LogoMark } from '#/components/logo-mark'
import { pastel } from '#/components/rain-scene/pastel'
import { skillGroups } from '#/content/skills'

/** matches the `beside` variant in `src/styles.css` */
const beside = '(min-width: 50rem) and (min-aspect-ratio: 901/1000)'
const tints = [pastel.sky, pastel.mint, pastel.pink, pastel.butter, pastel.lilac]

/* in rem, as the classes below have them */
const row = 2.75
const slipPad = 0.75
const slipHeight = row * skillGroups.length + slipPad * 2

/** Where a category's skills lie beside the slip: level with its row, but never past the slip's ends. */
function place(i: number) {
  const tall = skillGroups[i].skills.length * 1.875 + 1.75
  const level = slipPad + row * (i + 0.5) - tall / 2
  const top = Math.max(0, Math.min(level, slipHeight - tall))
  return { '--top': `${top}rem`, '--tall': `${tall}rem` } as CSSProperties
}

/** What he works with: the categories on a slip of glass, each opening onto its skills. */
export function Skills() {
  const [open, setOpen] = useState<number | null>(null)
  /** opened by a mouse passing over it, so it closes when the mouse leaves and a click keeps it */
  const hovering = useRef(false)

  return (
    <section
      id="skills"
      aria-labelledby="skills-title"
      className="@container relative flex min-h-(--view-h) items-center overflow-clip pt-[max(3.5rem,calc(var(--title)*0.8))] pb-[clamp(0.5rem,calc(var(--title)*1.6-3.5rem),calc(var(--title)*0.8))] [--menu:min(20rem,calc(46cqw-1rem))] [--title:max(2rem,min(calc(var(--menu)*0.386),calc((var(--screen)/2-7.625rem)*1.2)))] upright:items-end upright:px-4 upright:pt-[calc(var(--screen)*0.5-min(29cqw,8.7rem))] upright:pb-[calc(1rem+var(--view-h)-var(--screen))] beside:[--menu:min(20rem,22cqw,calc(46cqw-12.5rem))] [@media(max-height:35rem)]:[--title:max(1.5rem,min(calc(var(--menu)*0.386),calc((var(--screen)/2-7.625rem)*1.2),calc((46cqw-var(--bar))/2.6)))]"
      style={{ '--night': pastel.night, '--cloud': pastel.cloud } as CSSProperties}
    >
      <div className="relative ml-[54cqw] upright:mx-auto upright:w-full upright:max-w-[30rem]">
        {/* as wide as the slip it stands on, its foot behind the glass; the section pads both ends by its height, so the slip stays centred */}
        <h2
          id="skills-title"
          className="absolute bottom-full left-[-0.04em] m-0 mb-[-0.05em] text-(length:--title) leading-[0.8] font-bold tracking-[-0.04em] whitespace-nowrap upright:static upright:-ml-[0.04em] upright:text-[min(38.6cqw,11.6rem)]"
          style={{ color: pastel.butter }}
        >
          Skills
        </h2>
        <div
          className="pr-slip pr-skills relative isolate w-(--menu) text-(--cloud) upright:w-full"
          onPointerLeave={() => {
            if (!hovering.current) return
            hovering.current = false
            setOpen(null)
          }}
        >
          <div aria-hidden className="pr-slip-glass absolute inset-0 -z-10" />
          <div aria-hidden className="pr-slip-fog absolute inset-(--rim) -z-10" />
          {open !== null && (
            <div aria-hidden className="pr-skill-glass" style={place(open)}>
              <div className="pr-slip-glass absolute inset-0" />
              <div className="pr-slip-fog absolute inset-(--rim)" />
            </div>
          )}
          <ul className="m-0 list-none px-[clamp(1.1rem,1.6cqw,1.5rem)] py-3">
            {skillGroups.map(({ name, skills }, i) => (
              <li
                key={name}
                data-open={open === i || undefined}
                className="group"
                style={{ '--tint': tints[i], ...place(i) } as CSSProperties}
                onPointerEnter={(e) => {
                  // inline, opening one would move the rows under the pointer
                  if (e.pointerType !== 'mouse' || !window.matchMedia(beside).matches) return
                  hovering.current = true
                  setOpen(i)
                }}
              >
                <h3 className="m-0 h-11 border-dashed border-(--cloud)/50 group-not-first:border-t">
                  <button
                    type="button"
                    aria-expanded={open === i}
                    aria-controls={`skills-${i}`}
                    onClick={() => setOpen((now) => (now === i && !hovering.current ? null : i))}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setOpen(null)
                    }}
                    className="flex size-full cursor-pointer items-center justify-between gap-2 rounded-[3px] font-title text-[clamp(1.0625rem,1.5cqw,1.375rem)] font-semibold outline-(--cloud) transition-colors duration-200 group-data-open:text-(--tint) hover:text-(--tint) focus-visible:outline-2 focus-visible:-outline-offset-4"
                  >
                    {name}
                    <svg
                      aria-hidden
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="size-4 shrink-0 transition-transform duration-300 group-data-open:rotate-180 beside:-rotate-90 beside:group-data-open:-rotate-90"
                    >
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </button>
                </h3>
                <div id={`skills-${i}`} className="pr-fold pr-skill-list">
                  <div>
                    <ul className="m-0 flex list-none flex-wrap gap-x-5 p-0 pb-3 beside:flex-col beside:flex-nowrap beside:pb-0">
                      {skills.map((skill) => (
                        <li
                          key={skill.name}
                          className="flex h-[1.875rem] items-center gap-2 text-[0.9375rem] font-medium whitespace-nowrap"
                        >
                          <LogoMark logo={skill.logo} className="size-[1.15rem]" />
                          {skill.name}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
