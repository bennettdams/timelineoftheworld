import '@fontsource/pirata-one/latin-400.css'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Vector3 } from 'three'
import { cachedModel } from '../../scene/model'
import { usePlaying } from '../../scene/motion'
import { Part } from '../../scene/Part'
import { SceneFrame } from '../../scene/SceneFrame'
import { Built, Contact } from '../../scene/Surface'
import type { SceneProps } from '../../scene/types'
import { Figure } from './Person'
import { Foundry } from './Foundry'
import * as models from './models'
import { LOOKS } from './models'
import { COMPOSITOR, compositorAt, GUTENBERG, gutenbergAt, INKER, inkerAt, PULLER, pullerAt, wardrobe } from './people'
import { Press, Sheets } from './Press'
import { CASE, copiesAt, END, OPENING, PILE, STEP_SECONDS, viewAt } from './story'
import { FONT, letterFor, MOST_LETTERS, OPENING_WORDS, setPage } from './type'

const CAMERA = { position: OPENING.from, target: OPENING.to, minDistance: 3, maxDistance: 32, lowest: 0.05, fov: 32 }

export default function Scene(props: SceneProps) {
  const [playing, setPlaying] = usePlaying()
  const [step, setStep] = useState(0)
  const [ended, setEnded] = useState(false)
  const [words, setWords] = useState(OPENING_WORDS)
  const position = useRef(0)
  /** The camera follows the story until the visitor takes over, and again after choosing a step. */
  const guided = useRef(true)

  const goTo = (target: number) => {
    position.current = target
    guided.current = true
    setStep(Math.min(END - 1, Math.floor(target)))
    setEnded(target >= END)
  }

  return (
    <SceneFrame
      {...props}
      camera={CAMERA}
      sun={{ from: [-0.66, 1, 0.6], color: '#ffebcf', strength: 3.08 }}
      haze={{ color: '#c2daee', near: 16, far: 51 }}
      shadowSize={9.5}
      shadowCenter={[0, 1, 0.5]}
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
      overlay={<Copies position={position} />}
      tools={
        <form
          className="control-group print-form"
          onSubmit={(event) => {
            event.preventDefault()
            props.onSelect(null)
            goTo(2)
            setPlaying(true)
          }}
        >
          <label>
            Set your own words
            <input
              type="text"
              value={words}
              maxLength={MOST_LETTERS}
              spellCheck={false}
              autoComplete="off"
              onChange={(event) => {
                setWords(event.target.value)
                // Show the finished page of type while the visitor writes.
                goTo(1.96)
                setPlaying(false)
              }}
            />
          </label>
          <button type="submit">Print it</button>
        </form>
      }
    >
      <Clock
        position={position}
        // The workshop waits while someone is reading about a part.
        running={playing && !ended && props.selectedId === null}
        step={step}
        onStep={setStep}
        onEnd={() => setEnded(true)}
      />
      <Director position={position} guided={guided} />
      <Workshop position={position} words={words} />
    </SceneFrame>
  )
}

type ClockProps = { position: RefObject<number>; running: boolean; step: number; onStep: (step: number) => void; onEnd: () => void }

/** Moves the story forward. Everything else reads its place from `position`. */
function Clock({ position, running, step, onStep, onEnd }: ClockProps) {
  useFrame((_, elapsed) => {
    if (!running) return
    const next = position.current + Math.min(elapsed, 0.05) / STEP_SECONDS[step]
    if (next >= END) {
      position.current = END
      onEnd()
      return
    }
    position.current = next
    if (Math.floor(next) !== step) onStep(Math.floor(next))
  })
  return null
}

type Controls = { target: Vector3; addEventListener: (type: 'start', listener: () => void) => void; removeEventListener: (type: 'start', listener: () => void) => void }

/** Moves the camera to each task. Dragging or zooming takes over from it. */
function Director({ position, guided }: { position: RefObject<number>; guided: RefObject<boolean> }) {
  const camera = useThree((state) => state.camera)
  const controls = useThree((state) => state.controls) as unknown as Controls | null
  const [still] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const goal = useMemo(() => new Vector3(), [])

  useEffect(() => {
    if (!controls) return
    const takeOver = () => { guided.current = false }
    controls.addEventListener('start', takeOver)
    return () => controls.removeEventListener('start', takeOver)
  }, [controls, guided])

  useFrame((_, elapsed) => {
    if (!guided.current || !controls) return
    const { from, to } = viewAt(position.current)
    const follow = still ? 1 : 1 - Math.exp(-5 * Math.min(elapsed, 0.1))
    camera.position.lerp(goal.set(...from), follow)
    controls.target.lerp(goal.set(...to), follow)
  })
  return null
}

const buildRoom = cachedModel(() => ({
  room: models.room(), town: models.town(), typeCase: models.typeCase(), furniture: models.furniture(), ball: models.inkBall(), stick: models.composingStick(),
}))

function Workshop({ position, words }: { position: RefObject<number>; words: string }) {
  const built = useMemo(buildRoom, [])
  const clothes = useMemo(wardrobe, [])
  const fontReady = useFont()
  const page = useMemo(() => setPage(words), [words, fontReady])
  useEffect(() => () => page.texture.dispose(), [page])
  const letter = letterFor(page)
  const ball = <Built parts={built.ball} looks={LOOKS} />

  return (
    <>
      <Built parts={built.town} looks={LOOKS} castShadow={false} />
      <Built parts={built.room} looks={LOOKS} />
      <Built parts={built.furniture} looks={LOOKS} />
      <Contact at={[0, 0.02, 1.2]} size={[4.2, 6.4]} />
      <Contact at={[CASE[0], 0.02, CASE[2]]} size={[2.2, 3.4]} />
      <Contact at={[-2.75, 0.02, 2.95]} size={[1.6, 1.5]} />
      <Contact at={[PILE[0], 0.02, PILE[2]]} size={[2, 1.9]} />
      <Part id="type-case" hotspot labelAt={[CASE[0], 2.5, CASE[2]]}><Built parts={built.typeCase} looks={LOOKS} /></Part>
      <Foundry key={String(fontReady)} position={position} letter={letter} />
      <Press position={position} page={page} />
      <Sheets position={position} page={page} />
      <Part id="gutenberg" labelAt={[4.35, 3.05, 0]}>
        <Figure clothes={clothes.gutenberg} dress={GUTENBERG} pose={gutenbergAt} position={position} />
      </Part>
      <Part id="workers">
        <Figure clothes={clothes.compositor} dress={COMPOSITOR} pose={compositorAt} position={position} held={[null, <Built parts={built.stick} looks={LOOKS} />]} />
        <Figure clothes={clothes.puller} dress={PULLER} pose={pullerAt} position={position} />
      </Part>
      <Part id="ink-balls">
        <Figure clothes={clothes.inker} dress={INKER} pose={inkerAt} position={position} held={[ball, ball]} />
      </Part>
    </>
  )
}

/** The letters are drawn again once the typeface has arrived. */
function useFont() {
  const font = `100px ${FONT}`
  const [ready, setReady] = useState(() => document.fonts.check(font))
  useEffect(() => {
    let mounted = true
    // If it cannot be loaded, the page is set in the fallback font.
    document.fonts.load(font).then(() => mounted && setReady(true), () => {})
    return () => {
      mounted = false
    }
  }, [font])
  return ready
}

/** How many copies are done. Appears only while the run is printed. */
function Copies({ position }: { position: RefObject<number> }) {
  const box = useRef<HTMLDivElement>(null)
  const count = useRef<HTMLSpanElement>(null)
  // Written directly to the page, because it changes on every frame.
  useEffect(() => {
    let frame = 0
    const update = () => {
      const copies = copiesAt(position.current)
      const text = copies >= 180 ? 'about 180' : String(copies)
      box.current!.style.display = position.current < 5 ? 'none' : ''
      if (count.current!.textContent !== text) count.current!.textContent = text
      frame = requestAnimationFrame(update)
    }
    update()
    return () => cancelAnimationFrame(frame)
  }, [position])
  return (
    <div className="scene-counter" aria-hidden="true" ref={box} style={{ display: 'none' }}>
      <span className="scene-counter-year" ref={count} />
      <span>copies of each page</span>
    </div>
  )
}
