/*
 * Umami, self-hosted at umami.pastelrain.com (cookieless, no consent banner).
 * The tracker and the recorder (session replays and heatmaps) are loaded in
 * production only (`__root.tsx`). The tracker only counts on `domains`, so
 * `pnpm preview` on localhost records nothing; the recorder has no domain
 * filter but waits for the tracker's session, so it records nothing there
 * either. Clicks are tracked with `data-umami-event` attributes; the rest,
 * and the projects' links, go through `track`.
 */

export const umami = {
  src: 'https://umami.pastelrain.com/script.js',
  recorder: 'https://umami.pastelrain.com/recorder.js',
  websiteId: '09612007-6d55-4164-b168-7ac323f84160',
  domains: 'pastelrain.com',
}

declare global {
  interface Window {
    umami?: { track: (event: string, data?: Record<string, string | number>) => void }
  }
}

/**
 * Sends a custom event. The tracker is deferred and sends the page's view
 * once the document is complete, so an event raised before that (a restored
 * scroll lands past a milestone on load) waits for `load` and follows the
 * view; if the tracker is still missing then (blocked, or dev), it is dropped.
 */
export function track(event: string, data?: Record<string, string | number>) {
  const send = () => window.umami?.track(event, data)
  if (document.readyState === 'complete') send()
  else window.addEventListener('load', send, { once: true })
}
