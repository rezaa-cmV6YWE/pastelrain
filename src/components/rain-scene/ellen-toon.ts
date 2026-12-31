import * as THREE from 'three'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'

type Rgb = [number, number, number]
type Surface =
  | {
      surface: 'body'
      normal: number
      matcap: number
      /** which of the five materials (red), how much matcap (green), the hair's shine (blue) */
      masks: number
      /** the five materials' colours in the dark and in half light */
      shadow: Rgb[]
      half: Rgb[]
      /** the tights' own matcap, skin through the fabric, and its tint */
      sheer: { map: number; tint: Rgb } | null
    }
  | { surface: 'face'; matcap: number }
  | { surface: 'eyes' }

const colour = (rgb: Rgb) => new THREE.Color().setRGB(...rgb, THREE.SRGBColorSpace)

const output = 'vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;'
const bodyUniforms = /* glsl */ `
  uniform vec3 ellenLight, ellenShadow[5], ellenHalf[5], ellenSheerTint;
  uniform sampler2D ellenMasks, ellenSheer;
  uniform bool ellenTights;
`
const bodyShading = /* glsl */ `
  vec2 capUv = vec2(uv.x, 1.0 - uv.y);
  vec4 mask = texture2D(ellenMasks, vMapUv);
  // the material's number can't be blended with its neighbours'
  vec2 cells = vec2(textureSize(ellenMasks, 0));
  int kind = clamp(4 - int(texelFetch(ellenMasks, ivec2(fract(vMapUv) * cells), 0).r * 5.0), 0, 4);
  vec3 ink = diffuseColor.rgb;
  if (ellenTights && kind == 3) {
    ink = mix(ink, texture2D(ellenSheer, capUv).rgb * ellenSheerTint, mask.g);
  } else {
    // an overlay, as the game blends it, in encoded colour
    vec3 cap = mix(vec3(0.5), sRGBTransferOETF(texture2D(matcap, capUv)).rgb, mask.g * 0.4);
    vec3 base = sRGBTransferOETF(vec4(ink, 1.0)).rgb;
    base = mix(2.0 * base * cap, 1.0 - 2.0 * (1.0 - base) * (1.0 - cap), step(0.5, base));
    ink = sRGBTransferEOTF(vec4(base, 1.0)).rgb;
  }
  float lambert = dot(normal, ellenLight) + packedNormal.b * 2.0 - 1.0;
  float edge = max(fwidth(lambert), 0.05);
  vec3 tone = mix(ellenShadow[kind], ellenHalf[kind], smoothstep(-0.33 - edge, -0.33 + edge, lambert));
  tone = mix(tone, vec3(1.0), smoothstep(0.33 - edge, 0.33 + edge, lambert));
  vec3 outgoingLight = ink * tone;
  outgoingLight += 0.4 * mask.b * smoothstep(0.78, 0.86, dot(normal, normalize(ellenLight + viewDir)));
`
const faceShading = /* glsl */ `
  vec2 faceUv = vec2(mix(vMapUv.x, 1.0 - vMapUv.x, step(0.0, ellenFaceLight.x)), vMapUv.y);
  float mapShadow = texture2D(matcap, faceUv).r;
  float side = 1.0 - smoothstep(-0.45, 0.70, ellenFaceLight.y);
  float threshold = mix(0.10, 0.83, side);
  float edge = clamp(fwidth(mapShadow), 0.022, 0.07);
  float shade = (1.0 - smoothstep(threshold - edge, threshold + edge, mapShadow)) * side;
  vec3 outgoingLight = diffuseColor.rgb * mix(vec3(1.0), vec3(0.745, 0.604, 0.604), shade);
`

export async function shadeEllen(gltf: GLTF) {
  const light = { value: new THREE.Vector3(-0.2, 0.3, 0.93).normalize() }
  const faceLight = { value: new THREE.Vector2(0, 1) }
  const surfaces = new Map<THREE.MeshStandardMaterial, Promise<THREE.Material>>()
  const meshes: THREE.Mesh[] = []
  const texture = (index: number) =>
    gltf.parser.getDependency('texture', index) as Promise<THREE.Texture>

  async function make(source: THREE.MeshStandardMaterial) {
    const style = source.userData.rain as Surface
    const base = {
      map: source.map,
      color: source.color,
      side: source.side,
      alphaTest: source.alphaTest,
      transparent: source.transparent,
      depthWrite: source.depthWrite,
    }
    if (style.surface === 'eyes') return new THREE.MeshBasicMaterial(base)
    if (style.surface === 'face') {
      const matcap = await texture(style.matcap)
      const material = new THREE.MeshMatcapMaterial({ ...base, matcap })
      material.onBeforeCompile = (shader) => {
        shader.uniforms.ellenFaceLight = faceLight
        shader.fragmentShader = `uniform vec2 ellenFaceLight;\n${shader.fragmentShader}`.replace(
          output,
          faceShading,
        )
      }
      material.customProgramCacheKey = () => style.surface
      return material
    }
    const [matcap, normalMap, masks, sheer] = await Promise.all([
      texture(style.matcap),
      texture(style.normal),
      texture(style.masks),
      style.sheer ? texture(style.sheer.map) : null,
    ])
    matcap.colorSpace = THREE.SRGBColorSpace
    if (sheer) sheer.colorSpace = THREE.SRGBColorSpace
    // on the material too, where `disposeMeshes` finds its textures
    const material = Object.assign(new THREE.MeshMatcapMaterial({ ...base, matcap, normalMap }), {
      masks,
      sheer,
    })
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        ellenLight: light,
        ellenShadow: { value: style.shadow.map(colour) },
        ellenHalf: { value: style.half.map(colour) },
        ellenMasks: { value: masks },
        ellenSheer: { value: sheer ?? matcap },
        ellenSheerTint: { value: style.sheer ? colour(style.sheer.tint) : new THREE.Color() },
        ellenTights: { value: !!sheer },
      })
      shader.fragmentShader = `${bodyUniforms}${shader.fragmentShader}`
        .replace(
          '#include <normal_fragment_maps>',
          /* glsl */ `
          vec3 packedNormal = texture2D(normalMap, vNormalMapUv).rgb;
          vec2 bump = packedNormal.rg * 2.0 - 1.0;
          normal = normalize(tbn * vec3(bump, sqrt(max(0.0, 1.0 - dot(bump, bump)))));
        `,
        )
        .replace(output, bodyShading)
    }
    material.customProgramCacheKey = () => style.surface
    return material
  }

  gltf.scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || !(object.material instanceof THREE.MeshStandardMaterial))
      return
    const source = object.material
    meshes.push(object)
    if (!surfaces.has(source)) surfaces.set(source, make(source))
  })
  await Promise.all(
    meshes.map(async (mesh) => {
      mesh.material = await surfaces.get(mesh.material as THREE.MeshStandardMaterial)!
    }),
  )
  for (const source of surfaces.keys()) source.dispose()
  return { light: light.value, faceLight: faceLight.value }
}
