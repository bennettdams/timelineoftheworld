import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useMemo, useRef, useState } from 'react'
import { Color, Curve, Object3D, TubeGeometry, Vector3, type Group, type InstancedMesh } from 'three'
import { cachedModel } from '../../scene/model'
import { Built, Contact } from '../../scene/Surface'
import { host, imp, LOOKS } from './hardware'
import { usePlaying } from '../../scene/motion'
import { Paint, Part } from '../../scene/Part'
import type { StepPlayerProps } from '../../scene/StepPlayer'
import { TextSprite } from '../../scene/TextSprite'
import type { SceneProps } from '../../scene/types'
import { LINK_CURVES, LINKS, linkBetween, linkIds, SITES, siteIds, type LinkId, type SiteId } from './network'
import { advance, DELIVERED, startAt, type Cut, type Message, type Simulation } from './simulation'

const MAX_LETTERS = 8
const IMP_TOP = 1.95
/** `id` changes with every message that is sent. `step` is where it starts, usually at the beginning. */
type Sent = Message & { id: number; step: number }

function slot(site: SiteId, index: number, count: number, height: number) {
  const [x, , z] = SITES[site].at
  // Clear the machines in the back row when showing a message above a front station.
  return new Vector3(x + (index - (count - 1) / 2) * 0.62, height + (z > 0 ? 1.65 : 0), z)
}

export function useNetwork(props: SceneProps) {
  const [playing, setPlaying] = usePlaying()
  const [from, setFrom] = useState<SiteId>('ucla')
  const [to, setTo] = useState<SiteId>('utah')
  const [text, setText] = useState('LOGIN')
  const [cut, setCut] = useState<Cut>(new Set())
  const [step, setStep] = useState(0)
  const [stuck, setStuck] = useState(false)
  const [ended, setEnded] = useState(false)
  const position = useRef(0)
  const [message, setMessage] = useState<Sent>({ id: 0, step: 0, letters: [...'LOGIN'], from: 'ucla', to: 'utah' })

  const show = (next: Message, startStep: number) => {
    setMessage({ ...next, id: message.id + 1, step: startStep })
    setStep(startStep)
    setStuck(false)
    setEnded(false)
  }

  const send = () => {
    show({ letters: [...(text.trim() || 'LOGIN')], from, to }, 0)
    setPlaying(true)
    props.onSelect(null)
  }

  const toggle = (id: LinkId) => {
    const next = new Set(cut)
    if (!next.delete(id)) next.add(id)
    setCut(next)
  }

  const linkName = (id: LinkId) => LINKS[id].map((site) => SITES[site].name).join(' – ')

  const player: Omit<StepPlayerProps, 'steps'> = {
    step, position, playing, ended,
    onChooseStep: (chosen) => show(message, chosen),
    onPlayingChange: (next) => {
      if (ended) show(message, 0)
      setPlaying(next)
    },
  }
  const notice = stuck ? {
    title: 'No route left',
    text: `Nothing connects these packets to ${SITES[message.to].name}. They wait at the last IMP. Restore a line and they continue.`,
  } : undefined
  const tools = (
    <>
      <form
        className="control-group"
        onSubmit={(event) => {
          event.preventDefault()
          send()
        }}
      >
        <label>
          Message
          <input
            type="text"
            value={text}
            maxLength={MAX_LETTERS}
            spellCheck={false}
            autoComplete="off"
            onChange={(event) => setText(event.target.value.toUpperCase())}
          />
        </label>
        <label>
          From
          <select
            value={from}
            onChange={(event) => {
              const site = event.target.value as SiteId
              if (site === to) setTo(from)
              setFrom(site)
            }}
          >
            {siteIds.map((id) => <option key={id} value={id}>{SITES[id].name}</option>)}
          </select>
        </label>
        <label>
          To
          <select
            value={to}
            onChange={(event) => {
              const site = event.target.value as SiteId
              if (site === from) setFrom(to)
              setTo(site)
            }}
          >
            {siteIds.map((id) => <option key={id} value={id}>{SITES[id].name}</option>)}
          </select>
        </label>
        <button type="submit">Send</button>
      </form>
      <div className="control-group" role="group" aria-label="Cut lines">
        Cut
        {linkIds.map((id) => (
          <button key={id} type="button" aria-pressed={cut.has(id)} onClick={() => toggle(id)}>
            {linkName(id)}
          </button>
        ))}
      </div>
    </>
  )
  const scene = (
    <>
      {siteIds.map((id) => <Site key={id} id={id} playing={playing} />)}
      <Part id="link" labelAt={[-1.3, 3, 1]}>
        {linkIds.map((id) => <Line key={id} id={id} cut={cut.has(id)} onToggle={() => toggle(id)} />)}
      </Part>
      <Packets
        key={message.id}
        message={message}
        cut={cut}
        playing={playing}
        position={position}
        onStep={setStep}
        onStuck={setStuck}
        onEnd={() => setEnded(true)}
      />
    </>
  )
  // The packets start over whenever the network is shown again, so the player has to as well.
  return { player, tools, notice, scene, restart: () => show(message, 0) }
}

export const makeImp = cachedModel(imp)
const makeHost = cachedModel(host)

/** Machines face the viewer, with each host outside the path of the network cables. */
function Site({ id, playing }: { id: SiteId; playing: boolean }) {
  const { name, at } = SITES[id]
  const processor = useMemo(makeImp, [])
  const machines = useMemo(makeHost, [])
  const offset = (id === 'ucsb' || id === 'sri' ? -1 : 1) * 1.39
  return (
    <group position={at}>
      <Contact at={[offset / 2, 0.008, 0.03]} size={[4.7, 2.35]} opacity={0.55} />
      <Part id={id} hotspot position={[offset, 0, 0]} labelAt={[0, 2.45, 0]}>
        <Built parts={machines} looks={LOOKS} />
      </Part>
      <Part id="imp" labelAt={[0, 1.89, 0]}>
        <Built parts={processor} looks={LOOKS} />
        <Lights playing={playing} />
      </Part>
      <TextSprite text={name} size={0.57} position={[offset / 2, 0.15, at[2] > 0 ? 1.16 : 0.9]} background="#23395b" />
    </group>
  )
}

const helper = new Object3D()
const lit = new Color(1, 0.53, 0.06)
const unlit = new Color('#563921')

export function Lights({ playing }: { playing: boolean }) {
  const mesh = useRef<InstancedMesh>(null)
  const elapsed = useRef(1)
  useFrame((_, delta) => {
    elapsed.current += delta
    if (elapsed.current < 0.16 || (!playing && mesh.current!.instanceColor)) return
    elapsed.current = 0
    for (let i = 0; i < 12; i++) {
      helper.position.set(-0.3 + (i % 6) * 0.12, 1.2 - Math.floor(i / 6) * 0.145, 0.604)
      helper.updateMatrix()
      mesh.current!.setMatrixAt(i, helper.matrix)
      mesh.current!.setColorAt(i, Math.random() < 0.67 ? lit : unlit)
    }
    mesh.current!.instanceMatrix.needsUpdate = true
    mesh.current!.instanceColor!.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, 12]} raycast={() => null}>
      <sphereGeometry args={[0.046, 8, 6]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  )
}

function Line({ id, cut, onToggle }: { id: LinkId; cut: boolean; onToggle: () => void }) {
  const { whole, first, second, area } = useMemo(() => {
    const points = LINK_CURVES[id].getPoints(48)
    const piece = (start: number, end: number, radius: number) =>
      new TubeGeometry(new PointsCurve(points.slice(start, end + 1)), 40, radius, 8)
    return { whole: piece(0, 48, 0.105), first: piece(0, 19, 0.105), second: piece(29, 48, 0.105), area: piece(4, 44, 0.24) }
  }, [id])

  return (
    <group>
      {(cut ? [first, second] : [whole]).map((geometry) => (
        <mesh key={geometry.uuid} geometry={geometry} castShadow raycast={() => null}>
          <Paint color={cut ? '#ce452c' : '#ffae32'} material="rubber" />
        </mesh>
      ))}
      {/* A wider invisible tube, so the thin line is easy to hit */}
      <mesh
        geometry={area}
        onClick={(event: ThreeEvent<MouseEvent>) => {
          event.stopPropagation()
          if (event.delta < 6) onToggle()
        }}
      >
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  )
}

/** A stretch of a line, so a cut can leave a gap. */
class PointsCurve extends Curve<Vector3> {
  constructor(private points: Vector3[]) {
    super()
  }
  getPoint(t: number, target = new Vector3()) {
    const position = t * (this.points.length - 1)
    const i = Math.min(this.points.length - 2, Math.floor(position))
    return target.copy(this.points[i]).lerp(this.points[i + 1], position - i)
  }
}

type PacketsProps = {
  message: Sent
  cut: Cut
  playing: boolean
  position: { current: number }
  onStep: (step: number) => void
  onStuck: (stuck: boolean) => void
  onEnd: () => void
}

function Packets({ message, cut, playing, position, onStep, onStuck, onEnd }: PacketsProps) {
  const simulation = useRef<Simulation>(null)
  simulation.current ??= startAt(message.step, message, cut)
  const sprites = useRef<(Group | null)[]>([])
  const reported = useRef({ step: message.step, stuck: false, ended: false })

  useFrame((_, elapsed) => {
    const delta = playing ? Math.min(elapsed, 0.05) : 0
    const { letters, from, to } = message
    const now = simulation.current!
    if (delta) advance(now, message, cut, delta)
    position.current = now.position

    const target = new Vector3()
    now.packets.forEach((packet, i) => {
      const sprite = sprites.current[i]!
      if (packet.state === 'travelling') {
        const link = linkBetween(packet.at, packet.next!)
        const t = Math.max(0, packet.progress)
        LINK_CURVES[link].getPoint(LINKS[link][0] === packet.at ? t : 1 - t, sprite.position)
        sprite.position.y += 0.3
        return
      }
      // The message hangs above its sender, waiting packets sit on the IMP, and arrived ones line up in order.
      if (packet.state === 'waiting') {
        const [x, , z] = SITES[packet.at].at
        target.set(x, IMP_TOP + 0.1 + (i % 4) * 0.34, z)
      } else {
        target.copy(slot(packet.state === 'message' ? from : to, i, letters.length, IMP_TOP + 1.7))
      }
      if (sprite.userData.placed) sprite.position.lerp(target, 1 - Math.exp(-7 * delta))
      else sprite.position.copy(target)
      sprite.userData.placed = true
    })

    const { step, stuck } = now
    const ended = now.position >= DELIVERED + 1
    if (step !== reported.current.step) onStep(step)
    if (stuck !== reported.current.stuck) onStuck(stuck)
    if (ended && !reported.current.ended) onEnd()
    reported.current = { step, stuck, ended }
  })

  return message.letters.map((letter, i) => (
    <group key={i} ref={(group) => { sprites.current[i] = group }}>
      <TextSprite text={letter === ' ' ? '·' : letter} size={0.56} color="#101d26" background="#ffd76a" renderOrder={12} />
    </group>
  ))
}
