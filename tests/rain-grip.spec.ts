import { readFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'
import { Euler, MathUtils, SkinnedMesh, Vector2, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

import { poseEllen } from '../src/components/rain-scene/ellen'
import { handleRadius } from '../src/components/rain-scene/weather'

async function loadRig() {
  const model = readFileSync(new URL('../src/assets/ellen-scene.glb', import.meta.url))
  const jsonEnd = 20 + model.readUInt32LE(12)
  const json = JSON.parse(model.toString('utf8', 20, jsonEnd))

  // Use the shipped skin and animation without decoding render-only textures in Node.
  for (const material of json.materials) delete material.pbrMetallicRoughness?.baseColorTexture
  const text = Buffer.from(JSON.stringify(json))
  const padding = Buffer.alloc(-text.length & 3, 0x20)
  const binary = model.subarray(jsonEnd)
  const header = Buffer.from(model.subarray(0, 20))
  header.writeUInt32LE(header.length + text.length + padding.length + binary.length, 8)
  header.writeUInt32LE(text.length + padding.length, 12)
  const data = Buffer.concat([header, text, padding, binary])
  return new GLTFLoader().parseAsync(Uint8Array.from(data).buffer, '')
}

test('keeps all five finger pads near the handle with a relaxed wrist through the turn, also after the other sections’ poses', async () => {
  const { scene, animations } = await loadRig()
  const clip = (name: string) => animations.find((animation) => animation.name === name)!
  const rig = poseEllen(
    scene,
    clip('Rain idle'),
    clip('Shy'),
    clip('Showcase'),
    clip('Thinking'),
    clip('Walk'),
    clip('AFK'),
  )
  const rigBone = (name: string) => scene.getObjectByName(`Bip001_R_${name}`)!
  const hand = rigBone('Hand')
  const forearm = rigBone('Forearm')
  const knuckle = rigBone('Finger2')
  const pads: { mesh: SkinnedMesh; vertex: number; finger: number; tip: boolean }[] = []

  scene.traverse((mesh) => {
    if (!(mesh instanceof SkinnedMesh)) return
    const { skinIndex, skinWeight } = mesh.geometry.attributes
    const fingers = mesh.skeleton.bones.map((bone) =>
      /^Bip001_R_Finger([0-4])([12])?$/.exec(bone.name),
    )
    for (let vertex = 0; vertex < skinIndex.count; vertex++) {
      const match = fingers[skinIndex.getX(vertex)]
      if (match && skinWeight.getX(vertex) > 0.5) {
        pads.push({ mesh, vertex, finger: Number(match[1]), tip: match[2] === '2' })
      }
    }
  })

  const axis = new Vector3()
  const origin = new Vector3()
  const wrist = new Vector3()
  const arm = new Vector3()
  const point = new Vector3()
  const tilt = new Euler(0, 0, 0, 'YXZ')
  const pointer = new Vector2()
  const { degToRad, lerp, radToDeg } = MathUtils

  function checkGrip(pitch: number, roll: number, bend: number, at: string, yaw = 0) {
    axis.set(0, 1, 0).applyEuler(tilt.set(degToRad(pitch), yaw, degToRad(roll)))
    rig.attachUmbrella(origin, axis)
    scene.updateMatrixWorld(true)

    const nearest = Array<number>(5).fill(Infinity)
    let deepest = 0
    for (const { mesh, vertex, finger, tip } of pads) {
      mesh.getVertexPosition(vertex, point).applyMatrix4(mesh.matrixWorld).sub(origin)
      const height = point.dot(axis)
      if (height < -0.069 || height > 0.055) continue
      const gap = point.addScaledVector(axis, -height).length() - handleRadius
      deepest = Math.min(deepest, gap)
      if (tip) nearest[finger] = Math.min(nearest[finger], gap)
    }
    expect(deepest, `handle penetration at ${at}`).toBeGreaterThan(-0.002)
    expect(Math.max(...nearest), `loose fingertip at ${at}`).toBeLessThan(0.0025)

    hand.getWorldPosition(wrist)
    forearm.getWorldPosition(arm).sub(wrist).negate()
    knuckle.getWorldPosition(point).sub(wrist)
    expect(radToDeg(point.angleTo(arm)), `wrist bend at ${at}`).toBeLessThan(bend)
  }

  rig.update(1, 0, 0, pointer, 0, true, 1)
  rig.shy(3, 1, 1, 1, 14)
  rig.showcase(1, 1, 1)
  rig.thinking(1, 1, 1)
  rig.walk(0.3, 1, 1)
  rig.afk(1, 1, 1)
  for (const turn of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
    for (let time = 0; time < 4; time += 0.25) {
      rig.update(turn, time, 0, pointer, 0, true, 0)
      const pitch = lerp(42, 4, turn) + 0.8 * Math.sin(1.5 * time)
      const roll = lerp(4, -8, turn) + 1.2 * Math.sin(0.9 * time)
      checkGrip(pitch, roll, turn === 1 ? 12 : 40, `turn ${turn}, idle ${time}s`)
    }
  }

  const stride = clip('Walk').duration
  for (let i = 0; i < 13; i++) {
    const time = (i / 13) * stride
    rig.update(0, time, 0, pointer, 0, true, 1)
    rig.thinking(time, 1, 1)
    rig.walk(time, 1, 1)
    checkGrip(0, 0, 12, `walk ${time}s`, scene.rotation.y)
  }

  const wait = clip('AFK').duration
  for (let i = 0; i < 25; i++) {
    const time = (i / 25) * wait
    rig.update(0, time, 0, pointer, 0, true, 1)
    rig.thinking(time, 1, 1)
    rig.walk(time, 1, 1)
    rig.afk(time, 1, 1)
    checkGrip(4, -5, 16, `AFK ${time}s`, scene.rotation.y)
    checkGrip(4, 3, 16, `AFK ${time}s, on a tall screen`, scene.rotation.y)
  }
})
