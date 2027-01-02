import { animate } from 'motion/react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

import ellenModel from '#/assets/ellen-scene.glb?url'
import { ring } from '#/components/projects/ring'

import { createCards } from './cards'
import { poseEllen, walkYaw } from './ellen'
import { shadeEllen } from './ellen-toon'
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
  grip,
  markZ,
  near,
  plasticMaterial,
  tallAspect,
  type RainScene,
} from './weather'

const clamp = THREE.MathUtils.clamp
const lerp = THREE.MathUtils.lerp
const smoothstep = THREE.MathUtils.smoothstep
/** a touch screen's resolution while the page moves between two sections */
const movingDetail = 0.7
/** the camera on her at Projects, all of her in view: metres of height at her, and its own height */
const standing = { fov: 26, wide: { span: 1.72, eye: 0.94 }, tall: { span: 1.9, eye: 0.84 } }
/** the camera on her at Experience: `mid` is the height in the middle of the screen, `x` how far right of it she is, in widths */
const walking = {
  wide: { span: 2.5, eye: 1.5, mid: 1.02, x: 0.015 },
  tall: { span: 3.75, eye: 1.5, mid: 0.79, x: -0.02 },
}
/** the camera on her at Contact, half her body, or down to her skirt on a tall screen */
const waiting = {
  wide: { span: 1.02, eye: 1.4, mid: 1.33 },
  tall: { span: 1.3, eye: 1.35, mid: 1.05 },
}
/** how fast her feet pass under her, in metres a second of the clip, and how much of its speed she walks at */
const walkSpeed = 1.13
const pace = 0.85
/** how strong About's soft lights are on a tall screen, where they lie behind most of the text */
const tallLight = 0.5

/** The model's size, from `vite.config.ts`: a compressed or chunked response has no usable length. */
declare const ELLEN_BYTES: number

async function downloadEllen(signal: AbortSignal, progress: (part: number) => void) {
  const response = await fetch(ellenModel, { signal })
  if (!response.ok) throw new Error(`The rain model did not load (${response.status})`)
  if (!response.body) return response.arrayBuffer()
  let received = 0
  const counted = response.body.pipeThrough(
    new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
      transform(chunk, controller) {
        received += chunk.byteLength
        progress(received / ELLEN_BYTES)
        controller.enqueue(chunk)
      },
    }),
  )
  return new Response(counted).arrayBuffer()
}

/**
 * Prepares the first frame, reporting `progress` from 0 to 1; the scene starts moving after the title lands.
 * `scrolled` goes from 0 at the opening to 1 at About: the rain stops, the umbrella lifts out of her hand and she turns
 * around into the close-up. On to 2, at Skills, the camera backs off while she turns her left side to us and leans, her
 * tail swept in front. All of it is placed by `scrolled` alone, so it plays back the same way. `mark` melts away, and
 * the section's own of `words` (`data-section`) come up behind its slip of glass, or beside her head on a tall screen.
 * At 3 she thinks, facing us, and the projects circle her (`cards.ts`). At 4 the rain is back, the umbrella has come
 * down into her hand and she walks under it over a wet floor. At 5 she has stopped, still under it, and faces us close
 * up; the soft lights are out.
 */
export async function createRainScene(
  canvas: HTMLCanvasElement,
  mark: HTMLElement,
  words: readonly HTMLElement[],
  left: AbortSignal,
  progress: (part: number) => void,
  scrolled: () => number,
): Promise<RainScene | null> {
  // a phone's pixels are too small for its edges to need it: it nearly doubled a frame there
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: densityOf(canvas) < dense })

  const markStyle = getComputedStyle(mark)
  const [gltf] = await Promise.all([
    downloadEllen(left, (part) => progress(part * 0.75)).then((model) =>
      new GLTFLoader().parseAsync(model, ''),
    ),
    document.fonts.load(
      `${markStyle.fontWeight} 100px ${markStyle.fontFamily}`,
      `Re:${words.map((word) => word.textContent).join('')}`,
    ),
  ]).catch((error: unknown) => {
    renderer.dispose()
    throw error
  })
  const model = gltf.scene
  if (left.aborted) {
    disposeMeshes(model)
    renderer.dispose()
    return null
  }
  const toon = await shadeEllen(gltf).catch((error: unknown) => {
    disposeMeshes(model)
    renderer.dispose()
    throw error
  })
  if (left.aborted) {
    disposeMeshes(model)
    renderer.dispose()
    return null
  }
  progress(0.85)
  const clip = (name: string) => {
    const found = gltf.animations.find((animation) => animation.name === name)
    if (!found) throw new Error(`Ellen's file is missing the ${name} clip`)
    return found
  }
  const ellen = poseEllen(
    model,
    clip('Rain idle'),
    clip('Shy'),
    clip('Showcase'),
    clip('Thinking'),
    clip('Walk'),
    clip('AFK'),
  )
  model.traverse((o) => {
    o.frustumCulled = false
  })

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera()
  camera.near = near
  camera.far = far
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
  scene.add(new THREE.AmbientLight('#aebbe8', 1.5), key, model)

  const letters = createLetters()
  const markPlane = createMark(letters.texture, shared)
  const markWeather = markPlane.material.uniforms.weather
  const signs = words.map((el) => {
    const drawn = createLetters()
    const plane = createMark(drawn.texture, shared)
    plane.material.uniforms.weather.value = 1
    return { el, section: Number(el.dataset.section), letters: drawn, plane }
  })
  const backdrop = new THREE.Group().add(sky, markPlane, ...signs.map(({ plane }) => plane))
  scene.add(backdrop)

  // drawn over the scene once it is rendered, since the plastic refracts it
  const wet = new THREE.Scene()
  const behind = createBehind()
  const line = { value: 1 }
  const canopy = new THREE.Mesh(
    canopyGeometry(),
    plasticMaterial(behind.target.texture, behind.misty.texture, shared, behind.seen),
  )
  const floor = createFloor(shared, canopy.position, {
    yaw: deg(walkYaw),
    stride: (walkSpeed * 13) / 12,
  })
  backdrop.add(floor)
  const rain = createRain(1100, shared.time)
  const cards = createCards(
    { value: behind.target.texture },
    { value: behind.misty.texture },
    behind.seen,
    shared.resolution,
  )
  wet.add(createScreen(behind.target, behind.seen, line), canopy, cards.mesh, rain)

  // it turns about her fist
  const umbrella = new THREE.Group()
  // it leans after it has turned
  umbrella.rotation.order = 'YXZ'
  const { frame, handle } = createUmbrella()
  frame.position.y = handle.position.y = grip
  // the hook points forward, clear of her vest
  handle.rotation.y = deg(-50)
  umbrella.add(frame, handle)
  scene.add(umbrella)

  /** 0: her back to us, under the canopy; 1: the umbrella lifted, looking over her shoulder */
  let turn = 0
  let time = 0
  let blinkAt = 3
  const pointer = new THREE.Vector2()
  const follow = new THREE.Vector2()
  const input = canvas.parentElement!
  const to = (away: number, looking: number) => lerp(away, looking, turn)

  let w = 1
  let h = 1
  let tall = false
  let ratio = 1
  const touch = window.matchMedia('(pointer: coarse)')
  let detail = 1
  let shadeDue = true
  let framed = -1
  let shyTime = 0
  let showTime = 0
  let thinkTime = 0
  let walkTime = 0
  let afkTime = 0

  /**
   * At 0 she stands right of the middle, or low on a tall screen, clear of the mark; at 1 her
   * shoulders and head fill the left, or the top of a tall screen, clear of the text; at 2 she is
   * there down to her tail; at 3 all of her stands in the middle, the projects around her; at 4 it is
   * further off and looks down on her a little, the jobs on either side of her, or below on a tall screen;
   * at 5 it has closed in on her head and waist, in the middle.
   */
  function frameCamera(p: number) {
    framed = p
    const closeness = smoothstep(p, 0.05, 1)
    const out = smoothstep(p, 1.05, 2)
    const stand = smoothstep(p, 2.05, 3)
    const stroll = smoothstep(p, 3.05, 4)
    const settle = smoothstep(p, 4.05, 5)
    const fov = lerp(lerp(lerp(26, 20, closeness), 30, out), standing.fov, stand)
    // the height of the world on screen, closing in and backing off at a steady rate
    const close = tall ? 1.431 * (1.02 / 1.431) ** closeness : 1.27 * (0.5 / 1.27) ** closeness
    // her tail needs the width
    const aspect = w / h
    const wide = tall ? Math.max(0.9 / aspect, 1.3) : 1.04 * Math.max(1, 1.5 / aspect)
    const shown = close * (wide / close) ** out
    const view = standingView()
    const walk = tall ? walking.tall : walking.wide
    const wait = tall ? waiting.tall : waiting.wide
    const span =
      shown *
      (view.span / shown) ** stand *
      (walk.span / view.span) ** stroll *
      (wait.span / walk.span) ** settle
    camera.fov = fov
    camera.position.set(
      lerp(lerp(0.03 * closeness, 0.2, out), 0, stand),
      lerp(
        lerp(
          lerp(
            lerp(
              tall ? lerp(1.3, 1.14, closeness) : lerp(1.42, 1.38, closeness),
              (tall ? 1.69 : 1.57) - wide / 2,
              out,
            ),
            view.eye,
            stand,
          ),
          walk.eye,
          stroll,
        ),
        wait.eye,
        settle,
      ),
      span / 2 / Math.tan(deg(fov / 2)),
    )
    // out of the way before the text gets there
    const x = tall ? 0 : lerp(lerp(-0.2, 0.23, smoothstep(p, 0.02, 0.62)), 0, stand)
    const y = tall ? lerp(-0.25, 0, closeness) : 0
    camera.setViewOffset(
      w,
      h,
      lerp(lerp(x, -walk.x, stroll), 0, settle) * w,
      lerp(
        lerp(y, (walk.eye - walk.mid) / walk.span, stroll),
        (wait.eye - wait.mid) / wait.span,
        settle,
      ) * h,
      w,
      h,
    )
  }

  function standingView() {
    const { span, eye } = tall ? standing.tall : standing.wide
    return { span, eye, away: span / 2 / Math.tan(deg(standing.fov / 2)) }
  }

  /** Puts `plane` where `el` is on screen, `pad` px larger all round, seen through the camera as it is now. */
  function placeOver(el: HTMLElement, plane: THREE.Object3D, pad: number) {
    const view = canvas.getBoundingClientRect()
    const box = el.getBoundingClientRect()
    const { offsetX, offsetY } = camera.view!
    const unit = (2 * (camera.position.z - markZ) * Math.tan(deg(camera.fov / 2))) / h
    plane.scale.set((box.width + pad * 2) * unit, (box.height + pad * 2) * unit, 1)
    plane.position.set(
      camera.position.x + (box.left - view.left + box.width / 2 + offsetX - w / 2) * unit,
      camera.position.y - (box.top - view.top + box.height / 2 + offsetY - h / 2) * unit,
      markZ,
    )
  }

  /** Brings a section's word this far up out of the sky and into focus. */
  function bringUp(plane: typeof markPlane, come: number) {
    plane.visible = come > 0
    plane.material.uniforms.gone.value = 1 - 0.55 * come
    plane.material.uniforms.haze.value = 1 - 0.75 * come
  }

  function advance(dt: number) {
    const p = scrolled()
    /** the way from About to Skills, from there to Projects, on to Experience and to Contact */
    const q = p - 1
    const r = p - 2
    const s = p - 3
    const t = p - 4
    if (p !== framed) frameCamera(p)
    // a scroll position can rest a fraction of a pixel short
    detail = touch.matches && Math.abs(p - Math.round(p)) > 0.002 ? movingDetail : 1
    time += dt
    shared.time.value = time
    if (markWeather.value >= 0 && markWeather.value < 1)
      markWeather.value = Math.min(1, markWeather.value + dt / 0.35)
    const { amount } = rain.material.uniforms
    amount.value = Math.max(1 - smoothstep(p, 0, 0.45), smoothstep(s, 0.4, 0.9))
    rain.visible = amount.value > 0
    const { gone, haze } = markPlane.material.uniforms
    gone.value = smoothstep(p, 0.04, 0.45)
    haze.value = Math.min(1, gone.value * 1.6)
    markPlane.visible = gone.value < 1
    shared.lit.value =
      smoothstep(p, 0.45, 0.98) * (1 - smoothstep(t, 0.1, 0.7)) * (tall ? tallLight : 1)
    for (const { section, plane } of signs) {
      const i = section - 1
      bringUp(plane, smoothstep(p - i, i ? 0.5 : 0.45, 0.98) * (1 - smoothstep(p - i, 1.02, 1.5)))
    }
    /** the umbrella's way up out of the frame, and back down into her hand at Experience */
    const lift = Math.min(clamp((p - 0.04) / 0.5, 0, 1), 1 - clamp((s - 0.5) / 0.45, 0, 1)) ** 2
    umbrella.visible = canopy.visible = lift < 1
    const spin = smoothstep(p, 0.08, 0.86)
    const part = smoothstep(p, 0.06, 0.75)
    const raise = smoothstep(p, 0.5, 0.96)

    follow.lerp(pointer, 1 - Math.exp(-dt * 5))
    const breath = Math.sin(time * 1.5)
    if (time > blinkAt + 0.16) blinkAt = time + 2.5 + Math.random() * 3.5
    const lids = Math.max(0, 1 - Math.abs(time - blinkAt - 0.08) / 0.08)
    ellen.update(turn, time, dt, follow, lids, false, spin)
    const up = rain.material.uniforms.canopyUp.value
    function holdUmbrella(pitch: number, roll: number, held: number, yaw: number) {
      umbrella.rotation.set(deg(pitch + breath * 0.8), yaw, deg(roll + Math.sin(time * 0.9) * 1.2))
      up.set(0, 1, 0).applyQuaternion(umbrella.quaternion)
      ellen.attachUmbrella(umbrella.position, up, held)
    }
    if (s <= 0) holdUmbrella(to(42, 4), to(4, -8), 1, 0)
    // the hand snaps up in the clip's first moments, so the scroll raises it and the clip goes on from there
    shyTime = raise === 0 ? 0.5 : shyTime + dt
    if (part > 0) ellen.shy(shyTime, part, raise, spin, tall ? 8 : 14)
    showTime = q > 0 ? showTime + dt : 0
    if (q > 0) ellen.showcase(showTime, smoothstep(q, 0.04, 0.85), smoothstep(q, 0.05, 0.95))
    thinkTime = r > 0 ? thinkTime + dt : 0
    if (r > 0) ellen.thinking(thinkTime, smoothstep(r, 0.04, 0.85), smoothstep(r, 0.05, 0.9))
    walkTime = s > 0 ? walkTime + dt * pace : 0
    afkTime = t > 0 ? afkTime + dt : 0
    if (s > 0) {
      const into = smoothstep(s, 0.05, 0.8)
      ellen.walk(walkTime, into, into)
      const stop = smoothstep(t, 0.05, 0.85)
      if (t > 0) ellen.afk(afkTime, stop, stop)
      // upright, so the pole passes beside her face as she turns; on a tall screen the rim also clears the top bar
      holdUmbrella(4 * stop, (tall ? 3 : -5) * stop, into, model.rotation.y)
    }
    if (lift > 0) {
      // clear of her head: out on the side of that hand, which is the other one from behind
      umbrella.position.x += lift * (s > 0 ? 0.25 : -0.25)
      // the camera at Experience sees higher
      umbrella.position.y += lift * (s > 0 ? 2.4 : 1.7)
      umbrella.rotation.z += deg(16 * lift)
      up.set(0, 1, 0).applyQuaternion(umbrella.quaternion)
    }
    const { walked, wet: wetness } = floor.material.uniforms
    walked.value = walkSpeed * walkTime
    wetness.value = smoothstep(s, 0.35, 0.9) * (1 - smoothstep(t, 0.05, 0.5))
    floor.visible = wetness.value > 0
    /** how far the projects have come; they are gone again before the umbrella is back */
    const come = smoothstep(r, 0.4, 0.98) * (1 - smoothstep(s, 0.02, 0.45))
    if (come > 0) ring.step(dt, come === 1)
    if (come > 0 || cards.mesh.visible) cards.pose(camera, come)
    ellen.orientFace(toon.light, toon.faceLight)
    canopy.quaternion.copy(umbrella.quaternion)
    canopy.position.copy(umbrella.position).addScaledVector(up, grip)
    rain.material.uniforms.canopy.value.copy(canopy.position)
  }

  function render() {
    if (shared.lit.value > 0) glows.render(renderer)
    // drawing her twice is dear, and a shadow this soft can be a frame late
    const clear = canopy.visible ? canopy : cards.mesh.visible ? cards.mesh : null
    if (shadeDue) shade.render(renderer, camera, scene, backdrop, clear)
    shadeDue = !shadeDue

    const across = Math.round(canvas.width * detail)
    const down = Math.round(canvas.height * detail)
    behind.seen.value.set(across / canvas.width, down / canvas.height)
    line.value = 1.5 * ratio * detail
    sky.material.uniforms.ratio.value = Math.max(1, ratio * detail)
    shared.resolution.value.set(across, down)
    behind.target.viewport.set(0, 0, across, down)
    renderer.setRenderTarget(behind.target)
    renderer.render(scene, camera)
    shared.resolution.value.set(canvas.width, canvas.height)
    if (clear) behind.blur(renderer)
    renderer.setRenderTarget(null)
    renderer.render(wet, camera)
  }

  function layout() {
    w = canvas.clientWidth
    h = canvas.clientHeight
    // the canvas runs on under a phone's toolbar; the text is laid out in its parent
    tall = w / input.clientHeight <= tallAspect
    ratio = densityOf(canvas)
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h, false)
    behind.setSize(canvas.width, canvas.height, ratio)
    shadeDue = true
    shade.setSize(w, h)
    glows.setSize(w, h)
    // they stand still in the world, each where its own section's camera sees it; `pad` is for the blur
    setSign(0, mark, letters, markPlane, mark.getBoundingClientRect().height * 0.12)
    for (const { section, el, letters: into, plane } of signs) {
      const { fontSize, writingMode } = getComputedStyle(el)
      // half of what a line of vertical text is padded by at each end, for as soft a blur
      const pad = Number.parseFloat(fontSize) * (writingMode === 'vertical-rl' ? 0.2 : 0.6)
      setSign(section, el, into, plane, pad)
    }
    cards.layout(w, h, tall, input.clientHeight - 24, standingView())
    frameCamera(scrolled())
  }

  /** Draws `el`'s text onto `plane`, and puts it where the camera at `p` sees `el`. */
  function setSign(
    p: number,
    el: HTMLElement,
    into: typeof letters,
    plane: typeof markPlane,
    pad: number,
  ) {
    const image = drawMark(el, pad, ratio)
    into.draw(renderer, image)
    plane.material.uniforms.aspect.value = image.width / image.height
    frameCamera(p)
    placeOver(el, plane, pad)
  }

  let raf = 0
  let last = 0
  let looking = false
  let greeted = false
  let timer: number | undefined
  let move: { stop: () => void } | undefined

  function look(on: boolean) {
    if (on === looking) return
    looking = on
    move?.stop()
    move = animate(turn, on ? 1 : 0, {
      duration: on ? 1.9 : 2.4,
      ease: [0.6, 0, 0.2, 1],
      onUpdate: (v) => {
        turn = v
      },
    })
  }
  /** She looks while the visitor is about, and turns back to the rain after a while. */
  function notice() {
    look(true)
    window.clearTimeout(timer)
    timer = window.setTimeout(() => look(false), 8000)
  }
  function onPointer(e: PointerEvent) {
    pointer.set((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2)
    if (greeted) notice()
  }
  function centerPointer() {
    pointer.set(0, 0)
  }
  function tick(now: number) {
    raf = requestAnimationFrame(tick)
    // a frame's timestamp can be earlier than the moment it was requested
    advance(clamp((now - last) / 1000, 0, 0.05))
    last = now
    render()
  }
  const observer = new ResizeObserver(() => {
    layout()
    render()
  })

  function dispose() {
    cancelAnimationFrame(raf)
    window.clearTimeout(timer)
    move?.stop()
    input.removeEventListener('pointermove', onPointer)
    input.removeEventListener('pointerdown', onPointer)
    input.removeEventListener('pointerleave', centerPointer)
    window.removeEventListener('blur', centerPointer)
    observer.disconnect()
    disposeMeshes(scene, wet)
    for (const o of [letters, ...signs.map((sign) => sign.letters), cards, glows, shade, behind])
      o.dispose()
    renderer.dispose()
  }

  try {
    layout()
    // Compile and upload before fading in, so the first visible frame doesn't freeze.
    renderer.setRenderTarget(behind.target)
    const compiled = renderer.compileAsync(scene, camera)
    renderer.setRenderTarget(null)
    await Promise.all([compiled, renderer.compileAsync(wet, camera), glows.compile(renderer)])
    if (left.aborted) {
      dispose()
      return null
    }
    advance(0)
    // first seen on the way, where a first use would freeze a frame
    glows.render(renderer)
    cards.mesh.visible = true
    shade.render(renderer, camera, scene, backdrop, cards.mesh)
    cards.mesh.visible = false
    floor.visible = true
    render()
    progress(1)
  } catch (error) {
    dispose()
    throw error
  }

  observer.observe(canvas)
  void cards.load(renderer)
  return {
    revealTitle() {
      if (markWeather.value >= 0) return
      // Paint the sharp mark before the DOM title leaves the frame.
      markWeather.value = 0
      render()
      input.addEventListener('pointermove', onPointer, { passive: true })
      input.addEventListener('pointerdown', onPointer, { passive: true })
      input.addEventListener('pointerleave', centerPointer)
      window.addEventListener('blur', centerPointer)
      timer = window.setTimeout(() => {
        greeted = true
        notice()
      }, 2400)
      last = performance.now()
      raf = requestAnimationFrame(tick)
    },
    dispose,
  }
}
