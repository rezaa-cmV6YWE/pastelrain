import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'

import { MathUtils, PropertyBinding, Quaternion } from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const assets = new URL('../src/assets/', import.meta.url)

function readGlb(name) {
  const bytes = readFileSync(new URL(name, assets))
  const jsonEnd = 20 + bytes.readUInt32LE(12)
  return { json: JSON.parse(bytes.toString('utf8', 20, jsonEnd)), bin: bytes.subarray(jsonEnd + 8) }
}

const { json, bin } = readGlb('ellen.glb')
const toon = readGlb('ellen-toon.glb')
const chunks = [bin.subarray(0, json.buffers[0].byteLength)]
let size = chunks[0].length

function append(bytes) {
  const padding = -size & 3
  if (padding) chunks.push(Buffer.alloc(padding))
  const bufferView = json.bufferViews.length
  json.bufferViews.push({ buffer: 0, byteOffset: size + padding, byteLength: bytes.length })
  size += padding + bytes.length
  chunks.push(bytes)
  return bufferView
}

function texture(name) {
  const image = toon.json.images.find((entry) => entry.name === name)
  assert(image, `Missing toon map: ${name}`)
  const view = toon.json.bufferViews[image.bufferView]
  const start = view.byteOffset ?? 0
  const source = json.images.length
  json.images.push({
    ...image,
    bufferView: append(toon.bin.subarray(start, start + view.byteLength)),
  })
  return json.textures.push({ extensions: { EXT_texture_webp: { source } } }) - 1
}

const matcap = texture('Eff_MatCap_019')
for (const material of json.materials) {
  const maps = material.extras.game.textures
  if (maps['_MatCapTex']) {
    material.extras.rain = { surface: 'body', normal: texture(maps['_LightTex']), matcap }
  } else if (maps['_EyeColorMap']) {
    material.extras.rain = { surface: 'eyes' }
  } else {
    material.extras.rain = { surface: 'face', matcap: texture(maps['_LightTex']) }
  }
}

async function loadClip(file, name) {
  const source = readFileSync(new URL(file, assets))
  const { animations } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(Uint8Array.from(source).buffer, '')
  const clip = animations.find((entry) => entry.name === name)
  assert(clip, `Missing ${name} in ${file}`)
  return clip
}

const [idle, grip, shy] = await Promise.all([
  loadClip('ellen-anim-more.glb', 'Idle (story)'),
  loadClip('ellen-anim.glb', 'Idle'),
  loadClip('ellen-anim-more.glb', 'Shy'),
])
const byName = new Map(
  json.nodes.map((node, i) => [PropertyBinding.sanitizeNodeName(node.name), i]),
)

const handPose = /^Bip001_(?:[LR]_Finger\d{1,2}|L_(?:Clavicle|UpperArm|Forearm|Hand))\.quaternion$/
const handRotation = new Quaternion()
let posedJoints = 0
for (const track of grip.tracks) {
  if (!handPose.test(track.name)) continue
  const name = track.name.slice(0, -'.quaternion'.length)
  const joint = json.nodes[byName.get(name)]
  assert(joint, `Missing arm or finger joint ${name}`)
  joint.rotation = handRotation.fromArray(track.values).normalize().toArray()
  posedJoints++
}
assert.equal(posedJoints, 34, 'Incomplete authored hand or free arm pose')
const select =
  /^(?:Bip001(?:_(?:Pelvis|Spine[12]?|Neck|Head|L_(?:Clavicle|UpperArm|Forearm|Hand)|R_Clavicle))?|(?:Skn|Ctr)_(?:.*Hair|Tail|[LR]_Skirt|[LR]_Belt).*)\.quaternion$/
const motion = { name: 'Rain idle', samplers: [], channels: [] }
const zero = new Quaternion()
const pose = new Quaternion()
const inverse = new Quaternion()
const end = new Quaternion()
const correction = new Quaternion()
const sampleCount = Math.ceil(idle.duration * 24) + 1
const times = Float32Array.from(
  { length: sampleCount },
  (_, i) => (i * idle.duration) / (sampleCount - 1),
)

function accessor(values, type, count, range = {}) {
  const bufferView = append(Buffer.from(values.buffer, values.byteOffset, values.byteLength))
  return json.accessors.push({ bufferView, type, count, componentType: 5126, ...range }) - 1
}

const input = accessor(times, 'SCALAR', sampleCount, { min: [0], max: [idle.duration] })
for (const track of idle.tracks) {
  if (!select.test(track.name)) continue
  const node = byName.get(track.name.slice(0, -'.quaternion'.length))
  if (node === undefined) continue

  // Keep each joint's idle offsets, not the standing pose that would replace the umbrella grip.
  const sample = track.createInterpolant()
  inverse.fromArray(sample.evaluate(0)).normalize().invert()
  end.fromArray(sample.evaluate(idle.duration)).normalize().premultiply(inverse).invert()
  const values = new Float32Array(sampleCount * 4)
  let movement = 0
  for (const [index, time] of times.entries()) {
    pose.fromArray(sample.evaluate(time)).normalize().premultiply(inverse)
    const seam = MathUtils.smoothstep(time, idle.duration - 0.6, idle.duration)
    pose.multiply(correction.copy(zero).slerp(end, seam)).toArray(values, index * 4)
    movement = Math.max(movement, pose.angleTo(zero))
  }
  if (movement < MathUtils.degToRad(1.25)) continue
  const output = accessor(values, 'VEC4', sampleCount)
  const sampler = motion.samplers.push({ input, output, interpolation: 'LINEAR' }) - 1
  motion.channels.push({ sampler, target: { node, path: 'rotation' } })
}
assert(motion.channels.length, 'No idle tracks matched the scene rig')

const gesture = { name: 'Shy', samplers: [], channels: [] }
// out of frame in the close-up, or driven by nothing the scene shows
const unseen = /Thigh|Calf|Foot|Toe|Ankle|Knee|Skirt|Tail|Belt|Wpn|Prop|Spring|PelvisF?_Fix/
const paths = { quaternion: 'rotation', position: 'translation', scale: 'scale' }
const shyCount = Math.ceil(shy.duration * 24) + 1
const shyTimes = Float32Array.from(
  { length: shyCount },
  (_, i) => (i * shy.duration) / (shyCount - 1),
)
const moving = accessor(shyTimes, 'SCALAR', shyCount, { min: [0], max: [shy.duration] })
const held = accessor(new Float32Array(1), 'SCALAR', 1, { min: [0], max: [0] })

function addChannel(sampler, target) {
  gesture.channels.push({ sampler: gesture.samplers.push(sampler) - 1, target })
}

for (const track of shy.tracks) {
  const dot = track.name.lastIndexOf('.')
  const property = track.name.slice(dot + 1)
  const node = byName.get(track.name.slice(0, dot))
  if (!(property in paths) || unseen.test(track.name) || node === undefined) continue

  const turns = property === 'quaternion'
  const width = turns ? 4 : 3
  const sample = track.createInterpolant()
  let values = new Float32Array(shyCount * width)
  for (const [index, time] of shyTimes.entries()) {
    const key = sample.evaluate(time)
    if (turns)
      pose
        .fromArray(key)
        .normalize()
        .toArray(values, index * width)
    else values.set(key, index * width)
  }
  // A still joint keeps one key: the opening poses it differently.
  const still = values.every((value, i) => Math.abs(value - values[i % width]) <= 0.001)
  if (still) values = values.slice(0, width)
  const count = still ? 1 : shyCount
  const output = turns
    ? accessor(
        Int16Array.from(values, (value) => Math.round(value * 32767)),
        'VEC4',
        count,
        { componentType: 5122, normalized: true },
      )
    : accessor(values, 'VEC3', count)
  addChannel(
    { input: still ? held : moving, output, interpolation: 'LINEAR' },
    { node, path: paths[property] },
  )
}
assert(gesture.channels.length, 'No Shy tracks matched the scene rig')

// one track per primitive of the face, all the same
const face = shy.tracks.find((track) => track.name.endsWith('.morphTargetInfluences'))
assert(face, 'Shy has no face track')
assert.equal(face.values.length / face.times.length, 46, 'Unexpected face morph count')
const faceNode = json.nodes.findIndex((node) => node.name === 'Ellen_Face')
assert.notEqual(faceNode, -1, 'Missing Ellen_Face')
addChannel(
  {
    input: accessor(face.times, 'SCALAR', face.times.length, {
      min: [face.times[0]],
      max: [face.times.at(-1)],
    }),
    output: accessor(face.values, 'SCALAR', face.values.length),
    interpolation: 'LINEAR',
  },
  { node: faceNode, path: 'weights' },
)
json.animations = [motion, gesture]

const binData = Buffer.concat([...chunks, Buffer.alloc(-size & 3)])
json.buffers[0].byteLength = binData.length
const text = Buffer.from(JSON.stringify(json))
const paddedText = Buffer.concat([text, Buffer.alloc(-text.length & 3, 0x20)])
const header = Buffer.alloc(20)
header.write('glTF')
header.writeUInt32LE(2, 4)
header.writeUInt32LE(28 + paddedText.length + binData.length, 8)
header.writeUInt32LE(paddedText.length, 12)
header.write('JSON', 16)
const binHeader = Buffer.alloc(8)
binHeader.writeUInt32LE(binData.length)
binHeader.write('BIN\0', 4)
writeFileSync(
  new URL('ellen-scene.glb', assets),
  Buffer.concat([header, paddedText, binHeader, binData]),
)
console.log(
  `Packed four toon maps, two hand poses, ${motion.channels.length} idle and ${gesture.channels.length} Shy tracks into ellen-scene.glb`,
)
