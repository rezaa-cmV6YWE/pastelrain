import type { MotionValue } from 'motion/react'
import { useEffect } from 'react'

/*
 * Umami, self-hosted at umami.pastelrain.com (cookieless, no consent banner).
 * The tracker and the recorder (session replays and heatmaps) are loaded in
 * production only (`__root.tsx`). The tracker only counts on `domains`, so
 * `pnpm preview` on localhost records nothing; the recorder has no domain
 * filter but waits for the tracker's session, so it records nothing there
 * either. Clicks are tracked with `data-umami-event` attributes on the links;
 * scroll milestones, which no click marks, go through `track`.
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

/**
 * Sends `event` once per page load, the first time `value` reaches `at`
 * (also if it already has on mount, for a restored scroll).
 */
export function useMilestone(event: string, value: MotionValue<number>, at: number) {
  useEffect(() => {
    if (value.get() >= at) {
      track(event)
      return
    }
    let sent = false
    const stop = value.on('change', (v) => {
      if (sent || v < at) return
      sent = true
      track(event)
      // not now: Motion would skip the next subscriber of the change being sent
      queueMicrotask(stop)
    })
    return stop
  }, [event, value, at])
}
