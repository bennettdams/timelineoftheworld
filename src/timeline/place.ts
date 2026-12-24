import type { View } from './view'

export type Marker = { from: number; to: number; importance: number; labelWidth: number }

export type Placement = {
  /** Pixels from the left, where the stem stands. */
  x: number
  /** The visible part of the period the event covers. */
  barLeft: number
  barWidth: number
  opacity: number
  /** The label points left of the stem instead of right. */
  flipped: boolean
  /** Row above the axis, or -1 if there is no room for the label. */
  row: number
}

/** The longest visible span, in years, at which events of each importance still show. */
const MAX_SPAN: Record<number, number> = { 1: Infinity, 2: 2000, 3: 500, 4: 100, 5: 20 }

function opacityFor(importance: number, span: number) {
  const max = MAX_SPAN[importance]
  return max === Infinity ? 1 : Math.min(1, Math.max(0, (max * 1.25 - span) / (max * 0.25)))
}

const GAP = 18
const EDGE = 16

/** Decides where every event goes. Important events choose their row first. */
export function placeMarkers(markers: Marker[], view: View, width: number, rows: number): (Placement | null)[] {
  const span = view.to - view.from
  const toX = (position: number) => ((position - view.from) / span) * width
  const placements = markers.map((marker): Placement | null => {
    const opacity = opacityFor(marker.importance, span)
    const left = toX(marker.from)
    const right = toX(marker.to)
    if (opacity === 0 || right < 0 || left > width) return null
    // Inside a long period, its label stays at the edge of the screen instead of scrolling off.
    const x = Math.min(Math.max(left, EDGE), Math.max(left, right - 2))
    const barLeft = Math.max(left, 0)
    return {
      x,
      barLeft,
      barWidth: Math.min(right, width) - barLeft,
      opacity,
      flipped: x + marker.labelWidth > width - EDGE,
      row: -1,
    }
  })

  // Labels near the right edge point left. Events under such a label have to do the same,
  // or their stems would run through it.
  const fromRight = placements
    .map((placement, i) => ({ placement, labelWidth: markers[i].labelWidth }))
    .filter((item): item is { placement: Placement; labelWidth: number } => item.placement !== null)
    .sort((a, b) => b.placement.x - a.placement.x)
  let covered = Infinity
  for (const { placement, labelWidth } of fromRight) {
    if (placement.x > covered && placement.x - labelWidth > 0) placement.flipped = true
    if (placement.flipped) covered = Math.min(covered, placement.x - labelWidth)
  }

  const order = placements
    .map((placement, index) => ({ placement, index }))
    .filter((item): item is { placement: Placement; index: number } => item.placement !== null)
    .sort((a, b) => {
      const importance = markers[a.index].importance - markers[b.index].importance
      if (importance) return importance
      if (a.placement.flipped !== b.placement.flipped) return a.placement.flipped ? -1 : 1
      return a.placement.flipped ? a.placement.x - b.placement.x : b.placement.x - a.placement.x
    })

  const placed: { x: number; left: number; right: number; row: number }[] = []
  for (const { placement, index } of order) {
    const { x, flipped } = placement
    const labelWidth = markers[index].labelWidth
    const left = flipped ? x - labelWidth : x
    const right = flipped ? x : x + labelWidth
    for (let row = 0; row < rows; row++) {
      const blocked = placed.some((other) => {
        if (other.row === row) return left < other.right + GAP && right > other.left - GAP
        // Nearby dates can share the padded edge of stacked labels, e.g. Apollo 11 and ARPANET.
        if (Math.abs(other.x - x) <= 3) return false
        // No stem may run through a label.
        if (other.row > row) return other.x > left - 3 && other.x < right + 3
        return x > other.left - 3 && x < other.right + 3
      })
      if (blocked) continue
      placement.row = row
      placed.push({ x, left, right, row })
      break
    }
  }
  return placements
}
