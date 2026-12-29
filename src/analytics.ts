/*
 * Umami, self-hosted at umami.pastelrain.com (cookieless, no consent banner).
 * The tracker and the recorder (session replays and heatmaps) are loaded in
 * production only (`__root.tsx`). The tracker only counts on `domains`, so
 * `pnpm preview` on localhost records nothing; the recorder has no domain
 * filter but waits for the tracker's session, so it records nothing there
 * either. Clicks are tracked with `data-umami-event` attributes; events no
 * click marks go through `track`.
 */

export const umami = {
  src: 'https://umami.pastelrain.com/script.js',
  recorder: 'https://umami.pastelrain.com/recorder.js',
  websiteId: '09612007-6d55-4164-b168-7ac323f84160',
  domains: 'pastelrain.com,www.pastelrain.com',
}

declare global {
  interface Window {
    umami?: { track: (event: string, data?: Record<string, string | number>) => void }
  }
}

/**
 * Sends a custom event. The tracker is deferred, so an event raised before it
 * runs (a restored scroll lands past a milestone on load) waits for the
 * page's `load`; if it is still missing then (blocked, or dev), it is dropped.
 */
export function track(event: string, data?: Record<string, string | number>) {
  if (window.umami) {
    window.umami.track(event, data)
  } else if (document.readyState !== 'complete') {
    window.addEventListener('load', () => window.umami?.track(event, data), { once: true })
  }
}
