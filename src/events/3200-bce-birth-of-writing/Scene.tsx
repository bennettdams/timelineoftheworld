import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Matrix4, Spherical, Vector3, type Group } from 'three'
import { clamp01, ramp, usePlaying } from '../../scene/motion'
import { Part } from '../../scene/Part'
import { block, ground, lighting } from '../../scene/lighting'
import { SceneFrame } from '../../scene/SceneFrame'
import { Built, BuiltMany, Contact, Surface } from '../../scene/Surface'
import type { SceneProps } from '../../scene/types'
import { barley, changeAt, face, hollows, makeTablet, wedges } from './clay'
import { city, palms, uruk } from './uruk'
import { looks, models, places } from './workbench'

const seconds = [7, 8, 10, 12, 18]
const comparison = [
  { at: 0, title: 'Two copies of one sign', text: 'Both pictures show barley. The long line is the stalk. The short lines on either side are grains.' },
  { at: 0.14, title: 'Follow the stalk', text: 'The sign on the right turns sideways. Follow the long line as it goes from vertical to horizontal.' },
  { at: 0.35, title: 'Fewer strokes', text: 'Watch the grain strokes come together. Five pairs become three in this simplified comparison.' },
  { at: 0.51, title: 'Pressing wedges', text: 'Later scribes pressed a cut reed into clay. Each press leaves a broad head that tapers to a point.' },
]

function phaseAt(t: number) {
  return t >= 0.82 ? comparison.length : comparison.findLastIndex(stage => t >= stage.at)
}

const target: [number, number, number] = [0, 1.94, 0]
const opening: [number, number, number] = [1.65, 4.8, 15.92]
const center = new Vector3(...target)
const clay = { tint: '#d58b57', tile: 1, material: 'clay' } as const
type Practice = { kind: 'press'; count: number } | { kind: 'draw'; count: number; trace: number }

function instruction(practice: Practice | null, answer: number | null, mystery: number) {
  if (practice) {
    const { count } = practice
    if (practice.kind === 'press') return {
      title: count ? `${count} ${count === 1 ? 'measure' : 'measures'}` : 'Fresh clay',
      text: count === 0 ? 'Press a mark for each basket you want to record.' : count === 5 ? 'The number is complete. Now add a sign to show what you counted.' : 'Press again for another basket or add the sign that identifies the grain.',
    }
    return practice.trace === 100
      ? { title: `${count} ${count === 1 ? 'measure' : 'measures'} of barley`, text: 'The tablet can now speak for you. Try reading a different delivery with the baskets hidden.' }
      : { title: 'Draw the barley sign', text: 'Drag the slider to guide the point up the stalk and out along the grains on either side.' }
  }
  if (answer === null) return undefined
  return answer === mystery
    ? { title: 'You read the account', text: `The ${mystery === 1 ? 'single hollow stands' : mystery + ' hollows stand'} for ${mystery === 1 ? 'one measure' : mystery + ' measures'}. The stalk tells you the storekeeper counted barley.` }
    : { title: 'Try again', text: 'Count just the oval hollows. The strokes on the right tell you what was measured.' }
}

// The tablet rests above the woven work surface, several metres above the street.
const benchLight = lighting({
  center: [0, 2, 0], size: [18, 5, 12], sky: '#b3cfff',
  sun: { from: [-1.2, 0.83, 0.47], color: '#ffdfa8', strength: 3.8 },
  reflectors: [
    ground(-3.1, city.sand.tint),
    block([-7.2, -0.56, -4.1], [7.2, 0, 4.1], looks.linen.tint),
    block([-1.96, 0, -1.2], [1.96, 0.3, 0.54], looks.rim.tint),
  ],
})

export default function Scene(props: SceneProps) {
  const [playing, setPlaying] = usePlaying()
  const [step, setStep] = useState(0)
  const [ended, setEnded] = useState(false)
  const [practice, setPractice] = useState<Practice | null>(null)
  const [answer, setAnswer] = useState<number | null>(null)
  const [mystery, setMystery] = useState(4)
  const [phase, setPhase] = useState(0)
  const slider = useRef<HTMLInputElement>(null)
  const position = useRef(0)
  const running = playing && !ended && !practice && !props.selectedId

  function seek(at: number, play: boolean) {
    position.current = at
    if (at >= 4) {
      setPhase(phaseAt(at - 4))
      if (slider.current) slider.current.value = String(Math.round((at - 4) * 100))
    }
    props.onSelect(null)
    setStep(Math.floor(at))
    setPractice(null)
    setAnswer(null)
    setEnded(false)
    setPlaying(play)
  }

  function begin() {
    seek(1, false)
    setPractice({ kind: 'press', count: 0 })
  }

  function quiz() {
    const previous = practice?.count ?? (step === 3 ? mystery : 3)
    seek(3, false)
    setMystery(1 + (previous + Math.floor(Math.random() * (hollows.length - 1))) % hollows.length)
  }

  const write = <button type="button" onClick={begin}>Write a tablet</button>
  function controls() {
    if (step === 4) return <>
      <label>Earlier
        <input ref={slider} type="range" min={0} max={100} aria-label="Barley sign transformation"
          defaultValue={Math.round((position.current - 4) * 100)}
          onPointerDown={() => setPlaying(false)}
          onInput={event => seek(4 + Math.min(0.999, event.currentTarget.valueAsNumber / 100), false)} />
        Later
      </label>
      <button type="button" onClick={() => seek(4, true)}>Replay change</button>
    </>
    if (practice?.kind === 'press') {
      const { count } = practice
      return <>
        {count < hollows.length && <button type="button" onClick={() => setPractice({ kind: 'press', count: count + 1 })}>Press a mark</button>}
        {count > 0 && <button type="button" onClick={() => {
          seek(2, false)
          setPractice({ kind: 'draw', count, trace: 0 })
        }}>Add barley</button>}
      </>
    }
    if (practice?.kind === 'draw') return <>
      <label>Draw barley
        <input type="range" min={0} max={100} value={practice.trace}
          onChange={event => setPractice({ ...practice, trace: Number(event.target.value) })} />
      </label>
      {practice.trace === 100 && <button type="button" onClick={quiz}>Read another</button>}
    </>
    if (step === 3) return answer === mystery ? <>
      <button type="button" onClick={quiz}>Read another</button>
      {write}
    </> : hollows.map((_, i) => (
      <button type="button" key={i} aria-pressed={answer === i + 1} aria-label={`${i + 1} ${i ? 'measures' : 'measure'}`}
        onClick={() => { setPlaying(false); setAnswer(i + 1) }}>{i + 1}</button>
    ))
    return <>
      {write}
      <button type="button" onClick={quiz}>Read a tablet</button>
    </>
  }

  return (
    <SceneFrame
      {...props}
      camera={{ position: opening, target, minDistance: 6.5, maxDistance: 20, lowest: 0, fov: 29 }}
      lighting={benchLight}
      fill={<hemisphereLight args={['#bed4ff', '#ffd19b', 0.84]} />}
      haze={{ color: '#ffdaa1', zenith: '#85bdee', near: 15.8, far: 43 }}
      shadowSize={7.8}
      shadowCenter={target}
      step={step} position={position} playing={running} ended={ended}
      onScrub={at => seek(at, false)}
      onChooseStep={n => seek(n, true)}
      onPlayingChange={play => {
        if (ended) seek(0, true)
        else {
          props.onSelect(null)
          setPractice(null)
          setAnswer(null)
          setPlaying(play)
        }
      }}
      tools={!props.selectedId && <div className="control-group">{controls()}</div>}
      notice={step === 4
        ? comparison[phase] ?? { title: 'Both signs mean barley', text: props.details.steps[4].text }
        : instruction(practice, answer, mystery)}
    >
      <Workshop />
      <Account position={position} step={step} practice={practice} mystery={mystery} revealed={answer === mystery}
        onChangeSign={t => {
          if (slider.current) slider.current.value = String(Math.round(t * 100))
          const next = phaseAt(t)
          if (next !== phase) setPhase(next)
        }}
        running={running} inspecting={props.selectedId} advance={setStep} finish={() => { setEnded(true); setPlaying(false) }} />
    </SceneFrame>
  )
}

function Workshop() {
  const model = models()
  const town = uruk()
  const trees = useMemo(() => palms.map(([x, y, z], i) => new Matrix4().makeScale(1, 1 + 0.12 * Math.sin(i * 2), 1).setPosition(x, y, z)), [])
  return <>
    <group position-y={-3.1}>
      {/* Uruk is a distant backdrop at a different scale from the writing table. */}
      <Built looks={city} parts={town.streets} castShadow={false} receiveShadow={false} />
      <BuiltMany looks={city} parts={town.palm} copies={trees} castShadow={false} />
      <Part id="temple" position={[-12.6, 0, -20.5]} rotation-y={0.28} labelAt={[0, 7.5, 0]}>
        <Built looks={city} parts={town.temple} castShadow={false} />
      </Part>
      <group position={[-7.69, 1.89, -8.7]} rotation-y={0.96} scale={2.26}><Built looks={city} parts={town.carrier} /></group>
    </group>
    <Built looks={looks} parts={model.bench} />
    <Contact at={[0, 0.024, 0.35]} size={[5.98, 1.96]} />
    <group position={[4.36, 0, -1.32]}>
      <Built looks={looks} parts={model.jar} />
      <Contact at={[0, 0.018, 0]} size={[1.96, 1.95]} />
    </group>
    <Part id="ear" labelAt={[3.52, 0.6, 2.18]}><Built looks={looks} parts={model.ears} /></Part>
    <BuiltMany parts={model.seed} looks={looks} copies={model.seeds} />
  </>
}

type AccountProps = {
  step: number
  position: RefObject<number>
  practice: Practice | null
  mystery: number
  revealed: boolean
  running: boolean
  inspecting: string | null
  advance: (step: number) => void
  onChangeSign: (t: number) => void
  finish: () => void
}

function Account({ step, position, practice, mystery, revealed, running, inspecting, advance, onChangeSign, finish }: AccountProps) {
  const model = models()
  const tablet = useMemo(makeTablet, [])
  useEffect(() => () => tablet.geometry.dispose(), [tablet])
  const tool = useRef<Group>(null)
  const tips = useRef<Group>(null)
  const baskets = useRef<Group>(null)
  const pressed = useRef(0)
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const move = useRef({ view: 0, start: new Spherical(), end: new Spherical(), progress: 1 })

  useFrame(({ camera }, elapsed) => {
    const dt = Math.min(0.1, elapsed)
    if (running) {
      position.current = Math.min(seconds.length, position.current + dt / seconds[step])
      if (position.current === seconds.length) finish()
      else if (position.current >= step + 1) advance(step + 1)
    }
    const t = clamp01(position.current - step)
    // Keep the whole delivery in view while counting, then move in to read the clay.
    const view = inspecting ? 0 : step >= 2 && !revealed ? 2 : step === 1 || revealed ? 1 : 0
    const shot = move.current
    if (view !== shot.view) {
      shot.view = view
      shot.start.setFromVector3(camera.position.clone().sub(center))
      const destination = view === 0 ? new Vector3(...opening) : view === 1 ? new Vector3(0, 9.84, 14.55) : new Vector3(0, 5.78, 10.1)
      shot.end.setFromVector3(destination.sub(center))
      shot.start.theta -= Math.round((shot.start.theta - shot.end.theta) / (Math.PI * 2)) * Math.PI * 2
      shot.progress = 0
    }
    if (shot.progress < 1) {
      shot.progress = reduced ? 1 : Math.min(1, shot.progress + dt / 1.1)
      const u = ramp(shot.progress, 0, 1)
      const mix = (key: 'phi' | 'theta' | 'radius') => shot.start[key] + (shot.end[key] - shot.start[key]) * u
      camera.position.setFromSphericalCoords(mix('radius'), mix('phi'), mix('theta')).add(center)
      camera.lookAt(center)
    }

    const count = practice?.count ?? (step === 3 ? mystery : 3)
    const close = step >= 3 && (inspecting === 'reed' || inspecting === 'grain')
    const pressing = step === 1 && !close
    const drawing = step === 2 && !close
    const later = step === 4 && !close
    if (practice?.kind === 'press') {
      pressed.current = count === 0 || reduced ? count : Math.min(count, pressed.current + dt * 2.8)
    } else pressed.current = 0
    const number = pressing ? (practice ? pressed.current : clamp01((t - 0.08) / 0.8) * count) : count
    const trace = drawing ? (practice?.kind === 'draw' ? practice.trace / 100 : clamp01((t - 0.1) / 0.79)) : 1
    const line = trace * barley.length
    const change = later ? changeAt(t) : null
    if (change && running) onChangeSign(t)
    const stamp = change?.stamp ?? 0
    const stamping = stamp > 0 && stamp < wedges.length
    // Part of each stroke is travel through the air to the next start point.
    const ink = Math.floor(line) + clamp01((line % 1 - 0.26) / 0.74)
    const quantity = Math.floor(number) + clamp01((number % 1 - 0.28) / 0.35)
    tablet.write(close ? 3 : quantity, pressing ? 0 : ink, change)

    const group = tool.current!
    group.visible = inspecting === 'reed' || step === 0 || (pressing && (number < count || count === 0))
      || (drawing && trace < 1) || stamping
    const kind = pressing ? 1 : later ? 2 : 0
    tips.current!.children.forEach((g, i) => { g.visible = i === kind })
    // Lift between strokes. At contact the tip follows the same path as the indentation.
    let x = 1.74, y = 0.51, lift = 0.04
    if (step === 0) {
      // The completed account comes first. The point visits each impression before a fresh tablet appears.
      const sweep = ramp(t, 0.1, 0.34)
      const second = ramp(t, 0.41, 0.53)
      const third = ramp(t, 0.6, 0.73)
      x += (hollows[0][0] - x) * sweep + (hollows[1][0] - hollows[0][0]) * (second - third)
      y += (hollows[0][1] - y) * sweep + (hollows[2][1] - hollows[0][1]) * third
      lift += 0.48 * (Math.sin(sweep * Math.PI) + Math.sin(second * Math.PI) + Math.sin(third * Math.PI)) + ramp(t, 0.85, 1)
    } else if (pressing) {
      const i = Math.max(0, Math.ceil(number) - 1)
      const [a, b] = hollows[i]
      const f = number - i
      const previous = hollows[Math.max(0, i - 1)]
      x = previous[0] + (a - previous[0]) * ramp(f, 0, 0.28)
      y = previous[1] + (b - previous[1]) * ramp(f, 0, 0.28)
      lift = 0.62 - 0.72 * (ramp(f, 0.25, 0.63) - ramp(f, 0.68, 1))
    } else if (drawing || stamping) {
      const strokes = later ? wedges : barley
      const progress = later ? stamp : line
      const index = Math.min(strokes.length - 1, Math.floor(progress))
      const [ax, ay, bx, by] = strokes[index]
      const f = progress - index
      const previous = strokes[index - 1]
      const travel = ramp(f, 0, 0.26)
      const s = later ? 0 : ramp(f, 0.26, 1)
      const fromX = previous ? previous[later ? 0 : 2] : ax
      const fromY = previous ? previous[later ? 1 : 3] : ay
      x = fromX + travel * (ax - fromX) + s * (bx - ax)
      y = fromY + travel * (ay - fromY) + s * (by - ay)
      lift = later ? 0.51 - 0.6 * (ramp(f, 0.27, 0.62) - ramp(f, 0.63, 1))
        : -0.06 + 0.38 * (1 - ramp(f, 0.15, 0.26) + ramp(f, 0.9, 1))
    }
    group.position.set(x, y, face(x, y) + lift)
    group.rotation.set(0.79, 0, pressing ? -0.57 : -0.98)
    const hidden = (step === 3 && !revealed) || step === 4
    const visible = hidden ? (close ? 3 : 0) : count
    baskets.current!.children.forEach((b, i) => {
      b.visible = i < visible
      const active = pressing && number >= i && number < i + 1
      b.position.y = active ? 0.34 * Math.sin((number - i) * Math.PI) : 0
    })
  }, -0.5)

  return <>
    <Part id="grain" labelAt={[-3.54, 1.35, 1.43]} hotspot={(!practice || practice.count > 0) && (step < 3 || revealed)}>
      <group ref={baskets}>
        {places.map((at, i) => (
          <group key={i} position={at} rotation-y={i * 1.21} scale={0.88}>
            <Built parts={model.basket} looks={looks} />
            <Contact at={[0, 0.021, 0]} size={[1.91, 1.91]} />
          </group>
        ))}
      </group>
    </Part>
    <group position={target} rotation-x={-0.42}>
      <Part id="clay" labelAt={[0, 1.66, 0.36]}>
        <mesh geometry={tablet.geometry} castShadow receiveShadow><Surface look={clay} /></mesh>
      </Part>
      <group ref={tool}>
        <Part id="reed" labelAt={[0, 1.84, 0]} hotspot>
          <group ref={tips}>
            {[model.point, model.round, model.wedge].map((parts, i) => (
              <group key={i}><Built parts={parts} looks={looks} /></group>
            ))}
          </group>
        </Part>
      </group>
    </group>
  </>
}
