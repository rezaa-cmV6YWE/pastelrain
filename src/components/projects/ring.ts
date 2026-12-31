/** radians a second */
const cruise = (Math.PI * 2) / 48
const fastest = 5
/** how long it rests after a finger has let go of it */
const restMs = 4000
/** px a pointer moves before it turns the ring and is no longer a click or a scroll */
const slop = 6

let speed = cruise
/** the mouse has moved over it, not just been under it as it scrolled in */
let hovering = false
let entered = { x: 0, y: 0 }
let restUntil = 0
/** the angle that brings the focused project to the front */
let goal: number | null = null
let turned = false
let held: {
  x: number
  y: number
  angle: number
  at: number
  time: number
  turning: boolean
} | null = null

const ease = (from: number, to: number, rate: number, dt: number) =>
  from + (to - from) * (1 - Math.exp(-rate * dt))

/**
 * The ring of projects around her: it turns by itself, rests under a mouse and follows a drag. The
 * scene (`rain-scene/cards.ts`) steps it and lays the HTML over its cards.
 */
export const ring = {
  /** the `<ul>` of projects */
  list: null as HTMLElement | null,
  angle: 0,
  /** px the front card moves for each radian; 0 while no scene shows the ring */
  reach: 0,

  /** `arrived`: the cards are all in their places on it */
  step(dt: number, arrived = true) {
    if (!arrived) speed = 0
    if (!arrived || held?.turning) return
    if (goal !== null) {
      speed = 0
      ring.angle = ease(ring.angle, goal, 6, dt)
      return
    }
    const resting = hovering || held !== null || performance.now() < restUntil
    speed = ease(speed, resting ? 0 : cruise, resting ? 2.5 : 1.5, dt)
    ring.angle += speed * dt
  },

  enter(e: React.PointerEvent) {
    entered = { x: e.clientX, y: e.clientY }
  },
  leave() {
    hovering = false
  },
  press(e: React.PointerEvent) {
    turned = false
    if (!ring.reach || !e.isPrimary || e.button !== 0) return
    held = {
      x: e.clientX,
      y: e.clientY,
      angle: ring.angle,
      at: e.clientX,
      time: e.timeStamp,
      turning: false,
    }
  },
  move(e: React.PointerEvent) {
    const mouse = e.pointerType === 'mouse'
    if (mouse && (e.clientX !== entered.x || e.clientY !== entered.y)) hovering = true
    if (!held || !e.isPrimary) return
    const dx = e.clientX - held.x
    if (!held.turning) {
      const dy = e.clientY - held.y
      if (Math.hypot(dx, dy) < slop) return
      if (!mouse && Math.abs(dy) > Math.abs(dx)) {
        held = null
        return
      }
      held.turning = turned = true
      goal = null
      speed = 0
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    ring.angle = held.angle + dx / ring.reach
    const elapsed = (e.timeStamp - held.time) / 1000
    if (elapsed > 0) speed += ((e.clientX - held.at) / ring.reach / elapsed - speed) * 0.6
    held.at = e.clientX
    held.time = e.timeStamp
  },
  release(e: React.PointerEvent) {
    if (e.pointerType !== 'mouse') restUntil = performance.now() + restMs
    if (held?.turning)
      // held still before it was let go
      speed = e.timeStamp - held.time < 80 ? Math.max(-fastest, Math.min(fastest, speed)) : 0
    held = null
    // its click comes first
    window.setTimeout(() => {
      turned = false
    })
  },
  /** a finger turning the ring doesn't scroll the page (`rain-scene/play.ts`) as well */
  touchMove(e: React.TouchEvent) {
    if (held?.turning) e.stopPropagation()
  },
  /** the end of a drag isn't a click */
  click(e: React.MouseEvent) {
    if (!turned) return
    e.preventDefault()
    e.stopPropagation()
  },
  focus(i: number, count: number) {
    const turn = Math.PI * 2
    const front = (-i / count) * turn
    goal = front + Math.round((ring.angle - front) / turn) * turn
  },
  blur() {
    goal = null
  },
}
