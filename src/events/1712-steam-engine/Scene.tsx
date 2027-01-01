import { Glow } from '../../scene/Glow'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { Color, CircleGeometry, PlaneGeometry, PerspectiveCamera, type Group, type Mesh, type PointLight } from 'three'
import { cachedModel } from '../../scene/model'
import { approach, ramp, seeded, usePlaying } from '../../scene/motion'
import { placed, Trees } from '../../scene/nature'
import { Part } from '../../scene/Part'
import { Puffs } from '../../scene/Puffs'
import { block, ground, lighting } from '../../scene/lighting'
import { SceneFrame } from '../../scene/SceneFrame'
import { Built, Contact, Surface } from '../../scene/Surface'
import { bumps, landscape } from '../../scene/terrain'
import type { SceneProps } from '../../scene/types'
import { Water } from '../../scene/Water'
import { Chain, Embers, Fire, Spray, SteamFill, Stream } from './effects'
import { LOOKS } from './looks'
import * as models from './models'
import { ARM, CYLINDER, PIVOT_Y } from './models'

/** One full stroke runs from 0 to 1. These are the points where each step begins. */
const STEP_STARTS = [0, 0.44, 0.58, 0.68]
const STROKE_SECONDS = 6

const FOV = 34
const SWING = 0.26 // how far the beam tips, in radians
const PISTON_MIDDLE = 4.3
const ROD_MIDDLE = 3.55
const WATER = '#6eafcd'

const stepAt = (phase: number) => STEP_STARTS.findLastIndex((start) => phase >= start)

/** Between the stroke (0 to 1) and the position in the step player (0 to 4), where all steps are equally long. */
const toPosition = (phase: number) => {
  const step = stepAt(phase)
  const start = STEP_STARTS[step]
  return step + (phase - start) / ((STEP_STARTS[step + 1] ?? 1) - start)
}
const toPhase = (position: number) => {
  const step = Math.floor(position)
  const start = STEP_STARTS[step]
  return start + (position - step) * ((STEP_STARTS[step + 1] ?? 1) - start)
}

// The hearth moves with its assembly. Only the fixed pier and yard return daylight.
const yard = lighting({
  center: [0, 4.5, 0], size: [22, 11, 16], capture: [-2.4, 3.4, 0.72],
  sky: '#a7ccff', sun: { from: [-1, 0.88, 0.32], color: '#ffe5bb', strength: 3.9 },
  reflectors: [
    ground(-0.3, '#bbb66a'),
    block([-5.6, -0.27, -2.1], [1.8, 0.03, 2.5], LOOKS.paving.tint),
    block([-0.59, 0, -1], [0.59, PIVOT_Y - 0.4, 1], LOOKS.brick.tint),
  ],
})

export default function Scene(props: SceneProps) {
  const [playing, setPlaying] = usePlaying()
  const [apart, setApart] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [step, setStep] = useState(0)
  const phase = useRef(0)
  const position = useRef(0)
  /** Set when a single step was chosen: the engine runs to the end of it, then stops. */
  const stopAt = useRef<number | null>(null)

  return (
    <SceneFrame
      {...props}
      camera={{ position: [3.1, 4.65, 17.45], target: [-0.6, 3.95, 0], minDistance: 4, maxDistance: 26, lowest: 0.02, fov: FOV }}
      lighting={yard}
      fill={<hemisphereLight args={['#b9d8ff', '#ffd8a9', 0.84]} />}
      haze={{ color: '#ffe7ca', zenith: '#86bbec', near: 22, far: 59 }}
      shadowSize={22}
      shadowCenter={[0, 3, 0]}
      step={step}
      position={position}
      onScrub={(target) => {
        phase.current = toPhase(target)
        stopAt.current = null
        setStep(Math.floor(target))
        setApart(0)
        setPlaying(false)
      }}
      onChooseStep={(chosen) => {
        phase.current = STEP_STARTS[chosen]
        stopAt.current = (STEP_STARTS[chosen + 1] ?? 1) - 0.002
        setStep(chosen)
        setApart(0)
        setPlaying(true)
      }}
      playing={playing && apart === 0}
      onPlayingChange={(next) => {
        stopAt.current = null
        if (next) setApart(0)
        setPlaying(next)
      }}
      notice={
        apart > 0
          ? { title: 'Taken apart', text: 'Hover over a part to see its name, or select it to read what it does.' }
          : undefined
      }
      tools={
        <>
          <label>
            Take apart
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={apart}
              onChange={(event) => {
                setApart(Number(event.target.value))
                setPlaying(false)
              }}
            />
          </label>
          <label>
            Speed
            <input type="range" min={0.25} max={2} step={0.05} value={speed} onChange={(event) => setSpeed(Number(event.target.value))} />
          </label>
        </>
      }
    >
      <Engine
        apart={apart}
        playing={playing && apart === 0}
        speed={speed}
        step={step}
        phase={phase}
        position={position}
        stopAt={stopAt}
        onStep={setStep}
        onStop={() => setPlaying(false)}
      />
    </SceneFrame>
  )
}

const buildEngine = cachedModel(() => ({
  wall: models.wall(),
  boiler: models.boiler(),
  valveBody: models.valveBody(),
  valveHandle: models.valveHandle(),
  cylinder: models.cylinder(),
  posts: models.posts(),
  piston: models.piston(),
  tank: models.tank(),
  beam: models.beam(),
  link: models.link(),
  pumpRod: models.pumpRod(),
  shaft: models.shaft(),
  embers: models.lumps(21, (random) => ({ at: [(random() - 0.5) * 0.84, 0.21 + random() * 0.07, 0.55 + random() * 0.62], size: 0.055 + random() * 0.04 }), 21),
}))

type EngineProps = {
  apart: number
  playing: boolean
  speed: number
  step: number
  phase: { current: number }
  position: { current: number }
  stopAt: { current: number | null }
  onStep: (step: number) => void
  onStop: () => void
}

function Engine({ apart, playing, speed, step, phase, position, stopAt, onStep, onStop }: EngineProps) {
  const spread = useRef<Group>(null)
  const amount = useRef(0)
  const beam = useRef<Group>(null)
  const piston = useRef<Group>(null)
  const rod = useRef<Group>(null)
  const pistonChain = useRef(PISTON_MIDDLE)
  const rodChain = useRef(ROD_MIDDLE)
  const steam = useRef<Mesh>(null)
  const jet = useRef<Group>(null)
  const valve = useRef<Group>(null)
  const air = useRef<Group>(null)
  const spout = useRef<Mesh>(null)
  const fire = useRef<PointLight>(null)
  const together = apart === 0

  const built = useMemo(buildEngine, [])
  const tankWater = useMemo(() => new CircleGeometry(0.58, 40).rotateX(-Math.PI / 2), [])
  const shaftWater = useMemo(() => new CircleGeometry(0.43, 32).rotateX(-Math.PI / 2), [])
  const troughWater = useMemo(() => new PlaneGeometry(0.9, 1.44).rotateX(-Math.PI / 2), [])

  // Every exploded part remembers its offset in userData. See `Exploded` below.
  useFrame(({ clock, camera }, elapsed) => {
    const delta = Math.min(elapsed, 0.05)
    if (playing) {
      const next = phase.current + (delta * speed) / STROKE_SECONDS
      if (stopAt.current !== null && next >= stopAt.current) {
        phase.current = stopAt.current
        stopAt.current = null
        onStop()
      } else {
        phase.current = next % 1
      }
      const current = stepAt(phase.current)
      if (current !== step) onStep(current)
    }

    position.current = toPosition(phase.current)

    amount.current = approach(amount.current, apart, 9, delta)
    if (Math.abs(amount.current - apart) < 0.001) amount.current = apart
    // Leave room above the beam even at the high end of its stroke.
    const fov = FOV + amount.current * 3
    if (camera instanceof PerspectiveCamera && camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    for (const child of spread.current!.children) {
      const offset = child.userData.offset as [number, number, number] | undefined
      if (offset) child.position.set(offset[0] * amount.current, offset[1] * amount.current, offset[2] * amount.current)
    }

    const p = phase.current
    const lift = ramp(p, 0, 0.44) - ramp(p, 0.68, 0.96) // 0 = piston at the bottom, 1 = at the top
    const angle = (lift * 2 - 1) * SWING
    beam.current!.rotation.z = -angle
    const pistonY = PISTON_MIDDLE + ARM * angle
    const rodY = ROD_MIDDLE - ARM * angle
    piston.current!.position.y = pistonY
    rod.current!.position.y = rodY
    pistonChain.current = pistonY + 0.8
    rodChain.current = rodY + 1.9

    const base = CYLINDER.bottom + 0.06
    const density = Math.min(1, 0.35 + ramp(p, 0, 0.2)) * (1 - ramp(p, 0.48, 0.66))
    stretch(steam.current!, base, pistonY - 0.12)
    steam.current!.userData.amount = density
    steam.current!.visible = together && density > 0.01

    const spraying = together && p > 0.46 && p < 0.63
    jet.current!.visible = spraying
    jet.current!.userData.height = ramp(p, 0.46, 0.5) * (pistonY - base) * 0.92
    valve.current!.rotation.z = approach(valve.current!.rotation.z, p < 0.44 ? 0 : Math.PI / 2, 12, delta)

    air.current!.visible = together && p > 0.62 && p < 0.97
    air.current!.position.y = pistonY + 0.5 + (playing ? Math.sin(clock.elapsedTime * 9) * 0.06 : 0)

    const flow = ramp(p, 0.7, 0.76) * (1 - ramp(p, 0.92, 0.99))
    spout.current!.visible = together && flow > 0.02
    spout.current!.scale.set(1, 1, flow)

    const flicker = playing ? Math.sin(clock.elapsedTime * 13) * 0.5 + Math.sin(clock.elapsedTime * 29) * 0.3 : 0
    fire.current!.intensity = 5.6 + 1.6 * flicker
  })

  return (
    <group ref={spread}>
      <Yard />

      <Exploded by={[0, 0, -2.2]}>
        <Contact at={[0, 0.042, 0]} size={[3.5, 4.5]} />
        <Built parts={built.wall} looks={LOOKS} />
      </Exploded>

      <Exploded by={[-0.5, 0, 1.4]}>
        <Contact at={[-ARM, 0.042, 0]} size={[5.2, 4.6]} />
        <Part id="boiler" hotspot position={[-ARM, 0, 0]} labelAt={[0, 1.7, 1.25]}>
          <Built parts={built.boiler} looks={LOOKS} />
          <Embers parts={built.embers} playing={playing} />
          <Fire playing={playing} />
          <Glow at={[0, 0.49, 1.4]} size={2.55} color="#ff802d" opacity={0.75} />
          <pointLight ref={fire} position={[0, 0.42, 1.45]} color="#ff681b" distance={4.5} decay={1.8} />
        </Part>
      </Exploded>

      <Exploded by={[-0.5, 0.35, 2.3]}>
        <Part id="steam-valve" position={[-ARM, 0, 0]} labelAt={[0.2, 2.2, 1.5]}>
          <Built parts={built.valveBody} looks={LOOKS} />
          <group ref={valve} position={[0, 2.75, 1.38]}>
            <Built parts={built.valveHandle} looks={LOOKS} />
          </group>
        </Part>
      </Exploded>

      <Exploded by={[-0.5, 0.75, 0]}>
        <Part id="cylinder" position={[-ARM, CYLINDER.bottom, 0]} labelAt={[-0.95, 1.2, 0.6]}>
          <Built parts={built.cylinder} looks={LOOKS} />
        </Part>
      </Exploded>
      <group position={[-ARM, 0, 0]} visible={together}>
        <Built parts={built.posts} looks={LOOKS} />
      </group>

      <SteamFill ref={steam} playing={playing} />

      <Exploded by={[-0.5, 1.75, 1.6]}>
        <group ref={piston} position={[-ARM, PISTON_MIDDLE, 0]}>
          <Part id="piston" labelAt={[-0.95, 0.35, 0.6]}>
            <Built parts={built.piston} looks={LOOKS} />
          </Part>
        </group>
      </Exploded>

      {/* Air pressing on the piston */}
      <group ref={air} position={[-ARM, 0, 0]}>
        {[-0.42, 0, 0.42].map((x) => (
          <group key={x} position={[x, 0, x === 0 ? 0.45 : 0.25]}>
            <mesh position={[0, 0.45, 0]} raycast={() => null}>
              <cylinderGeometry args={[0.045, 0.045, 0.5, 14]} />
              <meshBasicMaterial color={ARROW} />
            </mesh>
            <mesh position={[0, 0.1, 0]} rotation-x={Math.PI} raycast={() => null}>
              <coneGeometry args={[0.13, 0.28, 20]} />
              <meshBasicMaterial color={ARROW} />
            </mesh>
          </group>
        ))}
      </group>

      <Exploded by={[-1.3, 0.3, 1.2]}>
        <Part id="water-jet" position={[-5.1, 5.29, 0]} labelAt={[0, 1.26, 0.6]}>
          <Built parts={built.tank} looks={LOOKS} />
          <Water geometry={tankWater} color={WATER} playing={playing} position={[0, 0.84, 0]} detail={4} />
        </Part>
      </Exploded>

      <Spray ref={jet} playing={playing} />

      <Exploded by={[0, 0.9, 0]}>
        <group ref={beam} position={[0, PIVOT_Y, 0]}>
          <Part id="beam" hotspot labelAt={[0, 0.95, 0.5]}>
            <Built parts={built.beam} looks={LOOKS} />
          </Part>
        </group>
      </Exploded>

      <Chain side={-1} parts={built.link} end={pistonChain} length={2.84} visible={together} />
      <Chain side={1} parts={built.link} end={rodChain} length={2.48} visible={together} />

      <Exploded by={[1, 0, 0.6]}>
        <group ref={rod} position={[ARM, ROD_MIDDLE, 0]}>
          <Part id="pump-rod" labelAt={[0.75, 0.9, 0.3]}>
            <Built parts={built.pumpRod} looks={LOOKS} />
          </Part>
        </group>
      </Exploded>

      {/* Top of the mine shaft, where the water comes out */}
      <group position={[ARM, 0, 0]}>
        <Built parts={built.shaft} looks={LOOKS} />
        <Water geometry={shaftWater} color={WATER} playing={playing} position={[0, 1.2, 0]} detail={5} />
        <group position={[1.08, 1.06, 0]}>
          <Stream ref={spout} playing={playing} />
        </group>
        <Water geometry={troughWater} color={WATER} playing={playing} position={[1.72, 0.34, 0]} detail={5} ripples={0.6} />
      </group>

      {/* Smoke from the chimney */}
      <Puffs
        rate={together ? 6 : 0}
        playing={playing}
        life={5.5}
        color="#fff4e5"
        density={0.66}
        spread={3.5}
        emit={() => ({ at: [-ARM - 0.9, 2.75, -1.1], drift: [-0.4 + Math.random() * 0.2, 0.75 + Math.random() * 0.4, -0.35 + Math.random() * 0.25], size: 0.16 + Math.random() * 0.14 })}
      />
      {/* Steam leaking around the valve */}
      <Puffs
        rate={together ? 5 : 0}
        playing={playing}
        life={1.8}
        color="#f1f3f4"
        density={0.22}
        spread={3}
        emit={() => ({ at: [-ARM + (Math.random() - 0.5) * 0.5, 2.55, 0.3], drift: [(Math.random() - 0.5) * 0.3, 0.35, 0.3 + Math.random() * 0.2], size: 0.09 + Math.random() * 0.08 })}
      />
    </group>
  )
}

/** Brighter than white, so it stays white in the finished picture. */
const ARROW = [4, 4, 4] as unknown as string

/** The ground around the pit: paving, mud, coal, grass and the hills behind. */
const buildYard = cachedModel(() => {
  const height = (x: number, z: number) => {
    const away = Math.hypot(x * 0.8, z)
    const rough = Math.max(0, Math.min(1, (away - 7) / 10))
    const hills = ramp(away, 10, 36)
    return -0.06 + bumps(x, z) * 0.21 * rough + hills * (3.4 + 2.9 * bumps(x * 0.6, z * 0.55))
  }
  const land = landscape({ size: 44, reach: 120, divisions: 76, height, tile: 1 })
  const points = land.getAttribute('position')
  const colors = land.getAttribute('color')
  const meadow = new Color('#b5bd63')
  const color = new Color()
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i)
    const z = points.getZ(i)
    const distance = Math.hypot(x * 0.58, z) + bumps(x, z)
    color.set('#e5c595').lerp(meadow, ramp(distance, 4.2, 9.5)).multiplyScalar(0.94 + bumps(x, z) * 0.16)
    colors.setXYZ(i, color.r, color.g, color.b)
  }
  const things = models.yard()
  const coal = models.lumps(
    52,
    (random) => {
      const turn = random() * 6.28
      const far = Math.sqrt(random())
      return { at: [-6.3 + Math.cos(turn) * far * 1.25, 0.03 + (1 - far) * 0.72 * random() ** 0.35, 0.2 + Math.sin(turn) * far * 1.05], size: 0.13 + random() * 0.17 }
    },
    22,
  )
  const random = seeded(1712)
  const trees = Array.from({ length: 32 }, (_, i) => {
    const turn = i * 2.4
    // Keep the trees in front of the yard beyond the orbit controls.
    const radius = (Math.cos(turn) > 0.25 ? 16 : 0) + 14 + random() * 20
    const x = Math.cos(turn) * radius
    const z = Math.sin(turn) * radius
    return placed(x, height(x, z) - 0.2, z, turn, 0.78 + random() * 0.86)
  })
  return { land, things, coal, trees }
})

function Yard() {
  const { land, things, coal, trees } = useMemo(buildYard, [])
  return (
    <group>
      <mesh geometry={land} receiveShadow>
        <Surface look={LOOKS.earth} />
      </mesh>
      <Built parts={things} looks={LOOKS} />
      <Built parts={coal} looks={LOOKS} />
      <Contact at={[-11.4, 0.02, -5.8]} size={[11, 8]} opacity={0.28} />
      <Contact at={[9.6, 0.02, -6.5]} size={[10, 7]} opacity={0.27} />
      <Contact at={[-6.3, -0.04, 0.2]} size={[3.8, 3.2]} />
      <Contact at={[3.2, -0.04, 0]} size={[6, 4]} />
      <Trees copies={trees} />
    </group>
  )
}

/** Moves its content by the given offset as the engine is taken apart. */
function Exploded({ by, children }: { by: [number, number, number]; children: ReactNode }) {
  return <group userData={{ offset: by }}>{children}</group>
}

function stretch(mesh: Mesh, bottom: number, top: number) {
  mesh.scale.y = Math.max(0.001, top - bottom)
  mesh.position.y = (top + bottom) / 2
}
