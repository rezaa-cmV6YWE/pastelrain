import { cn } from 'cn'
import { useState, type CSSProperties } from 'react'

import { pastel } from '#/components/rain-scene/pastel'
import { contacts } from '#/content/contacts'

const email = contacts.find((contact) => contact.label === 'Email')!
const links = contacts.filter((contact) => contact !== email)
const tints = [pastel.sky, pastel.butter, pastel.lilac, pastel.pink]

/** As on Projects' “Read more”. */
function Arrow({ className }: { className: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn(
        'inline transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5',
        className,
      )}
    >
      <path d="M7 17 17 7M8 7h9v9" />
    </svg>
  )
}

/** The page's footer: the email as its title, the other links and the small print, straight on the scene. */
export function Contact() {
  // not at module level, where a Worker's clock is 0; in UTC, so the server and the browser agree
  const [year] = useState(() => new Date().getUTCFullYear())

  return (
    <footer
      id="contact"
      className="@container relative flex min-h-(--view-h) flex-col justify-end text-(--cloud)"
      style={{ '--night': pastel.night, '--cloud': pastel.cloud } as CSSProperties}
    >
      {/* drawn into the scene (`rain-scene/index.tsx`) */}
      <p className="sr-only">Light fades to rain.</p>
      <div className="pr-contact">
        <h2 id="contact-title" className="pr-contact-title" style={{ color: pastel.butter }}>
          <a
            href={email.href}
            data-umami-event="contact"
            data-umami-event-contact={email.label}
            className="group"
            style={{ '--tint': pastel.pink } as CSSProperties}
          >
            Say hi<span className="sr-only"> by email</span>
            <Arrow className="ml-[0.08em] size-[0.6em] align-[-0.06em]" />
          </a>
        </h2>
        <ul className="pr-contact-links">
          {links.map(({ label, href }, i) => (
            <li key={label}>
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                data-umami-event="contact"
                data-umami-event-contact={label}
                className="group"
                style={{ '--tint': tints[i] } as CSSProperties}
              >
                {label}
                <Arrow className="ml-0.5 size-[0.85em] align-[-0.08em]" />
              </a>
            </li>
          ))}
        </ul>
        <p className="pr-contact-print">
          <span>{`© ${year} pastelrain`}</span>
          <span>Ellen Joe © miHoYo</span>
        </p>
      </div>
    </footer>
  )
}
