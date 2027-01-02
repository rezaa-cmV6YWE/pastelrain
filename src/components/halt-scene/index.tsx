import { Link, useHydrated, useRouter, type ErrorComponentProps } from '@tanstack/react-router'
import { useCallback, useRef, useState, type CSSProperties, type ReactNode } from 'react'

import umbrella from '#/assets/umbrella.webp'
import { Drizzle } from '#/components/rain-scene/drizzle'
import { lightsBackground } from '#/components/rain-scene/lights'
import { LiveRain } from '#/components/rain-scene/live'
import { pastel } from '#/components/rain-scene/pastel'
import { useCalm } from '#/components/scene-kit/motion-mode'
import { useStableScreen } from '#/components/scene-kit/screen'
import { TopBar } from '#/components/top-bar'

const action =
  'flex min-h-11 cursor-pointer items-center gap-1.5 rounded-[3px] px-1.5 outline-(--cloud) transition-colors duration-200 hover:text-(--tint) active:text-(--tint) focus-visible:outline-2 focus-visible:-outline-offset-4'

function Home() {
  return (
    <Link to="/" className={action} style={{ '--tint': pastel.pink } as CSSProperties}>
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-[1.1em]"
      >
        <path d="M19 12H5M11 6l-6 6 6 6" />
      </svg>
      Back to the start
    </Link>
  )
}

/** One screen of rain on her umbrella, left behind: a picture of it until the scene is ready, or instead of it. */
function Halt({
  code,
  heading,
  children,
  actions,
}: {
  code: string
  heading: string
  children: ReactNode
  actions: ReactNode
}) {
  const mark = useRef<HTMLSpanElement>(null)
  const still = useRef<HTMLImageElement>(null)
  const [deferred, setDeferred] = useState(false)
  const calm = useCalm()
  const hydrated = useHydrated()
  useStableScreen()

  const load = useCallback(async (canvas: HTMLCanvasElement, left: AbortSignal) => {
    // split off, so that minimal motion and the server never load three.js
    const { createHaltScene } = await import('./scene')
    if (left.aborted || !mark.current || !still.current) return null
    return createHaltScene(canvas, mark.current, still.current, left)
  }, [])
  const fail = useCallback(() => setDeferred(true), [])

  return (
    <main
      className="pr-halt font-sans"
      style={
        {
          '--night': pastel.night,
          '--dusk': pastel.dusk,
          '--cloud': pastel.cloud,
        } as CSSProperties
      }
    >
      {/* the switch needs JavaScript, the résumé doesn't */}
      <TopBar open={hydrated} deferred={deferred} resumeMotion={() => setDeferred(false)} />
      <div className="pr-halt-view">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-80 mix-blend-plus-lighter tall:opacity-40"
          style={{ background: lightsBackground }}
        />
        <div className="pr-halt-body">
          <p className="pr-halt-mark font-title" style={{ color: pastel.pink }}>
            <span ref={mark} className="inline-block">
              {code}
            </span>
          </p>
          <div className="pr-halt-room">
            <div className="pr-halt-spot">
              <img ref={still} src={umbrella} width="1020" height="960" alt="" />
            </div>
          </div>
          <div className="pr-halt-note">
            <h1>{heading}</h1>
            <p>{children}</p>
            <div className="pr-halt-actions">{actions}</div>
          </div>
        </div>
        {calm || deferred ? (
          <div className="pointer-events-none absolute inset-x-0 top-0 h-(--view-h)">
            <Drizzle />
          </div>
        ) : (
          <LiveRain load={load} landed fail={fail} />
        )}
      </div>
    </main>
  )
}

/** The router's not-found page (`defaultNotFoundComponent`). */
export function NotFoundPage() {
  return (
    <Halt code="404" heading="Nothing here but rain." actions={<Home />}>
      This page is gone, or it was never here.
    </Halt>
  )
}

/** The router's error page (`defaultErrorComponent`); the error's message shows only in development. */
export function ErrorPage({ error }: ErrorComponentProps) {
  const router = useRouter()
  return (
    <Halt
      code="500"
      heading="The rain got in."
      actions={
        <>
          <button
            type="button"
            className={action}
            style={{ '--tint': pastel.mint } as CSSProperties}
            // reloads the matches and resets the error boundary
            onClick={() => void router.invalidate()}
          >
            Try again
          </button>
          <Home />
        </>
      }
    >
      Something broke on my side.
      {import.meta.env.DEV && (
        <code className="mt-1 block font-mono text-xs break-words opacity-75">
          {error instanceof Error ? error.message : String(error)}
        </code>
      )}
    </Halt>
  )
}
