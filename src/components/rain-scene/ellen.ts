import * as THREE from 'three'

const { degToRad: deg, clamp, damp, lerp } = THREE.MathUtils
const awayYaw = 198
const lookYaw = 22
/** the most the tail trails her, in looks over her shoulder */
const maxLag = 1.6
export const handleRadius = 0.0117
/** which way she walks off, 0 being towards us */
export const walkYaw = -40

/** A joint's own value, where the opening's pose finds it, a clip's track for it and its first key. */
type Layer<T> = { value: T; rest: T; sample: THREE.Interpolant; first: T }
type Layers = {
  turned: Layer<THREE.Quaternion>[]
  moved: Layer<THREE.Vector3>[]
  expressions: { weights: number[]; sample: THREE.Interpolant; first: Float32Array }[]
}

const position = (joint: THREE.Object3D) => joint.getWorldPosition(new THREE.Vector3())
const rotation = (joint: THREE.Object3D) => joint.getWorldQuaternion(new THREE.Quaternion())

export function poseEllen(
  model: THREE.Group,
  idle: THREE.AnimationClip,
  shy: THREE.AnimationClip,
  showcase: THREE.AnimationClip,
  thinking: THREE.AnimationClip,
  walk: THREE.AnimationClip,
  afk: THREE.AnimationClip,
) {
  // she leans after she has turned
  model.rotation.order = 'ZYX'
  const jointNamed = (name: string) => {
    const joint = model.getObjectByName(name)
    if (!joint) throw new Error(`Ellen's rig is missing ${name}`)
    return joint
  }
  const bone = (name: string) => jointNamed(`Bip001_${name}`)
  const delta = new THREE.Quaternion()
  const angles = new THREE.Euler()

  function turnJoint(joint: THREE.Object3D) {
    const rest = joint.quaternion.clone()
    const basis = rotation(joint)
    const inverse = basis.clone().invert()
    return (x: number, y: number, z: number) => {
      delta.setFromEuler(angles.set(deg(x), deg(y), deg(z)))
      joint.quaternion.copy(rest).multiply(inverse).multiply(delta).multiply(basis)
    }
  }

  function aim(joint: THREE.Object3D, end: THREE.Object3D, x: number, y: number, z: number) {
    const inverse = rotation(joint).invert()
    const from = position(end).sub(position(joint)).normalize().applyQuaternion(inverse)
    const to = new THREE.Vector3(x, y, z).normalize().applyQuaternion(inverse)
    joint.quaternion.multiply(delta.setFromUnitVectors(from, to))
  }

  const spineJoint = bone('Spine1')
  const chestJoint = bone('Spine2')
  const neckJoint = bone('Neck')
  const headJoint = bone('Head')
  const spine = turnJoint(spineJoint)
  const chest = turnJoint(chestJoint)
  const neck = turnJoint(neckJoint)
  const head = turnJoint(headJoint)
  const headBasis = rotation(headJoint)
  const lightDirection = new THREE.Vector3()
  const forearm = bone('R_Forearm')
  const hand = bone('R_Hand')
  const knuckle = bone('R_Finger2')
  const pelvis = bone('Pelvis')
  const freeShoulder = bone('L_Clavicle')
  const freeArm = bone('L_UpperArm')
  aim(freeArm, bone('L_Forearm'), 0.32, -1, -0.36)
  const freeRest = freeArm.quaternion.clone()
  const shoulderInPelvis = rotation(pelvis).invert().multiply(rotation(freeShoulder))
  const shoulderFrame = new THREE.Quaternion()
  const pelvisFrame = new THREE.Quaternion()
  aim(bone('R_UpperArm'), forearm, -0.62, -1, 0.39)
  aim(forearm, hand, 0.28, 0.77, 0.89)
  aim(hand, knuckle, -0.24, 0.04, 1)

  const along = position(knuckle).sub(position(hand)).normalize()
  const across = position(bone('R_Finger1')).sub(position(bone('R_Finger4')))
  across.projectOnPlane(along).normalize()
  const up = new THREE.Vector3(0, 1, 0).projectOnPlane(along).normalize()
  delta.setFromUnitVectors(across, up)
  const palmBasis = rotation(hand)
  hand.quaternion.multiply(palmBasis.clone().invert().multiply(delta).multiply(palmBasis))

  const inward = up.clone().cross(along)
  // Fit the barrel inside the authored grip in the palm's coordinate frame.
  const grip = hand.worldToLocal(
    position(knuckle).addScaledVector(along, -0.0214).addScaledVector(inward, 0.037),
  )

  function flex(name: string, angle: number) {
    const joint = bone(name)
    const axis = up.clone().applyQuaternion(rotation(joint).invert())
    joint.quaternion.multiply(delta.setFromAxisAngle(axis, deg(angle)))
  }

  // The authored grip held a different prop; fit the loose finger pads to this barrel.
  flex('R_Finger01', -9)
  flex('R_Finger1', 30)
  flex('R_Finger11', 3)
  flex('R_Finger41', -6)

  const wristRest = hand.quaternion.clone()
  const wristInverse = rotation(hand).invert()
  const palmForward = along.clone().applyQuaternion(wristInverse)
  const forearmForward = hand.position.clone().normalize()
  const shaft = up
    .addScaledVector(along, 0.95)
    .addScaledVector(inward, -0.48)
    .normalize()
    .applyQuaternion(wristInverse)
  const parentFrame = new THREE.Quaternion()
  const wristFrame = new THREE.Quaternion()
  const shaftDirection = new THREE.Vector3()
  const palmProjected = new THREE.Vector3()
  const forearmProjected = new THREE.Vector3()

  // These tail joints are siblings, so bending the tail has to move their centers as well.
  const tailJoints = Array.from({ length: 7 }, (_, i) => jointNamed(`Skn_Tail_0${i}`))
  const tailOrigin = tailJoints[0].position.clone()
  const tailBasis = rotation(spineJoint)
  const tailInverse = tailBasis.clone().invert()
  const tailPoint = new THREE.Vector3()
  const segment = new THREE.Vector3()
  const bend = new THREE.Quaternion()
  const tail = tailJoints.map((joint, i) => ({
    joint,
    span: tailJoints[i + 1]?.position.clone().sub(joint.position),
    distance: i / (tailJoints.length - 1),
  }))
  let rootTurn = 0
  let tipTurn = 0

  const posed = new Set([spineJoint, chestJoint, neckJoint, headJoint, freeArm])
  const layers = idle.tracks.map((track) => {
    const joint = jointNamed(track.name.slice(0, -'.quaternion'.length))
    return {
      joint,
      rest: posed.has(joint) ? null : joint.quaternion.clone(),
      sample: new THREE.QuaternionLinearInterpolant(track.times, track.values, 4),
    }
  })
  const face: { weights: number[]; blink: number; smile: number }[] = []
  model.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    const blink = object.morphTargetDictionary?.Fac_Eye_Close
    const smile = object.morphTargetDictionary?.Fac_Mth_Smile
    const weights = object.morphTargetInfluences
    if (weights && blink !== undefined && smile !== undefined) face.push({ weights, blink, smile })
  })

  // Unkeyed tail joints also have to return to rest before the bend is applied.
  const animated = new Set(layers.map(({ joint }) => joint))
  const unkeyedTail = tail
    .filter(({ joint }) => !animated.has(joint))
    .map(({ joint }) => ({ joint, rest: joint.quaternion.clone() }))

  function layersOf(clip: THREE.AnimationClip): Layers {
    const turned: Layers['turned'] = []
    const moved: Layers['moved'] = []
    const expressions: Layers['expressions'] = []
    for (const track of clip.tracks) {
      const dot = track.name.lastIndexOf('.')
      const joint = jointNamed(track.name.slice(0, dot))
      const property = track.name.slice(dot + 1)
      if (property === 'quaternion') {
        const sample = new THREE.QuaternionLinearInterpolant(track.times, track.values, 4)
        const first = new THREE.Quaternion().fromArray(track.values)
        turned.push({ value: joint.quaternion, rest: joint.quaternion.clone(), sample, first })
      } else if (property === 'position' || property === 'scale') {
        const sample = new THREE.LinearInterpolant(track.times, track.values, 3)
        const first = new THREE.Vector3().fromArray(track.values)
        moved.push({ value: joint[property], rest: joint[property].clone(), sample, first })
      } else {
        const weights = (joint as THREE.Mesh).morphTargetInfluences!
        const sample = new THREE.LinearInterpolant(track.times, track.values, weights.length)
        expressions.push({ weights, sample, first: track.values.slice(0, weights.length) })
      }
    }
    return { turned, moved, expressions }
  }
  /** her umbrella arm as the opening poses it, for the walk and after */
  const umbrellaArm: { joint: THREE.Object3D; rest: THREE.Quaternion; at: THREE.Vector3 }[] = []
  model.traverse((joint) => {
    if (/^Bip001_R_(?:UpperArm|Forearm|Hand|Finger)/.test(joint.name))
      umbrellaArm.push({ joint, rest: joint.quaternion.clone(), at: joint.position.clone() })
  })
  const shyLayers = layersOf(shy)
  const showcaseLayers = layersOf(showcase)
  const thinkingLayers = layersOf(thinking)
  const walkLayers = layersOf(walk)
  const afkLayers = layersOf(afk)
  const clips = [shyLayers, showcaseLayers, thinkingLayers, walkLayers, afkLayers]
  const umbrellaShoulder = bone('R_Clavicle')
  const umbrellaUpperArm = bone('R_UpperArm')
  for (const { value, first } of afkLayers.turned) value.copy(first)
  /** her umbrella shoulder as AFK starts, seen from the model */
  const shoulderWaiting = rotation(model).invert().multiply(rotation(umbrellaShoulder))
  for (const { value, rest } of afkLayers.turned) value.copy(rest)
  const goal = new THREE.Quaternion()
  const offset = new THREE.Vector3()
  /** how far shut her eyes are */
  let lids = 0

  /** Moves her pose this `part` of the way into a clip's first key, and that `raise` of the way on into the clip at `phase`. */
  function blend(clip: Layers, phase: number, part: number, raise: number) {
    for (const { value, sample, first } of clip.turned)
      value.slerp(goal.copy(first).slerp(delta.fromArray(sample.evaluate(phase)), raise), part)
    for (const { value, sample, first } of clip.moved)
      value.lerp(offset.fromArray(sample.evaluate(phase)).lerp(first, 1 - raise), part)
    for (const { weights, sample, first } of clip.expressions) {
      const key = sample.evaluate(phase)
      for (let i = 0; i < weights.length; i++)
        weights[i] = lerp(weights[i], lerp(first[i], key[i], raise), part)
    }
  }

  return {
    /**
     * Moves the pose of `update` this `part` of the way into Shy's first key, arms down, that `raise` of the
     * way on into the clip at `time`, and her around to `yaw`.
     */
    shy(time: number, part: number, raise: number, spin: number, yaw: number) {
      model.rotation.y = lerp(model.rotation.y, deg(360 + yaw), spin)
      blend(shyLayers, time % shy.duration, part, raise)
    },
    /** Moves the pose of `shy` this `part` of the way into Showcase, and her around to her left side, leaning back. */
    showcase(time: number, part: number, spin: number) {
      model.rotation.y = lerp(model.rotation.y, deg(360 - 118), spin)
      model.rotation.z = deg(-15 * spin)
      blend(showcaseLayers, time % showcase.duration, part, 1)
    },
    /** Moves the pose of `showcase` this `part` of the way into Thinking, and her around to face us, upright. */
    thinking(time: number, part: number, spin: number) {
      model.rotation.y = lerp(model.rotation.y, deg(360), spin)
      model.rotation.z = lerp(model.rotation.z, 0, spin)
      blend(thinkingLayers, time % thinking.duration, part, 1)
    },
    /**
     * Moves the pose of `thinking` this `part` of the way into Walk, her right arm back to the umbrella, and
     * her around to walk off to our left, looking where she goes.
     */
    walk(time: number, part: number, spin: number) {
      model.rotation.y = lerp(model.rotation.y, deg(360 + walkYaw), spin)
      blend(walkLayers, time % walk.duration, part, 1)
      for (const { joint, rest, at } of umbrellaArm) {
        joint.quaternion.slerp(rest, part)
        joint.position.lerp(at, part)
      }
      for (const { weights, blink, smile } of face)
        for (let i = 0; i < weights.length; i++) {
          const goes = i === blink ? lids : i === smile ? 0.35 * (1 - lids) : 0
          weights[i] = lerp(weights[i], goes, part)
        }
    },
    /** Moves the pose of `walk` this `part` of the way into AFK, her umbrella arm as it is, and her around to face us. */
    afk(time: number, part: number, spin: number) {
      model.rotation.y = lerp(model.rotation.y, deg(360), spin)
      blend(afkLayers, time % afk.duration, part, 1)
      // steady while her chest turns, which would swing the pole across her eyes
      umbrellaShoulder.getWorldQuaternion(shoulderFrame).invert()
      shoulderFrame.multiply(model.getWorldQuaternion(goal)).multiply(shoulderWaiting)
      umbrellaUpperArm.quaternion.premultiply(delta.identity().slerp(shoulderFrame, part))
    },
    /** Puts the handle in her hand and its place in `origin`, her wrist this much `held` to the shaft. */
    attachUmbrella(origin: THREE.Vector3, shaftUp: THREE.Vector3, held = 1) {
      forearm.getWorldQuaternion(parentFrame)
      wristFrame.multiplyQuaternions(parentFrame, wristRest)
      shaftDirection.copy(shaft).applyQuaternion(wristFrame)
      wristFrame.premultiply(delta.setFromUnitVectors(shaftDirection, shaftUp))

      // Rolling around the shaft preserves the grip while relaxing the wrist.
      palmProjected.copy(palmForward).applyQuaternion(wristFrame).projectOnPlane(shaftUp)
      forearmProjected.copy(forearmForward).applyQuaternion(parentFrame).projectOnPlane(shaftUp)
      const cos = palmProjected.dot(forearmProjected)
      const sin = shaftUp.dot(shaftDirection.crossVectors(palmProjected, forearmProjected))
      wristFrame.premultiply(delta.setFromAxisAngle(shaftUp, Math.atan2(sin, cos)))
      hand.quaternion.slerp(goal.multiplyQuaternions(parentFrame.invert(), wristFrame), held)
      hand.updateWorldMatrix(false, false)
      origin.copy(grip).applyMatrix4(hand.matrixWorld)
    },
    update(
      turn: number,
      time: number,
      dt: number,
      follow: THREE.Vector2,
      blink: number,
      still: boolean,
      /** how far she is about to be spun by `shy`, for the tail to trail behind */
      spin: number,
    ) {
      lids = blink
      // what only the clips move goes back first
      for (const { turned, moved } of clips) {
        for (const { value, rest } of turned) value.copy(rest)
        for (const { value, rest } of moved) value.copy(rest)
      }
      model.rotation.y = deg(awayYaw + lookYaw * turn)
      model.rotation.z = 0
      const shoulders = turn ** 1.16
      const glance = 1 - (1 - turn) ** 1.25
      spine(-1.5 * shoulders, shoulders * 10, 1.5 * shoulders)
      chest(-1.4 * shoulders, shoulders * 17, -2 * shoulders)
      neck(4 * (1 - glance), glance * 30, 0)
      head(4 - glance * (8 + follow.y * 4), glance * (48 + follow.x * 7), glance * 4)

      const phase = time % idle.duration
      freeArm.quaternion.copy(freeRest)
      for (const { joint, rest, sample } of layers) {
        if (rest) joint.quaternion.copy(rest)
        joint.quaternion.multiply(delta.fromArray(sample.evaluate(phase)))
      }
      // The arm hangs by the hip rather than following the chest's twist.
      freeShoulder.getWorldQuaternion(shoulderFrame).invert()
      pelvis.getWorldQuaternion(pelvisFrame)
      freeArm.quaternion.premultiply(shoulderFrame.multiply(pelvisFrame).multiply(shoulderInPelvis))
      for (const { joint, rest } of unkeyedTail) joint.quaternion.copy(rest)

      // in looks over her shoulder, like `turn`
      const heading = lerp(turn, (360 - awayYaw) / lookYaw, spin)
      rootTurn = still ? heading : damp(rootTurn, heading, 10, dt)
      tipTurn = still ? heading : damp(tipTurn, rootTurn, 5, dt)
      tailPoint.copy(tailOrigin)
      for (const { joint, span, distance } of tail) {
        const lag = clamp(lerp(rootTurn, tipTurn, distance) - heading, -maxLag, maxLag)
        delta.setFromEuler(angles.set(deg(-18 - 15 * distance + 5 * lag), deg(lag * lookYaw), 0))
        bend.copy(tailInverse).multiply(delta).multiply(tailBasis)
        joint.position.copy(tailPoint)
        joint.quaternion.premultiply(bend)
        if (span) tailPoint.add(segment.copy(span).applyQuaternion(bend))
      }

      for (const { expressions } of clips) for (const { weights } of expressions) weights.fill(0)
      for (const expression of face) {
        expression.weights[expression.blink] = blink
        expression.weights[expression.smile] = turn * 0.26 * (1 - blink)
      }
    },
    orientFace(light: THREE.Vector3, target: THREE.Vector2) {
      headJoint.getWorldQuaternion(delta).invert()
      lightDirection.copy(light).applyQuaternion(delta).applyQuaternion(headBasis)
      target.set(lightDirection.x, lightDirection.z).normalize()
    },
  }
}
