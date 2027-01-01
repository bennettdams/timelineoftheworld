import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { CanvasTexture, Color, CylinderGeometry, DoubleSide, Matrix4, Object3D, RepeatWrapping, Vector3, type Group, type InstancedMesh, type Mesh, type MeshBasicMaterial } from 'three'
import { approach, clamp01, ramp, usePlaying } from '../../scene/motion'
import { Paint, Part } from '../../scene/Part'
import { ground, lighting } from '../../scene/lighting'
import { SceneFrame } from '../../scene/SceneFrame'
import { Built, Contact } from '../../scene/Surface'
import { TextSprite } from '../../scene/TextSprite'
import type { SceneProps } from '../../scene/types'
import { ANGLE, bendable, bendPoint, globeSlice, landing, LENGTH, openSector, sector, sunAt, TRUE_BEND } from './geometry'
import { land, looks, rod, rodLooks, ROD_HEIGHT, ROD_Z, WELL_DEPTH, WELL_X } from './model'
import { Sun, SUN_RADIUS } from './Sun'

const SECONDS = [15, 9, 9, 9, 9, 11]
const FLOOR = -4.6
/** In the close view the ground bends this many times more than it should. */
const EXAGGERATED = 3

const stades = (value: number) => (Math.round(value / 1000) * 1000).toLocaleString('en')

/** What the visitor finds out by bending the ground. `curve` is 1 for the shadow that was measured. */
function experiment(curve: number) {
  if (curve === 0) {
    return { title: 'Flat ground: no shadow', text: 'The parallel rays meet both rods head-on. This cannot be our world, because the rod in Alexandria did cast a shadow.' }
  }
  const angle = 7.2 * curve
  const result = `A shadow angle of ${angle.toFixed(1)} degrees fits ${Number((360 / angle).toFixed(1))} times into a circle. That makes ${stades((360 / angle) * 5000)} stades around.`
  const verdict = curve === 1 ? 'This matches the shadow in Alexandria.' : curve < 1 ? 'This world is too big.' : 'This world is too small.'
  return { title: curve === 1 ? 'The bend that fits' : curve < 1 ? 'Too flat' : 'Too curved', text: `${result} ${verdict}` }
}

/** The first step starts this many degrees before noon, about ten past nine. */
const MORNING = -42
/** Where noon falls within the first step. */
const NOON = 0.6
const AFTERNOON = 20
/** Degrees between two lighting phases. Close enough that the light keeps to the path of the sun. */
const PHASE = 14

/** The sun climbs to noon and goes slightly past it, so that the shadow is seen to grow again. Every later step takes place at noon. */
function hourAt(at: number) {
  if (at < NOON) return MORNING * (1 - at / NOON)
  return AFTERNOON * (ramp(at, 0.66, 0.8) - ramp(at, 0.88, 1))
}

/** When the tip of the shadow is marked on the ground, and where the sun is then. */
const MARKS = [-40, -32, -24, -16, -8, 0, 8, 16].map((hour) => ({
  sun: sunAt(hour),
  noon: hour === 0,
  // The second case finds the moment in the soft curve of `ramp`.
  at: hour <= 0 ? NOON * (1 - hour / MORNING) : 0.66 + 0.14 * (0.5 - Math.sin(Math.asin(1 - (2 * hour) / AFTERNOON) / 3)),
}))

const sunlight = (hour: number, color: string) => {
  const { x, y, z } = sunAt(hour)
  // A light exactly overhead has no sideways direction for its shadow camera.
  return { from: [x, y, z || 0.0001] as [number, number, number], color, strength: 3.13 }
}

// A broad diffuse return follows the sand colour. The single key follows the
// drawn sun and stays overhead when the visitor flattens the model or opens the sector.
const daylight = lighting({
  center: [0, 2.5, -1], size: [23, 11, 17], capture: [0, 2, 0], sky: '#c4e1ff',
  sun: sunlight(MORNING, '#ffdda0'),
  later: [sunlight(-28, '#ffe6b4'), sunlight(-14, '#ffedc4'), sunlight(0, '#fff0cc'), sunlight(14, '#fff0cc'), sunlight(28, '#ffedc4')],
  reflectors: [ground(-1.3, looks.sand.tint)],
})

export default function Scene(props: SceneProps) {
  const [playing, setPlaying] = usePlaying()
  const [step, setStep] = useState(0)
  const [ended, setEnded] = useState(false)
  /** Set while the visitor bends the ground by hand. */
  const [curve, setCurve] = useState<number | null>(null)
  const position = useRef(0)
  const hour = useRef(MORNING)
  /** The camera follows the story. When the visitor moves it, it waits for the next step. */
  const guided = useRef(true)
  const running = playing && !ended && curve === null && props.selectedId === null

  function seek(at: number) {
    position.current = at
    setStep(Math.floor(at))
    setEnded(false)
    setCurve(null)
    guided.current = true
  }

  // Whoever asks about a rod gets a closer look at it.
  useEffect(() => {
    if (props.selectedId === 'rod') guided.current = true
  }, [props.selectedId])

  return (
    <SceneFrame
      {...props}
      camera={{ position: SHOTS.opening.from, target: SHOTS.opening.to, minDistance: 5, maxDistance: 32, lowest: 0.02 }}
      // The model proves the point only if the light really falls along the drawn rays.
      lighting={daylight}
      phase={() => (hour.current - MORNING) / PHASE}
      fill={<hemisphereLight args={['#c4e8ff', '#ffcc98', 0.87]} />}
      haze={{ color: '#a8d7d2', zenith: '#74bbef', near: 24, far: 62 }}
      shadowSize={9.5}
      shadowCenter={[-0.6, 0, -1.5]}
      step={step}
      position={position}
      playing={running}
      ended={ended && curve === null}
      onScrub={(at) => {
        props.onSelect(null)
        seek(at)
        setPlaying(false)
      }}
      onChooseStep={(chosen) => {
        seek(chosen)
        setPlaying(true)
      }}
      onPlayingChange={(next) => {
        props.onSelect(null)
        setCurve(null)
        if (ended) seek(0)
        if (next) guided.current = true
        setPlaying(next)
      }}
      notice={curve === null ? undefined : experiment(curve)}
      tools={
        <label>
          Bend the ground
          <input
            type="range"
            min={0}
            max={1.6}
            step={0.05}
            value={curve ?? 1}
            onChange={(event) => {
              props.onSelect(null)
              setPlaying(false)
              // Both rods should be in view.
              if (curve === null) guided.current = true
              setCurve(Number(event.target.value))
            }}
          />
        </label>
      }
    >
      <Contact at={[-0.6, FLOOR + 0.01, -1.5]} size={[18, 8]} opacity={0.46} />
      <mesh position-y={FLOOR} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[220, 220]} />
        <Paint color="#3d7f8b" />
      </mesh>
      <Director position={position} guided={guided} close={curve !== null || props.selectedId !== null} rod={props.selectedId === 'rod'} />
      <World
        position={position}
        hour={hour}
        step={step}
        running={running}
        // The parts belong to the close view, so selecting one goes back to it.
        close={curve !== null || props.selectedId !== null}
        curve={curve}
        showDistance={props.selectedId === 'distance'}
        onStep={(next) => {
          setStep(next)
          guided.current = true
        }}
        onEnd={() => {
          setEnded(true)
          setPlaying(false)
        }}
      />
    </SceneFrame>
  )
}

type Shot = { from: [number, number, number]; to: [number, number, number] }

const SHOTS = {
  /** The whole strip with the sun above it. */
  opening: { from: [-1.8, 7.8, 19.6], to: [0, 2.6, -0.6] },
  alexandria: { from: [-3.7, 4.6, 5], to: [-4.7, 1.55, -1.2] },
  syene: { from: [3.4, 5.9, 7.4], to: [4.9, 2.95, -1.1] },
  /** Leaves room below for the centre of the Earth. */
  globe: { from: [-1.8, 8.6, 18.4], to: [0, 1.3, -0.6] },
} satisfies Record<string, Shot>

/** Moves in on a rod while its shadow is described, and back out in between. */
function shotAt(at: number, close: boolean, rod: boolean): Shot {
  const alexandria = close ? Number(rod) : ramp(at, 0.13, 0.32) - ramp(at, 0.86, 1) + ramp(at, 2.04, 2.2) - ramp(at, 2.86, 3)
  const syene = close ? 0 : ramp(at, 1.12, 1.3) - ramp(at, 1.88, 2.04)
  const globe = close ? 0 : ramp(at, 4, 4.3)
  const weights = { alexandria, syene, globe, opening: 1 - alexandria - syene - globe }
  const shot: Shot = { from: [0, 0, 0], to: [0, 0, 0] }
  for (const name of Object.keys(weights) as (keyof typeof weights)[]) {
    for (let i = 0; i < 3; i++) {
      shot.from[i] += SHOTS[name].from[i] * weights[name]
      shot.to[i] += SHOTS[name].to[i] * weights[name]
    }
  }
  return shot
}

type Controls = { target: Vector3 } & Record<'addEventListener' | 'removeEventListener', (type: 'start' | 'end', listener: () => void) => void>

/** Dragging or zooming takes over from the guided camera. A click on a part does not. */
function Director({ position, guided, close, rod }: { position: RefObject<number>; guided: RefObject<boolean>; close: boolean; rod: boolean }) {
  const camera = useThree((state) => state.camera)
  const controls = useThree((state) => state.controls) as unknown as Controls | null
  const [still] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const held = useRef(false)
  const goal = useMemo(() => new Vector3(), [])

  useEffect(() => {
    if (!controls) return
    const before = new Vector3()
    const hold = () => {
      held.current = true
      before.copy(camera.position)
    }
    const release = () => {
      held.current = false
      if (before.distanceTo(camera.position) > 0.02) guided.current = false
    }
    controls.addEventListener('start', hold)
    controls.addEventListener('end', release)
    return () => {
      controls.removeEventListener('start', hold)
      controls.removeEventListener('end', release)
    }
  }, [camera, controls, guided])

  useFrame((_, elapsed) => {
    if (!guided.current || held.current || !controls) return
    const { from, to } = shotAt(position.current, close, rod)
    const follow = still ? 1 : 1 - Math.exp(-5 * Math.min(elapsed, 0.1))
    camera.position.lerp(goal.set(...from), follow)
    controls.target.lerp(goal.set(...to), follow)
  })
  return null
}

type WorldProps = {
  position: RefObject<number>
  /** Where the sun is, in degrees from noon. */
  hour: RefObject<number>
  step: number
  running: boolean
  close: boolean
  curve: number | null
  showDistance: boolean
  onStep: (step: number) => void
  onEnd: () => void
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** Zooming looks even when every moment multiplies the size by the same amount. */
const zoom = (a: number, b: number, t: number) => a * (b / a) ** t

const WEDGE_RADIUS = 7.6
const GLOBE_RADIUS = 4

/** Everything that changes between the close view and the whole globe. x and y are the ground in Syene. */
type View = { hour: number; curve: number; exaggerated: number; scale: number; x: number; y: number; rod: number; away: number }

function viewAt(at: number, close: boolean, curve: number | null): View {
  const flat = ramp(at, 3.12, 3.42) - ramp(at, 3.68, 3.95)
  const back = close ? 0 : ramp(at, 4, 4.42)
  const globe = close ? 0 : ramp(at, 5, 5.3)
  const wedge = WEDGE_RADIUS * TRUE_BEND * EXAGGERATED
  return {
    hour: close ? 0 : hourAt(at),
    curve: curve ?? (close ? 1 : 1 - flat),
    exaggerated: zoom(EXAGGERATED, 1, globe),
    scale: zoom(zoom(1, wedge, back), GLOBE_RADIUS * TRUE_BEND, globe),
    x: mix(mix(4.7, 1.5, back), 0.2, globe),
    y: mix(mix(2.35, 4.45, back), 5, globe),
    rod: mix(mix(1, 1.9, back), 7.5, globe),
    away: back,
  }
}

function World({ position, hour, step, running, close, curve, showDistance, onStep, onEnd }: WorldProps) {
  const models = useMemo(() => {
    const { ground, well, alexandria, distance } = land()
    return { ground: bendable(ground), well: bendable(well), alexandria: bendable(alexandria), distance: bendable(distance) }
  }, [])
  const shapes = useMemo(() => ({
    tip: sector(),
    centre: sector(),
    wedge: sector(),
    ...globeSlice(),
    // Rays are stretched upwards from the ground, and the extended rods downwards.
    mainRay: new CylinderGeometry(0.032, 0.032, 1, 8, 1, true).translate(0, 0.5, 0),
    ray: new CylinderGeometry(0.02, 0.02, 1, 8, 1, true).translate(0, 0.5, 0),
    mark: new CylinderGeometry(0.05, 0.055, 0.03, 16),
    noonMark: new CylinderGeometry(0.085, 0.09, 0.04, 20),
    line: new CylinderGeometry(0.028, 0.028, 1, 8).translate(0, -0.5, 0),
  }), [])
  const streaks = useMemo(rayTexture, [])
  const glow = useMemo(glowTexture, [])
  useEffect(() => () => {
    Object.values(models).forEach((model) => model.dispose())
    Object.values(shapes).forEach((shape) => shape.dispose())
    streaks.dispose()
    glow.dispose()
  }, [models, shapes, streaks, glow])

  const view = useRef<View | null>(null)
  const bent = useRef(-1)
  const model = useRef<Group>(null)
  const syene = useRef<Group>(null)
  const alexandria = useRef<Group>(null)
  const beam = useRef<Mesh>(null)
  const rays = useRef<Group>(null)
  const sun = useRef<Group>(null)
  const shadows = useRef<Group>(null)
  const marks = useRef<Group>(null)
  const noonLabel = useRef<Group>(null)
  const tip = useRef<Mesh>(null)
  const tipLabel = useRef<Group>(null)
  const lines = useRef<Group>(null)
  const centre = useRef<Mesh>(null)
  const centreLabel = useRef<Group>(null)
  const wedge = useRef<Mesh>(null)
  const distanceLabel = useRef<Group>(null)
  const shells = useRef<InstancedMesh>(null)
  const faces = useRef<InstancedMesh>(null)
  const result = useRef<Group>(null)

  // Two alternating tints keep the fifty slices countable.
  useLayoutEffect(() => {
    for (let i = 0; i < 50; i++) {
      faces.current!.setColorAt(i, tint.set(i === 0 ? '#ffcf4d' : i % 2 ? '#e2a869' : '#f3cd94'))
      shells.current!.setColorAt(i, tint.set(i % 2 ? '#2b87b8' : '#3a9cca'))
    }
  }, [])

  useFrame((_, elapsed) => {
    const delta = Math.min(elapsed, 0.05)
    if (running) {
      position.current = Math.min(SECONDS.length, position.current + delta / SECONDS[step])
      if (position.current === SECONDS.length) onEnd()
      else if (position.current >= step + 1) onStep(step + 1)
      streaks.offset.y = (streaks.offset.y + delta * 0.5) % 1
    }
    const at = position.current

    // Glide to the wanted view, whether it comes from the story, a jump or the slider.
    const wanted = viewAt(at, close, curve)
    const now = (view.current ??= { ...wanted })
    for (const key of Object.keys(wanted) as (keyof View)[]) {
      now[key] = key === 'scale' || key === 'rod' || key === 'exaggerated'
        ? Math.exp(approach(Math.log(now[key]), Math.log(wanted[key]), 9, delta))
        : approach(now[key], wanted[key], 9, delta)
    }
    const { scale } = now
    const bend = TRUE_BEND * now.curve * now.exaggerated
    if (Math.abs(bend - bent.current) > 1e-6) {
      bent.current = bend
      Object.values(models).forEach((each) => each.bend(bend))
    }
    model.current!.position.set(now.x, now.y, 0)
    model.current!.scale.setScalar(scale)

    hour.current = now.hour
    sunAt(now.hour, light)
    // The globe hangs over the land and swings with the hour.
    sun.current!.position.set(-0.3, now.y, ROD_Z).addScaledVector(light, SUN_RADIUS + 3.3)

    // The two rods always point away from the centre of the circle.
    const angle = LENGTH * bend
    const rodZ = mix(ROD_Z * scale, 0.05, now.away)
    const [groundX, groundY] = bendPoint(-LENGTH, 0, bend)
    const baseX = now.x + groundX * scale
    const baseY = now.y + groundY * scale
    const height = ROD_HEIGHT * scale * now.rod
    const tipX = baseX - Math.sin(angle) * height
    const tipY = baseY + Math.cos(angle) * height
    syene.current!.position.set(now.x, now.y, rodZ)
    syene.current!.scale.setScalar(scale * now.rod)
    alexandria.current!.position.set(baseX, baseY, rodZ)
    alexandria.current!.rotation.z = angle
    alexandria.current!.scale.setScalar(scale * now.rod)

    // Parallel sunlight passes the tip of each rod and continues to the ground.
    const radius = bend > 1e-5 ? scale / bend : Infinity
    const groundAt = (x: number) => radius === Infinity ? now.y : now.y - radius + Math.sqrt(Math.max(0, radius ** 2 - (x - now.x) ** 2))
    const reach = Math.min(radius * 0.96, 100)
    top.set(now.x, now.y, rodZ)
    bases[0].set(baseX, baseY, rodZ)
    bases[1].copy(top)
    tips[0].set(tipX, tipY, rodZ)
    tips[1].set(now.x, now.y + height, rodZ)
    tips.forEach((from, i) => landing(from, light, top, radius, landings[i]))
    rays.current!.children.forEach((ray, i) => {
      const main = i < 2
      const x = -9.4 + (i - 2) * 1.72
      const onLand = x > now.x - 11.6 * Math.max(scale, 0.3 * now.away) && x < now.x + 1.7 * Math.max(scale, now.away)
      ray.visible = main || (Math.abs(x - now.x) < reach && (onLand || at > 5.3 && !close))
      if (main) ray.position.copy(landings[i])
      else ray.position.set(x, groundAt(x), mix(ROD_Z, -0.3, now.away))
      ray.quaternion.setFromUnitVectors(up, light)
      ray.scale.set(1, 13 - ray.position.y, 1)
    })
    beam.current!.visible = scale > 0.2
    // Only a high sun reaches the water.
    ;(beam.current!.material as MeshBasicMaterial).opacity = 0.68 * ramp(Math.abs(now.hour), 13, 2)

    // The rendered shadow of a thin rod is faint. This darkens the same stretch of ground, from the rod to where the ray lands.
    shadows.current!.children.forEach((shadow, i) => {
      along.subVectors(landings[i], bases[i])
      const length = along.length()
      shadow.visible = length > 0.04 * scale
      if (!shadow.visible) return
      along.divideScalar(length)
      // Upright from the middle of the bent ground, so that the strip lies flat on it.
      const lean = i ? 0 : angle
      across.crossVectors(along, normal.set(-Math.sin(lean), Math.cos(lean), 0)).normalize()
      normal.crossVectors(across, along)
      shadow.quaternion.setFromRotationMatrix(basis.makeBasis(along, normal, across))
      shadow.position.addVectors(landings[i], bases[i]).multiplyScalar(0.5).addScaledVector(normal, 0.045 * scale)
      shadow.scale.set(length, 1, 0.15 * scale * now.rod)
    })

    // Every mark stays where the tip of the shadow was at that hour.
    marks.current!.visible = !close && at < 3
    marks.current!.children.forEach((city, i) => city.children.forEach((mark, j) => {
      const { sun, at: moment } = MARKS[j]
      const grown = ramp(at, moment, moment + 0.02)
      mark.visible = grown > 0
      landing(tips[i], sun, top, radius, mark.position)
      mark.position.y += 0.05 * scale
      mark.rotation.z = i ? 0 : angle
      mark.scale.setScalar(Math.max(0.001, grown))
    }))
    noonLabel.current!.visible = !close && at > NOON + 0.02 && at < 0.9
    landing(tips[0], MARKS[5].sun, top, radius, noonLabel.current!.position)
    noonLabel.current!.position.x -= 0.8

    // The angle appears once the story reaches Alexandria.
    const known = close ? 1 : ramp(at, 2.2, 2.42)
    const open = angle > 0.02
    const arc = height * 0.62
    openSector(shapes.tip, angle)
    tip.current!.visible = open && known > 0
    tip.current!.position.set(tipX, tipY, rodZ + 0.03)
    tip.current!.scale.setScalar(Math.max(0.001, arc * known))
    tipLabel.current!.visible = open && known > 0.6
    tipLabel.current!.position.set(tipX - mix(0.72, 0.62, now.away), tipY - arc * 0.5, rodZ + 0.1)

    // Both rods continue down to the centre.
    const down = close ? 0 : ramp(at, 4.25, 4.62)
    const slices = close ? 0 : clamp01((at - 5.32) / 0.42) * 50
    const centreY = now.y - radius
    lines.current!.visible = down > 0 && slices < 50
    lines.current!.children.forEach((line, i) => {
      line.position.set(i ? baseX : now.x, i ? baseY : now.y, 0.06)
      line.rotation.z = i ? angle : 0
      line.scale.set(1, Math.max(0.001, down * Math.min(radius, 100)), 1)
    })
    const met = close ? 0 : ramp(at, 4.6, 4.72)
    openSector(shapes.centre, angle)
    centre.current!.visible = met > 0 && slices < 50
    centre.current!.position.set(now.x, centreY, 0.07)
    centre.current!.scale.setScalar(Math.max(0.001, met * mix(1.7, 1.45, ramp(at, 5, 5.3))))
    centreLabel.current!.visible = met > 0.5 && at < 5.3
    centreLabel.current!.position.set(now.x + 0.62, centreY + 0.35, 0.2)
    openSector(shapes.wedge, angle)
    wedge.current!.visible = met > 0
    wedge.current!.position.set(now.x, centreY, 0.04)
    wedge.current!.scale.setScalar(Math.max(0.001, met * Math.min(radius, 100)))

    const [middleX, middleY] = bendPoint(-LENGTH / 2, 0, bend)
    distanceLabel.current!.visible = showDistance || (!close && at > 4.8 && at < 5.02)
    distanceLabel.current!.position.set(now.x + middleX * scale, now.y + middleY * scale - mix(0.75, 0.85, now.away), 0.3)

    // Slice by slice, the wedge fills the whole circle.
    const globe = Math.max(0.001, radius === Infinity ? 0.001 : radius - 0.62 * scale)
    const shown = Math.ceil(slices)
    for (const mesh of [shells.current!, faces.current!]) {
      mesh.count = shown
      mesh.visible = shown > 0
      for (let i = 0; i < shown; i++) {
        const grown = globe * ramp(slices - i, 0, 1)
        helper.position.set(now.x, centreY, -0.02)
        helper.rotation.set(0, 0, i * ANGLE)
        helper.scale.setScalar(Math.max(0.001, grown))
        helper.updateMatrix()
        mesh.setMatrixAt(i, helper.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
    }
    result.current!.visible = !close && at > 5.76
    result.current!.position.set(now.x, centreY, 0.6)
  })

  return (
    <>
      <Sun ref={sun} />
      <group ref={model}>
        <Built parts={models.ground.parts} looks={looks} />
        <Part id="well" hotspot labelAt={[WELL_X, 0.75, 0]}>
          <Built parts={models.well.parts} looks={looks} castShadow={false} />
          <mesh ref={beam} position={[WELL_X, (4 - WELL_DEPTH) / 2 + 0.05, -0.02]} raycast={() => null}>
            <cylinderGeometry args={[0.27, 0.27, 4 + WELL_DEPTH, 24, 1, true]} />
            <meshBasicMaterial color="#fff0b0" map={glow} transparent opacity={0.68} depthWrite={false} />
          </mesh>
        </Part>
        <Part id="alexandria" hotspot labelAt={[-LENGTH + 1.4, 0.4, -1.6]}>
          <Built parts={models.alexandria.parts} looks={looks} />
        </Part>
        <Part id="distance"><Built parts={models.distance.parts} looks={looks} castShadow={false} /></Part>
      </group>

      <group ref={syene}>
        <Part id="rod" labelAt={[0, ROD_HEIGHT + 0.35, 0]}><Built parts={rod()} looks={rodLooks} /></Part>
      </group>
      <group ref={alexandria}>
        <Part id="rod" labelAt={[0, ROD_HEIGHT + 0.35, 0]}><Built parts={rod()} looks={rodLooks} /></Part>
      </group>

      <Part id="rays">
        <group ref={rays}>
          {Array.from({ length: 12 }, (_, i) => (
            <group key={i}>
              {/* A soft outer shaft shares the exact endpoints of its measurement line. */}
              <mesh geometry={shapes.mainRay} scale={[i < 2 ? 6 : 3, 1, i < 2 ? 6 : 3]} raycast={() => null}>
                <meshBasicMaterial color="#ffdc72" transparent opacity={i < 2 ? 0.23 : 0.09} depthWrite={false} />
              </mesh>
              <mesh geometry={i < 2 ? shapes.mainRay : shapes.ray} renderOrder={2}>
                <meshBasicMaterial color="#fff5a9" map={streaks} transparent opacity={i < 2 ? 1 : 0.58} depthWrite={false} fog={false} />
              </mesh>
            </group>
          ))}
        </group>
      </Part>

      <group ref={shadows}>
        {[0, 1].map((i) => (
          <mesh key={i} raycast={() => null}>
            <boxGeometry args={[1, 0.004, 1]} />
            <meshBasicMaterial color="#3b2147" transparent opacity={0.72} depthWrite={false} />
          </mesh>
        ))}
      </group>
      <group ref={marks}>
        {[0, 1].map((i) => (
          <group key={i}>
            {MARKS.map(({ noon }, j) => (
              <mesh key={j} geometry={noon ? shapes.noonMark : shapes.mark} raycast={() => null}>
                <Paint color={noon ? '#ff7a2f' : '#3b2147'} />
              </mesh>
            ))}
          </group>
        ))}
      </group>
      <group ref={noonLabel}><TextSprite text="Shortest: noon" size={0.3} color="#2b1712" background="#ffb27a" /></group>
      <mesh ref={tip} geometry={shapes.tip} raycast={() => null} renderOrder={3}>
        <meshBasicMaterial color="#ff7a2f" transparent opacity={0.9} side={DoubleSide} depthWrite={false} />
      </mesh>
      <group ref={tipLabel}><AngleLabel curve={curve ?? 1} /></group>

      <group ref={lines}>
        {[0, 1].map((i) => (
          <mesh key={i} geometry={shapes.line} raycast={() => null}>
            <meshBasicMaterial color="#ffd35c" />
          </mesh>
        ))}
      </group>
      <mesh ref={wedge} geometry={shapes.wedge} rotation-z={Math.PI} raycast={() => null}>
        <meshBasicMaterial color="#ffd35c" transparent opacity={0.34} side={DoubleSide} depthWrite={false} />
      </mesh>
      <mesh ref={centre} geometry={shapes.centre} rotation-z={Math.PI} raycast={() => null} renderOrder={3}>
        <meshBasicMaterial color="#ff7a2f" transparent opacity={0.95} side={DoubleSide} depthWrite={false} />
      </mesh>
      <group ref={centreLabel}><TextSprite text="7.2°" size={0.62} color="#2b1712" background="#ffb27a" /></group>
      <group ref={distanceLabel}><TextSprite text="5,000 stades" size={0.5} color="#2b1712" background="#fff3cf" /></group>

      <instancedMesh ref={shells} args={[shapes.shell, undefined, 50]} frustumCulled={false} castShadow raycast={() => null}>
        <Paint color="#ffffff" />
      </instancedMesh>
      <instancedMesh ref={faces} args={[shapes.face, undefined, 50]} frustumCulled={false} raycast={() => null}>
        <Paint color="#ffffff" />
      </instancedMesh>
      <group ref={result}>
        <TextSprite position={[0, 0.42, 0]} text="50 × 5,000" size={0.72} color="#2b1712" background="#fff3cf" />
        <TextSprite position={[0, -0.42, 0]} text="= 250,000 stades" size={0.72} color="#2b1712" background="#ffb27a" />
      </group>
    </>
  )
}

const helper = new Object3D()
const tint = new Color()
const up = new Vector3(0, 1, 0)
const light = new Vector3()
const top = new Vector3()
const along = new Vector3()
const across = new Vector3()
const normal = new Vector3()
const basis = new Matrix4()
// Alexandria comes first, then Syene.
const bases = [new Vector3(), new Vector3()]
const tips = [new Vector3(), new Vector3()]
const landings = [new Vector3(), new Vector3()]

function AngleLabel({ curve }: { curve: number }) {
  return <TextSprite text={`${(7.2 * curve).toFixed(1)}°`} size={0.56} color="#2b1712" background="#ffb27a" />
}

/** Light that is strongest in the well and fades out above it. */
function glowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 4
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const fade = ctx.createLinearGradient(0, 0, 0, 128)
  fade.addColorStop(0, '#ffffff00')
  fade.addColorStop(1, '#ffffff')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 4, 128)
  return new CanvasTexture(canvas)
}

/** Bright dashes on a faint line, so that the light can be seen travelling. */
function rayTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 4
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const fade = ctx.createLinearGradient(0, 0, 0, 128)
  fade.addColorStop(0, '#ffffff70')
  fade.addColorStop(0.5, '#ffffff70')
  fade.addColorStop(0.93, '#ffffff')
  fade.addColorStop(1, '#ffffff70')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 4, 128)
  const texture = new CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.repeat.set(1, 8)
  return texture
}
