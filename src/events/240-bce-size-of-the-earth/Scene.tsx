import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { CanvasTexture, Color, CylinderGeometry, DoubleSide, Object3D, RepeatWrapping, type Group, type InstancedMesh, type Mesh } from 'three'
import { approach, clamp01, ramp, usePlaying } from '../../scene/motion'
import { Paint, Part } from '../../scene/Part'
import { SceneFrame } from '../../scene/SceneFrame'
import { Built } from '../../scene/Surface'
import { TextSprite } from '../../scene/TextSprite'
import type { SceneProps } from '../../scene/types'
import { ANGLE, bendable, bendPoint, globeSlice, LENGTH, openSector, sector, TRUE_BEND } from './geometry'
import { land, looks, rod, rodLooks, ROD_HEIGHT, ROD_Z, WELL_DEPTH } from './model'

const SECONDS = [6, 7, 9, 9, 11]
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

export default function Scene(props: SceneProps) {
  const [playing, setPlaying] = usePlaying()
  const [step, setStep] = useState(0)
  const [ended, setEnded] = useState(false)
  /** Set while the visitor bends the ground by hand. */
  const [curve, setCurve] = useState<number | null>(null)
  const position = useRef(0)
  const running = playing && !ended && curve === null && props.selectedId === null

  function seek(at: number) {
    position.current = at
    setStep(Math.floor(at))
    setEnded(false)
    setCurve(null)
  }

  return (
    <SceneFrame
      {...props}
      camera={{ position: [-1.8, 8.6, 18.4], target: [0, 1.3, -0.6], minDistance: 8, maxDistance: 32, lowest: 0.02 }}
      // The model proves the point only if the light really falls straight down.
      sun={{ from: [0, 1, 0.0001], color: '#fff0cf', strength: 2.7 }}
      haze={{ color: '#7fb6bd', near: 24, far: 62 }}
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
              setCurve(Number(event.target.value))
            }}
          />
        </label>
      }
    >
      {/* The sun lights only what faces up. This one comes from slightly below, so it brightens the cut edge and not the shadows. */}
      <directionalLight position={[-5, -2, 12]} intensity={1.35} color="#ffe2c4" />
      <mesh position-y={FLOOR} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[220, 220]} />
        <Paint color="#3d7f8b" />
      </mesh>
      <World
        position={position}
        step={step}
        running={running}
        // The parts belong to the close view, so selecting one goes back to it.
        close={curve !== null || props.selectedId !== null}
        curve={curve}
        showDistance={props.selectedId === 'distance'}
        onStep={setStep}
        onEnd={() => {
          setEnded(true)
          setPlaying(false)
        }}
      />
    </SceneFrame>
  )
}

type WorldProps = {
  position: RefObject<number>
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
type View = { curve: number; exaggerated: number; scale: number; x: number; y: number; rod: number; away: number }

function viewAt(at: number, close: boolean, curve: number | null): View {
  const flat = ramp(at, 2.1, 2.42) - ramp(at, 2.68, 2.95)
  const back = close ? 0 : ramp(at, 3, 3.42)
  const globe = close ? 0 : ramp(at, 4, 4.3)
  const wedge = WEDGE_RADIUS * TRUE_BEND * EXAGGERATED
  return {
    curve: curve ?? (close ? 1 : 1 - flat),
    exaggerated: zoom(EXAGGERATED, 1, globe),
    scale: zoom(zoom(1, wedge, back), GLOBE_RADIUS * TRUE_BEND, globe),
    x: mix(mix(4.7, 1.5, back), 0.2, globe),
    y: mix(mix(2.35, 4.45, back), 5, globe),
    rod: mix(mix(1, 1.9, back), 7.5, globe),
    away: back,
  }
}

function World({ position, step, running, close, curve, showDistance, onStep, onEnd }: WorldProps) {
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
  const shadow = useRef<Mesh>(null)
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

    // Sunlight falls straight down until it meets the ground.
    const radius = bend > 1e-5 ? scale / bend : Infinity
    const groundAt = (x: number) => radius === Infinity ? now.y : now.y - radius + Math.sqrt(Math.max(0, radius ** 2 - (x - now.x) ** 2))
    const reach = Math.min(radius * 0.96, 100)
    rays.current!.children.forEach((ray, i) => {
      const main = i < 2
      const x = i === 0 ? tipX : i === 1 ? now.x : -9.4 + (i - 2) * 1.72
      const onLand = x > now.x - 11.6 * Math.max(scale, 0.3 * now.away) && x < now.x + 1.7 * Math.max(scale, now.away)
      const bottom = groundAt(x)
      ray.visible = main || (Math.abs(x - now.x) < reach && (onLand || at > 4.3 && !close))
      ray.position.set(x, bottom, main ? rodZ : mix(ROD_Z, -0.3, now.away))
      ray.scale.set(1, 13 - bottom, 1)
    })
    beam.current!.visible = scale > 0.2

    // The rendered shadow of a thin rod is faint. This darkens the same stretch of ground, from the rod to where the ray lands.
    const landing = groundAt(tipX)
    const lift = 0.045 * scale
    shadow.current!.visible = angle > 0.02
    shadow.current!.position.set((baseX + tipX) / 2 - Math.sin(angle) * lift, (baseY + landing) / 2 + Math.cos(angle) * lift, rodZ)
    shadow.current!.rotation.z = Math.atan2(baseY - landing, baseX - tipX)
    shadow.current!.scale.set(Math.max(0.001, Math.hypot(baseX - tipX, baseY - landing)), 1, 0.15 * scale * now.rod)

    // The angle appears once the story reaches Alexandria.
    const known = close ? 1 : ramp(at, 1.05, 1.3)
    const open = angle > 0.02
    const arc = height * 0.62
    openSector(shapes.tip, angle)
    tip.current!.visible = open && known > 0
    tip.current!.position.set(tipX, tipY, rodZ + 0.03)
    tip.current!.scale.setScalar(Math.max(0.001, arc * known))
    tipLabel.current!.visible = open && known > 0.6
    tipLabel.current!.position.set(tipX - mix(0.72, 0.62, now.away), tipY - arc * 0.5, rodZ + 0.1)

    // Both rods continue down to the centre.
    const down = close ? 0 : ramp(at, 3.25, 3.62)
    const slices = close ? 0 : clamp01((at - 4.32) / 0.42) * 50
    const centreY = now.y - radius
    lines.current!.visible = down > 0 && slices < 50
    lines.current!.children.forEach((line, i) => {
      line.position.set(i ? baseX : now.x, i ? baseY : now.y, 0.06)
      line.rotation.z = i ? angle : 0
      line.scale.set(1, Math.max(0.001, down * Math.min(radius, 100)), 1)
    })
    const met = close ? 0 : ramp(at, 3.6, 3.72)
    openSector(shapes.centre, angle)
    centre.current!.visible = met > 0 && slices < 50
    centre.current!.position.set(now.x, centreY, 0.07)
    centre.current!.scale.setScalar(Math.max(0.001, met * mix(1.7, 1.45, ramp(at, 4, 4.3))))
    centreLabel.current!.visible = met > 0.5 && at < 4.3
    centreLabel.current!.position.set(now.x + 0.62, centreY + 0.35, 0.2)
    openSector(shapes.wedge, angle)
    wedge.current!.visible = met > 0
    wedge.current!.position.set(now.x, centreY, 0.04)
    wedge.current!.scale.setScalar(Math.max(0.001, met * Math.min(radius, 100)))

    const [middleX, middleY] = bendPoint(-LENGTH / 2, 0, bend)
    distanceLabel.current!.visible = showDistance || (!close && at > 3.8 && at < 4.02)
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
    result.current!.visible = !close && at > 4.76
    result.current!.position.set(now.x, centreY, 0.6)
  })

  return (
    <>
      <group ref={model}>
        <Built parts={models.ground.parts} looks={looks} />
        <Part id="well" hotspot labelAt={[0, 0.75, 0]}>
          <Built parts={models.well.parts} looks={looks} castShadow={false} />
          <mesh ref={beam} position={[0, (4 - WELL_DEPTH) / 2 + 0.05, -0.02]} raycast={() => null}>
            <cylinderGeometry args={[0.27, 0.27, 4 + WELL_DEPTH, 24, 1, true]} />
            <meshBasicMaterial color="#fff0b0" map={glow} transparent opacity={0.5} depthWrite={false} />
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
            <mesh key={i} geometry={i < 2 ? shapes.mainRay : shapes.ray} renderOrder={2}>
              <meshBasicMaterial color="#fff0a6" map={streaks} transparent opacity={i < 2 ? 1 : 0.42} depthWrite={false} fog={false} />
            </mesh>
          ))}
        </group>
      </Part>

      <mesh ref={shadow} raycast={() => null}>
        <boxGeometry args={[1, 0.004, 1]} />
        <meshBasicMaterial color="#3b2147" transparent opacity={0.72} depthWrite={false} />
      </mesh>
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
