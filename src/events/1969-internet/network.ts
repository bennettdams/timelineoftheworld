import { QuadraticBezierCurve3, Vector3 } from 'three'

export type SiteId = 'sri' | 'ucsb' | 'ucla' | 'utah'
export type LinkId = 'ucla-sri' | 'ucla-ucsb' | 'ucsb-sri' | 'sri-utah'

export const SITES: Record<SiteId, { name: string; at: [number, number, number] }> = {
  sri: { name: 'Stanford', at: [-3.4, 0, -2.35] },
  ucsb: { name: 'Santa Barbara', at: [-2.85, 0, 2.65] },
  ucla: { name: 'UCLA', at: [2.7, 0, 2.7] },
  utah: { name: 'Utah', at: [3.55, 0, -2.7] },
}

/** The four lines in use by the end of 1969. */
export const LINKS: Record<LinkId, [SiteId, SiteId]> = {
  'ucla-sri': ['ucla', 'sri'],
  'ucla-ucsb': ['ucla', 'ucsb'],
  'ucsb-sri': ['ucsb', 'sri'],
  'sri-utah': ['sri', 'utah'],
}

export const siteIds = Object.keys(SITES) as SiteId[]
export const linkIds = Object.keys(LINKS) as LinkId[]

export const linkBetween = (a: SiteId, b: SiteId) =>
  linkIds.find((id) => LINKS[id].includes(a) && LINKS[id].includes(b))!

/** Lines are drawn from the first to the second site of the link. */
export const LINK_CURVES = Object.fromEntries(
  linkIds.map((id) => {
    const [a, b] = LINKS[id].map((site) => new Vector3(...SITES[site].at).setY(0.52))
    const middle = a.clone().lerp(b, 0.5)
    // Bow the short cable into the open space so it stays visible behind the front station.
    if (id === 'ucsb-sri') middle.x += 2.35
    middle.y += 0.2 + a.distanceTo(b) * 0.16
    return [id, new QuadraticBezierCurve3(a, middle, b)]
  }),
) as Record<LinkId, QuadraticBezierCurve3>

export const LINK_LENGTHS = Object.fromEntries(
  linkIds.map((id) => [id, LINK_CURVES[id].getLength()]),
) as Record<LinkId, number>

function neighbours(site: SiteId, cut: ReadonlySet<LinkId>) {
  return linkIds
    .filter((id) => !cut.has(id) && LINKS[id].includes(site))
    .map((id) => LINKS[id].find((other) => other !== site)!)
}

/** Number of hops from every reachable site to the destination. */
function distances(to: SiteId, cut: ReadonlySet<LinkId>) {
  const hops = new Map<SiteId, number>([[to, 0]])
  const queue = [to]
  for (const site of queue) {
    for (const next of neighbours(site, cut)) {
      if (hops.has(next)) continue
      hops.set(next, hops.get(site)! + 1)
      queue.push(next)
    }
  }
  return hops
}

export const hopsBetween = (at: SiteId, to: SiteId, cut: ReadonlySet<LinkId>) => distances(to, cut).get(at)

/**
 * Where a packet goes next, or null if there is no way to its destination.
 * `detour` spreads the traffic: such packets take the second-best line if it is at most one hop longer.
 */
export function nextHop(at: SiteId, to: SiteId, cut: ReadonlySet<LinkId>, detour: boolean, cameFrom: SiteId | null) {
  const hops = distances(to, cut)
  const options = neighbours(at, cut)
    .filter((site) => hops.has(site))
    .sort((a, b) => hops.get(a)! - hops.get(b)!)
  if (options.length === 0) return null
  const [best, second] = options
  if (detour && second && second !== cameFrom && hops.get(second)! <= hops.get(best)! + 1) return second
  return best
}
