import { OrbitControls, PerformanceMonitor } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Object3D, Vector3, type DirectionalLight, type Fog } from 'three'
import { hasLearned, remember } from '../discovery'
import { ProjectHotspots } from './Hotspots'
import { SelectionContext } from './Part'
import { ScenePoster } from './SceneMessage'
import { StepPlayer, type StepPlayerProps } from './StepPlayer'
import { PosterExport } from './PosterExport'
import { Daylight } from './Daylight'
import type { Lighting } from './lighting'
import { Reflections } from './Materials'
import { Sky } from './Sky'
import type { SceneProps } from './types'

type Vector = [number, number, number]

type Props = SceneProps & Omit<StepPlayerProps, 'steps'> & {
  camera: {
    position: Vector
    target: Vector
    minDistance: number
    maxDistance: number
    /** How far down the camera can go. 0 is the horizon, 1 is straight above. */
    lowest?: number
    fov?: number
  }
  lighting: Lighting
  sunRef?: RefObject<DirectionalLight | null>
  /** Continuous index into the direct and indirect lighting phases. */
  phase?: () => number
  /** Low-frequency fill beyond the probe volume and local lights. */
  fill: ReactNode
  /** Distant things fade into this colour. */
  haze: { color: string; near: number; far: number; zenith?: string }
  /** Size of the area that receives shadows, and its centre. */
  shadowSize: number
  shadowCenter?: Vector
  /** Replaces the text of the current step, for example when something went wrong. */
  notice?: { title: string; text: string }
  /** Controls only this scene has. */
  tools?: ReactNode
  /** Lies on top of the picture, for example a counter. */
  overlay?: ReactNode
  children: ReactNode
}

/** The canvas, camera, light and controls that all scenes share. */
export function SceneFrame(props: Props) {
  const { details, selectedId, onSelect, camera, lighting, haze, shadowSize, shadowCenter = [0, 0, 0], step, playing, notice, tools, overlay, children } = props
  const { sun } = lighting
  const reflections = useMemo(() => lighting.reflections(), [lighting])
  const localSun = useRef<DirectionalLight>(null)
  const sunRef = props.sunRef ?? localSun
  const [sunTarget] = useState(() => new Object3D())
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [hotspots] = useState(() => new Map<Object3D, string>())
  const layer = useRef<HTMLDivElement>(null)
  const [showSpots, setShowSpots] = useState(true)
  const [teachDrag, setTeachDrag] = useState(() => !hasLearned('rotate'))
  const [teachParts, setTeachParts] = useState(() => !hasLearned('inspect'))
  const press = useRef<{ x: number; y: number } | null>(null)
  const showMarkers = ready && showSpots && !selectedId

  function inspect(id: string | null) {
    if (id) {
      remember('inspect')
      setTeachParts(false)
    }
    onSelect(id)
  }
  // Cap fill rate on small screens. Slow computers get fewer pixels, see below.
  const [fine] = useState(() => !window.matchMedia('(pointer: coarse), (max-width: 760px)').matches)
  const sharpest = Math.min(window.devicePixelRatio, fine ? 1.75 : 1.5)
  const [sharpness, setSharpness] = useState(1)
  const titles = useMemo(
    () => Object.fromEntries(details.annotations.map(({ id, title }) => [id, title])),
    [details],
  )
  const selected = details.annotations.find(({ id }) => id === selectedId)
  const current = details.steps[step]
  const caption = selected ?? notice ?? {
    title: current.time ? `${current.time}: ${current.title}` : current.title,
    text: current.text,
  }

  return (
    <div className="scene" data-hovering={hoveredId !== null}>
      <div
        className="scene-view"
        data-ready={ready}
        onPointerDownCapture={e => {
          if (teachDrag && e.target instanceof HTMLCanvasElement && e.isPrimary) press.current = { x: e.clientX, y: e.clientY }
        }}
        onPointerMoveCapture={e => {
          const start = press.current
          if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) < 8) return
          press.current = null
          remember('rotate')
          setTeachDrag(false)
        }}
        onPointerUpCapture={() => { press.current = null }}
        onPointerCancelCapture={() => { press.current = null }}
      >
        <Canvas
          flat
          shadows="percentage"
          dpr={sharpest * sharpness}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          camera={{ position: camera.position, fov: camera.fov ?? 32, near: 0.5, far: 900 }}
          onPointerMissed={() => onSelect(null)}
          aria-label="Interactive 3D scene. Drag to rotate or choose a part from the list."
          role="img"
        >
          <PerformanceMonitor
            bounds={() => [45, 58]}
            flipflops={3}
            onDecline={() => setSharpness((value) => Math.max(0.55, value - 0.15))}
            onIncline={() => setSharpness((value) => Math.min(1, value + 0.15))}
          />
          <SelectionContext value={{ titles, selectedId, hoveredId, onSelect: inspect, onHover: setHoveredId, hotspots }}>
            <CameraRig {...camera} haze={haze} />
            <Sky horizon={haze.color} zenith={haze.zenith} />
            <primitive object={sunTarget} position={shadowCenter} />
            <directionalLight
              ref={sunRef}
              target={sunTarget}
              position={[shadowCenter[0] + sun.from[0] * shadowSize * 2, shadowCenter[1] + sun.from[1] * shadowSize * 2, shadowCenter[2] + sun.from[2] * shadowSize * 2]}
              intensity={sun.strength}
              color={sun.color}
              castShadow
              shadow-mapSize={fine ? [1536, 1536] : [1024, 1024]}
              shadow-normalBias={shadowSize * 0.0008}
              shadow-radius={2.3}
            >
              <orthographicCamera
                attach="shadow-camera"
                args={[-shadowSize, shadowSize, shadowSize, -shadowSize, 0.1, shadowSize * 5]}
              />
            </directionalLight>
            <Reflections value={reflections}>
              {children}
            </Reflections>
            <Daylight lighting={lighting} sunRef={sunRef} phase={props.phase} distance={shadowSize * 2} />
            {props.fill}
            {showMarkers && <ProjectHotspots layer={layer} />}
            {import.meta.env.DEV && new URLSearchParams(location.search).has('poster') && <PosterExport />}
            {!ready && <Ready onReady={setReady} />}
          </SelectionContext>
        </Canvas>
        {!ready && <ScenePoster slug={props.slug} />}
        {overlay}
        {showMarkers && (
          <div className="hotspots" ref={layer} data-teach={teachParts}>
            {details.annotations.map(({ id, title }) => (
              <button
                key={id}
                value={id}
                hidden
                type="button"
                aria-label={`Inspect ${title}`}
                title={title}
                onClick={() => inspect(id)}
              >
                <span aria-hidden="true">+</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {ready && (
        <div className="scene-guide">
          <span>
            <svg data-teach={teachDrag} aria-hidden="true" width="23" height="20" viewBox="0 0 24 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 14C-4 12 0 5 12 5s16 7 3 9m3-4-4 4 5 3" />
            </svg>
            Drag to rotate
          </span>
          <span className="hint-mouse scene-zoom">Scroll to zoom</span>
          <span className="hint-mouse">Click objects to explore</span>
          <span className="hint-touch">Tap objects to explore</span>
          <button type="button" aria-pressed={showSpots} onClick={() => setShowSpots(!showSpots)}>
            <span aria-hidden="true">+</span> Hotspots
          </button>
        </div>
      )}
      <div className="scene-panel">
        <div className="scene-info">
          <div className="caption" aria-live={playing ? 'off' : 'polite'}>
            {/* The title of a step already stands in the player, except on small screens. */}
            <h2 className={selected || notice ? undefined : 'caption-step'}>{caption.title}</h2>
            <p>{caption.text}</p>
            {selected && (
              <button type="button" className="caption-close" aria-label="Close" onClick={() => onSelect(null)}>
                ×
              </button>
            )}
          </div>
          {tools && <div className="tools">{tools}</div>}
        </div>
        <StepPlayer
          steps={details.steps}
          step={step}
          position={props.position}
          playing={playing}
          ended={props.ended}
          onPlayingChange={props.onPlayingChange}
          onChooseStep={(chosen) => {
            onSelect(null)
            props.onChooseStep(chosen)
          }}
          onScrub={props.onScrub}
        />
      </div>
    </div>
  )
}

/** Hand off the preview after Fiber submits its first frame, including the camera and animations. */
function Ready({ onReady }: { onReady: (ready: boolean) => void }) {
  useFrame(() => queueMicrotask(() => onReady(true)))
  return null
}

/** Widen the lens on narrow screens. Moving the camera back can put it inside the scenery. */
function CameraRig({ position, target, minDistance, maxDistance, lowest = 0.03, haze }: Props['camera'] & Pick<Props, 'haze'>) {
  const fog = useRef<Fog>(null)
  const camera = useThree((state) => state.camera)
  const aspect = useThree((state) => state.size.width / state.size.height)
  const narrow = Math.max(1, 1.45 / aspect)
  const center = new Vector3(...target)
  const distance = new Vector3(...position).distanceTo(center)

  // Keep the subject clear when zooming out.
  useFrame(() => {
    const extra = Math.max(0, camera.position.distanceTo(center) - distance)
    fog.current!.near = haze.near + extra
    fog.current!.far = haze.far + extra
  })

  useLayoutEffect(() => {
    camera.zoom = 1 / narrow
    camera.updateProjectionMatrix()
  }, [camera, narrow])

  return (
    <>
      <fog ref={fog} attach="fog" args={[haze.color, haze.near, haze.far]} />
      <OrbitControls
        makeDefault
        target={target}
        enablePan={false}
        minDistance={minDistance}
        maxDistance={maxDistance}
        maxPolarAngle={(Math.PI / 2) * (1 - lowest)}
      />
    </>
  )
}
