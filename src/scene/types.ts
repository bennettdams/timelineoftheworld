import type { EventDetails } from '../events/schema'

/** What every Scene.tsx receives from the event page. */
export type SceneProps = {
  slug: string
  details: EventDetails
  /** The annotation the user has chosen, shared with the text beside the scene. */
  selectedId: string | null
  onSelect: (id: string | null) => void
}
