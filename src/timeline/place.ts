import type { View } from './view'

export type Marker = { from: number; to: number; importance: number; labelSize: number }

export type Placement = {
  /** Distance along the axis to the stem. */
  position: number
  /** Vertical distance from the stem to the centre of its label on phones. */
  labelOffset: number
  /** The visible part of the period the event covers. */
  barStart: number
  barLength: number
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
export function placeMarkers(markers: Marker[], view: View, length: number, rows: number | null): (Placement | null)[] {
  const span = view.to - view.from
  const at = (position: number) => ((position - view.from) / span) * length
  const placements = markers.map((marker): Placement | null => {
    const opacity = opacityFor(marker.importance, span)
    const start = at(marker.from)
    const end = at(marker.to)
    if (opacity === 0 || end < 0 || start > length) return null
    // Inside a long period, its label stays at the edge of the screen instead of scrolling off.
    const position = Math.min(Math.max(start, EDGE), Math.max(start, end - 2))
    const barStart = Math.max(start, 0)
    return {
      position,
      labelOffset: 0,
      barStart,
      barLength: Math.min(end, length) - barStart,
      opacity,
      flipped: rows !== null && position + marker.labelSize > length - EDGE,
      row: -1,
    }
  })

  if (rows === null) {
    stackLabels(markers, placements, length)
    return placements
  }

  // Labels near the right edge point left. Events under such a label have to do the same,
  // or their stems would run through it.
  const fromRight = placements
    .map((placement, i) => ({ placement, labelWidth: markers[i].labelSize }))
    .filter((item): item is { placement: Placement; labelWidth: number } => item.placement !== null)
    .sort((a, b) => b.placement.position - a.placement.position)
  let covered = Infinity
  for (const { placement, labelWidth } of fromRight) {
    if (placement.position > covered && placement.position - labelWidth > 0) placement.flipped = true
    if (placement.flipped) covered = Math.min(covered, placement.position - labelWidth)
  }

  const order = placements
    .map((placement, index) => ({ placement, index }))
    .filter((item): item is { placement: Placement; index: number } => item.placement !== null)
    .sort((a, b) => {
      const importance = markers[a.index].importance - markers[b.index].importance
      if (importance) return importance
      if (a.placement.flipped !== b.placement.flipped) return a.placement.flipped ? -1 : 1
      return a.placement.flipped ? a.placement.position - b.placement.position : b.placement.position - a.placement.position
    })

  const placed: { x: number; left: number; right: number; row: number }[] = []
  for (const { placement, index } of order) {
    const { position: x } = placement
    const labelWidth = markers[index].labelSize
    // Let a wide card use the other side of its stem before reducing it to a dot.
    for (const flipped of [placement.flipped, !placement.flipped]) {
      const left = flipped ? x - labelWidth : x
      const right = flipped ? x : x + labelWidth
      if (left < 0 || right > length) continue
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
        placement.flipped = flipped
        placed.push({ x, left, right, row })
        break
      }
      if (placement.row !== -1) break
    }
  }
  return placements
}

/** Stack nearby labels in date order while leaving their dots at the actual dates. */
function stackLabels(markers: Marker[], placements: (Placement | null)[], length: number) {
  const available = placements
    .map((placement, i) => ({ placement, marker: markers[i] }))
    .filter((item): item is { placement: Placement; marker: Marker } => item.placement !== null)
    .sort((a, b) => a.marker.importance - b.marker.importance)

  let remaining = length
  const labels = available.filter(({ marker }) => {
    if (marker.labelSize + 4 > remaining) return false
    remaining -= marker.labelSize + 4
    return true
  })
  if (!labels.length) return
  labels.sort((a, b) => a.placement.position - b.placement.position)
  const gap = Math.min(16, 4 + remaining / labels.length)

  // Merge overlapping groups, centring each stack on the dates it covers.
  const groups: { first: number; top: number; height: number }[] = []
  for (const [i, { placement, marker }] of labels.entries()) {
    let first = i
    let height = marker.labelSize + gap
    let top = placement.position - height / 2
    while (groups.length) {
      const previous = groups[groups.length - 1]
      if (previous.top + previous.height <= top) break
      groups.pop()
      first = previous.first
      height += previous.height
      top = (labels[first].placement.position + placement.position - height) / 2
    }
    groups.push({ first, top, height })
  }

  // Reserve space for later labels so the last stack clears the footer.
  let spaceNeeded = groups.reduce((sum, group) => sum + group.height, 0)
  let y = 0
  for (const [i, group] of groups.entries()) {
    y = Math.max(y, Math.min(group.top, length - spaceNeeded))
    spaceNeeded -= group.height
    const end = groups[i + 1]?.first ?? labels.length
    for (let j = group.first; j < end; j++) {
      const { placement, marker } = labels[j]
      const height = marker.labelSize + gap
      placement.row = 0
      placement.labelOffset = y + height / 2 - placement.position
      y += height
    }
  }
}
