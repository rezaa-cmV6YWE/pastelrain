/*
 * The crossing → About hand-off. The crossing's train brakes to a stop with a
 * window in front of the camera; reaching the end of the crossing's scroll
 * then plays (it is not scrubbed by scroll) a rush zoom into that window until
 * it covers the screen. Through the window, the glass clears to show the
 * About section beneath, so when the window fills the screen About is all
 * that shows. Scrolling back up plays it in reverse.
 *
 * `handoff` (0 → 1) is one motion value the crossing and About share,
 * created by the route. Times below are in its units.
 */

/** The rush: slow to start, fast through the middle, easing into the glass. */
export const rush = { duration: 1.4, ease: [0.7, 0, 0.3, 1] as const }

/**
 * The glass's reflection stripes fade first, since the About section seen
 * through the openings starts as plain navy glass (its glass veil).
 */
export const glareFade = [0, 0.12]

/** Then About's navy glass veil fades, showing the section. */
export const glassFade = [0.2, 0.7]
