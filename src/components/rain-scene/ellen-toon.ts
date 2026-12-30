import * as THREE from 'three'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'

type Surface =
  | { surface: 'body'; normal: number; matcap: number }
  | { surface: 'face'; matcap: number }
  | { surface: 'eyes' }

const output = 'vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;'
const bodyShading = /* glsl */ `
  float lambert = dot(normal, ellenLight);
  float edge = clamp(fwidth(lambert), 0.025, 0.07);
  float lit = smoothstep(0.17 - edge, 0.17 + edge, lambert);
  vec3 ink = diffuseColor.rgb;
  vec3 outgoingLight = ink * mix(vec3(0.52, 0.51, 0.64), vec3(1.06, 1.035, 1.035), lit);
  float gloss = smoothstep(0.45, 0.78, matcapColor.r);
  float mids = smoothstep(0.026, 0.18, max(ink.r, max(ink.g, ink.b)));
  outgoingLight += matcapColor.rgb * gloss * (0.025 + 0.055 * mids) * lit;
  float grazing = 1.0 - abs(dot(nonPerturbedNormal, viewDir));
  float rim = smoothstep(0.55, 0.87, grazing) * (1.0 - smoothstep(0.87, 0.98, grazing));
  outgoingLight += vec3(0.16, 0.17, 0.23) * rim * 0.24;
  outgoingLight *= mix(1.0, 0.58, smoothstep(0.89, 0.998, grazing));
`
const faceShading = /* glsl */ `
  vec2 faceUv = vec2(mix(vMapUv.x, 1.0 - vMapUv.x, step(0.0, ellenFaceLight.x)), vMapUv.y);
  float mapShadow = texture2D(matcap, faceUv).r;
  float side = 1.0 - smoothstep(-0.45, 0.70, ellenFaceLight.y);
  float threshold = mix(0.10, 0.83, side);
  float edge = clamp(fwidth(mapShadow), 0.022, 0.07);
  float shade = (1.0 - smoothstep(threshold - edge, threshold + edge, mapShadow)) * side;
  vec3 outgoingLight = diffuseColor.rgb * mix(vec3(1.08, 1.03, 1.01), vec3(0.80, 0.65, 0.69), shade);
`

export async function shadeEllen(gltf: GLTF) {
  const light = { value: new THREE.Vector3(-0.47, 0.58, 0.67).normalize() }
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
    const body = style.surface === 'body'
    const [matcap, normalMap] = await Promise.all([
      texture(style.matcap),
      body ? texture(style.normal) : null,
    ])
    if (body) matcap.colorSpace = THREE.SRGBColorSpace
    const material = new THREE.MeshMatcapMaterial({ ...base, matcap, normalMap })
    material.onBeforeCompile = (shader) => {
      if (body) {
        shader.uniforms.ellenLight = light
        shader.fragmentShader = `uniform vec3 ellenLight;\n${shader.fragmentShader}`
          .replace(
            '#include <normal_fragment_maps>',
            /* glsl */ `
            vec2 packedNormal = texture2D(normalMap, vNormalMapUv).rg * 2.0 - 1.0;
            packedNormal *= 0.48;
            normal = normalize(tbn * vec3(packedNormal, sqrt(1.0 - dot(packedNormal, packedNormal))));
          `,
          )
          .replace('texture2D( matcap, uv )', 'texture2D(matcap, vec2(uv.x, 1.0 - uv.y))')
          .replace(output, bodyShading)
      } else {
        shader.uniforms.ellenFaceLight = faceLight
        shader.fragmentShader = `uniform vec2 ellenFaceLight;\n${shader.fragmentShader}`.replace(
          output,
          faceShading,
        )
      }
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
