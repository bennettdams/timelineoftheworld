import type { ReactNode } from 'react'
import { posterFor } from '../events'

export function SceneMessage({ children }: { children: ReactNode }) {
  return <p className="scene-message">{children}</p>
}

export function ScenePoster({ slug }: { slug: string }) {
  const src = posterFor(slug)
  return src
    ? <img className="scene-poster" src={src} fetchPriority="high" alt="" />
    : <SceneMessage>Loading the scene</SceneMessage>
}

export function SceneFallback({ slug }: { slug: string }) {
  return (
    <div className="scene scene-fallback">
      <div className="scene-view"><ScenePoster slug={slug} /></div>
    </div>
  )
}
