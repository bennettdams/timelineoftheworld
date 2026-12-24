import { Link } from '@tanstack/react-router'
import type { CSSProperties } from 'react'
import { categoryColor, wallColor } from '../timeline/color'
import { eventExtent, eventYearsLabel, gapLabel } from '../timeline/time'
import { eventsAround } from '.'
import type { HistoryEvent } from './schema'

/** Leads to the events before and after this one in time. */
export function EventNav({ event }: { event: HistoryEvent }) {
  const { previous, next } = eventsAround(event.slug)
  return (
    <nav className="event-nav" aria-label="Other events">
      <Neighbour event={previous} from={event} direction="previous" />
      <Neighbour event={next} from={event} direction="next" />
    </nav>
  )
}

type NeighbourProps = { event?: HistoryEvent; from: HistoryEvent; direction: 'previous' | 'next' }

function Neighbour({ event, from, direction }: NeighbourProps) {
  if (!event) {
    return (
      <p className="neighbour neighbour-none" data-direction={direction}>
        {direction === 'previous' ? 'This is the first event on the timeline.' : 'This is the latest event on the timeline.'}
      </p>
    )
  }
  const position = eventExtent(event).from
  return (
    <Link
      to="/$slug"
      params={{ slug: event.slug }}
      // The rooms slide past in the direction of time. See the view transitions in styles.css.
      viewTransition={{ types: [direction] }}
      className="neighbour"
      data-direction={direction}
      aria-label={`${direction === 'previous' ? 'Previous' : 'Next'} event: ${event.title}, ${eventYearsLabel(event)}`}
      style={
        {
          '--wall': wallColor(position),
          '--wall-light': wallColor(position, 0.06),
          '--category': categoryColor[event.category],
        } as CSSProperties
      }
    >
      <svg className="neighbour-arrow" viewBox="0 0 16 40" aria-hidden="true">
        <path d={direction === 'previous' ? 'M13 4 4 20l9 16' : 'M3 4l9 16-9 16'} fill="none" stroke="currentColor" strokeWidth="3" />
      </svg>
      <span className="neighbour-when">
        <span className="neighbour-year">{eventYearsLabel(event).split(' to ')[0]}</span>
        <span className="neighbour-gap">{gapLabel(from, event)}</span>
      </span>
      <span className="neighbour-what">
        <span className="neighbour-title">{event.title}</span>
        <span className="neighbour-summary">{event.summary}</span>
      </span>
    </Link>
  )
}
