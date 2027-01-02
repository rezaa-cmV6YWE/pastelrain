import type { CSSProperties, FocusEvent, MouseEvent } from 'react'

import { track } from '#/analytics'
import { pastel } from '#/components/rain-scene/pastel'
import { projects } from '#/content/projects'

import { useRaindrop } from './raindrop'
import { ring } from './ring'

const tints = [pastel.sky, pastel.pink, pastel.mint, pastel.butter, pastel.lilac]

/** For a card's links: focus from the keyboard brings the card to the front. */
const toFront = (i: number) => ({
  onFocus: (e: FocusEvent) => {
    if (!e.target.matches(':focus-visible')) return
    ring.focus(i, projects.length)
    // over the live scene the cards are pinned to the screen, so the browser doesn't scroll to them
    if (ring.reach) document.getElementById('projects-title')?.scrollIntoView({ block: 'nearest' })
  },
  onBlur: ring.blur,
})

/** Not `data-umami-event`: that would count the click a drag ends with, and miss a middle click. */
const opened = (project: string, link: 'site' | 'code') => ({
  onClick: () => track('project-link', { project, link }),
  onAuxClick: (e: MouseEvent) => {
    if (e.button === 1) track('project-link', { project, link })
  },
})

/**
 * What he has built, as slips of glass. Over the live scene they circle her: it draws their glass and
 * pictures and lays this text over them (`rain-scene/cards.ts`). Otherwise they lie around her still.
 */
export function Projects() {
  const { follow, lift, raindrop, falling } = useRaindrop()

  return (
    <section
      id="projects"
      aria-labelledby="projects-title"
      className="@container relative flex min-h-(--view-h) flex-col justify-center gap-4 overflow-x-clip py-6 compact:justify-between compact:pb-[calc(1rem+var(--view-h)-var(--screen))] live:block live:h-(--view-h) live:py-0"
      style={{ '--night': pastel.night, '--cloud': pastel.cloud } as CSSProperties}
    >
      <h2
        id="projects-title"
        className="pr-top-title m-0 px-[5.5cqw] text-[clamp(2.75rem,5.4cqw,6rem)] leading-none font-bold tracking-[-0.04em] compact:px-4 compact:text-(length:--beside-bar) live:absolute live:top-[calc(var(--screen)*0.09)] compact:live:top-4"
        style={{ color: pastel.butter }}
      >
        Projects
      </h2>
      <div
        className="pr-ring"
        data-raindrop={falling || undefined}
        onPointerEnter={ring.enter}
        onPointerOver={follow}
        onPointerLeave={() => {
          ring.leave()
          lift()
        }}
        onPointerDown={ring.press}
        onPointerMove={(e) => {
          ring.move(e)
          follow(e)
        }}
        onPointerUp={ring.release}
        onPointerCancel={ring.release}
        onTouchMove={ring.touchMove}
        onClickCapture={ring.click}
        onDragStart={(e) => e.preventDefault()}
      >
        <div className="pr-ring-view">
          <div aria-hidden className="pr-ring-area" />
          <ul
            ref={(list) => {
              ring.list = list
            }}
            className="pr-ring-list"
          >
            {projects.map(({ title, kind, year, summary, image, site, repo }, i) => (
              <li
                key={title}
                className="pr-slip pr-card"
                style={{ '--tint': tints[i % tints.length] } as CSSProperties}
              >
                <div aria-hidden className="pr-slip-glass absolute inset-0 -z-10" />
                <div aria-hidden className="pr-slip-fog absolute inset-(--rim) -z-10" />
                <p className="pr-card-row pr-card-head">
                  <span>{String(i + 1).padStart(2, '0')}</span>
                  <span>{year}</span>
                </p>
                <img
                  src={image}
                  alt=""
                  fetchPriority="low"
                  loading="lazy"
                  className="pr-card-picture"
                />
                <h3 className="pr-card-title">
                  <a
                    href={site ?? `https://github.com/${repo}`}
                    target="_blank"
                    rel="noreferrer"
                    data-drop={site ? 'visit site' : 'view on GitHub'}
                    {...opened(title, site ? 'site' : 'code')}
                    {...toFront(i)}
                    className="outline-none after:absolute after:inset-(--rim) after:rounded-[2px] after:outline-(--cloud) focus-visible:after:outline-2"
                  >
                    {title}
                  </a>
                </h3>
                <p className="pr-card-summary">{summary}</p>
                <p className="pr-slip-foot pr-card-row pr-card-foot">
                  <span>{kind}</span>
                  <a
                    href={`https://github.com/${repo}`}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Read more about ${title} on GitHub`}
                    data-drop="view on GitHub"
                    {...opened(title, 'code')}
                    {...toFront(i)}
                    className="pr-card-more group"
                  >
                    Read more
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="size-[1.1em] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    >
                      <path d="M7 17 17 7M8 7h9v9" />
                    </svg>
                  </a>
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {raindrop}
    </section>
  )
}
