/** Trackpad momentum outlasts a transition and would play the next one. */
const quiet = 180

let lastWheel = 0
if (typeof window !== 'undefined') {
  window.addEventListener('wheel', () => (lastWheel = performance.now()), { passive: true })
}

export function whenWheelQuiet(then: () => void) {
  let timer = 0
  const wait = () => {
    const since = performance.now() - lastWheel
    if (since < quiet) timer = window.setTimeout(wait, quiet - since)
    else then()
  }
  wait()
  return () => window.clearTimeout(timer)
}
