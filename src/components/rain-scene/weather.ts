import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

import { lights } from './lights'
import { pastel } from './pastel'

/*
 * The sky, the rain, the umbrella and the mark, without the girl: for the opening (`scene.ts`) and for the
 * not-found and error pages (`halt-scene/scene.ts`), which must not load her.
 */

export type RainScene = {
  revealTitle: () => void
  dispose: () => void
}

export const deg = THREE.MathUtils.degToRad
/** matches the `tall` variant in `src/styles.css` */
export const tallAspect = 0.9
/** the most pixels drawn: a 2x laptop's five million halved the frame rate */
const maxPixels = 2.4e6
/** pixels per CSS px from which edges need less smoothing: a phone's */
export const dense = 1.9
/** how far behind her the mark stands */
export const markZ = -1.2
/** the camera's range, in metres */
export const near = 0.1
export const far = 20
export const handleRadius = 0.0117

/** How many pixels to draw for a CSS px of `canvas`. */
export function densityOf({ clientWidth, clientHeight }: HTMLCanvasElement) {
  return Math.min(window.devicePixelRatio, 2, Math.sqrt(maxPixels / (clientWidth * clientHeight)))
}

const colourspace = '#include <colorspace_fragment>'

/** Smooth random patches in 0 to 1, `p` in patches. */
const patches = /* glsl */ `
  float corner(vec2 p) {
    vec3 q = fract(p.xyx * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float patches(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(corner(i), corner(i + vec2(1.0, 0.0)), f.x),
      mix(corner(i + vec2(0.0, 1.0)), corner(i + 1.0), f.x),
      f.y
    );
  }`

/** The shadow she and the umbrella cast, light from the upper left: how dark it is at this pixel. */
const castShadow = /* glsl */ `
  uniform sampler2D shade;
  uniform vec2 resolution;
  float castShadow(float drop) {
    vec2 from = gl_FragCoord.xy / resolution + vec2(-0.3 * resolution.y / resolution.x, 1.0) * drop;
    // red is her and the frame, green the clear plastic
    vec2 s = texture2D(shade, from).rg;
    return min(1.0, s.r + s.g * 0.3);
  }`

/** A fragment shader over a whole target, with `vUv`. */
function createPass<U extends Record<string, THREE.IUniform>>(uniforms: U, fragmentShader: string) {
  const material = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }`,
    fragmentShader,
  })
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
  quad.frustumCulled = false
  const camera = new THREE.Camera()
  return {
    uniforms,
    render(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget) {
      renderer.setRenderTarget(target)
      renderer.render(quad, camera)
    },
    dispose() {
      quad.geometry.dispose()
      material.dispose()
    },
  }
}

/** Her outline and the umbrella's, small and blurred, for `castShadow`. */
export function createShade() {
  const options = { depthBuffer: false }
  const targets = [
    new THREE.WebGLRenderTarget(1, 1, options),
    new THREE.WebGLRenderTarget(1, 1, options),
  ] as const
  const body = new THREE.MeshBasicMaterial({ color: '#f00', side: THREE.DoubleSide })
  const clear = new THREE.MeshBasicMaterial({
    color: '#0f0',
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthTest: false,
  })
  const blur = createPass(
    { map: { value: targets[0].texture }, along: { value: new THREE.Vector2() } },
    /* glsl */ `
      uniform sampler2D map;
      uniform vec2 along;
      varying vec2 vUv;
      void main() {
        vec4 sum = vec4(0.0);
        float total = 0.0;
        for (int i = -9; i <= 9; i++) {
          float weight = exp(-float(i * i) / 32.0);
          sum += texture2D(map, vUv + along * float(i)) * weight;
          total += weight;
        }
        gl_FragColor = sum / total;
      }`,
  )
  const size = new THREE.Vector2()

  return {
    texture: targets[0].texture,
    setSize(w: number, h: number) {
      const scale = 256 / Math.max(w, h)
      size.set(Math.round(w * scale), Math.round(h * scale))
      for (const target of targets) target.setSize(size.x, size.y)
    },
    /** `backdrop` is left out: it takes the shadow, it doesn't cast one. */
    render(
      renderer: THREE.WebGLRenderer,
      camera: THREE.Camera,
      scene: THREE.Scene,
      backdrop: THREE.Object3D,
      canopy: THREE.Mesh<THREE.BufferGeometry, THREE.Material> | null,
    ) {
      renderer.setRenderTarget(targets[0])
      backdrop.visible = false
      scene.overrideMaterial = body
      renderer.render(scene, camera)
      scene.overrideMaterial = null
      backdrop.visible = true

      if (canopy) {
        const { material } = canopy
        canopy.material = clear
        renderer.autoClear = false
        renderer.render(canopy, camera)
        renderer.autoClear = true
        canopy.material = material
      }

      for (const [from, to, x, y] of [
        [targets[0], targets[1], 1 / size.x, 0],
        [targets[1], targets[0], 0, 1 / size.y],
      ] as const) {
        blur.uniforms.map.value = from.texture
        blur.uniforms.along.value.set(x, y)
        blur.render(renderer, to)
      }
    },
    dispose() {
      for (const o of [...targets, body, clear, blur]) o.dispose()
    },
  }
}

/** The mark's letters at three depths of focus (red sharp, green, blue) and their shadow (alpha), blurred once per layout. */
export function createLetters() {
  const target = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false })
  const pass = createPass(
    { map: { value: null as THREE.Texture | null }, size: { value: new THREE.Vector2() } },
    /* glsl */ `
      uniform sampler2D map;
      uniform vec2 size;
      varying vec2 vUv;
      // the letters' coverage, out of focus by r texels
      float letters(float r) {
        float sum = 0.0;
        for (int i = 0; i < 40; i++) {
          float a = float(i) * 2.39996;
          vec2 o = vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / 40.0) * r;
          sum += textureLod(map, vUv + o / size, log2(max(1.0, r * 0.3))).a;
        }
        return sum / 40.0;
      }
      void main() {
        gl_FragColor = vec4(texture2D(map, vUv).a, letters(size.y * 0.009), letters(size.y * 0.021), letters(size.y * 0.035));
      }`,
  )
  return {
    texture: target.texture,
    draw(renderer: THREE.WebGLRenderer, image: HTMLCanvasElement) {
      const map = new THREE.CanvasTexture(image)
      target.setSize(image.width, image.height)
      pass.uniforms.size.value.set(image.width, image.height)
      pass.uniforms.map.value = map
      pass.render(renderer, target)
      renderer.setRenderTarget(null)
      map.dispose()
    },
    dispose() {
      target.dispose()
      pass.dispose()
    },
  }
}

type Shared = {
  shade: THREE.IUniform
  resolution: THREE.IUniform
  time: THREE.IUniform
  /** `createLights`, and how far they are up */
  lights: THREE.IUniform
  lit: THREE.IUniform
}

/** Adds the soft lights at this pixel to a linear colour. */
const farLight = /* glsl */ `
  uniform sampler2D lights;
  uniform float lit;
  vec3 farLight() {
    return lit > 0.0 ? texture2D(lights, gl_FragCoord.xy / resolution).rgb * lit : vec3(0.0);
  }`

/** A soft vertical fade with drifting shadows, under a still paper grain: dark specks, heavy at the top and thinning out by the middle. */
export function createSky(shared: Shared) {
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        night: { value: new THREE.Color(pastel.night) },
        dusk: { value: new THREE.Color(pastel.dusk) },
        ratio: { value: 1 },
        ...shared,
      },
      vertexShader: /* glsl */ `
        varying float vY;
        void main() {
          vY = uv.y;
          gl_Position = vec4(position.xy, 1.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 night, dusk;
        uniform float ratio, time;
        varying float vY;
        ${patches}
        ${castShadow}
        ${farLight}
        void main() {
          vec4 sky = sRGBTransferOETF(vec4(mix(dusk, night, smoothstep(0.0, 1.0, vY)), 1.0));
          vec2 at = gl_FragCoord.xy / resolution.y;
          float cloud = patches(at * 1.7 + vec2(time * 0.02, 3.0));
          cloud = mix(cloud, patches(at * 3.9 - vec2(time * 0.03, 0.0)), 0.35);
          sky.rgb *= 1.05 - 0.27 * smoothstep(0.25, 0.8, cloud);
          sky.rgb *= 1.0 - vec3(0.62, 0.58, 0.46) * castShadow(0.055);
          // one CSS px a grain, whatever the screen's density; squaring skews it to dark specks
          float speck = corner(floor(gl_FragCoord.xy / ratio));
          float grain = (0.333 - speck * speck) / 0.298;
          // its deviation in 8-bit levels, so it is added to the encoded colour
          float strength = mix(8.6, 2.6, smoothstep(0.0, 0.6, 1.0 - vY));
          sky.rgb += grain * strength / 255.0;
          gl_FragColor = sRGBTransferEOTF(clamp(sky, 0.0, 1.0));
          gl_FragColor.rgb += farLight();
        }`,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = -10
  return sky
}

/** The rendered scene and its depth, back on screen, for the plastic and the rain to go over; it also draws her outline. */
export function createScreen(
  target: THREE.WebGLRenderTarget,
  seen: THREE.IUniform,
  line: THREE.IUniform,
) {
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthFunc: THREE.AlwaysDepth,
      uniforms: {
        colour: { value: target.texture },
        depth: { value: target.depthTexture },
        seen,
        line,
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D colour, depth;
        uniform vec2 seen;
        // how far out from an edge its line reaches, in pixels
        uniform float line;
        varying vec2 vUv;
        float metres(float d) {
          return ${(near * far).toFixed(1)} / (${far.toFixed(1)} - d * ${(far - near).toFixed(1)});
        }
        void main() {
          vec2 at = vUv * seen;
          float own = texture2D(depth, at).r;
          gl_FragColor = texture2D(colour, at);
          vec2 reach = line / vec2(textureSize(depth, 0));
          float here = metres(own), nearer = 0.0;
          for (int i = 0; i < 8; i++) {
            float a = float(i) * 0.7854;
            vec2 to = clamp(at + vec2(cos(a), sin(a)) * reach, vec2(0.0), seen * 0.9995);
            nearer += smoothstep(0.03, 0.08, here - metres(texture2D(depth, to).r));
          }
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.005), smoothstep(0.0, 0.3, nearer / 8.0));
          gl_FragDepth = own;
          ${colourspace}
        }`,
    }),
  )
  screen.frustumCulled = false
  screen.renderOrder = -10
  return screen
}

/** The mark, or a section's word, floating off the sky: it casts a soft shadow, takes hers, and patches of it drift out of focus. */
export function createMark(letters: THREE.Texture, shared: Shared) {
  const mark = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        letters: { value: letters },
        weather: { value: -1 },
        /** 1: faded into the sky */
        gone: { value: 0 },
        /** 1: all of it out of focus */
        haze: { value: 0 },
        /** width over height */
        aspect: { value: 1 },
        pink: { value: new THREE.Color(pastel.pink) },
        night: { value: new THREE.Color(pastel.night) },
        ...shared,
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D letters;
        uniform vec3 pink, night;
        uniform float aspect, time, weather, gone, haze;
        varying vec2 vUv;
        ${patches}
        ${castShadow}
        ${farLight}

        void main() {
          if (weather < 0.0) discard;
          vec2 at = vUv * vec2(aspect, 1.0);
          float focus = patches(at * 2.6 + vec2(time * 0.09, 7.0 - time * 0.05));
          float blur = mix(smoothstep(0.55, 0.9, focus) * weather, 1.0, haze) * 2.0;
          vec4 depths = texture2D(letters, vUv);
          float ink = mix(mix(depths.r, depths.g, min(blur, 1.0)), depths.b, max(blur - 1.0, 0.0));
          float shadow = texture2D(letters, vUv + vec2(-0.012 / aspect, 0.028)).a * 0.5 * weather;
          vec3 colour = pink * (1.0 - vec3(0.62, 0.62, 0.4) * castShadow(0.03) * weather);
          float alpha = ink + (1.0 - ink) * shadow;
          gl_FragColor = vec4(mix(night * 0.35, colour, ink / max(alpha, 0.001)) + farLight(), alpha * (1.0 - gone));
          ${colourspace}
        }`,
    }),
  )
  mark.renderOrder = -5
  return mark
}

/** The wet ground: rings where drops land, clear of the canopy, and with `walk` her prints drying behind her. */
export function createFloor(
  shared: Shared,
  canopy: THREE.Vector3,
  walk?: { yaw: number; stride: number },
) {
  const yaw = walk?.yaw ?? 0
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 9),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        sky: { value: new THREE.Color(pastel.sky) },
        cloud: { value: new THREE.Color(pastel.cloud) },
        night: { value: new THREE.Color(pastel.night) },
        canopy: { value: canopy },
        heading: { value: new THREE.Vector2(Math.sin(yaw), Math.cos(yaw)) },
        time: shared.time,
        /** metres she has gone */
        walked: { value: 0 },
        /** 0: not there */
        wet: { value: 0 },
        /** the shade at the origin: how narrow it is across and along, and how dark */
        under: { value: new THREE.Vector3(0.75, 1.3, 0.42) },
      },
      vertexShader: /* glsl */ `
        varying vec2 vAt;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          vAt = world.xz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 sky, cloud, night, canopy, under;
        uniform vec2 heading;
        uniform float time, walked, wet;
        varying vec2 vAt;
        const float stride = ${(walk?.stride ?? 1).toFixed(3)};
        float hash(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        // a print: x to her left and y ahead, from its middle, in metres
        float print(vec2 p) {
          float sole = length((p - vec2(0.0, 0.035)) / vec2(0.04, 0.07));
          float heel = length((p + vec2(0.0, 0.085)) / vec2(0.024, 0.028));
          return smoothstep(1.15, 0.7, min(sole, heel));
        }
        // the prints of the foot that lands this far into her stride
        float trail(vec2 at, float lands, float side) {
          float along = at.y + walked - lands * stride;
          float off = along - floor(along / stride + 0.5) * stride;
          float behind = off - at.y;
          // from where she lifts it, drying
          return print(vec2(at.x - side, off)) * smoothstep(0.35, 0.6, behind) * (1.0 - smoothstep(0.8, 3.6, behind));
        }
        // a drop's ring in each cell, one after another
        float rings(vec2 p) {
          vec2 cell = floor(p);
          float life = time * 0.7 + hash(cell) * 9.0;
          float t = fract(life);
          vec2 seed = cell + floor(life) * 7.3;
          vec2 from = p - cell - 0.3 - 0.4 * vec2(hash(seed), hash(seed + 5.1));
          float edge = length(from) - t * 0.28;
          float px = fwidth(length(from)) + 0.006;
          return smoothstep(px, 0.0, abs(edge)) * (1.0 - t) * (1.0 - t) * step(0.35, hash(seed + 2.7));
        }
        void main() {
          vec2 at = vec2(dot(vAt, vec2(heading.y, -heading.x)), dot(vAt, heading));
          vec2 ground = vec2(at.x, at.y + walked);
          float dry = smoothstep(0.4, 0.55, length(vAt - canopy.xz));
          float far = smoothstep(-1.3, 0.4, vAt.y);
          float drops = (rings(ground / 0.42) + rings(ground / 0.42 + 31.7)) * dry * far;
          float prints = ${walk ? 'max(trail(at, 0.63, 0.055), trail(at, 0.13, -0.055)) * smoothstep(-2.6, -1.2, vAt.y)' : '0.0'};
          float shaded = under.z * smoothstep(0.42, 0.0, length(vAt * under.xy));
          float light = min(1.0, far * 0.1 + drops * 0.4 + prints * 0.75);
          vec3 colour = mix(sky, cloud, clamp(drops + prints * 0.4, 0.0, 1.0));
          float alpha = light + shaded * (1.0 - light);
          gl_FragColor = vec4(mix(night * 0.35, colour, light / max(alpha, 0.001)), alpha * wet);
          ${colourspace}
        }`,
    }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.z = 1.5
  floor.frustumCulled = false
  floor.renderOrder = -4
  return floor
}

/**
 * Far lights behind About, out of focus and drifting, for `farLight`. Drawn small: blended straight
 * onto the antialiased scene, their wide washes cost it 4 ms a frame at 2x.
 */
export function createLights(time: THREE.IUniform) {
  // the washes are too faint for eight bits
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
  })
  const aspect = { value: 1 }
  const quad = new THREE.PlaneGeometry(2, 2)
  const geometry = new THREE.InstancedBufferGeometry()
  geometry.index = quad.index
  geometry.setAttribute('position', quad.attributes.position)
  const spots = lights.flatMap(({ x, y, r, alpha }) => [x, y, r, alpha])
  const tints = lights.flatMap(({ colour, edge }) => [...new THREE.Color(colour).toArray(), edge])
  geometry.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(spots), 4))
  geometry.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(tints), 4))
  geometry.instanceCount = lights.length
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      uniforms: { aspect, time },
      vertexShader: /* glsl */ `
        attribute vec4 spot;
        // its colour, and where it starts to fade
        attribute vec4 tint;
        uniform float aspect, time;
        varying vec2 vAt;
        varying vec4 vColour;
        varying float vEdge;
        void main() {
          float phase = spot.x * 40.0 + spot.y * 17.0;
          // in screen heights, y down
          vec2 at = vec2(spot.x * aspect, spot.y);
          at += vec2(sin(time * 0.17 + phase), cos(time * 0.13 + phase * 1.7)) * 0.022;
          at += position.xy * spot.z;
          gl_Position = vec4(at.x * 2.0 / aspect - 1.0, 1.0 - at.y * 2.0, 0.0, 1.0);
          vAt = position.xy;
          vEdge = tint.a;
          vColour = vec4(tint.rgb, spot.w * (0.82 + 0.18 * sin(time * 0.5 + phase)));
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vAt;
        varying vec4 vColour;
        varying float vEdge;
        void main() {
          gl_FragColor = vec4(vColour.rgb, vColour.a * (1.0 - smoothstep(vEdge, 1.0, length(vAt))));
        }`,
      // y is flipped
      side: THREE.DoubleSide,
    }),
  )
  mesh.frustumCulled = false
  const camera = new THREE.Camera()
  return {
    texture: target.texture,
    setSize(w: number, h: number) {
      aspect.value = w / h
      target.setSize(Math.round(512 * aspect.value), 512)
    },
    render(renderer: THREE.WebGLRenderer) {
      renderer.setRenderTarget(target)
      renderer.render(mesh, camera)
    },
    async compile(renderer: THREE.WebGLRenderer) {
      // the program depends on the target
      renderer.setRenderTarget(target)
      const compiled = renderer.compileAsync(mesh, camera)
      renderer.setRenderTarget(null)
      await compiled
    },
    dispose() {
      target.dispose()
      geometry.dispose()
      mesh.material.dispose()
    },
  }
}

/* The umbrella, in metres, apex up: eight clear panels between white ribs. */
const ribs = 8
const radius = 0.5
const rise = 0.25
/** from the canopy's rim plane down to the hand */
export const grip = 0.43
const height = (r: number) => rise * (1 - r ** 2.1)

export function canopyGeometry() {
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
  const point = (x: number, dy = 0) => new THREE.Vector3(x, y + dy, 0)
  const top = new THREE.Vector3(0, -grip + 0.06, 0)
  const bend = point(0)
  const bottom = point(0.035, -0.048)
  const tip = point(0.066)
  const hook = new THREE.CurvePath<THREE.Vector3>()
  hook.add(new THREE.LineCurve3(top, bend))
  hook.add(new THREE.CubicBezierCurve3(bend, point(0, -0.025), point(0.016, -0.048), bottom))
  hook.add(new THREE.CubicBezierCurve3(bottom, point(0.054, -0.048), point(tip.x, -0.022), tip))
  const parts: THREE.BufferGeometry[] = [new THREE.TubeGeometry(hook, 40, handleRadius, 16)]
  // rounded ends: the tube is open
  for (const end of [top, tip]) {
    parts.push(new THREE.SphereGeometry(handleRadius, 16, 12).translate(end.x, end.y, end.z))
  }
  const merged = mergeGeometries(parts)
  for (const part of parts) part.dispose()
  return merged
}

/** The umbrella but for its plastic. */
export function createUmbrella() {
  return {
    frame: new THREE.Mesh(frameGeometry(), new THREE.MeshToonMaterial({ color: '#f4f3ff' })),
    handle: new THREE.Mesh(handleGeometry(), new THREE.MeshToonMaterial({ color: pastel.pink })),
  }
}

/** Clear wet plastic: `behind` (the scene without the canopy) seen through beads, rivulets and patches of mist. */
export function plasticMaterial(
  behind: THREE.Texture,
  misty: THREE.Texture,
  { resolution, time }: Shared,
  seen: THREE.IUniform,
) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    forceSinglePass: true,
    depthWrite: false,
    uniforms: {
      behind: { value: behind },
      misty: { value: misty },
      seen,
      resolution,
      time,
      cloud: { value: new THREE.Color(pastel.cloud) },
      pink: { value: new THREE.Color(pastel.pink) },
      mint: { value: new THREE.Color(pastel.mint) },
      lilac: { value: new THREE.Color(pastel.lilac) },
      sky: { value: new THREE.Color(pastel.sky) },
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
      uniform sampler2D behind, misty;
      uniform vec2 resolution, seen;
      uniform float time;
      uniform vec3 cloud, pink, mint, lilac, sky;
      varying vec2 vUv;
      varying vec3 vNormalV, vView, vLocal;
      ${patches}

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
        vec2 at = gl_FragCoord.xy / resolution - bend;
        // beads wipe the mist off, rivulets only thin it
        float mist = smoothstep(0.45, 0.85, patches(vLocal.xz * 7.0 + 4.0));
        mist *= 1.0 - max(max(big.z, small.z), run.y * 0.35);
        vec3 c = mix(texture2D(behind, clamp(at, 0.0, 0.999) * seen).rgb, texture2D(misty, at).rgb, min(1.0, mist * 1.6));
        c = mix(c, mix(lilac, sky, 0.5), mist * 0.13);

        vec3 film = mix(pink, mint, 0.5 + 0.5 * sin(fresnel * 9.0 + vUv.x * 0.8));
        c = mix(mix(c, lilac, 0.07), film, fresnel * 0.55);
        float sheen = pow(max(0.0, dot(reflect(-v, n), vec3(-0.447, 0.745, 0.496))), 18.0);
        float seam = smoothstep(0.035, 0.0, min(fract(vUv.x), 1.0 - fract(vUv.x)) * vUv.y);
        c += cloud * (glint(big) * 0.6 + glint(small) * 0.4 + sheen * 0.3 + seam * 0.12);
        c = mix(c, cloud, smoothstep(0.972, 0.985, vUv.y) * 0.6);
        gl_FragColor = vec4(c, 1.0);
        ${colourspace}
      }`,
  })
}

/** What the plastic is drawn over: the scene without it, with its depth, and a blurred copy. */
export function createBehind() {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    samples: 4,
    // eight sRGB bits a channel: half floats took twice the memory and time
    colorSpace: THREE.SRGBColorSpace,
    depthTexture: new THREE.DepthTexture(1, 1),
  })
  // how much of it is drawn: less while a phone moves
  const seen = { value: new THREE.Vector2(1, 1) }
  // a small blurred copy, for the mist on the plastic
  const misty = new THREE.WebGLRenderTarget(1, 1, {
    colorSpace: THREE.SRGBColorSpace,
    depthBuffer: false,
  })
  const mist = createPass(
    { map: { value: target.texture }, aspect: { value: 1 }, seen },
    /* glsl */ `
      uniform sampler2D map;
      uniform vec2 seen;
      uniform float aspect;
      varying vec2 vUv;
      void main() {
        vec3 sum = vec3(0.0);
        for (int i = 0; i < 24; i++) {
          float a = float(i) * 2.39996;
          vec2 o = vec2(cos(a) / aspect, sin(a)) * sqrt((float(i) + 0.5) / 24.0) * 0.013;
          sum += texture2D(map, clamp(vUv + o, 0.0, 0.999) * seen).rgb;
        }
        gl_FragColor = vec4(sum / 24.0, 1.0);
      }`,
  )
  return {
    target,
    misty,
    seen,
    /** in the canvas's own pixels */
    setSize(w: number, h: number, ratio: number) {
      target.samples = ratio < dense ? 4 : 2
      target.setSize(w, h)
      misty.setSize(Math.ceil(w / 4), Math.ceil(h / 4))
      mist.uniforms.aspect.value = w / h
    },
    blur(renderer: THREE.WebGLRenderer) {
      mist.render(renderer, misty)
    },
    dispose() {
      for (const o of [target, misty, mist]) o.dispose()
    },
  }
}

/** Pastel streaks, placed and dropped in the vertex shader, out of focus near the camera; none fall under the canopy. */
export function createRain(count: number, time: THREE.IUniform) {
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
      time,
      colours: { value: [pink, lilac, mint, butter, sky].map((c) => new THREE.Color(c)) },
      canopy: { value: new THREE.Vector3() },
      canopyUp: { value: new THREE.Vector3() },
      /** the middle of what it falls on, in metres to the right */
      middle: { value: 0 },
      /** 1: all of it; 0: it has stopped */
      amount: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      uniform float time, amount, middle;
      uniform vec3 colours[5], canopy, canopyUp;
      varying vec2 vAt;
      varying vec4 vColour;
      varying float vBlur;
      void main() {
        float speed = mix(3.4, 5.2, seed.w);
        float y = mix(3.6, -0.4, fract(seed.y + time * speed / 4.0));
        vec3 drop = vec3(middle + mix(-3.2, 3.2, seed.x) + (y - 1.6) * 0.07, y, mix(-2.6, 1.9, seed.z));
        // the nearest are the most out of focus, and a few others at random
        vBlur = smoothstep(0.6, 1.7, drop.z) + 0.5 * step(0.93, fract(seed.x * 91.7));
        vec3 along = normalize(vec3(0.07, 1.0, 0.0)) * position.y * (mix(0.1, 0.24, seed.w) + 0.05 * vBlur);
        vec4 view = viewMatrix * vec4(drop + along, 1.0);
        view.x += position.x * mix(0.0035, 0.006, seed.w) * (1.0 + 5.0 * vBlur);
        gl_Position = projectionMatrix * view;
        vAt = position.xy;

        vec3 from = drop - canopy;
        float over = dot(from, canopyUp);
        float dry = step(over, 0.04) * step(length(from - canopyUp * over), ${radius + 0.08});
        vColour.rgb = colours[int(floor(fract(seed.x * 37.7 + seed.y * 11.3) * 5.0))];
        vColour.a = (1.0 - dry) * mix(0.75, 0.3, smoothstep(2.0, 6.5, -view.z)) / (1.0 + 2.0 * vBlur);
        vColour.a *= smoothstep(0.0, 0.15, amount - fract(seed.z * 53.7) * 0.85);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vAt;
      varying vec4 vColour;
      varying float vBlur;
      void main() {
        float a = smoothstep(0.5, 0.1, abs(vAt.x)) * smoothstep(-0.5, -0.3, vAt.y) * smoothstep(0.5, -0.2, vAt.y);
        vec2 soft = 1.0 - smoothstep(0.0, 0.5, abs(vAt));
        a = mix(a, soft.x * soft.y, min(1.0, vBlur));
        gl_FragColor = vec4(vColour.rgb, vColour.a * a);
        ${colourspace}
      }`,
  })
  const rain = new THREE.Mesh(geometry, material)
  rain.frustumCulled = false
  rain.renderOrder = 1
  return rain
}

/** `el`'s text drawn exactly as it renders, so the canvas can take over from the HTML unseen; vertical text only roughly. */
export function drawMark(el: HTMLElement, pad: number, ratio: number) {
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
  const text = el.innerText
  if (style.writingMode === 'vertical-rl') {
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const size = box.height / text.length
    for (let i = 0; i < text.length; i++)
      ctx.fillText(text[i], pad + box.width / 2, pad + size * (i + 0.5))
    return canvas
  }
  const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = ctx.measureText(text)
  const spacing = Number.parseFloat(style.letterSpacing)
  const lines = text.split('\n').map((line) => [...line.trim()])
  const tall = box.height / lines.length
  for (const [i, line] of lines.entries()) {
    const baseline = pad + tall * i + (tall - ascent - descent) / 2 + ascent
    // letter by letter: Safari's canvas has no dependable letterSpacing (kerning is off in the HTML)
    const widths = line.map((letter) => ctx.measureText(letter).width + spacing)
    let x = pad
    if (style.textAlign === 'right') x += box.width - widths.reduce((sum, width) => sum + width, 0)
    for (const [j, letter] of line.entries()) {
      ctx.fillText(letter, x, baseline)
      x += widths[j]
    }
  }
  return canvas
}

export function disposeMeshes(...roots: THREE.Object3D[]) {
  const resources = new Set<{ dispose(): void }>()
  const images = new Set<ImageBitmap>()

  for (const root of roots) {
    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      resources.add(object.geometry)
      if (object instanceof THREE.SkinnedMesh) resources.add(object.skeleton)
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      for (const material of materials) {
        if (resources.has(material)) continue
        resources.add(material)
        for (const value of Object.values(material)) {
          if (!(value instanceof THREE.Texture)) continue
          resources.add(value)
          if (typeof ImageBitmap !== 'undefined' && value.image instanceof ImageBitmap) {
            images.add(value.image)
          }
        }
      }
    })
  }

  for (const resource of resources) resource.dispose()
  for (const image of images) image.close()
}
