import * as THREE from 'three'

const { degToRad: deg, damp, lerp } = THREE.MathUtils
const lookYaw = 22
export const handleRadius = 0.0117

const position = (joint: THREE.Object3D) => joint.getWorldPosition(new THREE.Vector3())
const rotation = (joint: THREE.Object3D) => joint.getWorldQuaternion(new THREE.Quaternion())

export function poseEllen(model: THREE.Group, idle: THREE.AnimationClip) {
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

  return {
    attachUmbrella(origin: THREE.Vector3, shaftUp: THREE.Vector3) {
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
      hand.quaternion.multiplyQuaternions(parentFrame.invert(), wristFrame)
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
    ) {
      model.rotation.y = deg(198 + lookYaw * turn)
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

      rootTurn = still ? turn : damp(rootTurn, turn, 10, dt)
      tipTurn = still ? turn : damp(tipTurn, rootTurn, 5, dt)
      tailPoint.copy(tailOrigin)
      for (const { joint, span, distance } of tail) {
        const lag = lerp(rootTurn, tipTurn, distance) - turn
        delta.setFromEuler(angles.set(deg(-18 - 15 * distance + 5 * lag), deg(lag * lookYaw), 0))
        bend.copy(tailInverse).multiply(delta).multiply(tailBasis)
        joint.position.copy(tailPoint)
        joint.quaternion.premultiply(bend)
        if (span) tailPoint.add(segment.copy(span).applyQuaternion(bend))
      }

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
