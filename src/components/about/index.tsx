import { pastel } from '#/components/rain-scene/pastel'
import { contacts, resume } from '#/content/contacts'

const email = contacts.find((contact) => contact.label === 'Email')!
const action =
  'group flex min-h-11 items-center gap-2 rounded-[3px] px-1.5 outline-(--cloud) transition-colors duration-200 hover:text-(--tint) active:text-(--tint) focus-visible:outline-2 focus-visible:-outline-offset-4'

/** Who he is, on a small slip of fogged glass beside her, across the word behind it (`.pr-rain-word`). */
export function About() {
  return (
    <section
      id="about"
      aria-labelledby="about-title"
      className="@container relative flex min-h-(--view-h) items-center py-6 upright:items-end upright:px-4 upright:pt-[calc(var(--screen)*0.5)] upright:pb-[calc(1rem+var(--view-h)-var(--screen))] [@media(max-height:30rem)_and_(min-aspect-ratio:901/1000)]:pt-14"
      style={{ '--night': pastel.night, '--cloud': pastel.cloud } as React.CSSProperties}
    >
      <div className="pr-slip relative isolate ml-[54cqw] w-(--slip) text-(--cloud) upright:mx-auto upright:w-full upright:max-w-[30rem]">
        <div aria-hidden className="pr-slip-glass absolute inset-0 -z-10" />
        <div aria-hidden className="pr-slip-fog absolute inset-(--rim) -z-10" />
        <h2
          id="about-title"
          className="m-0 px-(--pad) pt-(--pad) text-[clamp(1.625rem,2cqw,2.125rem)] leading-[1.15] font-semibold tracking-tight text-balance"
        >
          A software engineer who leans front end.
        </h2>
        <p className="m-0 px-(--pad) pt-2.5 pb-4 text-[clamp(0.9375rem,1.05cqw,1.125rem)] leading-[1.55] font-medium text-pretty">
          In three years at Doubler Studio, I mostly built web apps for BCA, a major Indonesian
          bank: property and account-opening portals, a live prize draw and campaign sites. I also
          build mobile and full-stack apps with React Native, Bun and Hono, including AI features.
        </p>
        <div className="pr-slip-foot mx-(--pad) pt-1 pb-[calc(var(--rim)+0.25rem)] text-[0.9375rem] font-bold">
          {/* out by the links' own padding, so their text keeps the edges */}
          <div className="-mx-1.5 flex flex-wrap justify-between">
            <a
              href={email.href}
              data-umami-event="contact"
              data-umami-event-contact={email.label}
              className={action}
              style={{ '--tint': pastel.pink } as React.CSSProperties}
            >
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                fill="currentColor"
                fillRule="evenodd"
                className="size-[1.2em] transition-transform duration-200 group-hover:-rotate-6"
              >
                <path d={email.icon} />
              </svg>
              Say hello
            </a>
            <a
              href={resume.href}
              download={resume.filename}
              data-umami-event="resume"
              className={action}
              style={{ '--tint': pastel.mint } as React.CSSProperties}
            >
              Download résumé
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                fill="currentColor"
                className="size-[1.2em] transition-transform duration-200 group-hover:translate-y-0.5"
              >
                <path d={resume.icon} />
              </svg>
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
