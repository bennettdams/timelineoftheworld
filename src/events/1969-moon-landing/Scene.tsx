import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Spherical, Vector3, type Group } from 'three'
import type { OrbitControls } from 'three-stdlib'
import { approach, clamp01, ramp, usePlaying } from '../../scene/motion'
import { Part } from '../../scene/Part'
import { SceneFrame } from '../../scene/SceneFrame'
import { Built, Contact } from '../../scene/Surface'
import type { SceneProps } from '../../scene/types'
import { eagle, looks, span } from './eagle'
import { Flight } from './Flight'
import { Launch } from './Launch'
import { Moon } from './Moon'
import { Pacific } from './Pacific'
import { Dust, Tranquility } from './Tranquility'

const cameraStart: [number, number, number] = [9.07, 7.24, 19.59]
const seconds = [10, 11, 8, 14, 6, 18]
const touchdown = 0.84
const height = (t: number) => 2 * (1 - clamp01(t / touchdown)) ** 1.5
const departure = (t: number) => 32 * Math.max(0, t - 3.21) ** 2
const stills = [0.34, 1.46, 2 + touchdown, 3.81, 4.49, 5.37]

function chapter(t: number) {
  return Math.min(seconds.length - 1, Math.floor(t))
}

// The lunar clock has four beats. The two middle beats share the Moonwalk chapter.
function lunarTime(t: number) {
  if (t < 3) return Math.max(0, t - 2)
  if (t < 4) return 1 + (t - 3) * 2
  return Math.min(4, t - 1)
}

export default function Scene(props: SceneProps) {
  const [playing, setPlaying] = usePlaying()
  const [apart, setApart] = useState(false)
  const [shot, setShot] = useState(0)
  const step = chapter(shot)
  const splash = shot === 5.64
  const [ended, setEnded] = useState(false)
  const position = useRef(0)
  const surfaceTime = useRef(0)
  const slider = useRef<HTMLInputElement>(null)
  const reading = useRef<HTMLOutputElement>(null)
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const lunar = step >= 2 && step <= 4

  function seek(t: number) {
    position.current = t
    surfaceTime.current = lunarTime(t)
    setShot(t >= 5.64 ? 5.64 : chapter(t))
    setEnded(false)
    setApart(false)
    setPlaying(false)
  }

  useEffect(() => {
    const id = props.selectedId
    if (!id) return
    setPlaying(false)
    if (id === 'saturn') {
      if (step !== 0) seek(0)
    } else if (id === 'columbia') {
      if (step !== 1 && step !== 5) seek(1.48)
    } else if (id === 'tracks') seek(3.36)
    else if (id === 'reflector') seek(3.82)
    else {
      if (!lunar || (!apart && step === 3)) seek(2 + touchdown)
      if (id === 'engine' || (id === 'cabin' && step === 4 && position.current > 4.4)) setApart(true)
    }
  }, [props.selectedId])

  function update(t: number) {
    surfaceTime.current = lunarTime(t)
    const next = t >= 5.64 ? 5.64 : chapter(t)
    if (next !== shot) setShot(next)
    if (t >= seconds.length && !ended) {
      setPlaying(false)
      setEnded(true)
    }
    if (slider.current && reading.current) {
      const metres = height(surfaceTime.current)
      if (slider.current.valueAsNumber !== Number(metres.toFixed(2))) slider.current.value = metres.toFixed(2)
      const label = metres.toFixed(1) + ' m'
      if (reading.current.value !== label) reading.current.value = label
    }
  }

  const daylight = step === 0 || splash
  return (
    <SceneFrame
      {...props}
      camera={{ position: cameraStart, target: [0, 4.2, 0], minDistance: 1.2, maxDistance: 32, lowest: 0.025, fov: 35 }}
      sun={{ from: [-1, 0.66, 0.38], color: '#fff2df', strength: daylight ? 3.06 : 3.65 }}
      haze={daylight ? { color: '#c4e3fa', near: 25, far: 68 } : { color: '#4e5064', near: 25, far: 94 }}
      shadowSize={12}
      shadowCenter={[0, 3, 0]}
      step={step}
      position={position}
      playing={playing}
      ended={ended && !apart}
      onScrub={t => {
        props.onSelect(null)
        seek(t)
      }}
      onChooseStep={i => {
        seek(reduced ? stills[i] : i)
        setPlaying(!reduced)
      }}
      onPlayingChange={next => {
        props.onSelect(null)
        setApart(false)
        if (ended) seek(0)
        setPlaying(next)
      }}
      notice={apart ? { title: 'Inside Eagle', text: 'Select a part to see what it did. Only the cabin and its engine left the Moon.' } : undefined}
      tools={
        <>
          {step === 2 && !apart && (
            <label>
              Altitude
              <input ref={slider} type="range" min={0} max={2} step={0.01} defaultValue={height(surfaceTime.current)}
                onChange={event => {
                  props.onSelect(null)
                  seek(2 + touchdown * (1 - (Number(event.target.value) / 2) ** (2 / 3)))
                }} />
              <output ref={reading} style={{ minWidth: '4ch', fontVariantNumeric: 'tabular-nums' }}>2.0 m</output>
            </label>
          )}
          {lunar && <button type="button" aria-pressed={apart} onClick={() => {
            props.onSelect(null)
            setPlaying(false)
            setApart(!apart)
          }}>
            {apart ? 'Back to mission' : 'Take apart'}
          </button>}
          {step === 0 && <button type="button" onClick={() => { props.onSelect(null); seek(2) }}>Jump to landing</button>}
          {step === 5 && <button type="button" onClick={() => { props.onSelect(null); seek(splash ? 5.37 : 5.82) }}>
            {splash ? 'Flight path' : 'Splashdown'}
          </button>}
        </>
      }
    >
      <Clock position={position} playing={playing} update={update} view={lunar ? 'moon' : splash ? 'ocean' : step} />
      {step === 0 && <Launch position={position} />}
      {(step === 1 || (step === 5 && !splash)) && <Flight position={position} home={step === 5} />}
      {lunar && <Landing position={surfaceTime} apart={apart} reduced={reduced} />}
      {splash && <Pacific position={position} playing={playing} />}
    </SceneFrame>
  )
}

type ClockProps = {
  position: RefObject<number>
  playing: boolean
  update: (t: number) => void
  view: number | 'moon' | 'ocean'
}

function Clock({ position, playing, update, view }: ClockProps) {
  const last = useRef<ClockProps['view'] | null>(null)
  useFrame(({ controls, camera }, elapsed) => {
    if (playing && position.current < seconds.length) {
      const dt = Math.min(elapsed, 0.12)
      position.current = Math.min(seconds.length, position.current + dt / seconds[chapter(position.current)])
    }
    update(position.current)
    // Each cut has its own scale. Within a shot the visitor is free to orbit and zoom.
    if (!controls || view === last.current) return
    const focus = (controls as OrbitControls).target
    focus.set(0, 4.2, 0)
    camera.position.set(...cameraStart)
    camera.lookAt(focus)
    last.current = view
  }, -3)
  return null
}

type LandingProps = { position: RefObject<number>; apart: boolean; reduced: boolean }

function Landing({ position, apart, reduced }: LandingProps) {
  const built = eagle()
  const ship = useRef<Group>(null)
  const cabin = useRef<Group>(null)
  const base = useRef<Group>(null)
  const gear = useRef<Group>(null)
  const surface = useRef<Group>(null)
  const spread = useRef(0)
  const orbit = useMemo(() => new Spherical(), [])
  const cameraOffset = useMemo(() => new Vector3(), [])
  const previous = useRef({ radius: 21.8, tilt: 0.14 })

  useFrame(({ controls, camera }, elapsed) => {
    const dt = Math.min(elapsed, 0.12)
    const t = position.current
    const target = Number(apart)
    spread.current = reduced ? target : approach(spread.current, target, 6, dt)
    if (Math.abs(spread.current - target) < 0.001) spread.current = target
    const a = spread.current
    const flight = height(t) * (1 - a)
    const lift = departure(t) * (1 - a)
    ship.current!.position.set(-0.49 * flight, flight, 0)
    cabin.current!.position.y = lift + 3.72 * a
    base.current!.position.y = 1.7 * a
    gear.current!.children.forEach((leg, i) => {
      const turn = i * Math.PI / 2
      leg.position.set(Math.sin(turn) * a * 1.42, 0, Math.cos(turn) * a * 1.42)
    })
    surface.current!.visible = a < 0.01

    // Move the orbit centre to the prints and back. Apply only the change in framing,
    // preserving the visitor's own rotation and zoom throughout the story.
    if (!controls) return
    const focus = (controls as OrbitControls).target
    const boots = (ramp(t, 0.98, 1.24) - ramp(t, 1.79, 2.14)) * (1 - a)
    const site = (ramp(t, 1.79, 2.14) - ramp(t, 2.78, 3.1)) * (1 - a)
    const wide = 1 - boots - site - a
    const launch = ramp(t, 3.06, 3.5) - ramp(t, 3.77, 4)
    const radius = wide * (16.1 + height(t) + 4.7 * launch) + 2.5 * boots + 8.9 * site + 22.8 * a
    const tilt = wide * (0.055 + 0.015 * ramp(t, 0, 0.93)) + 0.92 * boots + 0.31 * site + 0.073 * a
    orbit.setFromVector3(cameraOffset.copy(camera.position).sub(focus))
    orbit.radius *= radius / previous.current.radius
    orbit.phi += previous.current.tilt - tilt
    previous.current.radius = radius
    previous.current.tilt = tilt
    focus.set(
      0.61 * boots + 1.82 * site,
      (2.7 + 0.75 * height(t) + 1.53 * launch - 0.94 * ramp(t, 3.78, 4)) * wide + 0.025 * boots + 1.02 * site + 4.49 * a,
      5.16 * boots + 4.06 * site,
    )
    camera.position.setFromSpherical(orbit).add(focus)
    camera.lookAt(focus)
  }, -2)

  return (
    <>
      <Moon />
      <group ref={surface}>
        <Dust position={position} />
        <Tranquility position={position} />
      </group>
      <Contact at={[0, 0.006, 0]} size={[6, 6]} opacity={0.32} />
      <group ref={ship}>
        <group ref={cabin}>
          <Part id="cabin" hotspot labelAt={[0, 5.87, 1.4]}>
            <Built parts={built.cabin} looks={looks} />
          </Part>
        </group>
        <group ref={base}>
          <Part id="base" hotspot labelAt={[-1.42, 2.17, 1.59]}>
            <Built parts={built.base} looks={looks} />
          </Part>
        </group>
        <Part id="engine" labelAt={[0.94, 0.66, 0]}>
          <Built parts={built.engine} looks={looks} />
        </Part>
        <Part id="legs" labelAt={[span, 1.27, 0]}>
          <group ref={gear}>
            {[0, 1, 2, 3].map(i => (
              <group key={i} rotation-y={i * Math.PI / 2}>
                <Built parts={i === 0 ? built.ladder : built.leg} looks={looks} />
              </group>
            ))}
          </group>
        </Part>
      </group>
    </>
  )
}
