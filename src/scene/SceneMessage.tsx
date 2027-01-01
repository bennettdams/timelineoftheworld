import type { ReactNode } from 'react'
import { posterFor } from '../events'
import type { EventDetails } from '../events/schema'
import { StepPlayer } from './StepPlayer'

export function SceneMessage({ children }: { children: ReactNode }) {
  return <p className="scene-message">{children}</p>
}

export function ScenePoster({ slug }: { slug: string }) {
  const src = posterFor(slug)
  return src
    ? <img className="scene-poster" src={src} fetchPriority="high" alt="" />
    : <SceneMessage>Loading the scene</SceneMessage>
}

const START = { current: 0 }
const ignore = () => {}

/** Holds the place of the scene with its opening frame, its first caption and the steps, so nothing jumps once it starts. */
export function SceneFallback({ slug, steps }: { slug: string; steps: EventDetails['steps'] }) {
  const [{ title, time, text }] = steps
  return (
    <div className="scene">
      <div className="scene-view"><ScenePoster slug={slug} /></div>
      <div className="scene-panel" inert>
        <div className="scene-info">
          <div className="caption">
            <h2 className="caption-step">{time ? `${time}: ${title}` : title}</h2>
            <p>{text}</p>
          </div>
        </div>
        <StepPlayer steps={steps} step={0} position={START} playing={false} onPlayingChange={ignore} onChooseStep={ignore} />
      </div>
    </div>
  )
}
