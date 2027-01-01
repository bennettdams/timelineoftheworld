import type { View } from './view'

export type Marker = { from: number; to: number; importance: number; hidden: boolean }

export type Placement = {
  /** The visible part of the event on the rule, in pixels. */
  from: number
  to: number
  /** Where its picture starts along the rule, and how much room it takes there. Null if there is no space. */
  picture: { start: number; size: number } | null
  opacity: number
}

export type Room = {
  length: number
  /** The narrowest and widest a picture may be along the rule. */
  min: number
  max: number
  gap: number
  edge: number
  /** The picture the visitor points at opens up to this size. */
  open: { index: number; size: number } | null
}

/** The longest visible span, in years, at which events of each importance still show. */
const MAX_SPAN: Record<number, number> = { 1: Infinity, 2: 2000, 3: 500, 4: 100, 5: 20 }

function opacityFor(importance: number, span: number) {
  const max = MAX_SPAN[importance]
  return max === Infinity ? 1 : Math.min(1, Math.max(0, (max * 1.25 - span) / (max * 0.25)))
}

/** Reversing the bits of 0, 1, 2, 3 … spreads the first few picks evenly over the whole list. */
function spread(index: number) {
  let reversed = 0
  for (let bit = 0; bit < 16; bit++) reversed = reversed * 2 + ((index >> bit) & 1)
  return reversed
}

/**
 * Puts things of these sizes as close to their centres as they fit, in the same order and between `min` and `max`.
 * Without the sizes, that means finding the closest ascending series: average every group that is out of order.
 */
export function settle(centres: number[], sizes: number[], gap: number, min: number, max: number) {
  const offsets: number[] = []
  let total = -gap
  for (const size of sizes) {
    offsets.push(total + gap)
    total += size + gap
  }
  const groups: { sum: number; count: number }[] = []
  centres.forEach((centre, i) => {
    let group = { sum: centre - sizes[i] / 2 - offsets[i], count: 1 }
    while (groups.length && groups[groups.length - 1].sum / groups[groups.length - 1].count >= group.sum / group.count) {
      const previous = groups.pop()!
      group = { sum: previous.sum + group.sum, count: previous.count + group.count }
    }
    groups.push(group)
  })
  const bases = groups.flatMap(({ sum, count }) => Array<number>(count).fill(Math.max(min, Math.min(max - total, sum / count))))
  return bases.map((base, i) => base + offsets[i])
}

/**
 * Gives every event its stretch of the rule, and as many as possible a picture. Markers are sorted by date.
 * `even` is the width of a picture while none is open.
 */
export function placeMarkers(markers: Marker[], view: View, room: Room): { placements: (Placement | null)[]; even: number } {
  const { length, min, max, gap, edge, open } = room
  const span = view.to - view.from
  const at = (position: number) => ((position - view.from) / span) * length

  const placements = markers.map((marker): Placement | null => {
    const opacity = marker.hidden ? 0 : opacityFor(marker.importance, span)
    const from = at(marker.from)
    const to = at(marker.to)
    if (opacity === 0 || to < 0 || from > length) return null
    return { from: Math.max(0, from), to: Math.min(length, to), picture: null, opacity }
  })

  // Important events get a picture first. The others stay a mark on the rule until there is room.
  const available = length - 2 * edge
  const capacity = Math.max(1, Math.floor((available + gap) / (min + gap)))
  const chosen = placements
    .flatMap((placement, index) => (placement ? [{ placement, index }] : []))
    .sort((a, b) =>
      Number(b.index === open?.index) - Number(a.index === open?.index)
      || markers[a.index].importance - markers[b.index].importance
      || spread(a.index) - spread(b.index))
    .slice(0, capacity)
    .sort((a, b) => a.index - b.index)
  if (!chosen.length) return { placements, even: max }

  // Pictures share the wall evenly. An open one takes its extra width from all the others.
  const count = chosen.length
  const shared = available - gap * (count - 1)
  const even = Math.min(max, shared / count)
  const isOpen = open !== null && open.size > even && chosen.some(({ index }) => index === open.index)
  const openSize = isOpen ? Math.min(open.size, shared - (count - 1) * min * 0.72) : even
  const rest = isOpen && count > 1 ? Math.min(even, (shared - openSize) / (count - 1)) : even
  const sizes = chosen.map(({ index }) => (isOpen && index === open.index ? openSize : rest))

  // Hang each picture over its date.
  const starts = settle(chosen.map(({ placement }) => (placement.from + placement.to) / 2), sizes, gap, edge, length - edge)
  chosen.forEach(({ placement }, i) => {
    placement.picture = { start: starts[i], size: sizes[i] }
  })
  return { placements, even }
}
