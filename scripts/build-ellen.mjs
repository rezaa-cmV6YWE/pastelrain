import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'

import sharp from 'sharp'
import {
  AnimationClip,
  AnimationMixer,
  Euler,
  MathUtils,
  PropertyBinding,
  Quaternion,
  QuaternionKeyframeTrack,
  Vector3,
} from 'three'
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

function toonImage(name) {
  const image = toon.json.images.find((entry) => entry.name === name)
  assert(image, `Missing toon map: ${name}`)
  const view = toon.json.bufferViews[image.bufferView]
  const start = view.byteOffset ?? 0
  return { image, bytes: toon.bin.subarray(start, start + view.byteLength) }
}

function addTexture(image, bytes) {
  const source = json.images.length
  json.images.push({ ...image, bufferView: append(bytes) })
  return json.textures.push({ extensions: { EXT_texture_webp: { source } } }) - 1
}

function texture(name) {
  const { image, bytes } = toonImage(name)
  return addTexture(image, bytes)
}

/** Which of the five materials (red), how much matcap (green) and the hair's shine (blue), in one map. */
async function maskTexture(name, kinds, amounts) {
  const side = 1024
  const channel = (map, i, kernel) =>
    sharp(toonImage(map).bytes)
      .removeAlpha()
      .resize(side, side, { kernel })
      .extractChannel(i)
      .raw()
      .toBuffer()
  const [kind, amount, shine] = await Promise.all([
    channel(kinds, 0, 'nearest'),
    channel(amounts, 2, 'lanczos3'),
    channel(kinds, 2, 'lanczos3'),
  ])
  const out = Buffer.alloc(side * side * 3)
  for (let i = 0; i < side * side; i++) {
    // the middle of its fifth
    out[i * 3] = Math.floor((Math.min(kind[i], 254) / 255) * 5) * 51 + 25
    out[i * 3 + 1] = amount[i]
    // the lower half is faint noise on the cloth
    out[i * 3 + 2] = shine[i] > 128 ? shine[i] : 0
  }
  const bytes = await sharp(out, { raw: { width: side, height: side, channels: 3 } })
    .webp({ lossless: true, effort: 6 })
    .toBuffer()
  return addTexture({ name, mimeType: 'image/webp' }, bytes)
}

const matcap = texture('Eff_MatCap_019')
for (const material of json.materials) {
  const { textures: maps, colors: c, floats: f } = material.extras.game
  if (maps['_MatCapTex']) {
    const fade = f['_UseShadowFadeMask'] ? 'Fade' : ''
    const tones = (name) => ['', 2, 3, 4, 5].map((i) => c[`${name}${i}`].slice(0, 3))
    material.extras.rain = {
      surface: 'body',
      normal: texture(maps['_LightTex']),
      matcap,
      masks: await maskTexture(
        `${material.name}_masks`,
        maps['_OtherDataTex'],
        maps['_OtherDataTex2'],
      ),
      shadow: tones(`_Shadow${fade}Color`),
      half: tones(`_Shallow${fade}Color`),
      // only the tights mix their matcap in plainly
      sheer:
        f['_MatCapBlendMode4'] === 0
          ? {
              map: texture(maps['_MatCapTex4']),
              // the game's own 0.7 comes out too dark here
              tint: c['_MatCapColorTint4'].slice(0, 3).map((v) => v * 0.78),
            }
          : null,
    }
  } else if (maps['_EyeColorMap']) {
    material.extras.rain = { surface: 'eyes' }
  } else {
    material.extras.rain = { surface: 'face', matcap: texture(maps['_LightTex']) }
  }
}

async function loadRig(file) {
  const source = readFileSync(new URL(file, assets))
  const { scene, animations } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(Uint8Array.from(source).buffer, '')
  const clip = (name) => {
    const found = animations.find((entry) => entry.name === name)
    assert(found, `Missing ${name} in ${file}`)
    return found
  }
  return { scene, clip }
}

const [game, story] = await Promise.all([loadRig('ellen-anim.glb'), loadRig('ellen-anim-more.glb')])
const idle = story.clip('Idle (story)')
// her right hand from the one that closes on her weapon's handle
const handPoses = [
  [game.clip('Idle'), /^Bip001_L_(?:Finger\d{1,2}|Clavicle|UpperArm|Forearm|Hand)\.quaternion$/],
  [game.clip('Assist'), /^Bip001_R_Finger\d{1,2}\.quaternion$/],
]
const byName = new Map(
  json.nodes.map((node, i) => [PropertyBinding.sanitizeNodeName(node.name), i]),
)

const handRotation = new Quaternion()
let posedJoints = 0
for (const [clip, joints] of handPoses)
  for (const track of clip.tracks) {
    if (!joints.test(track.name)) continue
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

const paths = { quaternion: 'rotation', position: 'translation', scale: 'scale' }
const held = accessor(new Float32Array(1), 'SCALAR', 1, { min: [0], max: [0] })
const faceNode = json.nodes.findIndex((node) => node.name === 'Ellen_Face')
assert.notEqual(faceNode, -1, 'Missing Ellen_Face')

/** `clip`'s whole poses at 24 Hz, without the joints `skip` matches. */
function packClip(clip, name, skip, withFace = true) {
  const packed = { name, samplers: [], channels: [] }
  const addChannel = (sampler, target) =>
    packed.channels.push({ sampler: packed.samplers.push(sampler) - 1, target })
  const keys = Math.ceil(clip.duration * 24) + 1
  const keyTimes = Float32Array.from({ length: keys }, (_, i) => (i * clip.duration) / (keys - 1))
  const moving = accessor(keyTimes, 'SCALAR', keys, { min: [0], max: [clip.duration] })

  for (const track of clip.tracks) {
    const dot = track.name.lastIndexOf('.')
    const property = track.name.slice(dot + 1)
    const node = byName.get(track.name.slice(0, dot))
    if (!(property in paths) || skip.test(track.name) || node === undefined) continue

    const turns = property === 'quaternion'
    const width = turns ? 4 : 3
    const sample = track.createInterpolant()
    let values = new Float32Array(keys * width)
    for (const [index, time] of keyTimes.entries()) {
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
    const count = still ? 1 : keys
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
  assert(packed.channels.length, `No ${name} tracks matched the scene rig`)

  if (!withFace) return packed

  // one track per primitive of the face, all the same
  const face = clip.tracks.find((track) => track.name.endsWith('.morphTargetInfluences'))
  assert(face, `${name} has no face track`)
  assert.equal(face.values.length / face.times.length, 46, 'Unexpected face morph count')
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
  return packed
}

const at = (object) => object.getWorldPosition(new Vector3())
const facing = (object) => object.getWorldQuaternion(new Quaternion())

/** `base` hides her left hand behind the tail: it hangs over it here, with the hand of `fingers`, and she looks at us. */
function bakeShowcase(scene, base, fingers) {
  const joint = (name) => {
    const found = scene.getObjectByName(`Bip001_${name}`)
    assert(found, `Missing Bip001_${name}`)
    return found
  }
  const change = new Quaternion()

  function aim(object, tip, direction) {
    const local = facing(object).invert()
    const from = at(tip).sub(at(object)).normalize().applyQuaternion(local)
    const to = new Vector3(...direction).normalize().applyQuaternion(local)
    object.quaternion.multiply(change.setFromUnitVectors(from, to))
  }
  function turn(object, ...degrees) {
    const basis = facing(object)
    change.setFromEuler(new Euler(...degrees.map(MathUtils.degToRad)))
    object.quaternion.multiply(basis.clone().invert().multiply(change).multiply(basis))
  }

  const upperArm = joint('L_UpperArm')
  const forearm = joint('L_Forearm')
  const hand = joint('L_Hand')
  const knuckle = joint('L_Finger2')
  const neck = joint('Neck')
  const head = joint('Head')
  const handTracks = fingers.tracks
    .filter(({ name }) => /^Bip001_L_(Finger\d+|Hand)\.quaternion$/.test(name))
    .map((track) => ({
      object: scene.getObjectByName(track.name.slice(0, -'.quaternion'.length)),
      sample: track.createInterpolant(),
    }))
  const baked = [
    ...new Set([upperArm, forearm, hand, neck, head, ...handTracks.map(({ object }) => object)]),
  ].map((object) => ({ object, values: [] }))

  const mixer = new AnimationMixer(scene)
  const keys = Math.ceil(base.duration * 24) + 1
  const keyTimes = Array.from({ length: keys }, (_, i) => (i * base.duration) / (keys - 1))
  for (const time of keyTimes) {
    // the mixer doesn't write what hasn't changed, so what is posed below has to go back first
    mixer.stopAllAction()
    mixer.clipAction(base).play()
    mixer.setTime(time)
    for (const { object, sample } of handTracks) object.quaternion.fromArray(sample.evaluate(time))

    aim(upperArm, forearm, [0.15, -1, -0.3])
    aim(forearm, hand, [0.95, -0.2, 0.15])
    aim(hand, knuckle, [0.6, -0.6, 0.4])
    const along = at(knuckle).sub(at(hand)).normalize().applyQuaternion(facing(hand).invert())
    hand.quaternion.multiply(change.setFromAxisAngle(along, MathUtils.degToRad(-30)))
    turn(neck, 0, 10, 0)
    turn(head, 0, 20, 12)
    for (const { object, values } of baked) values.push(...object.quaternion.toArray())
  }

  const tracks = baked.map(
    ({ object, values }) =>
      new QuaternionKeyframeTrack(`${object.name}.quaternion`, keyTimes, values),
  )
  const replaced = new Set(tracks.map(({ name }) => name))
  return new AnimationClip(base.name, base.duration, [
    ...base.tracks.filter(({ name }) => !replaced.has(name)),
    ...tracks,
  ])
}

/** The part of `clip` between two moments when she is nearly the same, eased over its end into a loop. */
function cutLoop(clip, from, to) {
  const duration = to - from
  const keys = Math.round(duration * 24) + 1
  const keyTimes = Array.from({ length: keys }, (_, i) => (i * duration) / (keys - 1))
  const tracks = clip.tracks.map((track) => {
    const width = track.getValueSize()
    const sample = track.createInterpolant()
    const values = new Float32Array(keys * width)
    const first = Float32Array.from(sample.evaluate(from))
    const last = Float32Array.from(sample.evaluate(to))
    const turns = track instanceof QuaternionKeyframeTrack
    if (turns) correction.fromArray(last).invert().multiply(pose.fromArray(first))
    for (const [index, time] of keyTimes.entries()) {
      const key = sample.evaluate(from + time)
      const seam = MathUtils.smoothstep(time, duration - 0.6, duration)
      if (turns)
        pose
          .fromArray(key)
          .multiply(end.copy(zero).slerp(correction, seam))
          .toArray(values, index * width)
      else
        for (let i = 0; i < width; i++)
          values[index * width + i] = key[i] + (first[i] - last[i]) * seam
    }
    return new track.constructor(track.name, keyTimes, values)
  })
  return new AnimationClip(clip.name, duration, tracks)
}

const gesture = packClip(
  story.clip('Shy'),
  'Shy',
  // out of frame in the close-up, or driven by nothing the scene shows
  /Thigh|Calf|Foot|Toe|Ankle|Knee|Skirt|Tail|Belt|Wpn|Prop|Spring|PelvisF?_Fix/,
)
const showcase = packClip(
  bakeShowcase(game.scene, game.clip('Showcase 2'), game.clip('Showcase')),
  'Showcase',
  /Wpn|Prop/,
)
// her arms are down before and after this
const thinking = packClip(cutLoop(story.clip('Thinking'), 3.9, 7.9), 'Thinking', /Wpn|Prop/)
// one stride; the umbrella has her right arm, and the scene her face
const walk = packClip(
  cutLoop(game.clip('Walk'), 1.6875, 1.6875 + 13 / 12),
  'Walk',
  /Wpn|Prop|^Bip001_R_(?:UpperArm|Forearm|Hand|Finger)/,
  false,
)
// it starts and ends in the same pose; the umbrella has her right arm
const afk = packClip(
  game.clip('Idle (AFK)'),
  'AFK',
  /Wpn|Prop|^Bip001_R_(?:UpperArm|Forearm|Hand|Finger)/,
)
json.animations = [motion, gesture, showcase, thinking, walk, afk]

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
  `Packed seven toon maps, two hand poses, ${motion.channels.length} idle, ${gesture.channels.length} Shy, ${showcase.channels.length} Showcase, ${thinking.channels.length} Thinking, ${walk.channels.length} Walk and ${afk.channels.length} AFK tracks into ellen-scene.glb`,
)
