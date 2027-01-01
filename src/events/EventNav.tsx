import { Link } from '@tanstack/react-router'
import { eventYearsLabel, gapLabel } from '../timeline/time'
import { eventsAround } from '.'
import type { HistoryEvent } from './schema'

/** The two ends of the rule lead to the events before and after this one. The steps of the story lie between them. */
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
        {direction === 'previous' ? 'This is the first event on the timeline' : 'This is the latest event on the timeline'}
      </p>
    )
  }
  return (
    <Link
      to="/$slug"
      params={{ slug: event.slug }}
      // The rooms slide past in the direction of time. See the view transitions in styles.css.
      viewTransition={{ types: [direction] }}
      className="neighbour"
      data-direction={direction}
      aria-label={`${direction === 'previous' ? 'Previous' : 'Next'} event: ${event.title}, ${eventYearsLabel(event)}`}
    >
      <svg className="neighbour-arrow" viewBox="0 0 16 40" aria-hidden="true">
        <path d={direction === 'previous' ? 'M13 4 4 20l9 16' : 'M3 4l9 16-9 16'} fill="none" stroke="currentColor" strokeWidth="3" />
      </svg>
      <span className="neighbour-what">
        <span className="neighbour-year">{eventYearsLabel(event).split(' to ')[0]}</span>
        <span className="neighbour-title">{event.title}</span>
        <span className="neighbour-gap">{gapLabel(from, event)}</span>
      </span>
    </Link>
  )
}
