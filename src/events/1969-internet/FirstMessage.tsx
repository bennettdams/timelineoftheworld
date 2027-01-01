import { Glow } from '../../scene/Glow'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { CanvasTexture, DoubleSide, SRGBColorSpace, type Group, type Mesh, type MeshBasicMaterial, type PointLight } from 'three'
import { ramp } from '../../scene/motion'
import { Paint, Part } from '../../scene/Part'
import { Built, Contact } from '../../scene/Surface'
import { TextSprite } from '../../scene/TextSprite'
import { LOOKS } from './hardware'
import { Lights, makeImp } from './PacketNetwork'
import { cable, finishes, keyX, keyZ, orange, rows, sheet, teleprinter } from './teleprinter'

type Clock = RefObject<number>
type Props = { position: Clock; running: boolean }

// A single clock drives the paper, lamps and letters, including when scrubbing backwards.
// On the second attempt SRI completes LOG locally. Only three letters cross the line.
const departure = [0, 1, 2, 3.06, 3.26, 3.46]
const arrival = [0.63, 1.63, 2.48, 3.24, 3.44, 3.64]
const typed = { first: departure.slice(0, 3), retry: departure.slice(3) }
const printed = { first: arrival.slice(0, 2), retry: [...arrival.slice(3), 3.7, 3.76] }

function line(times: number[], time: number) {
  return 'LOGIN'.slice(0, times.findLastIndex(at => at <= time) + 1)
}

/** `position` runs from 0 to 4: L, O, the crash and the second attempt. */
export function FirstMessage({ position, running }: Props) {
  return (
    <>
      <Station sender position={position} running={running} />
      <Station sender={false} position={position} running={running} />
      <Part id="link" labelAt={[0, 2.1, 1.4]}>
        <mesh castShadow>
          <tubeGeometry args={[cable, 96, 0.119, 12]} />
          <Paint color="#ffad2e" material="rubber" />
        </mesh>
      </Part>
      <Signal position={position} />
    </>
  )
}

function Station({ sender, position, running }: { sender: boolean; position: Clock; running: boolean }) {
  const side = sender ? -1 : 1
  const site = sender ? 'ucla' : 'sri'
  const lamp = useRef<MeshBasicMaterial>(null)
  const spill = useRef<PointLight>(null)
  useFrame(() => {
    const t = position.current
    const crashed = !sender && t >= arrival[2] && t < 3
    lamp.current!.color.set(crashed ? '#ff3824' : '#69ffd3')
    spill.current!.color.copy(lamp.current!.color)
  })

  return (
    <>
      <Contact at={[side * 1.83, 0.012, -2.6]} size={[3.52, 3.6]} opacity={0.62} />
      <Part id="imp" position={[side * 1.86, 0, -2.74]} scale={1.62} labelAt={[0, 1.78, 0]}>
        <Built parts={makeImp()} looks={LOOKS} />
        <Lights playing={running} />
      </Part>
      <group position={[side * 3.64, 0, 0.88]} rotation-y={-side * 0.22}>
        <Contact at={[0, 0.008, 0]} size={[6.5, 5.96]} opacity={0.75} />
        <Part id={site} hotspot={[0, 3.2, -1.6]} labelAt={[0, 4.86, -1.6]}>
          <Built parts={teleprinter()} looks={sender ? finishes : orange} />
          <Keyboard position={position} sender={sender} />
          <Printout position={position} sender={sender} />
          <mesh position={[1.37, 1.44, 0.26]}>
            <sphereGeometry args={[0.098, 12, 8]} />
            <meshBasicMaterial ref={lamp} />
            <pointLight ref={spill} position-z={0.11} distance={1.35} intensity={0.95} />
          </mesh>
        </Part>
      </group>
    </>
  )
}

/** One transparent layer for all the key legends. Highlight the key that generated the signal. */
function Keyboard({ position, sender }: { position: Clock; sender: boolean }) {
  const legends = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1600
    canvas.height = 600
    const ctx = canvas.getContext('2d')!
    ctx.font = 'bold 68px monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#fff6db'
    rows.forEach((letters, row) => {
      for (let col = 0; col < letters.length; col++) {
        ctx.fillText(letters[col], 800 + keyX(row, col) * 500, 300 + keyZ(row) * 500)
      }
    })
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    map.anisotropy = 4
    return map
  }, [])
  useEffect(() => () => legends.dispose(), [legends])
  const active = useRef<Mesh>(null)
  useFrame(() => {
    if (!sender) return
    const t = position.current
    const i = departure.findLastIndex(time => time <= t)
    const key = 'LOG'[i % 3]
    const row = rows.findIndex(letters => letters.includes(key))
    active.current!.visible = t - departure[i] < (i < 3 ? 0.28 : 0.11)
    active.current!.position.set(keyX(row, rows[row].indexOf(key)), 0.206, keyZ(row))
  })
  return (
    <group position={[0, 1, 0.83]} rotation-x={0.18}>
      <mesh position-y={0.22} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[3.2, 1.2]} />
        <meshBasicMaterial transparent map={legends} depthWrite={false} />
      </mesh>
      {sender && (
        <mesh ref={active}>
          <boxGeometry args={[0.218, 0.02, 0.2]} />
          <meshBasicMaterial color="#ed7627" />
        </mesh>
      )}
    </group>
  )
}

function Printout({ position, sender }: { position: Clock; sender: boolean }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 768
    canvas.height = 648
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 4
    return texture
  }, [])
  useEffect(() => () => texture.dispose(), [texture])

  const last = useRef('')
  useFrame(() => {
    const t = position.current
    const retry = t >= 3
    const times = sender ? typed : printed
    const received = line(times.first, t)
    const second = line(times.retry, t)
    const fault = !sender && t >= arrival[2] && !retry
    const state = [received, second, retry, fault].join('-')
    if (state === last.current) return
    last.current = state

    const ctx = texture.image.getContext('2d')!
    ctx.fillStyle = '#fff6db'
    ctx.fillRect(0, 0, 768, 648)
    for (const x of [30, 738]) {
      for (let y = 31; y < 648; y += 59) {
        ctx.fillStyle = '#655646'
        ctx.beginPath()
        ctx.arc(x, y, 11, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    const ink = sender ? '#11626c' : '#aa361e'
    ctx.textAlign = 'center'
    ctx.fillStyle = ink
    ctx.font = 'bold 94px "Courier New", monospace'
    ctx.fillText(sender ? 'UCLA' : 'SRI', 384, 154)
    ctx.fillRect(72, 112, 145, 7)
    ctx.fillRect(551, 112, 145, 7)
    ctx.fillRect(72, 190, 624, 4)
    ctx.fillStyle = '#19223d'
    ctx.font = 'bold 210px "Courier New", monospace'
    ctx.fillText(received, 384, 380)
    if (retry) {
      ctx.fillStyle = ink
      ctx.font = 'bold 180px "Courier New", monospace'
      ctx.fillText(second, 384, 556)
    } else if (fault) {
      ctx.fillStyle = '#c73521'
      ctx.font = 'bold 86px "Courier New", monospace'
      ctx.fillText('OFFLINE', 384, 513)
    } else if (received.length === 0) {
      ctx.fillRect(325, 356, 118, 18)
    }
    texture.needsUpdate = true
  })

  return (
    <mesh geometry={sheet()} castShadow>
      <meshStandardMaterial map={texture} side={DoubleSide} roughness={0.94} />
    </mesh>
  )
}

function Signal({ position }: { position: Clock }) {
  const signal = useRef<Group>(null)
  const letters = useRef<Group>(null)
  const glow = useRef<PointLight>(null)
  useFrame(() => {
    const t = position.current
    const i = departure.findLastIndex(time => time <= t)
    const progress = (t - departure[i]) / (arrival[i] - departure[i])
    const failed = i === 2 && t >= arrival[2] && t < 3
    const group = signal.current!
    group.visible = progress < 1 || failed
    if (!group.visible) return
    cable.getPointAt(0.055 + 0.89 * Math.min(1, progress), group.position)
    glow.current!.color.set(failed ? '#ff2913' : '#ffbd45')
    letters.current!.children.forEach((item, index) => { item.visible = index === (failed ? 3 : i % 3) })
    group.scale.setScalar(failed ? 1 : 1 - ramp(progress, 0.91, 1))
  })
  return (
    <group ref={signal}>
      <Glow at={[0, 0.09, 0]} size={1.57} color="#ffca59" opacity={0.69} />
      <pointLight ref={glow} position-y={0.26} intensity={3.2} distance={2.25} />
      <mesh>
        <sphereGeometry args={[0.184, 20, 12]} />
        <meshBasicMaterial color="#fffacd" />
      </mesh>
      <group ref={letters} position-y={0.8}>
        {['L', 'O', 'G', '×'].map(letter => (
          <TextSprite key={letter} text={letter} size={0.89}
            color={letter === '×' ? '#fff' : '#201c32'} background={letter === '×' ? '#d93429' : '#ffd35c'} />
        ))}
      </group>
    </group>
  )
}
