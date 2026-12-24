import { useEffect, useRef, type CSSProperties, type PointerEvent, type RefObject } from 'react'
import type { EventDetails } from '../events/schema'

export type StepPlayerProps = {
  steps: EventDetails['steps']
  step: number
  /**
   * Where the scene is right now: 1.5 is halfway through the second step.
   * The scene writes it on every frame, so it is a ref and not state.
   */
  position: RefObject<number>
  playing: boolean
  /** The last step is over. The play button turns into a replay button. */
  ended?: boolean
  onPlayingChange: (playing: boolean) => void
  onChooseStep: (step: number) => void
  /** Lets the user drag along the track. Leave it out if a scene can only jump to whole steps. */
  onScrub?: (position: number) => void
}

/** The story of an event as a small timeline of its own. Every scene has one. */
export function StepPlayer(props: StepPlayerProps) {
  const { steps, step, position, playing, ended = false, onPlayingChange, onChooseStep, onScrub } = props
  const root = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)

  useEffect(() => {
    let frame = 0
    let shown = position.current
    const update = () => {
      const target = position.current
      // Glide to a step that was chosen, but follow normal playback exactly. A new cycle starts at once.
      const jump = Math.abs(target - shown)
      shown = jump < 0.02 || target < 0.1 || dragging.current ? target : shown + (target - shown) * 0.25
      root.current?.style.setProperty('--position', `${shown / steps.length}`)
      frame = requestAnimationFrame(update)
    }
    update()
    return () => cancelAnimationFrame(frame)
  }, [position, steps.length])

  // Arrow keys move through the steps from anywhere on the page, except where they already do something.
  const choose = useRef(onChooseStep)
  useEffect(() => {
    choose.current = onChooseStep
  })
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
      if ((event.target as Element).closest('input, select, textarea')) return
      const next = event.key === 'ArrowRight' ? step + 1 : event.key === 'ArrowLeft' ? step - 1 : -1
      if (next < 0 || next >= steps.length) return
      event.preventDefault()
      choose.current(next)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [step, steps.length])

  const scrub = (event: PointerEvent) => {
    const { left, width } = track.current!.getBoundingClientRect()
    const at = Math.min(0.999, Math.max(0, (event.clientX - left) / width)) * steps.length
    if (onScrub) onScrub(at)
    else if (Math.floor(at) !== step || !dragging.current) onChooseStep(Math.floor(at))
  }

  const playLabel = ended ? 'Play again' : playing ? 'Pause' : 'Play'

  return (
    <div className="player" ref={root} style={{ '--steps': steps.length } as CSSProperties}>
      <button type="button" className="player-toggle" aria-label={playLabel} title={playLabel} onClick={() => onPlayingChange(ended || !playing)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {ended ? (
            <path d="M12 5a7 7 0 1 1-6.7 5M12 1.5V8.5L7.5 5z" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
          ) : playing ? (
            <path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" fill="currentColor" />
          ) : (
            <path d="M8 4.5v15l12-7.5z" fill="currentColor" />
          )}
        </svg>
      </button>

      <div
        className="player-track"
        ref={track}
        aria-hidden="true"
        data-scrub={onScrub !== undefined}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          scrub(event)
          dragging.current = true
        }}
        onPointerMove={(event) => dragging.current && scrub(event)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
      >
        <span className="player-line" />
        <span className="player-fill" />
        <span className="player-head" />
      </div>

      <ol className="player-steps">
        {steps.map(({ title, time }, i) => (
          <li key={title} data-state={i === step ? 'current' : i < step ? 'past' : 'ahead'}>
            <button type="button" aria-current={i === step ? 'step' : undefined} onClick={() => onChooseStep(i)}>
              <span className="player-number">{i + 1}</span>
              <span className="player-label">
                {time && <span className="player-time">{time}</span>}
                <span className="player-title">{title}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}
