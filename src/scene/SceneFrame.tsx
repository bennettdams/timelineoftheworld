import { OrbitControls, PerformanceMonitor } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Object3D, Vector3, type Fog } from 'three'
import { SelectionContext } from './Part'
import { ScenePoster } from './SceneMessage'
import { StepPlayer, type StepPlayerProps } from './StepPlayer'
import { PosterExport } from './PosterExport'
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
  sun: { from: Vector; color: string; strength: number }
  /** Distant things fade into this colour. */
  haze: { color: string; near: number; far: number }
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
  const { details, selectedId, onSelect, camera, sun, haze, shadowSize, shadowCenter = [0, 0, 0], step, playing, notice, tools, overlay, children } = props
  const [sunTarget] = useState(() => new Object3D())
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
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
      <div className="scene-view" data-ready={ready}>
        <Canvas
          flat
          shadows="percentage"
          dpr={sharpest * sharpness}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          camera={{ position: camera.position, fov: camera.fov ?? 32, near: 0.5, far: 900 }}
          onPointerMissed={() => onSelect(null)}
          aria-label="3D scene. Everything in it is also described in the text."
          role="img"
        >
          <PerformanceMonitor
            bounds={() => [45, 58]}
            flipflops={3}
            onDecline={() => setSharpness((value) => Math.max(0.55, value - 0.15))}
            onIncline={() => setSharpness((value) => Math.min(1, value + 0.15))}
          />
          <SelectionContext value={{ titles, selectedId, hoveredId, onSelect, onHover: setHoveredId }}>
            <CameraRig {...camera} haze={haze} />
            <Sky horizon={haze.color} />
            <hemisphereLight args={['#e1efff', '#ffdec8', 1.55]} />
            <directionalLight position={[2, 4, -5]} intensity={1.05} color="#ffebce" />
            <primitive object={sunTarget} position={shadowCenter} />
            <directionalLight
              target={sunTarget}
              position={[shadowCenter[0] + sun.from[0] * shadowSize * 2, shadowCenter[1] + sun.from[1] * shadowSize * 2, shadowCenter[2] + sun.from[2] * shadowSize * 2]}
              intensity={sun.strength}
              color={sun.color}
              castShadow
              shadow-mapSize={fine ? [1536, 1536] : [1024, 1024]}
              shadow-normalBias={shadowSize * 0.0016}
              shadow-radius={4}
            >
              <orthographicCamera
                attach="shadow-camera"
                args={[-shadowSize, shadowSize, shadowSize, -shadowSize, 0.1, shadowSize * 5]}
              />
            </directionalLight>
            {children}
            {import.meta.env.DEV && new URLSearchParams(location.search).has('poster') && <PosterExport />}
            {!ready && <Ready onReady={setReady} />}
          </SelectionContext>
        </Canvas>
        {!ready && <ScenePoster slug={props.slug} />}
        {overlay}
      </div>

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
