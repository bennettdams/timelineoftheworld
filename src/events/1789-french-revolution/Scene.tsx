import { useFrame } from '@react-three/fiber'
import { useCallback, useMemo, useRef, useState } from 'react'
import { CatmullRomCurve3, Matrix4, Vector3, type Group, type PointLight } from 'three'
import { cachedModel } from '../../scene/model'
import { approach, clamp01, ramp, seeded, usePlaying } from '../../scene/motion'
import { Paint, Part } from '../../scene/Part'
import { Puffs } from '../../scene/Puffs'
import { courtyard } from './daylight'
import { SceneFrame } from '../../scene/SceneFrame'
import type { SceneProps } from '../../scene/types'
import { Built, Contact } from '../../scene/Surface'
import { carriage, drawbridge, LOOKS, TOWER_HEIGHT, TOWERS, wheels as buildWheels } from './architecture'
import { Paris } from './Paris'
import { People, type GunTrack } from './People'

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
      camera={{ position: [7.3, 7.55, 28.8], target: [-1.23, 1.16, 6.6], minDistance: 1.95, maxDistance: 44, lowest: 0.06, fov: 32 }}
      lighting={courtyard}
      phase={() => ramp(position.current, 0, 1.2) + ramp(position.current, 1.2, 4.5)}
      fill={<hemisphereLight args={["#bcd6ff", "#ffdcc2", 0.52]} />}
      haze={{ color: '#d5dfea', zenith: '#6eaee3', near: 24, far: 48 }}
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
      <StreetFocus position={position} />
      <Paris />
      <Bridge id="outer-gate" z={9.23} length={1.83} open={step >= BRIDGE} playing={playing} labelAt={[0, 2.4, 0]} />
      <Bridge id="main-gate" z={1.14} length={1.75} open={step === SURRENDER} playing={playing} labelAt={[0, 2.4, 0]} />
      <Crowd step={step} playing={playing} />
      <Guards step={step} playing={playing} position={position} />
      <Garrison surrendered={step === SURRENDER} fighting={fighting} />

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

// Keep the initial skyline. As the viewer zooms, bring the pivot down to
// shoulder height so they can orbit the people instead of the empty gate.
function StreetFocus({ position }: { position: { current: number } }) {
  const offset = useMemo(() => new Vector3(), [])
  const focus = useMemo(() => new Vector3(), [])
  useFrame(({ controls, camera }) => {
    if (!controls || !('target' in controls) || !(controls.target instanceof Vector3)) return
    const target = controls.target
    const close = 1 - ramp(camera.position.distanceTo(target), 2, 20)
    const time = position.current
    const courtyard = ramp(time, 1, 1.53)
    const guns = ramp(time, 2.85, 3) - ramp(time, 3.46, 3.95)
    const arrival = paths[1].getPointAt(clamp01(travel(1, time)), focus)
    const x = (1 - courtyard) * 1.57 + guns * (arrival.x + 0.13) + 4.12 * (ramp(time, 2, 2.26) - ramp(time, 2.73, 3))
    const z = 14.8 - 9.1 * courtyard + guns * (arrival.z + 0.28 - 5.7)
    offset.set(-1.23, 1.16, 6.6).lerp(focus.set(x, 0.283, z), close).sub(target)
    target.add(offset)
    camera.position.add(offset)
  })
  return null
}

// Leave lanes beside the guns and room for the guards behind them.
function street(i: number, [a, b]: [number, number]) {
  const cell = Math.floor(i / 2)
  const row = Math.floor(cell / 12)
  const gap = [0.61, 0.71, 0.99, 1.24, 1.64, 2.13, 2.21, 2.16][row]
  const side = (i + cell) % 2 ? 1 : -1
  return {
    x: side * (0.25 + gap + (cell % 12 + a * 0.48) * (5.93 - gap) / 12),
    z: 11.46 + (row + b * 0.62) * 0.588,
  }
}

function Crowd({ step, playing }: { step: number; playing: boolean }) {
  const goal = useCallback(
    (i: number, [a, b]: [number, number]) => {
      // Some people stay in the street the whole day.
      if (step === GATHER || i % 5 === 0) return street(i, [a, b])
      // Scatter within staggered ranks so gestures stay visible from behind.
      const place = i - Math.floor(i / 5) - 1
      if (step === BRIDGE) return {
        x: -5.7 + (place % 19 + a * 0.57) * 0.616,
        z: 3.38 + (Math.floor(place / 19) + b * 0.52) * 0.6,
      }
      if (step === SURRENDER) return i % 3 === 0 ? { x: (a - 0.5) * 7, z: 3.2 + b * 4.6 } : { x: (a - 0.5) * 2, z: -2 - b * 4 }
      // Under fire, people keep away from the gate and stay close to the walls.
      const side = place % 2 ? 1 : -1
      const cell = Math.floor(place / 2)
      return {
        x: side * (3.02 + (cell % 8 + a * 0.4) * 0.44),
        z: 3.23 + (Math.floor(cell / 8) + b * 0.38) * 0.532,
      }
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
        start={street}
        underFire={step === SHOOTING || step === CANNONS}
        celebrating={step === SURRENDER}
        playing={playing}
        pace={step === SHOOTING ? 1.8 : 1.25}
      />
    </Part>
  )
}

function Guards({ step, playing, position }: { step: number; playing: boolean; position: { current: number } }) {
  const guns = useMemo(() => [-1, 1].map(() => ({ frame: new Matrix4(), effort: 1, distance: 0 })), [])
  const goal = useCallback(
    (i: number) => {
      const side = i % 2 ? 1 : -1
      const row = Math.floor(i / 2)
      if (step < CANNONS) return { x: side * (0.5 + (row % 4) * 0.4), z: 15.94 + Math.floor(row / 4) * 0.41 }
      return { x: side * (1.56 + (row % 4) * 0.34), z: 7.03 + Math.floor(row / 4) * 0.41 }
    },
    [step],
  )
  return (
    <Part id="guards" labelAt={[0, 1.5, step < CANNONS ? 15.7 : 6.6]}>
      <Cannon side={-1} step={step} playing={playing} position={position} track={guns[0]} />
      <Cannon side={1} step={step} playing={playing} position={position} track={guns[1]} />
      <People guns={guns} count={36} seed={14} clothes={['#2c4a86']} uniform goal={goal} start={goal} playing={playing} pace={1.4} />
    </Part>
  )
}

/** Soldiers behind the battlements of the two front towers and along the walls. */
function Garrison({ surrendered, fighting }: { surrendered: boolean; fighting: boolean }) {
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
        <People count={places.length} seed={82} clothes={['#3d5f9c', '#b0362f', '#3d5f9c', '#3d5f9c']} uniform stationed underFire={fighting} goal={post} start={post} playing={false} />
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

const paths = [-1, 1].map(side => new CatmullRomCurve3([
  new Vector3(side * 1.4, 0, 14.46),
  new Vector3(side * 0.29, 0, 12.35),
  new Vector3(0, 0, 9.6),
  new Vector3(side * 0.22, 0, 7.7),
  new Vector3(side * 0.87, 0, 4.65),
]))

// Stagger the crews through the narrow bridge. A paused scrub should
// show the same stride, hand placement and wheel rotation as playback.
function travel(side: number, time: number) {
  return ((time - CANNONS) * STEP_SECONDS[CANNONS] - (side === 1 ? 0 : 1.9)) / 6.6
}

type CannonProps = { side: 1 | -1; step: number; playing: boolean; position: { current: number }; track: GunTrack }

function Cannon({ side, step, playing, position, track }: CannonProps) {
  const gun = useMemo(makeCarriage, [])
  const axle = useMemo(makeWheels, [])
  const cannon = useRef<Group>(null)
  const wheels = useRef<Group>(null)
  const nextShot = useRef(2 + side)
  const recoil = useRef(0)
  const flash = useRef<PointLight>(null)
  const [firing, setFiring] = useState(false)
  const path = paths[side === 1 ? 1 : 0]

  useFrame((_, elapsed) => {
    const delta = playing ? Math.min(elapsed, 0.05) : 0
    const t = travel(side, position.current)
    const progress = clamp01(t)
    const group = cannon.current!
    path.getPointAt(progress, group.position)
    const heading = path.getTangentAt(progress)
    group.rotation.y = Math.PI + Math.atan2(-heading.x, -heading.z) * (1 - ramp(progress, 0.82, 1))
    group.updateMatrix()
    track.frame.copy(group.matrix)
    track.distance = progress * path.getLength()
    track.effort = 1 - ramp(t, 1, 1.105)
    wheels.current!.rotation.x = track.distance / 0.29

    const ready = step === CANNONS && t >= 1.105
    if (!ready) recoil.current = 0
    if (ready) {
      nextShot.current -= delta
      if (nextShot.current <= 0) {
        nextShot.current = 4
        recoil.current = 1
      }
    }
    recoil.current = Math.max(0, recoil.current - delta * 1.6)
    cannon.current!.position.z += recoil.current ** 2 * 0.35
    flash.current!.intensity = ready ? 18 * ramp(recoil.current, 0.76, 1) : 0
    const shouldFire = ready && recoil.current > 0.75
    if (shouldFire !== firing) setFiring(shouldFire)
  })

  return (
    <>
      <group ref={cannon}>
        <Built parts={gun} looks={LOOKS} />
        <Contact at={[0, 0.003, -0.25]} size={[0.98, 1.8]} opacity={0.31} />
        {[-0.267, 0.267].map(x => (
          <Contact key={x} at={[x, 0.004, 0]} size={[0.24, 0.52]} opacity={0.55} />
        ))}
        <group ref={wheels} position={[0, 0.29, 0]}>
          <Built parts={axle} looks={LOOKS} />
        </group>
      </group>
      <pointLight ref={flash} position={[side * 0.87, 0.5, 4]} color="#ffad46" intensity={0} distance={4.5} />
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
