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

// in page order: About is reached by the hand-off, each later section by its step
const milestones = ['reach-about', 'reach-toolbox', 'reach-journey', 'reach-work', 'reach-contact']
// outside the hook, so coming back to the home page doesn't send them again
let sent = 0

/** Sends each milestone once per page load, in order; a jump sends the ones it passed first. */
export function useMilestones(handoff: MotionValue<number>, step: MotionValue<number>) {
  useEffect(() => {
    const reach = (index: number) => {
      while (sent <= index) track(milestones[sent++])
    }
    const onHandoff = (v: number) => v >= 1 && reach(0)
    const onStep = (v: number) => v >= 1 && reach(Math.floor(v))
    // a restored scroll can be past some already
    onHandoff(handoff.get())
    onStep(step.get())
    const stops = [handoff.on('change', onHandoff), step.on('change', onStep)]
    return () => stops.forEach((stop) => stop())
  }, [handoff, step])
}
