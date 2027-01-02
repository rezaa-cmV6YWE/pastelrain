import * as THREE from 'three'

import {
  canopyGeometry,
  createBehind,
  createFloor,
  createLetters,
  createLights,
  createMark,
  createRain,
  createScreen,
  createShade,
  createSky,
  createUmbrella,
  deg,
  dense,
  densityOf,
  disposeMeshes,
  drawMark,
  far,
  markZ,
  near,
  plasticMaterial,
  tallAspect,
  type RainScene,
} from '#/components/rain-scene/weather'

/** the camera's height and distance, in metres; only its lens changes, so the umbrella looks as in the still */
const eye = 1.05
const away = 3.79
/** what the still shows, in metres at the umbrella: its middle and its height */
const framed = { x: -0.035, y: 0.34, height: 0.8 }
/** two tips of its ribs and the hook of its handle touch the floor */
const rest = { yaw: 20, tilt: 49.57, lift: 0.3617, ribs: 22.5, hook: 90 }

function createLeftUmbrella() {
  const { frame, handle } = createUmbrella()
  const umbrella = new THREE.Group().add(frame, handle)
  umbrella.rotation.order = 'YZX'
  umbrella.position.y = rest.lift
  /** rolled by the wind, in degrees */
  function roll(by: number) {
    umbrella.rotation.set(0, deg(rest.yaw + by * 0.67), deg(-rest.tilt))
    frame.rotation.y = deg(rest.ribs + by)
    handle.rotation.y = deg(rest.hook + by)
    umbrella.updateMatrixWorld()
  }
  roll(0)
  return { umbrella, frame, roll }
}

/** The umbrella left in the rain, where `still` shows it, and `mark` behind it. */
export async function createHaltScene(
  canvas: HTMLCanvasElement,
  mark: HTMLElement,
  still: HTMLElement,
  left: AbortSignal,
): Promise<RainScene | null> {
  const style = getComputedStyle(mark)
  // `ready` too: the text's font moves the umbrella on a tall screen
  await Promise.all([
    document.fonts.load(`${style.fontWeight} 100px ${style.fontFamily}`, mark.innerText),
    document.fonts.ready,
  ])
  if (left.aborted) return null
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: densityOf(canvas) < dense })
  const view = canvas.parentElement!
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera()
  camera.near = near
  camera.far = far
  camera.position.set(0, eye, away)
  const key = new THREE.DirectionalLight('#fff1f6', 2)
  key.position.set(-1.5, 2.2, 2.5)
  const shade = createShade()
  const clock = { value: 0 }
  const glows = createLights(clock)
  const shared = {
    shade: { value: shade.texture },
    resolution: { value: new THREE.Vector2() },
    time: clock,
    lights: { value: glows.texture },
    lit: { value: 0 },
  }
  const sky = createSky(shared)
  const letters = createLetters()
  const plane = createMark(letters.texture, shared)
  const { weather } = plane.material.uniforms
  const behind = createBehind()
  const line = { value: 1 }
  const canopy = new THREE.Mesh(
    canopyGeometry(),
    plasticMaterial(behind.target.texture, behind.misty.texture, shared, behind.seen),
  )
  const floor = createFloor(shared, canopy.position)
  floor.material.uniforms.under.value.set(0.62, 1.5, 0.6)
  floor.material.uniforms.wet.value = 1
  const backdrop = new THREE.Group().add(sky, plane, floor)
  const { umbrella, frame, roll } = createLeftUmbrella()
  scene.add(new THREE.AmbientLight('#aebbe8', 1.5), key, backdrop, umbrella)
  const rain = createRain(1100, clock)
  // drawn over the scene once it is rendered, since the plastic refracts it
  const wet = new THREE.Scene().add(createScreen(behind.target, behind.seen, line), canopy, rain)

  function layout() {
    const { clientWidth: w, clientHeight: h } = canvas
    const ratio = densityOf(canvas)
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h, false)
    behind.setSize(canvas.width, canvas.height, ratio)
    shade.setSize(w, h)
    glows.setSize(w, h)
    shared.resolution.value.set(canvas.width, canvas.height)
    line.value = 1.5 * ratio
    sky.material.uniforms.ratio.value = Math.max(1, ratio)
    // as strong as the still's in `index.tsx`
    shared.lit.value = w / view.clientHeight <= tallAspect ? 0.4 : 0.8

    const origin = canvas.getBoundingClientRect()
    const box = still.getBoundingClientRect()
    /** pixels to a metre at the umbrella */
    const scale = box.height / framed.height
    const x = w / 2 + framed.x * scale - (box.left - origin.left + box.width / 2)
    const y = h / 2 + (eye - framed.y) * scale - (box.top - origin.top + box.height / 2)
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(h / scale / 2 / away))
    camera.setViewOffset(w, h, x, y, w, h)
    rain.material.uniforms.middle.value = x / scale

    const text = mark.getBoundingClientRect()
    // room for the blur
    const pad = text.height * 0.12
    const image = drawMark(mark, pad, ratio)
    letters.draw(renderer, image)
    plane.material.uniforms.aspect.value = image.width / image.height
    const unit = (away - markZ) / away / scale
    plane.scale.set((text.width + pad * 2) * unit, (text.height + pad * 2) * unit, 1)
    plane.position.set(
      (text.left - origin.left + text.width / 2 + x - w / 2) * unit,
      eye - (text.top - origin.top + text.height / 2 + y - h / 2) * unit,
      markZ,
    )
  }

  function advance(dt: number) {
    clock.value += dt
    if (weather.value >= 0 && weather.value < 1)
      weather.value = Math.min(1, weather.value + dt / 0.35)
    roll(Math.sin(clock.value * 0.6) * 3)
    frame.getWorldQuaternion(canopy.quaternion)
    frame.getWorldPosition(canopy.position)
    const { canopy: over, canopyUp } = rain.material.uniforms
    over.value.copy(canopy.position)
    canopyUp.value.set(0, 1, 0).applyQuaternion(umbrella.quaternion)
  }

  function render() {
    glows.render(renderer)
    shade.render(renderer, camera, scene, backdrop, canopy)
    renderer.setRenderTarget(behind.target)
    renderer.render(scene, camera)
    behind.blur(renderer)
    renderer.setRenderTarget(null)
    renderer.render(wet, camera)
  }

  let raf = 0
  let last = 0
  function tick(now: number) {
    raf = requestAnimationFrame(tick)
    // a frame's timestamp can be earlier than the moment it was requested
    advance(THREE.MathUtils.clamp((now - last) / 1000, 0, 0.05))
    last = now
    render()
  }
  const observer = new ResizeObserver(() => {
    layout()
    render()
  })
  function dispose() {
    cancelAnimationFrame(raf)
    observer.disconnect()
    disposeMeshes(scene, wet)
    for (const o of [letters, glows, shade, behind]) o.dispose()
    renderer.dispose()
  }

  try {
    layout()
    // Compile before fading in, so the first visible frame doesn't freeze.
    renderer.setRenderTarget(behind.target)
    const compiled = renderer.compileAsync(scene, camera)
    renderer.setRenderTarget(null)
    await Promise.all([compiled, renderer.compileAsync(wet, camera), glows.compile(renderer)])
    if (left.aborted) {
      dispose()
      return null
    }
    advance(0)
    render()
  } catch (error) {
    dispose()
    throw error
  }
  // the text's screen and the still can change without the canvas
  for (const el of [canvas, view, still]) observer.observe(el)
  return {
    revealTitle() {
      if (weather.value >= 0) return
      weather.value = 0
      render()
      last = performance.now()
      raf = requestAnimationFrame(tick)
    },
    dispose,
  }
}
