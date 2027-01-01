import type { Category } from '../events/schema'
import { TIMELINE_START, today } from './time'

/** The visible stretch of time, in axis years. */
export type View = { from: number; to: number }

const MIN_SPAN = 14 / 365.25
/** Empty space around history when fully zoomed out, as a share of the screen. */
const BEFORE = 0.03
const AFTER = 0.15

const maxSpan = () => (today() - TIMELINE_START) / (1 - BEFORE - AFTER)

export function fullView(): View {
  return clampView({ from: -Infinity, to: Infinity })
}

export function clampView({ from, to }: View): View {
  const end = today()
  const span = Math.min(maxSpan(), Math.max(MIN_SPAN, to - from))
  const min = TIMELINE_START - span * BEFORE
  const max = end + span * AFTER
  if (span === maxSpan()) return { from: min, to: max }
  const center = (from + to) / 2
  const start = Math.min(max - span, Math.max(min, center - span / 2))
  return { from: start, to: start + span }
}

/** `anchor` is the point that stays in place, from 0 (left edge) to 1 (right edge). */
export function zoomView({ from, to }: View, factor: number, anchor: number): View {
  const span = to - from
  const next = Math.min(maxSpan(), Math.max(MIN_SPAN, span * factor))
  const position = from + span * anchor
  return clampView({ from: position - next * anchor, to: position + next * (1 - anchor) })
}

export function panView({ from, to }: View, fraction: number): View {
  const shift = (to - from) * fraction
  return clampView({ from: from + shift, to: to + shift })
}

export const isFullView = (view: View) => view.to - view.from > maxSpan() * 0.999
export const isClosestView = (view: View) => view.to - view.from <= MIN_SPAN + 1e-9

/** Rounded for the URL: precise enough to restore the view, short enough to read. */
export function toSearch(view: View) {
  if (isFullView(view)) return { from: undefined, to: undefined }
  const digits = Math.max(0, Math.ceil(3 - Math.log10(view.to - view.from)))
  return { from: Number(view.from.toFixed(digits)), to: Number(view.to.toFixed(digits)) }
}

/** How the timeline was left, so closing an event leads back to the same spot. `slug` is that event. */
export const lastView: { search?: { from?: number; to?: number }; category?: Category; slug?: string } = {}

/** The way back to the timeline: the last view, moved along if this event lies outside of it. */
export function searchAround(position: number) {
  const { from, to } = lastView.search ?? toSearch({ from: position - 300, to: position + 300 })
  if (from === undefined || to === undefined || (position > from && position < to)) return { from, to }
  const half = (to - from) / 2
  return toSearch(clampView({ from: position - half, to: position + half }))
}
