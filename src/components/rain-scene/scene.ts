import { animate } from 'motion/react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

import ellenModel from '#/assets/ellen-scene.glb?url'
import { ring } from '#/components/projects/ring'

import { createCards } from './cards'
import { handleRadius, poseEllen, walkYaw } from './ellen'
import { shadeEllen } from './ellen-toon'
import { lights } from './lights'
import { pastel } from './pastel'

export type RainScene = {
  revealTitle: () => void
  dispose: () => void
}

const deg = THREE.MathUtils.degToRad
const clamp = THREE.MathUtils.clamp
const lerp = THREE.MathUtils.lerp
const smoothstep = THREE.MathUtils.smoothstep
/** matches the `tall` variant in `src/styles.css` */
const tallAspect = 0.9
/** the most pixels drawn: a 2x laptop's five million halved the frame rate */
const maxPixels = 2.4e6
/** pixels per CSS px from which edges need less smoothing: a phone's */
const dense = 1.9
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
/** how far behind her the mark stands */
const markZ = -1.2
/** the camera's range, in metres */
const near = 0.1
const far = 20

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
function createShade() {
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
function createLetters() {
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
function createSky(shared: Shared) {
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
function createScreen(target: THREE.WebGLRenderTarget, seen: THREE.IUniform, line: THREE.IUniform) {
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
function createMark(letters: THREE.Texture, shared: Shared) {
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

/** The wet ground she walks over: rings where drops land, clear of the canopy, and her prints drying behind her. */
function createFloor(shared: Shared, canopy: THREE.Vector3) {
  const yaw = deg(walkYaw)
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
      },
      vertexShader: /* glsl */ `
        varying vec2 vAt;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          vAt = world.xz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 sky, cloud, night, canopy;
        uniform vec2 heading;
        uniform float time, walked, wet;
        varying vec2 vAt;
        const float stride = ${((walkSpeed * 13) / 12).toFixed(3)};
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
          float prints = max(trail(at, 0.63, 0.055), trail(at, 0.13, -0.055)) * smoothstep(-2.6, -1.2, vAt.y);
          float under = 0.42 * smoothstep(0.42, 0.0, length(vAt * vec2(0.75, 1.3)));
          float light = min(1.0, far * 0.1 + drops * 0.4 + prints * 0.75);
          vec3 colour = mix(sky, cloud, clamp(drops + prints * 0.4, 0.0, 1.0));
          float alpha = light + under * (1.0 - light);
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
function createLights(time: THREE.IUniform) {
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

/** Clear wet plastic: `behind` (the scene without the canopy) seen through beads, rivulets and patches of mist. */
function plasticMaterial(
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

/** Pastel streaks, placed and dropped in the vertex shader, out of focus near the camera; none fall under the canopy. */
function createRain(count: number, time: THREE.IUniform) {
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
      /** 1: all of it; 0: it has stopped */
      amount: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      uniform float time, amount;
      uniform vec3 colours[5], canopy, canopyUp;
      varying vec2 vAt;
      varying vec4 vColour;
      varying float vBlur;
      void main() {
        float speed = mix(3.4, 5.2, seed.w);
        float y = mix(3.6, -0.4, fract(seed.y + time * speed / 4.0));
        vec3 drop = vec3(mix(-3.2, 3.2, seed.x) + (y - 1.6) * 0.07, y, mix(-2.6, 1.9, seed.z));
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

function disposeMeshes(...roots: THREE.Object3D[]) {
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
  const density = () => {
    const { clientWidth, clientHeight } = canvas
    return Math.min(window.devicePixelRatio, 2, Math.sqrt(maxPixels / (clientWidth * clientHeight)))
  }
  // a phone's pixels are too small for its edges to need it: it nearly doubled a frame there
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: density() < dense })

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
  const behind = new THREE.WebGLRenderTarget(1, 1, {
    samples: 4,
    // eight sRGB bits a channel: half floats took twice the memory and time
    colorSpace: THREE.SRGBColorSpace,
    depthTexture: new THREE.DepthTexture(1, 1),
  })
  // how much of it is drawn: less while a phone moves
  const seen = { value: new THREE.Vector2(1, 1) }
  const line = { value: 1 }
  // a small blurred copy, for the mist on the plastic
  const misty = new THREE.WebGLRenderTarget(1, 1, {
    colorSpace: THREE.SRGBColorSpace,
    depthBuffer: false,
  })
  const mist = createPass(
    { map: { value: behind.texture }, aspect: { value: 1 }, seen },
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
  const canopy = new THREE.Mesh(
    canopyGeometry(),
    plasticMaterial(behind.texture, misty.texture, shared, seen),
  )
  const floor = createFloor(shared, canopy.position)
  backdrop.add(floor)
  const rain = createRain(1100, shared.time)
  const cards = createCards(
    { value: behind.texture },
    { value: misty.texture },
    seen,
    shared.resolution,
  )
  wet.add(createScreen(behind, seen, line), canopy, cards.mesh, rain)

  // it turns about her fist
  const umbrella = new THREE.Group()
  // it leans after it has turned
  umbrella.rotation.order = 'YXZ'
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
    seen.value.set(across / canvas.width, down / canvas.height)
    line.value = 1.5 * ratio * detail
    sky.material.uniforms.ratio.value = Math.max(1, ratio * detail)
    shared.resolution.value.set(across, down)
    behind.viewport.set(0, 0, across, down)
    renderer.setRenderTarget(behind)
    renderer.render(scene, camera)
    shared.resolution.value.set(canvas.width, canvas.height)
    if (clear) mist.render(renderer, misty)
    renderer.setRenderTarget(null)
    renderer.render(wet, camera)
  }

  function layout() {
    w = canvas.clientWidth
    h = canvas.clientHeight
    // the canvas runs on under a phone's toolbar; the text is laid out in its parent
    tall = w / input.clientHeight <= tallAspect
    ratio = density()
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h, false)
    behind.samples = ratio < dense ? 4 : 2
    behind.setSize(canvas.width, canvas.height)
    shadeDue = true
    shade.setSize(w, h)
    glows.setSize(w, h)
    misty.setSize(Math.ceil(canvas.width / 4), Math.ceil(canvas.height / 4))
    mist.uniforms.aspect.value = w / h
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
    for (const o of [
      letters,
      ...signs.map((sign) => sign.letters),
      cards,
      glows,
      shade,
      mist,
      misty,
      behind,
    ])
      o.dispose()
    renderer.dispose()
  }

  try {
    layout()
    // Compile and upload before fading in, so the first visible frame doesn't freeze.
    renderer.setRenderTarget(behind)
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
