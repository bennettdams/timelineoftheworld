import type { ComponentType } from 'react'
import type { SceneProps } from '../scene/types'
import { eventExtent } from '../timeline/time'
import eventsJson from './events.json'
import type { EventDetails, HistoryEvent } from './schema'

// Validated against the schema in vite.config.ts, at the start of every build. Sorted by date, whatever the order in the file.
export const events = (eventsJson as HistoryEvent[]).toSorted((a, b) => eventExtent(a).from - eventExtent(b).from)

const details = import.meta.glob<EventDetails>('./*/details.json', { import: 'default' })
const scenes = import.meta.glob<{ default: ComponentType<SceneProps> }>('./*/Scene.tsx')

export const findEvent = (slug: string) => events.find((event) => event.slug === slug)

/** The events right before and after this one in time. */
export function eventsAround(slug: string): { previous?: HistoryEvent; next?: HistoryEvent } {
  const index = events.findIndex((event) => event.slug === slug)
  return { previous: events[index - 1], next: events[index + 1] }
}

export const loadDetails = (slug: string) => details[`./${slug}/details.json`]()

const posters = import.meta.glob<string>('./*/poster.webp', { eager: true, import: 'default', query: '?url' })
export const posterFor = (slug: string) => posters[`./${slug}/poster.webp`]

const thumbnails = import.meta.glob<string>('./*/thumbnail.webp', { eager: true, import: 'default', query: '?no-inline' })
export const thumbnailFor = (slug: string) => thumbnails[`./${slug}/thumbnail.webp`]

const loaded = new Map<string, ComponentType<SceneProps>>()
export const loadedScene = (slug: string) => loaded.get(slug)

export async function loadScene(slug: string) {
  const { default: Scene } = await scenes[`./${slug}/Scene.tsx`]()
  loaded.set(slug, Scene)
  return Scene
}

/** The router runs this on link intent. Never wait for 3D before showing the article. */
export function warmScene(slug: string) {
  if (typeof window === 'undefined') return
  const poster = posterFor(slug)
  if (poster) new Image().src = poster
  // The mounted loader handles a failed import and lets the visitor read the text.
  if (!loaded.has(slug)) void loadScene(slug).catch(() => {})
}
