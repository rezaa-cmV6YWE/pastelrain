import * as THREE from 'three'

import { ring } from '#/components/projects/ring'

import { pastel } from './pastel'

const { clamp, degToRad: deg, euclideanModulo, lerp, smoothstep } = THREE.MathUtils

/** matches the `compact` variant in `src/styles.css`: no room for a summary */
const compact = '(max-aspect-ratio: 9/10), (max-height: 37.4375rem)'
/** her half-width with her tail, in metres: what lies behind her keeps its text off her */
const half = 0.35
/** the ring's middle is behind hers and its depth fixed, so it passes behind her tail, which ends 1.12 m back */
const middle = -0.36
const depth = 1.08

/* a card in parts of its width, as `.pr-card` in `src/styles.css` has it */
const pad = 0.055
const layouts = { roomy: { head: 0.095, tall: 0.94 }, compact: { head: 0.115, tall: 0.875 } }

/* its picture in the atlas, in px */
const cell = { w: 640, h: 360 }
const columns = 2

/**
 * The projects' cards, circling her: glass over what `behind` and its blurred copy `misty` show, with a
 * depth, so she stands in front of some and behind others. Their text is HTML, laid over them exactly.
 */
export function createCards(
  behind: THREE.IUniform,
  misty: THREE.IUniform,
  seen: THREE.IUniform,
  resolution: THREE.IUniform,
) {
  const items = [...(ring.list?.children ?? [])] as HTMLElement[]
  const count = items.length
  const rows = Math.ceil(count / columns)
  const atlas = document.createElement('canvas')
  atlas.width = cell.w * columns
  atlas.height = cell.h * rows
  const ctx = atlas.getContext('2d')
  if (!ctx) throw new Error('No 2D canvas')
  ctx.fillStyle = pastel.dusk
  ctx.fillRect(0, 0, atlas.width, atlas.height)
  const pictures = new THREE.CanvasTexture(atlas)
  pictures.colorSpace = THREE.SRGBColorSpace
  pictures.anisotropy = 4

  const geometry = new THREE.PlaneGeometry(1, 1)
  const which = new THREE.InstancedBufferAttribute(new Float32Array(count), 1)
  which.setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('which', which)
  const material = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    uniforms: {
      behind,
      misty,
      seen,
      resolution,
      pictures: { value: pictures },
      cells: { value: new THREE.Vector2(columns, rows) },
      /** height, and where the picture starts */
      size: { value: new THREE.Vector2(1, 0) },
      night: { value: new THREE.Color(pastel.night) },
      dusk: { value: new THREE.Color(pastel.dusk) },
      cloud: { value: new THREE.Color(pastel.cloud) },
    },
    vertexShader: /* glsl */ `
      attribute float which;
      uniform vec2 size;
      varying vec2 vAt;
      varying float vWhich, vFar;
      void main() {
        // from its top left corner, in widths
        vAt = vec2(uv.x, (1.0 - uv.y) * size.x);
        vWhich = which;
        vec4 world = instanceMatrix * vec4(position, 1.0);
        vFar = smoothstep(0.0, -1.0, world.z);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D behind, misty, pictures;
      uniform vec2 seen, resolution, cells, size;
      uniform vec3 night, dusk, cloud;
      varying vec2 vAt;
      varying float vWhich, vFar;
      void main() {
        vec2 centre = vec2(1.0, size.x) * 0.5;
        vec2 q = abs(vAt - centre) - centre + 0.0135;
        // how far in from its rounded edge
        float inside = 0.0135 - length(max(q, 0.0)) - min(max(q.x, q.y), 0.0);
        // a pixel across the nearest edge: a card seen from the side is far narrower than it is tall
        vec2 pixel = fwidth(vAt);
        float px = q.x > q.y ? pixel.x : pixel.y;
        vec2 at = gl_FragCoord.xy / resolution;
        // lit from the upper left, with a sheen across it
        float across = dot(vAt / vec2(1.0, size.x), vec2(0.5));
        vec3 glass = texture2D(behind, at * seen).rgb * 1.35;
        glass = mix(glass, cloud, 0.03 + 0.17 * smoothstep(0.38, 0.0, across) + 0.09 * smoothstep(0.72, 1.0, across));
        vec3 fog = mix(texture2D(misty, at).rgb, night, 0.87);
        vec3 colour = mix(glass, fog, smoothstep(-px, px, inside - 0.016));
        colour = mix(colour, cloud, mix(0.62, 0.26, smoothstep(0.3, 0.7, across)) * smoothstep(px * 2.2, px * 1.2, inside));

        float wide = 1.0 - ${(pad * 2).toFixed(3)};
        vec2 pic = (vAt - vec2(${pad.toFixed(3)}, size.y)) / vec2(wide, wide * 0.5625);
        vec2 soft = pixel / vec2(wide, wide * 0.5625);
        vec2 within = smoothstep(vec2(0.0), soft, pic) * smoothstep(vec2(0.0), soft, 1.0 - pic);
        // some GPUs interpolate a whole number to just under it
        float card = floor(vWhich + 0.5);
        vec2 place = vec2(mod(card, cells.x), floor(card / cells.x));
        vec2 uv = (place + clamp(pic, 0.003, 0.997)) / cells;
        vec3 picture = texture2D(pictures, vec2(uv.x, 1.0 - uv.y)).rgb;
        // from behind it only glows through the fog
        colour = mix(colour, picture, within.x * within.y * (gl_FrontFacing ? 1.0 : 0.3));

        gl_FragColor = vec4(mix(colour, dusk, vFar * 0.35), smoothstep(0.0, px, inside));
        if (gl_FragColor.a < 0.02) discard;
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new THREE.InstancedMesh(geometry, material, count)
  mesh.frustumCulled = false
  mesh.visible = false

  const small = window.matchMedia(compact)
  const area = ring.list?.previousElementSibling as HTMLElement | null
  let gone = false
  let w = 1
  let h = 1
  let width = 1
  let tall = 1
  /** half the ring's width */
  let radius = 1
  const centre = new THREE.Vector3(0, 0, middle)
  const tilt = new THREE.Euler()
  /** with the middle of each on screen and half its size, in px, and how much of its text shows */
  const order = items.map((_, i) => ({
    i,
    angle: 0,
    z: 0,
    x: 0,
    y: 0,
    across: 0,
    down: 0,
    shown: 0,
  }))
  const point = new THREE.Vector3()
  const turn = new THREE.Quaternion()
  const up = new THREE.Vector3(0, 1, 0)
  const scale = new THREE.Vector3()
  const world = new THREE.Matrix4()
  const flat = new THREE.Matrix4()
  const toCard = new THREE.Matrix4()
  const toScreen = new THREE.Matrix4()

  /** Copies the pictures of the page, once they have loaded. */
  async function load(renderer: THREE.WebGLRenderer) {
    await Promise.allSettled(
      items.map(async (item, i) => {
        const image = item.querySelector('img')
        if (!image) return
        image.loading = 'eager'
        await image.decode()
        ctx!.drawImage(
          image,
          (i % columns) * cell.w,
          Math.floor(i / columns) * cell.h,
          cell.w,
          cell.h,
        )
      }),
    )
    if (gone) return
    pictures.needsUpdate = true
    renderer.initTexture(pictures)
  }

  return {
    mesh,
    load,
    /** The ring's size for a camera at height `eye`, `away` metres from her, that sees `span` metres of height there; no card hangs below `floor`, in px. */
    layout(
      screenW: number,
      screenH: number,
      upright: boolean,
      floor: number,
      { span, eye, away }: { span: number; eye: number; away: number },
    ) {
      w = screenW
      h = screenH
      const perMetre = h / span
      const room = (span * w) / h / 2
      const shape = small.matches ? layouts.compact : layouts.roomy
      const least = small.matches ? 240 : 360
      tilt.x = deg(upright ? 16 : 12)
      const nearest = middle + Math.cos(tilt.x) * depth
      const furthest = middle - Math.cos(tilt.x) * depth
      // the front card is nearer, so larger
      const front = (perMetre * away) / (away - nearest)
      width = Math.max(upright ? 0.5 : 0.62, least / front)
      // wide enough that no card cuts into the next, even where the sides are off the screen
      radius = Math.max(1.25 * width, upright ? 0.74 : Math.min(1.05, room * 0.97 - width / 2))
      tall = width * shape.tall
      const rise = Math.sin(tilt.x) * depth
      const drop = rise + tall / 2
      // the front card's foot stays on the screen
      const lowest = eye - (floor - h / 2) / front + drop
      centre.y = Math.max(upright ? 0.52 : 0.8, lowest)
      material.uniforms.size.value.set(shape.tall, shape.head)

      const px = Math.round(width * front)
      for (const item of items) {
        item.style.width = `${px}px`
        item.style.height = `${Math.round(px * shape.tall)}px`
        item.style.fontSize = `${px / 26}px`
      }
      toCard.set(width / px, 0, 0, -width / 2, 0, -width / px, 0, tall / 2, 0, 0, 1, 0, 0, 0, 0, 1)
      ring.reach = radius * front

      if (!area) return
      // from the top of the furthest card to the foot of the nearest
      const y = (height: number, z: number) =>
        h / 2 + ((eye - height) * perMetre * away) / (away - z)
      const top = y(centre.y + rise + tall / 2, furthest)
      const across = Math.min(w, (radius * 2 + width) * perMetre)
      area.style.width = `${across}px`
      area.style.left = `${(w - across) / 2}px`
      area.style.top = `${top}px`
      area.style.height = `${y(centre.y - rise - tall / 2, nearest) - top}px`
    },
    /** `come`: how far they have come round from behind her. */
    pose(camera: THREE.PerspectiveCamera, come: number) {
      mesh.visible = come > 0
      for (const place of order) {
        const full = Math.PI * 2
        const goal =
          euclideanModulo(ring.angle + (place.i / count) * full + Math.PI, full) - Math.PI
        // from the back round the nearer side of her, not through her
        place.angle = lerp(goal < 0 ? -Math.PI : Math.PI, goal, come)
        place.z = Math.cos(place.angle)
      }
      order.sort((a, b) => a.z - b.z)
      camera.updateMatrixWorld()
      toScreen
        .set(w / 2, 0, 0, w / 2, 0, -h / 2, 0, h / 2, 0, 0, 1, 0, 0, 0, 0, 1)
        .multiply(camera.projectionMatrix)
        .multiply(camera.matrixWorldInverse)
      for (const [at, place] of order.entries()) {
        const { i, angle } = place
        point
          .set(Math.sin(angle) * radius, 0, Math.cos(angle) * depth)
          .applyEuler(tilt)
          .add(centre)
        // it lies along the ring, facing outward
        const yaw = Math.atan2(depth * Math.sin(angle), radius * Math.cos(angle))
        turn.setFromAxisAngle(up, yaw)
        /** 1 when it faces the camera, 0 edge-on, less from behind */
        const facing = Math.cos(
          yaw - Math.atan2(camera.position.x - point.x, camera.position.z - point.z),
        )
        world.compose(point, turn, scale.setScalar(come))
        mesh.setMatrixAt(at, flat.copy(world).scale(scale.set(width, tall, 1)))
        which.setX(at, i)

        const { style } = items[i]
        world.premultiply(toScreen)
        const e = world.elements
        const w0 = e[15]
        place.x = e[12] / w0
        place.y = e[13] / w0
        place.across = Math.abs(((e[0] - place.x * e[3]) / w0) * width) / 2
        place.down = Math.abs(((e[5] - place.y * e[7]) / w0) * tall) / 2
        style.transform = `matrix3d(${world.multiply(toCard).elements.join(',')})`
        // the text would show through her
        const beside = Math.abs(point.x) - (width / 2) * Math.abs(Math.cos(yaw)) - half
        place.shown =
          clamp(Math.max(point.z - 0.2, beside) * 8, 0, 1) *
          smoothstep(facing, 0.3, 0.5) *
          smoothstep(come, 0.75, 1)
        style.zIndex = `${at + 1}`
      }
      for (const [at, card] of order.entries()) {
        const { style } = items[card.i]
        // and through a nearer card, once that covers more than the edge round it
        const edge = card.across * 2 * pad
        let { shown } = card
        for (let j = at + 1; j < count; j++) {
          const near = order[j]
          const apart = Math.max(
            Math.abs(card.x - near.x) - card.across - near.across,
            Math.abs(card.y - near.y) - card.down - near.down,
          )
          shown *= clamp(1 + (apart + edge) / edge, 0, 1)
        }
        style.opacity = `${shown}`
        style.pointerEvents = shown > 0.5 ? 'auto' : 'none'
      }
      mesh.instanceMatrix.needsUpdate = true
      which.needsUpdate = true
      if (area) area.style.pointerEvents = come === 1 ? 'auto' : 'none'
    },
    dispose() {
      gone = true
      ring.reach = 0
      for (const { style } of items)
        for (const name of [
          'width',
          'height',
          'font-size',
          'transform',
          'opacity',
          'pointer-events',
          'z-index',
        ])
          style.removeProperty(name)
      area?.removeAttribute('style')
      pictures.dispose()
      mesh.dispose()
    },
  }
}
