import { VRMLoaderPlugin, VRMUtils, type VRM, type VRMHumanBoneName } from '@pixiv/three-vrm'
import { animate } from 'motion/react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

import { pastel } from './pastel'
import shino from './shino.glb?url'

export type Rain = {
  /** minimal motion: one still frame, looking at the visitor */
  setCalm: (calm: boolean) => void
  dispose: () => void
}

const deg = THREE.MathUtils.degToRad
const lerp = THREE.MathUtils.lerp
/** matches the `tall` variant in `src/styles.css` */
const tallAspect = 0.9
/** the most pixels drawn: a 2x laptop's five million halved the frame rate */
const maxPixels = 2.4e6
/** how far behind her the mark stands */
const markZ = -1.2

const colourspace = '#include <colorspace_fragment>'

/** A soft vertical fade under a still paper grain: dark specks, heavy at the top and thinning out by the middle. */
function createSky() {
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        night: { value: new THREE.Color(pastel.night) },
        dusk: { value: new THREE.Color(pastel.dusk) },
        ratio: { value: 1 },
      },
      vertexShader: /* glsl */ `
        varying float vY;
        void main() {
          vY = uv.y;
          gl_Position = vec4(position.xy, 1.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 night, dusk;
        uniform float ratio;
        varying float vY;
        // no visible repeat, unlike the plastic's hash, which tiles every 50 px
        float hash(vec2 p) {
          vec3 q = fract(p.xyx * 0.1031);
          q += dot(q, q.yzx + 33.33);
          return fract((q.x + q.y) * q.z);
        }
        void main() {
          vec4 sky = sRGBTransferOETF(vec4(mix(dusk, night, smoothstep(0.0, 1.0, vY)), 1.0));
          // one CSS px a grain, whatever the screen's density; squaring skews it to dark specks
          float speck = hash(floor(gl_FragCoord.xy / ratio));
          float grain = (0.333 - speck * speck) / 0.298;
          // its deviation in 8-bit levels, so it is added to the encoded colour
          float strength = mix(8.6, 2.6, smoothstep(0.0, 0.6, 1.0 - vY));
          sky.rgb += grain * strength / 255.0;
          gl_FragColor = sRGBTransferEOTF(clamp(sky, 0.0, 1.0));
        }`,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = -10
  return sky
}

/** The rendered scene and its depth, back on screen, for the plastic and the rain to go over. */
function createScreen(target: THREE.WebGLRenderTarget) {
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthFunc: THREE.AlwaysDepth,
      uniforms: { colour: { value: target.texture }, depth: { value: target.depthTexture } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D colour, depth;
        varying vec2 vUv;
        void main() {
          gl_FragColor = texture2D(colour, vUv);
          gl_FragDepth = texture2D(depth, vUv).r;
          ${colourspace}
        }`,
    }),
  )
  screen.frustumCulled = false
  screen.renderOrder = -10
  return screen
}

/* The umbrella, in metres, apex up: eight clear panels between white ribs. */
const ribs = 8
const radius = 0.5
const rise = 0.25
/** from the canopy's rim plane down to the hand */
const grip = 0.43
const height = (r: number) => rise * (1 - r ** 2.1)

function canopyGeometry() {
  const around = ribs * 8
  const down = 20
  const position: number[] = []
  const uv: number[] = []
  const index: number[] = []
  for (let i = 0; i <= down; i++) {
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * Math.PI * 2
      const r = i / down
      // 1 on a rib, 0 halfway between two: the hem scallops in and the plastic sags there
      const rib = Math.cos(a * ribs) * 0.5 + 0.5
      const reach = radius * r * (1 - 0.1 * (1 - rib) * r ** 3)
      position.push(
        Math.cos(a) * reach,
        height(r) - (1 - rib) * 0.048 * r * (1 - r),
        Math.sin(a) * reach,
      )
      uv.push((j / around) * ribs, r)
    }
  }
  for (let i = 0; i < down; i++) {
    for (let j = 0; j < around; j++) {
      const p = i * (around + 1) + j
      const q = p + around + 1
      index.push(p, p + 1, q, p + 1, q + 1, q)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

/** The point at angle `a` and `r` of the way down a rib, `drop` beneath the plastic. */
const onRib = (a: number, r: number, drop: number) =>
  new THREE.Vector3(Math.cos(a) * radius * r, height(r) - drop, Math.sin(a) * radius * r)

function frameGeometry() {
  const parts: THREE.BufferGeometry[] = []
  for (let i = 0; i < ribs; i++) {
    const a = (i / ribs) * Math.PI * 2
    const rib = Array.from({ length: 9 }, (_, k) => onRib(a, k / 8, 0.004))
    parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rib), 16, 0.0028, 5))
    const tip = onRib(a, 1, 0.004)
    parts.push(new THREE.SphereGeometry(0.008, 8, 6).translate(tip.x, tip.y, tip.z))
    const strut = new THREE.LineCurve3(new THREE.Vector3(0, 0.04, 0), onRib(a, 0.5, 0.006))
    parts.push(new THREE.TubeGeometry(strut, 1, 0.0022, 4))
  }
  // the shaft, from the ferrule down into the handle
  const top = rise + 0.03
  const shaft = new THREE.CylinderGeometry(0.006, 0.006, top + grip, 8)
  parts.push(shaft.translate(0, (top - grip) / 2, 0))
  parts.push(new THREE.CylinderGeometry(0.004, 0.011, 0.05, 8).translate(0, rise + 0.03, 0))
  const merged = mergeGeometries(parts)
  for (const part of parts) part.dispose()
  return merged
}

/** The pink handle: her fist closes on its straight part, and the hook hangs below. */
function handleGeometry() {
  const y = -grip - 0.075
  const hook = [
    [0, -grip + 0.06],
    [0, y],
    [0.008, y - 0.03],
    [0.035, y - 0.048],
    [0.062, y - 0.03],
    [0.066, y],
  ].map(([x, h]) => new THREE.Vector3(x, h, 0))
  const thick = 0.0115
  const parts: THREE.BufferGeometry[] = [
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hook), 40, thick, 16),
  ]
  // rounded ends: the tube is open
  for (const end of [hook[0], hook[hook.length - 1]]) {
    parts.push(new THREE.SphereGeometry(thick, 16, 12).translate(end.x, end.y, end.z))
  }
  const merged = mergeGeometries(parts)
  for (const part of parts) part.dispose()
  return merged
}

/** Clear wet plastic: `behind` (the scene without the canopy) seen through beads and rivulets. */
function plasticMaterial(behind: THREE.Texture) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    forceSinglePass: true,
    depthWrite: false,
    uniforms: {
      behind: { value: behind },
      resolution: { value: new THREE.Vector2() },
      time: { value: 0 },
      cloud: { value: new THREE.Color(pastel.cloud) },
      pink: { value: new THREE.Color(pastel.pink) },
      mint: { value: new THREE.Color(pastel.mint) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalV, vView, vLocal;
      void main() {
        vUv = uv;
        vLocal = position;
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalMatrix * normal;
        vView = -view.xyz;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D behind;
      uniform vec2 resolution;
      uniform float time;
      uniform vec3 cloud, pink, mint;
      varying vec2 vUv;
      varying vec3 vNormalV, vView, vLocal;

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      // a still bead near p: xy across its lens, z its coverage
      vec3 bead(vec2 p, float density, float keep) {
        vec2 g = p * density, cell = floor(g);
        vec3 found = vec3(0.0);
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 c = cell + vec2(x, y);
          if (hash(c + 3.1) > keep) continue;
          vec2 d = g - c - 0.15 - 0.7 * vec2(hash(c), hash(c + 17.3));
          float size = 0.13 + 0.24 * hash(c + 9.7) * hash(c + 4.4);
          float l = length(d) / size;
          if (l < 1.0) found = vec3(d / size, smoothstep(1.0, 0.75, l));
        }
        return found;
      }

      // rivulets running from the apex to the hem: x across, y coverage
      vec2 rivulet(float around, float r) {
        float lane = floor(around * 26.0);
        float s = hash(vec2(lane, 2.0));
        if (s > 0.42) return vec2(0.0);
        float x = fract(around * 26.0) - 0.5 + 0.16 * sin(r * 38.0 + lane);
        float head = fract(time * (0.05 + 0.09 * s) + s * 7.0);
        float width = 0.12 + 0.1 * s;
        float trail = smoothstep(head - 0.34, head, r) * step(r, head);
        return vec2(x / width, smoothstep(width, width * 0.4, abs(x)) * trail);
      }

      float glint(vec3 b) {
        return smoothstep(0.45, 0.95, dot(normalize(vec3(b.xy, 0.6)), vec3(-0.505, 0.656, 0.606))) * b.z;
      }

      void main() {
        vec3 n = normalize(vNormalV), v = normalize(vView);
        if (!gl_FrontFacing) n = -n;
        float fresnel = pow(1.0 - abs(dot(n, v)), 2.6);
        vec3 big = bead(vLocal.xz, 34.0, 0.62), small = bead(vLocal.xz + 4.7, 78.0, 0.5);
        vec2 run = rivulet(vUv.x / ${ribs}.0, vUv.y);

        vec2 bend = big.xy * big.z * 0.018 + small.xy * small.z * 0.007 + n.xy * 0.006;
        bend.x += run.x * run.y * 0.012;
        vec3 c = texture2D(behind, gl_FragCoord.xy / resolution - bend).rgb;

        vec3 film = mix(pink, mint, 0.5 + 0.5 * sin(fresnel * 9.0 + vUv.x * 0.8));
        c = mix(mix(c, cloud, 0.07), film, fresnel * 0.55);
        float sheen = pow(max(0.0, dot(reflect(-v, n), vec3(-0.447, 0.745, 0.496))), 18.0);
        float seam = smoothstep(0.035, 0.0, min(fract(vUv.x), 1.0 - fract(vUv.x)) * vUv.y);
        c += cloud * (glint(big) * 0.6 + glint(small) * 0.4 + sheen * 0.3 + seam * 0.12);
        c = mix(c, cloud, smoothstep(0.972, 0.985, vUv.y) * 0.6);
        gl_FragColor = vec4(c, 1.0);
        ${colourspace}
      }`,
  })
}

/** Pastel streaks, placed and dropped in the vertex shader; none fall under the canopy. */
function createRain(count: number) {
  const quad = new THREE.PlaneGeometry(1, 1)
  const geometry = new THREE.InstancedBufferGeometry()
  geometry.index = quad.index
  geometry.setAttribute('position', quad.attributes.position)
  geometry.setAttribute(
    'seed',
    new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, Math.random), 4),
  )
  geometry.instanceCount = count
  const { pink, lilac, mint, butter, sky } = pastel
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      time: { value: 0 },
      colours: { value: [pink, lilac, mint, butter, sky].map((c) => new THREE.Color(c)) },
      canopy: { value: new THREE.Vector3() },
      canopyUp: { value: new THREE.Vector3() },
    },
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      uniform float time;
      uniform vec3 colours[5], canopy, canopyUp;
      varying vec2 vAt;
      varying vec4 vColour;
      void main() {
        float speed = mix(3.4, 5.2, seed.w);
        float y = mix(3.6, -0.4, fract(seed.y + time * speed / 4.0));
        vec3 drop = vec3(mix(-3.2, 3.2, seed.x) + (y - 1.6) * 0.07, y, mix(-2.6, 1.6, seed.z));
        vec3 along = normalize(vec3(0.07, 1.0, 0.0)) * position.y * mix(0.1, 0.24, seed.w);
        vec4 view = viewMatrix * vec4(drop + along, 1.0);
        view.x += position.x * mix(0.0035, 0.006, seed.w);
        gl_Position = projectionMatrix * view;
        vAt = position.xy;

        vec3 from = drop - canopy;
        float over = dot(from, canopyUp);
        float dry = step(over, 0.04) * step(length(from - canopyUp * over), ${radius + 0.08});
        vColour.rgb = colours[int(floor(fract(seed.x * 37.7 + seed.y * 11.3) * 5.0))];
        vColour.a = (1.0 - dry) * mix(0.75, 0.3, smoothstep(2.0, 6.5, -view.z));
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vAt;
      varying vec4 vColour;
      void main() {
        float a = smoothstep(0.5, 0.1, abs(vAt.x)) * smoothstep(-0.5, -0.3, vAt.y) * smoothstep(0.5, -0.2, vAt.y);
        gl_FragColor = vec4(vColour.rgb, vColour.a * a);
        ${colourspace}
      }`,
  })
  const rain = new THREE.Mesh(geometry, material)
  rain.frustumCulled = false
  rain.renderOrder = 1
  return rain
}

/** The mark drawn exactly as `el` renders it, so the canvas can take over from the HTML unseen. */
function drawMark(el: HTMLElement, pad: number, ratio: number) {
  const box = el.getBoundingClientRect()
  const style = getComputedStyle(el)
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil((box.width + pad * 2) * ratio)
  canvas.height = Math.ceil((box.height + pad * 2) * ratio)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('No 2D canvas')
  ctx.scale(ratio, ratio)
  ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  ctx.fillStyle = pastel.pink
  const text = el.textContent
  const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = ctx.measureText(text)
  const baseline = pad + (box.height - ascent - descent) / 2 + ascent
  // letter by letter: Safari's canvas has no dependable letterSpacing (kerning is off in the HTML)
  let x = pad
  for (const letter of text) {
    ctx.fillText(letter, x, baseline)
    x += ctx.measureText(letter).width + Number.parseFloat(style.letterSpacing)
  }
  return canvas
}

/** Loads everything; nothing moves until the first `setCalm`. Null if `left` aborts it on the way. */
export async function createRainScene(
  canvas: HTMLCanvasElement,
  mark: HTMLElement,
  left: AbortSignal,
): Promise<Rain | null> {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })

  const loader = new GLTFLoader()
  loader.register((parser) => new VRMLoaderPlugin(parser))
  const markStyle = getComputedStyle(mark)
  const [gltf] = await Promise.all([
    loader.loadAsync(shino),
    document.fonts.load(`${markStyle.fontWeight} 100px ${markStyle.fontFamily}`, 'Re:'),
  ])
  if (left.aborted) {
    VRMUtils.deepDispose(gltf.scene)
    renderer.dispose()
    return null
  }
  const vrm: VRM = gltf.userData.vrm
  VRMUtils.combineSkeletons(vrm.scene)
  VRMUtils.rotateVRM0(vrm)
  vrm.scene.traverse((o) => {
    o.frustumCulled = false
  })

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 20)
  const key = new THREE.DirectionalLight('#fff1f6', 2)
  key.position.set(-1.5, 2.2, 2.5)
  const sky = createSky()
  scene.add(new THREE.AmbientLight('#aebbe8', 1.5), key, sky)

  const markTexture = new THREE.CanvasTexture(document.createElement('canvas'))
  markTexture.colorSpace = THREE.SRGBColorSpace
  markTexture.generateMipmaps = false
  markTexture.minFilter = THREE.LinearFilter
  const markPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: markTexture, transparent: true, depthWrite: false }),
  )
  markPlane.renderOrder = -5
  scene.add(markPlane)

  const girl = new THREE.Group()
  girl.add(vrm.scene)
  const gaze = new THREE.Object3D()
  if (vrm.lookAt) vrm.lookAt.target = gaze
  // the hollow of her fist lies between the middle finger's knuckle and its tip
  const fist = (['Proximal', 'Distal'] as const).flatMap(
    (joint) => vrm.humanoid.getRawBoneNode(`rightMiddle${joint}`) ?? [],
  )
  scene.add(girl, gaze)

  // drawn over the scene once it is rendered, since the plastic refracts it
  const wet = new THREE.Scene()
  const behind = new THREE.WebGLRenderTarget(1, 1, {
    samples: 4,
    // eight sRGB bits a channel: half floats took twice the memory and time
    colorSpace: THREE.SRGBColorSpace,
    depthTexture: new THREE.DepthTexture(1, 1),
  })
  const plastic = plasticMaterial(behind.texture)
  const canopy = new THREE.Mesh(canopyGeometry(), plastic)
  const rain = createRain(1100)
  wet.add(createScreen(behind), canopy, rain)

  // it turns about her fist
  const umbrella = new THREE.Group()
  const frame = new THREE.Mesh(frameGeometry(), new THREE.MeshToonMaterial({ color: '#f4f3ff' }))
  const handle = new THREE.Mesh(
    handleGeometry(),
    new THREE.MeshToonMaterial({ color: pastel.pink }),
  )
  frame.position.y = handle.position.y = grip
  // the hook points forward, clear of her vest
  handle.rotation.y = deg(-50)
  umbrella.add(frame, handle)
  scene.add(umbrella)

  const pose = (name: VRMHumanBoneName, x: number, y: number, z: number) =>
    vrm.humanoid.getNormalizedBoneNode(name)?.rotation.set(deg(x), deg(y), deg(z))
  for (const f of ['Index', 'Middle', 'Ring', 'Little'] as const) {
    pose(`right${f}Proximal`, 0, 0, -62)
    pose(`right${f}Intermediate`, 0, 0, -78)
    pose(`right${f}Distal`, 0, 0, -40)
  }
  pose('rightThumbProximal', 0, -20, 0)
  pose('leftUpperArm', 0, 0, 74)
  pose('leftLowerArm', 0, 8, 0)

  /** 0: her back to us, under the canopy; 1: the umbrella lifted, looking over her shoulder */
  let turn = 0
  let time = 0
  let blinkAt = 3
  const pointer = new THREE.Vector2()
  const follow = new THREE.Vector2()
  const joint = new THREE.Vector3()

  function advance(dt: number) {
    time += dt
    follow.lerp(pointer, 1 - Math.exp(-dt * 5))
    const to = (away: number, looking: number) => lerp(away, looking, turn)
    const breath = Math.sin(time * 1.5)
    girl.rotation.y = deg(to(198, 220))
    pose('spine', 0, to(0, 10), 0)
    pose('chest', breath * 0.6, to(0, 14), 0)
    pose('neck', to(-4, 0), to(0, 34), 0)
    pose('head', to(-6, -3) + follow.y * 4 * turn, to(0, 38) + follow.x * 7 * turn, to(0, -7))
    pose('rightUpperArm', to(14, 20) + breath * 0.4, 10, -66)
    pose('rightLowerArm', 0, to(112, 116), 0)
    // keeps the fist's axis along the shaft
    pose('rightHand', to(0, 15), to(0, -30), 10)
    umbrella.rotation.set(
      deg(to(42, 14) + breath * 0.8),
      0,
      deg(to(4, -8) + Math.sin(time * 0.9) * 1.2),
    )
    gaze.position.set(
      camera.position.x + follow.x * 1.2,
      camera.position.y + follow.y * 0.7,
      camera.position.z,
    )
    if (time > blinkAt + 0.16) blinkAt = time + 2.5 + Math.random() * 3.5
    const lids = Math.max(0, 1 - Math.abs(time - blinkAt - 0.08) / 0.08)
    vrm.expressionManager?.setValue('blink', lids)
    vrm.expressionManager?.setValue('relaxed', turn * 0.5 * (1 - lids))
    vrm.update(dt)

    scene.updateMatrixWorld()
    umbrella.position.set(0, 0, 0)
    for (const bone of fist) {
      umbrella.position.addScaledVector(bone.getWorldPosition(joint), 1 / fist.length)
    }
    umbrella.updateMatrixWorld()
    plastic.uniforms.time.value = time
    rain.material.uniforms.time.value = time
    const up = rain.material.uniforms.canopyUp.value
      .set(0, 1, 0)
      .applyQuaternion(umbrella.quaternion)
    canopy.quaternion.copy(umbrella.quaternion)
    canopy.position.copy(umbrella.position).addScaledVector(up, grip)
    rain.material.uniforms.canopy.value.copy(canopy.position)
  }

  function render() {
    renderer.setRenderTarget(behind)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.render(wet, camera)
  }

  function layout() {
    const { clientWidth: w, clientHeight: h } = canvas
    const tall = w / h < tallAspect
    const ratio = Math.min(window.devicePixelRatio, 2, Math.sqrt(maxPixels / (w * h)))
    sky.material.uniforms.ratio.value = Math.max(1, ratio)
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h, false)
    renderer.getDrawingBufferSize(plastic.uniforms.resolution.value)
    behind.setSize(canvas.width, canvas.height)
    camera.aspect = w / h
    camera.position.set(0, tall ? 1.3 : 1.42, tall ? 3.1 : 2.75)
    // she stands right of the middle, or low on a tall screen, clear of the mark
    const shift = { x: tall ? 0 : -w * 0.2, y: tall ? -h * 0.25 : 0 }
    camera.setViewOffset(w, h, shift.x, shift.y, w, h)

    const view = canvas.getBoundingClientRect()
    const box = mark.getBoundingClientRect()
    const pad = box.height * 0.12
    // a new size needs a new GPU texture
    markTexture.dispose()
    markTexture.image = drawMark(mark, pad, ratio)
    markTexture.needsUpdate = true
    const unit = (2 * (camera.position.z - markZ) * Math.tan(deg(camera.fov / 2))) / h
    markPlane.scale.set((box.width + pad * 2) * unit, (box.height + pad * 2) * unit, 1)
    markPlane.position.set(
      (box.left - view.left + box.width / 2 + shift.x - w / 2) * unit,
      camera.position.y - (box.top - view.top + box.height / 2 + shift.y - h / 2) * unit,
      markZ,
    )
  }

  let still = false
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
  function tick(now: number) {
    raf = requestAnimationFrame(tick)
    // a background tab comes back with one long frame; the hair's springs can't take it
    advance(Math.min((now - last) / 1000, 0.05))
    last = now
    render()
  }
  function stop() {
    cancelAnimationFrame(raf)
    window.clearTimeout(timer)
    move?.stop()
    window.removeEventListener('pointermove', onPointer)
    window.removeEventListener('pointerdown', onPointer)
  }

  layout()
  // compiled up front, off the main thread: her shaders froze the first frame for seconds
  renderer.setRenderTarget(behind)
  const compiled = renderer.compileAsync(scene, camera)
  renderer.setRenderTarget(null)
  await Promise.all([compiled, renderer.compileAsync(wet, camera)])
  // the first frame uploads every texture: spend that before the canvas fades in
  advance(0)
  render()

  const observer = new ResizeObserver(() => {
    layout()
    if (still) advance(0)
    render()
  })

  return {
    setCalm(calm) {
      stop()
      still = calm
      if (calm) {
        turn = 1
        looking = greeted = true
        pointer.set(0, 0)
        follow.set(0, 0)
        blinkAt = Number.POSITIVE_INFINITY
        // let the hair settle into the pose
        for (let i = 0; i < 120; i++) advance(1 / 60)
        render()
      } else {
        blinkAt = time + 3
        window.addEventListener('pointermove', onPointer, { passive: true })
        window.addEventListener('pointerdown', onPointer, { passive: true })
        if (greeted) notice()
        else {
          timer = window.setTimeout(() => {
            greeted = true
            notice()
          }, 2400)
        }
        last = performance.now()
        raf = requestAnimationFrame(tick)
      }
      observer.observe(canvas)
    },
    dispose() {
      stop()
      observer.disconnect()
      VRMUtils.deepDispose(scene)
      VRMUtils.deepDispose(wet)
      behind.dispose()
      renderer.dispose()
    },
  }
}
