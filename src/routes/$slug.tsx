import { ClientOnly, createFileRoute, Link, notFound } from '@tanstack/react-router'
import { useState, type CSSProperties } from 'react'
import { findEvent, loadDetails, warmScene } from '../events'
import { EventNav } from '../events/EventNav'
import type { EventDetails, HistoryEvent } from '../events/schema'
import { SceneLoader } from '../scene/SceneLoader'
import { SceneFallback } from '../scene/SceneMessage'
import { categoryColor, wallColor } from '../timeline/color'
import { eventDateLabel, eventExtent, eventYearsLabel } from '../timeline/time'
import { searchAround } from '../timeline/view'

export const Route = createFileRoute('/$slug')({
  loader: async ({ params }) => {
    const event = findEvent(params.slug)
    if (!event) throw notFound()
    warmScene(event.slug)
    return { event, details: await loadDetails(event.slug) }
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {}
    const { title, summary } = loaderData.event
    return {
      meta: [
        { title: `${title} (${eventYearsLabel(loaderData.event)}) | Timeline of the World` },
        { name: 'description', content: summary },
        { property: 'og:title', content: title },
        { property: 'og:description', content: summary },
      ],
    }
  },
  component: EventPage,
})

function EventPage() {
  const { event, details } = Route.useLoaderData()
  // The key resets the scene and the selection when moving on to another event.
  return <Event key={event.slug} event={event} details={details} />
}

function Event({ event, details }: { event: HistoryEvent; details: EventDetails }) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const { from } = eventExtent(event)

  return (
    <main
      className="event"
      style={
        {
          '--wall': wallColor(from),
          '--wall-dark': wallColor(from, -0.09),
          '--category': categoryColor[event.category],
        } as CSSProperties
      }
    >
      <div className="event-scene">
        <ClientOnly fallback={<SceneFallback slug={event.slug} />}>
          <SceneLoader slug={event.slug} details={details} selectedId={selectedId} onSelect={setSelectedId} />
        </ClientOnly>
      </div>

      <article className="event-text">
        <Link
          to="/"
          // Back to where the visitor was. Someone who came by a direct link lands around this event.
          search={() => searchAround(from)}
          viewTransition
          className="button"
        >
          Back to timeline
        </Link>
        <header>
          <p className="event-date">{eventYearsLabel(event)}</p>
          <h1>{event.title}</h1>
          <p className="event-place">
            {event.place}, {eventDateLabel(event)}
          </p>
        </header>
        <p className="event-intro">{details.intro}</p>

        <section>
          <h2>In the scene</h2>
          <ul className="annotations">
            {details.annotations.map(({ id, title, text }) => (
              <li key={id}>
                <button type="button" aria-pressed={selectedId === id} onClick={() => setSelectedId(selectedId === id ? null : id)}>
                  {title}
                </button>
                <p hidden={selectedId !== id}>{text}</p>
              </li>
            ))}
          </ul>
        </section>

        {details.sections.map(({ heading, text }) => (
          <section key={heading}>
            <h2>{heading}</h2>
            <p>{text}</p>
          </section>
        ))}

        <section className="sources">
          <h2>Sources</h2>
          <ul>
            {details.sources.map(({ title, url }) => (
              <li key={url}>
                <a href={url} target="_blank" rel="noreferrer">{title}</a>
              </li>
            ))}
          </ul>
        </section>
      </article>

      <EventNav event={event} />
    </main>
  )
}
