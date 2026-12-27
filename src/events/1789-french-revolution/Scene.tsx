import { useFrame } from '@react-three/fiber'
import { useCallback, useMemo, useRef, useState } from 'react'
import { CatmullRomCurve3, Vector3, type Group } from 'three'
import { cachedModel } from '../../scene/model'
import { approach, seeded, usePlaying } from '../../scene/motion'
import { Paint, Part } from '../../scene/Part'
import { Puffs } from '../../scene/Puffs'
import { SceneFrame } from '../../scene/SceneFrame'
import type { SceneProps } from '../../scene/types'
import { Built } from '../../scene/Surface'
import { carriage, drawbridge, LOOKS, TOWER_HEIGHT, TOWERS, wheels as buildWheels } from './architecture'
import { Paris } from './Paris'
import { People } from './People'

/** Index of each step in details.json. */
const GATHER = 0
const BRIDGE = 1
const SHOOTING = 2
const CANNONS = 3
const SURRENDER = 4

/** How long each step plays, in seconds. */
const STEP_SECONDS = [11, 12, 13, 20, 14]

export default function Scene(props: SceneProps) {
  const [playing, setPlaying] = usePlaying()
  const [step, setStep] = useState(GATHER)
  const [ended, setEnded] = useState(false)
  const position = useRef(0)
  const fighting = step === SHOOTING || step === CANNONS

  const goTo = (target: number) => {
    position.current = target
    setStep(Math.floor(target))
    setEnded(false)
  }

  return (
    <SceneFrame
      {...props}
      camera={{ position: [7.3, 7.55, 28.8], target: [-1.23, 1.16, 6.6], minDistance: 7, maxDistance: 44, lowest: 0.06, fov: 32 }}
      sun={{ from: [-1.2, 1, 0.73], color: '#ffe2b7', strength: 3.1 }}
      haze={{ color: '#c4d2f6', near: 25, far: 45 }}
      shadowSize={22}
      shadowCenter={[0, 1, 4]}
      step={step}
      position={position}
      onChooseStep={goTo}
      onScrub={goTo}
      playing={playing}
      ended={ended}
      onPlayingChange={(next) => {
        if (ended) goTo(0)
        setPlaying(next)
      }}
    >
      <DayClock
        position={position}
        // The day waits while someone is reading about a part.
        running={playing && !ended && props.selectedId === null}
        step={step}
        onStep={setStep}
        onEnd={() => setEnded(true)}
      />
      <Paris />
      <Bridge id="outer-gate" z={9.23} length={1.83} open={step >= BRIDGE} playing={playing} labelAt={[0, 2.4, 0]} />
      <Bridge id="main-gate" z={1.14} length={1.75} open={step === SURRENDER} playing={playing} labelAt={[0, 2.4, 0]} />
      <Crowd step={step} playing={playing} />
      <Guards step={step} playing={playing} />
      <Garrison surrendered={step === SURRENDER} />
      <Cannon side={-1} step={step} playing={playing} />
      <Cannon side={1} step={step} playing={playing} />

      {/* Shots from the towers and from the courtyard */}
      <Puffs
        rate={fighting ? 13 : 0}
        playing={playing}
        flash
        life={2.6}
        emit={() => {
          const side = Math.random() < 0.5 ? -1 : 1
          return {
            at: [side * (1.2 + Math.random() * 1.8), TOWER_HEIGHT + 0.35, 0.9 + Math.random() * 0.2],
            drift: [Math.random() * 0.4 - 0.2, 0.25, 1],
            size: 0.18 + Math.random() * 0.26,
          }
        }}
      />
      <Puffs
        rate={fighting ? 11 : 0}
        playing={playing}
        flash
        life={2.2}
        emit={() => {
          const side = Math.random() < 0.5 ? -1 : 1
          return {
            at: [side * (3 + Math.random() * 3.6), 0.55, 3.6 + Math.random() * 4.5],
            drift: [Math.random() * 0.3 - 0.15, 0.4, -0.8],
            size: 0.12 + Math.random() * 0.18,
          }
        }}
      />
    </SceneFrame>
  )
}

type DayClockProps = { position: { current: number }; running: boolean; step: number; onStep: (step: number) => void; onEnd: () => void }

/** Moves the day forward, from one step to the next. */
function DayClock({ position, running, step, onStep, onEnd }: DayClockProps) {
  useFrame((_, elapsed) => {
    if (!running) return
    const next = position.current + Math.min(elapsed, 0.05) / STEP_SECONDS[step]
    if (next >= STEP_SECONDS.length) {
      position.current = STEP_SECONDS.length
      onEnd()
      return
    }
    position.current = next
    if (Math.floor(next) !== step) onStep(Math.floor(next))
  })
  return null
}

type BridgeProps = { id: string; z: number; length: number; open: boolean; playing: boolean; labelAt: [number, number, number] }

/** A drawbridge, hinged at its lower edge. */
function Bridge({ id, z, length, open, playing, labelAt }: BridgeProps) {
  const deck = useMemo(() => drawbridge(length), [length])
  const hinge = useRef<Group>(null)
  const speed = useRef(0)
  useFrame((_, elapsed) => {
    const delta = Math.min(elapsed, 0.05)
    const target = open ? Math.PI / 2 : 0.04
    const angle = hinge.current!.rotation.x
    if (!playing) {
      hinge.current!.rotation.x = target
    } else if (open) {
      // Falls faster and faster, then lands with a small bounce.
      speed.current += delta * 5
      let next = angle + speed.current * delta
      if (next > target) {
        next = target
        speed.current = speed.current > 0.4 ? -speed.current * 0.22 : 0
      }
      hinge.current!.rotation.x = next
    } else {
      speed.current = 0
      hinge.current!.rotation.x = approach(angle, target, 3, delta)
    }
  })
  return (
    <Part id={id} position={[0, 0, z]} labelAt={labelAt}>
      <group ref={hinge} rotation-x={0.04}>
        <Built parts={deck} looks={LOOKS} />
      </group>
    </Part>
  )
}

function Crowd({ step, playing }: { step: number; playing: boolean }) {
  const goal = useCallback(
    (i: number, [a, b]: [number, number]) => {
      const street = { x: (a - 0.5) * 12, z: 11.5 + b * 4.75 }
      // Some people stay in the street the whole day.
      if (step === GATHER || i % 5 === 0) return street
      if (step === BRIDGE) return { x: (a - 0.5) * 12, z: 3.4 + b * 4.6 }
      if (step === SURRENDER) return i % 3 === 0 ? { x: (a - 0.5) * 7, z: 3.2 + b * 4.6 } : { x: (a - 0.5) * 2, z: -2 - b * 4 }
      // Under fire, people keep away from the gate and stay close to the walls.
      const side = a < 0.5 ? -1 : 1
      return { x: side * (2.9 + (Math.abs(a - 0.5) * 2) ** 0.7 * 3.6), z: 3.2 + b * 5 }
    },
    [step],
  )
  return (
    <Part id="crowd" hotspot labelAt={[0, 1.6, step === GATHER ? 14 : 5.5]}>
      <People
        count={190}
        seed={1789}
        clothes={['#cd4c2b', '#324e91', '#ffeacc', '#884736', '#dfa039', '#506487', '#ffdfa8', '#b05244']}
        goal={goal}
        start={(_, [a, b]) => ({ x: (a - 0.5) * 12, z: 11.5 + b * 4.75 })}
        playing={playing}
        pace={step === SHOOTING ? 1.8 : 1.25}
      />
    </Part>
  )
}

function Guards({ step, playing }: { step: number; playing: boolean }) {
  const goal = useCallback(
    (i: number) => {
      const side = i % 2 ? 1 : -1
      const row = Math.floor(i / 2)
      if (step < CANNONS) return { x: side * (0.5 + (row % 4) * 0.4), z: 15.26 + Math.floor(row / 4) * 0.38 }
      return { x: side * (1.05 + (row % 5) * 0.34), z: 6.9 + Math.floor(row / 5) * 0.42 }
    },
    [step],
  )
  return (
    <Part id="guards" labelAt={[0, 1.5, step < CANNONS ? 15.7 : 6.6]}>
      <People count={36} seed={14} clothes={['#2c4a86']} uniform goal={goal} start={goal} playing={playing} pace={1.4} />
    </Part>
  )
}

/** Soldiers behind the battlements of the two front towers and along the walls. */
function Garrison({ surrendered }: { surrendered: boolean }) {
  const places = useMemo(() => {
    const random = seeded(82)
    return Array.from({ length: 34 }, (_, i) => {
      const [x, z] = TOWERS[i % 4]
      const turn = (Math.floor(i / 4) + random() * 0.3) * Math.PI / 4.5
      return { x: x + Math.sin(turn) * 0.62, z: z + Math.cos(turn) * 0.62 }
    })
  }, [])
  const post = (i: number) => places[i]
  return (
    <Part id="garrison" labelAt={[-2.2, TOWER_HEIGHT + 1.3, 0]}>
      <group position={[0, TOWER_HEIGHT, 0]}>
        <People count={places.length} seed={82} clothes={['#3d5f9c', '#b0362f', '#3d5f9c', '#3d5f9c']} uniform stationed goal={post} start={post} playing={false} />
      </group>
      <group position={[2.2, TOWER_HEIGHT + 0.2, 0]} visible={surrendered}>
        <mesh position={[0, 0.95, 0]} castShadow>
          <cylinderGeometry args={[0.03, 0.03, 1.9, 8]} />
          <Paint color="#5f4a36" />
        </mesh>
        <mesh position={[0.5, 1.55, 0]} castShadow>
          <boxGeometry args={[0.95, 0.6, 0.02]} />
          <Paint color="#ffffff" />
        </mesh>
      </group>
    </Part>
  )
}

const makeCarriage = cachedModel(carriage)
const makeWheels = cachedModel(buildWheels)

function Cannon({ side, step, playing }: { side: 1 | -1; step: number; playing: boolean }) {
  const gun = useMemo(makeCarriage, [])
  const axle = useMemo(makeWheels, [])
  const cannon = useRef<Group>(null)
  const wheels = useRef<Group>(null)
  const progress = useRef(0)
  const nextShot = useRef(2 + side)
  const recoil = useRef(0)
  const [firing, setFiring] = useState(false)
  const path = useMemo(
    () =>
      new CatmullRomCurve3([
        new Vector3(side * 1.4, 0, 14.66),
        new Vector3(side * 0.2, 0, 12.6 + side * 0.9),
        new Vector3(0, 0, 9.6),
        new Vector3(side * 0.3, 0, 8),
        new Vector3(side * 0.87, 0, 4.65),
      ]),
    [side],
  )

  useFrame((_, elapsed) => {
    const delta = playing ? Math.min(elapsed, 0.05) : 0
    const target = step >= CANNONS ? 1 : 0
    // One cannon is slower than the other, so they do not meet in the gate.
    const direction = Math.sign(target - progress.current)
    progress.current = playing
      ? Math.min(1, Math.max(0, progress.current + direction * delta * (side === 1 ? 0.16 : 0.115)))
      : target
    const t = progress.current
    path.getPoint(t, cannon.current!.position)
    // The barrel points at the fortress. On curves the cannon turns with the path.
    const heading = path.getTangent(Math.min(0.98, t))
    cannon.current!.rotation.y = Math.PI + Math.atan2(-heading.x, -heading.z) * (1 - t)
    wheels.current!.rotation.x = -t * 40

    const ready = step === CANNONS && t === 1
    if (ready) {
      nextShot.current -= delta
      if (nextShot.current <= 0) {
        nextShot.current = 4
        recoil.current = 1
      }
    }
    recoil.current = Math.max(0, recoil.current - delta * 1.6)
    cannon.current!.position.z += recoil.current ** 2 * 0.35
    const shouldFire = ready && recoil.current > 0.75
    if (shouldFire !== firing) setFiring(shouldFire)
  })

  return (
    <>
      <Part id="guards">
        <group ref={cannon}>
          <Built parts={gun} looks={LOOKS} />
          <group ref={wheels} position={[0, 0.29, 0]}>
            <Built parts={axle} looks={LOOKS} />
          </group>
        </group>
      </Part>
      <Puffs
        rate={firing ? 60 : 0}
        playing={playing}
        flash
        life={2.2}
        emit={() => ({
          at: [side * 0.87, 0.5, 4.0],
          drift: [(Math.random() - 0.5) * 0.7, 0.3 + Math.random() * 0.4, -1.3 - Math.random() * 0.9],
          size: 0.16 + Math.random() * 0.22,
        })}
      />
    </>
  )
}
