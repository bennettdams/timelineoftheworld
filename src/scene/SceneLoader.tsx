import { Component, useEffect, useState, type ReactNode } from 'react'
import { loadedScene, loadScene } from '../events'
import { SceneFallback, SceneMessage } from './SceneMessage'
import type { SceneProps } from './types'

/** The event page is keyed by slug. Reopening an event can mount its scene immediately. */
export function SceneLoader(props: SceneProps) {
  const { slug } = props
  const [Scene, setScene] = useState(() => loadedScene(slug))
  const [failed, setFailed] = useState(false)
  const [supported, setSupported] = useState(webGL)
  const [arrived, setArrived] = useState(false)

  // The browser cancels the opening animation if the picture it is moving gets replaced. Let it finish first.
  useEffect(() => {
    let active = true
    const arrive = () => { if (active) setArrived(true) }
    const transition = (document as { activeViewTransition?: { finished: Promise<unknown> } | null }).activeViewTransition
    if (transition) transition.finished.then(arrive, arrive)
    else arrive()
    return () => { active = false }
  }, [])

  // A cold GPU can take longer to wake than the preview takes to paint.
  useEffect(() => {
    if (supported !== undefined) return
    const frame = requestAnimationFrame(() => setSupported(supportsWebGL()))
    return () => cancelAnimationFrame(frame)
  }, [supported])

  useEffect(() => {
    if (!supported || Scene) return
    let active = true
    loadScene(slug).then(
      (component) => { if (active) setScene(() => component) },
      () => { if (active) setFailed(true) },
    )
    return () => { active = false }
  }, [slug, Scene, supported])

  if (supported === false) return <SceneMessage>This browser cannot show the 3D scene. The full story is in the text.</SceneMessage>
  if (failed) return <SceneFailure />
  if (!supported || !Scene || !arrived) return <SceneFallback slug={slug} steps={props.details.steps} />
  return <SceneErrorBoundary><Scene {...props} /></SceneErrorBoundary>
}

let webGL: boolean | undefined
function supportsWebGL() {
  if (webGL === undefined) {
    const context = document.createElement('canvas').getContext('webgl2')
    webGL = context !== null
    context?.getExtension('WEBGL_lose_context')?.loseContext()
  }
  return webGL
}

function SceneFailure() {
  return <SceneMessage>The 3D scene could not be loaded. Reload the page to try again. The full story is in the text.</SceneMessage>
}

class SceneErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return <SceneFailure />
  }
}
