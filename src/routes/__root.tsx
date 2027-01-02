import { TanStackDevtools } from '@tanstack/react-devtools'
import { HeadContent, ScriptOnce, Scripts, createRootRoute } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { ReactLenis } from 'lenis/react'

import { umami } from '#/analytics'
import { fullName, role } from '#/content/profile'

import ogImage from '../assets/og.jpg?url'
import { pastel } from '../components/rain-scene/pastel'
import { calmScript, MotionMode } from '../components/scene-kit/motion-mode'

import appCss from '../styles.css?url'

/** The deployed origin; social cards need absolute URLs. */
export const site = 'https://pastelrain.com'
export const title = `${fullName} (Rezaa) · ${role}`
export const description = `${fullName} (Rezaa) is a software engineer in Indonesia who leans front end, building for the web, mobile and servers with TypeScript and React.`
export const image = new URL(ogImage, site).href
const imageAlt =
  'An anime girl under a clear umbrella in pastel rain, looking back over her shoulder beside the word “Re:”.'

export const Route = createRootRoute({
  // `_notFound` (router-core's only flag for it): no route matched, so the
  // root shows the not-found page
  head: ({ match: { _notFound: lost } }) => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: lost ? 'Nothing here but rain · Re:' : title },
      { name: 'robots', content: lost ? 'noindex' : 'max-image-preview:large' },
      { name: 'description', content: description },
      { name: 'author', content: fullName },
      { name: 'theme-color', content: pastel.night },
      { name: 'color-scheme', content: 'dark' },
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: 'pastelrain' },
      { property: 'og:locale', content: 'en_US' },
      { property: 'og:url', content: `${site}/` },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:image', content: image },
      { property: 'og:image:type', content: 'image/jpeg' },
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
      { property: 'og:image:alt', content: imageAlt },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:site', content: '@rezaa_cmV6YWE' },
      { name: 'twitter:creator', content: '@rezaa_cmV6YWE' },
      { name: 'twitter:title', content: title },
      { name: 'twitter:description', content: description },
      { name: 'twitter:image', content: image },
      { name: 'twitter:image:alt', content: imageAlt },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      // `public/`; the .ico is for browsers without SVG icons (sizes keeps others on the SVG)
      { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
      { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
    ],
  }),
  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    // `calmScript` sets a class on it before hydration
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
        {/* not in `head`'s scripts: the router runs those again on every navigation */}
        {!import.meta.env.DEV && (
          <>
            <script
              defer
              src={umami.src}
              data-website-id={umami.websiteId}
              data-domains={umami.domains}
            />
            <script defer src={umami.recorder} data-website-id={umami.websiteId} />
          </>
        )}
      </head>
      {/* extensions (Grammarly) add attributes to <body> before hydration */}
      <body suppressHydrationWarning>
        <ScriptOnce>{calmScript}</ScriptOnce>
        {/* window-level smooth scrolling; `MotionMode` turns the wheel's off in minimal motion */}
        <ReactLenis root />
        <MotionMode>
          {children}
          {import.meta.env.DEV && (
            <TanStackDevtools
              config={{
                position: 'top-left',
              }}
              plugins={[
                {
                  name: 'Tanstack Router',
                  render: <TanStackRouterDevtoolsPanel />,
                },
              ]}
            />
          )}
        </MotionMode>
        <Scripts />
      </body>
    </html>
  )
}
