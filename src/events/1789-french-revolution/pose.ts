import { Euler, Matrix4, Quaternion, Vector3 } from 'three'
import type { Piece } from './figure'

export type Action = 'watch' | 'call' | 'rally' | 'point' | 'duck' | 'march' | 'brace' | 'aim' | 'push'
export type Costume = {
  profile: 'long' | 'square' | 'round'
  hat: boolean
  skirt: boolean
  coat: boolean
  armed: boolean
  cloth: string
  sleeve: string
  legs: string
  hair: string
  skin: string
  brim: string
}
export type Draw = (piece: Piece, matrix: Matrix4, color: string) => void

const angles = new Euler(0, 0, 0, 'YXZ')
const torso = new Matrix4(), head = new Matrix4(), portrait = new Matrix4(), local = new Matrix4(), world = new Matrix4()
const start = new Vector3(), end = new Vector3(), joint = new Vector3(), pole = new Vector3()
const down = new Vector3(0, -1, 0), direction = new Vector3(), scale = new Vector3()
const turn = new Quaternion()
const across = new Vector3(), wrist = new Vector3(), thumb = new Vector3()
const cream = '#fff0d4'

// The hands and soles are the anchors. Resolve the elbow out and back,
// or the knee forward, in the plane of the limb and its bend direction.
function bend(length: number) {
  direction.subVectors(end, start)
  const half = direction.length() / 2
  direction.normalize()
  pole.addScaledVector(direction, -pole.dot(direction)).normalize()
  joint.lerpVectors(start, end, 0.5).addScaledVector(pole, Math.sqrt(Math.max(0, length * length - half * half)))
}

function segment(base: Matrix4, from: Vector3, to: Vector3, length: number) {
  direction.subVectors(to, from)
  scale.set(1, direction.length() / length, 1)
  turn.setFromUnitVectors(down, direction.normalize())
  return world.multiplyMatrices(base, local.compose(from, turn, scale))
}

export type Stance = {
  action: Action
  side: number
  lean: number
  twist: number
  glance: number
  step: number
  lift: number
  beat: number
  push: number
}

/** Feet and wheel grips stay in the ground frame while the spine bends and
 * the head looks up. Body measurements are local, facing along +z. */
export function pose(draw: Draw, base: Matrix4, costume: Costume, stance: Stance) {
  const { profile, skin, hair, cloth, sleeve, skirt, coat, armed } = costume
  const { action, lean, twist, glance, step, lift, beat, push } = stance
  const low = action === 'duck'
  const aim = action === 'aim'
  const shield = low && lean > 0.75
  const crouch = low ? (shield ? 0.068 : 0.038) : aim ? 0.036 : push * 0.026
  const hip = 0.251 - crouch - step * step * 1.8 + beat * 0.003
  const roll = low ? 0.19 * stance.side : -twist * 0.24
  torso.makeRotationFromEuler(angles.set(lean, twist, roll))
  start.set(0, -0.25, 0).applyMatrix4(torso)
  torso.setPosition(start.x, hip + start.y, start.z)
  world.multiplyMatrices(base, torso)
  draw('vest', world, cloth)
  draw('linen', world, cream)
  draw('neck', world, skin)

  // The waistband follows the turn. The hem lags behind the advancing leg.
  if (skirt || coat) {
    local.makeRotationY(step * 1.65 + twist * 0.36)
    local.scale(scale.set(1, hip / 0.25, 1 + push * 0.18 + Math.abs(step)))
    local.setPosition(0, 0, push * 0.008)
    world.multiplyMatrices(base, local)
    if (skirt) {
      draw('skirt', world, costume.legs)
      draw('apron', world, cream)
    } else draw('tails', world, cloth)
  }

  const look = low ? (shield ? 0.27 : -0.07) : aim ? 0.17 : action === 'rally' ? -0.38 : -0.17
  head.makeRotationFromEuler(angles.set(look - lean + 0.05 * beat, glance, -roll * 0.6 - 0.11 * glance))
    .setPosition(0, 0.496, 0.013).premultiply(torso)
  portrait.multiplyMatrices(base, head)
  draw(profile, portrait, skin)
  // Fit the crown under the hat while keeping the locks along the cheeks.
  if (costume.hat || skirt) {
    local.makeScale(skirt ? 0.885 : 0.96, 0.8, 0.95)
    draw(`${profile}Hair`, world.multiplyMatrices(portrait, local), hair)
  } else draw(`${profile}Hair`, portrait, hair)
  if (costume.hat) draw('hat', portrait, costume.brim)
  else if (skirt) draw('kerchief', portrait, cream)

  for (const side of [-1, 1]) {
    const active = side === stance.side
    const spread = low || aim ? 0.09 : 0.058 + 0.019 * push
    start.set(side * 0.038, hip, 0)
    end.set(side * spread, 0.029 + Math.max(0, lift * side), step * side)
    pole.set(side * 0.3, 0, 1)
    bend(0.114)
    // A long skirt covers the thigh. Keep the top of the stocking beneath
    // the pleats even on the deep bend of the leading knee.
    if (skirt) joint.lerp(start, 0.44)
    else draw('breeches', segment(base, start, joint, 0.111), costume.legs)
    draw('stocking', segment(base, joint, end, 0.115), '#ebd6b3')
    local.makeRotationFromEuler(angles.set(Math.max(0, side * lift * 9), side * 0.18, 0)).setPosition(end)
    draw('shoe', world.multiplyMatrices(base, local), '#402c28')

    start.set(side * 0.085, 0.391, 0).applyMatrix4(torso)
    // The free arm swings opposite the leading foot.
    end.set(side * 0.128, hip + 0.014 + beat * 0.009, 0.082 - side * step * 1.38)
    pole.set(side * 0.68, -1, -0.78)
    if (action === 'push') {
      // The wrist meets the iron tyre at two different heights. Release
      // the wheel and step aside before recoil.
      end.lerp(direction.set(side * 0.02, active ? 0.309 : 0.395, active ? 0.266 : 0.285), push)
    } else if (armed) {
      const elevate = aim ? 1.78 : action === 'march' ? 0.53 : 0.18 + 0.08 * beat
      const grip = aim ? 0.078 : 0.085
      local.makeRotationX(elevate).setPosition(0.061, aim ? 0.333 : 0.409, aim ? 0.147 : 0.116)
      if (side === 1) draw('staff', world.multiplyMatrices(base, local), '#774524')
      end.set(0, -side * grip, 0).applyMatrix4(local)
      if (aim && side === -1) end.x -= 0.022
    } else if (low && !shield) {
      // Some turn back to look, pulling a hand to the chest as they run.
      end.set(side * (active ? 0.022 : 0.154), hip + (active ? 0.102 : -0.012), active ? 0.16 : -0.046)
    } else if (shield) {
      end.set(side * (active ? 0.068 : 0.108), hip + (active ? 0.223 : 0.074), active ? 0.212 : 0.178)
    } else if (active) {
      switch (action) {
        case 'rally': end.set(side * 0.165, hip + 0.325, 0.074 + beat * 0.04); break
        case 'call':
          // Keep the palm beside the mouth even as the head turns.
          end.set(side * 0.065, -0.052, 0.083).applyMatrix4(head)
          break
        case 'point': end.set(side * 0.109, hip + 0.21 + beat * 0.038, 0.22); break
        case 'watch': end.set(side * 0.074, hip + 0.083, 0.097); break
        case 'march': end.set(side * 0.122, hip + 0.153, 0.161 - side * step * 0.52); break
      }
    } else if (action === 'call' || action === 'point') {
      end.set(side * 0.091, hip + 0.056, 0.021)
      pole.set(side, 0, -0.33)
    }
    bend(0.103)
    draw('sleeve', segment(base, start, joint, 0.1), sleeve)
    draw(coat ? 'coatArm' : 'arm', segment(base, joint, end, 0.102), coat ? cloth : skin)

    // Keep thumbs on the inside as the elbow turns. At the tyre spread the
    // fingers up the rim, with the palm flat against the metal.
    const open = !armed && (action === 'push' || shield || (active && (action === 'call' || action === 'point')))
    wrist.subVectors(joint, end).normalize()
    if (open && action === 'call') wrist.set(side * 0.16, -1, -0.12).transformDirection(head)
    if (push) wrist.lerp(direction.set(0, -1, active ? -0.09 : -0.39), push).normalize()
    across.set(-side, 0, 0).addScaledVector(wrist, side * wrist.x).normalize()
    thumb.crossVectors(across, wrist)
    local.makeBasis(across, wrist, thumb).setPosition(end)
    if (open && action === 'point') local.multiply(world.makeRotationY(side === 1 ? 2.7 : 0.42))
    if (push) local.multiply(world.makeRotationY(-side * 1.45 * push))
    draw(open ? 'palm' : 'hand', world.multiplyMatrices(base, local), skin)
  }
}
