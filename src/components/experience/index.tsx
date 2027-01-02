import { useRef, useState, type CSSProperties } from 'react'

import { pastel } from '#/components/rain-scene/pastel'
import { experience } from '#/content/experience'

const tints = [pastel.pink, pastel.mint]

/** Where he has worked: a slip of glass for each job, opening onto what he did there. */
export function Experience() {
  const [open, setOpen] = useState<number | null>(null)
  /** opened by a mouse passing over it, so it closes when the mouse leaves and a click keeps it */
  const hovering = useRef(false)

  return (
    <section
      id="experience"
      aria-labelledby="experience-title"
      className="@container relative flex min-h-(--view-h) flex-col pt-[calc(var(--screen)*0.3)] pb-6 upright:justify-end upright:pt-22 upright:pb-[calc(1rem+var(--view-h)-var(--screen))]"
      style={{ '--night': pastel.night, '--cloud': pastel.cloud } as CSSProperties}
    >
      <h2
        id="experience-title"
        className="pr-top-title absolute top-[calc(var(--screen)*0.09)] left-0 m-0 px-[5.5cqw] text-[clamp(2.75rem,5.4cqw,6rem)] leading-none font-bold tracking-[-0.04em] upright:top-4 upright:px-4 upright:text-(length:--beside-bar)"
        style={{ color: pastel.butter }}
      >
        Experience
      </h2>
      <ul className="pr-jobs">
        {experience.map(({ name, role, dates, what, did }, i) => (
          <li
            key={name}
            data-open={open === i || undefined}
            className="pr-slip pr-job"
            style={{ '--tint': tints[i] } as CSSProperties}
            onPointerEnter={(e) => {
              if (e.pointerType !== 'mouse' || open === i) return
              hovering.current = true
              setOpen(i)
            }}
            onPointerLeave={() => {
              if (!hovering.current) return
              hovering.current = false
              setOpen(null)
            }}
          >
            <div aria-hidden className="pr-slip-glass absolute inset-0 -z-10" />
            <div aria-hidden className="pr-slip-fog absolute inset-(--rim) -z-10" />
            <h3>
              <button
                type="button"
                aria-expanded={open === i}
                aria-controls={`job-${i}`}
                onClick={() => {
                  if (hovering.current) hovering.current = false
                  else setOpen(open === i ? null : i)
                }}
                onKeyDown={(e) => {
                  if (e.key !== 'Escape') return
                  hovering.current = false
                  setOpen(null)
                }}
                className="font-title"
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
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
            </h3>
            <p className="pr-job-row">
              <span>{role}</span>
              <span>{dates}</span>
            </p>
            <p className="pr-job-what">{what}</p>
            <div id={`job-${i}`} className="pr-fold">
              <div>
                <ul className="pr-job-list">
                  {did.map((part) => (
                    <li key={part.text}>
                      {part.name && <strong>{part.name}</strong>} {part.text}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
