import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, Vector3 } from 'three'
import { cachedModel } from '../../scene/model'
import { seeded } from '../../scene/motion'
import { coast } from './coast'
import { cities, links, type City, type Link, type Place } from './growth'
import { onGlobe } from './view'

/** Height of the land above the sea, as part of the radius. */
export const LAND = 0.012
const SIDES = 6
const STEPS = 48

export function curveOf({ from, to, via }: Pick<Link, 'from' | 'to' | 'via'>) {
  const stops = [cities[from] as Place, ...(via ?? []), cities[to] as Place].map((stop) => onGlobe(stop))
  if (!via) {
    const [a, b] = stops
    const angle = a.angleTo(b)
    return Array.from({ length: STEPS + 1 }, (_, i) => {
      const t = i / STEPS
      const point = a.clone().multiplyScalar(Math.sin((1 - t) * angle)).addScaledVector(b, Math.sin(t * angle))
      return point.normalize().multiplyScalar(1.004 + Math.sin(t * Math.PI) * angle * 0.09)
    })
  }
  return new CatmullRomCurve3(stops, false, 'centripetal').getSpacedPoints(STEPS).map((point) => point.normalize().multiplyScalar(1.003))
}

/** The satellite that relayed the first link to Europe. It hangs lower than in reality, to stay in view. */
export const RELAY: Place = [-34, 38]
export const RELAY_HEIGHT = 1.3
export function relayCurve(from: City, to: City) {
  const satellite = onGlobe(RELAY, RELAY_HEIGHT)
  const [a, b] = [cities[from], cities[to]].map((stop) => onGlobe(stop as Place, 1.004))
  return [a, b].map((ground, i) => {
    const [start, end] = i === 0 ? [ground, satellite] : [satellite, ground]
    return Array.from({ length: STEPS + 1 }, (_, step) => start.clone().lerp(end, step / STEPS))
  })
}

type Strand = { points: Vector3[]; start: number; end: number; color: string }

/** Every line in one geometry. The shader decides how thick each is and how much of it exists yet. */
function weave(strands: Strand[]) {
  const position: number[] = []
  const normal: number[] = []
  const color: number[] = []
  const time: number[] = []
  const along: number[] = []
  const index: number[] = []
  const [tangent, side, up, out] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()]
  strands.forEach(({ points, start, end, color: tint }, strand) => {
    const { r, g, b } = new Color(tint)
    const first = position.length / 3
    let length = strand * 0.37
    points.forEach((point, i) => {
      if (i) length += point.distanceTo(points[i - 1])
      tangent.subVectors(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)]).normalize()
      side.crossVectors(tangent, up.copy(point).normalize()).normalize()
      up.crossVectors(side, tangent)
      for (let s = 0; s < SIDES; s++) {
        const angle = (s / SIDES) * Math.PI * 2
        out.copy(side).multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle))
        position.push(point.x, point.y, point.z)
        normal.push(out.x, out.y, out.z)
        color.push(r, g, b)
        time.push(start + ((end - start) * i) / (points.length - 1))
        along.push(length)
        if (i === points.length - 1) continue
        const a = first + i * SIDES + s
        const c = first + i * SIDES + ((s + 1) % SIDES)
        index.push(a, a + SIDES, c, c, a + SIDES, c + SIDES)
      }
    })
  })
  const geometry = new BufferGeometry()
  const attribute = (name: string, values: number[], size: number) => geometry.setAttribute(name, new BufferAttribute(new Float32Array(values), size))
  attribute('position', position, 3)
  attribute('normal', normal, 3)
  attribute('color', color, 3)
  attribute('time', time, 1)
  attribute('along', along, 1)
  geometry.setIndex(index)
  return geometry
}

const strand = (color: string) => (link: Link): Strand => ({ points: curveOf(link), start: link.start, end: link.end, color })

/** Busy routes have several cables side by side. Adds up to two neighbours that stay in the water. */
function neighbours(link: Link) {
  if (!link.via) return []
  const { landAt } = coast()
  const random = seeded(Math.round(link.start * 1000) + link.from.length * 31 + link.to.length)
  const found: Link[] = []
  for (let attempt = 0; attempt < 10 && found.length < 2; attempt++) {
    const [east, north] = [random() * 14 - 7, random() * 9 - 4.5]
    const via = link.via.map(([lon, lat]): Place => [lon + east + random() * 3, lat + north + random() * 2])
    const other = { ...link, via, start: link.start + 0.05 + random() * 0.1, end: link.end + 0.15 + random() * 0.1 }
    const points = curveOf(other)
    const wet = points.slice(5, -5).every(({ x, y, z }) => landAt((Math.atan2(x, z) * 180) / Math.PI, (Math.asin(y / Math.hypot(x, y, z)) * 180) / Math.PI) < 0.35)
    if (wet) found.push(other)
  }
  return found
}

export const network = cachedModel(() => {
  const [up, down] = relayCurve('virginia', 'tanum')
  return {
    early: weave([...links.arpanet, ...links.europe].map(strand('#ffb43c'))),
    relay: weave([
      { points: up, start: 2.3, end: 2.46, color: '#a5f3ff' },
      { points: down, start: 2.46, end: 2.62, color: '#a5f3ff' },
    ]),
    atlantic: weave(links.atlantic.map(strand('#ff7a45'))),
    web: weave(links.web.map(strand('#ffd27a'))),
    today: weave([...links.today.map(strand('#ff9a6b')), ...links.today.flatMap(neighbours).map(strand('#f9b98a'))]),
  }
})

/** Each city lights up when the first line reaches it. */
export const stops = cachedModel(() => {
  const first = new Map<City, number>([['la', 0.9], ['stanford', 0.92]])
  for (const { from, to, start, end } of Object.values(links).flat()) {
    first.set(from, Math.min(first.get(from) ?? 9, start))
    first.set(to, Math.min(first.get(to) ?? 9, end))
  }
  return [...first].map(([city, time]) => ({ point: onGlobe(cities[city] as Place, 1.004), time }))
})

/** Lights scattered around the cities stand for the billions of people online. */
export const crowd = cachedModel(() => {
  const random = seeded(2026)
  const { landAt } = coast()
  const position: number[] = []
  const time: number[] = []
  const size: number[] = []
  const centers = Object.values(cities) as Place[]
  // Densely populated regions between the cities above.
  const extra: Place[] = [[80, 26], [85, 24.5], [76, 15], [113, 33], [105, 30.5], [117, 28], [110, -7.4], [90, 24], [8, 9], [38, 9], [-43, -19.8], [10, 51], [73, 31]]
  for (const center of [...centers, ...centers, ...extra, ...extra, ...extra, ...extra]) {
    for (let i = 0; i < 17; i++) {
      const spread = (random() + random() + random()) * 4.4 - 6.6
      const other = (random() + random() + random()) * 3.4 - 5.1
      const at: Place = [center[0] + spread / Math.cos((center[1] * Math.PI) / 180), center[1] + other]
      if (landAt(...at) < 0.55) continue
      const { x, y, z } = onGlobe(at, 1.003)
      position.push(x, y, z)
      time.push(4.5 + random() * 1.1)
      size.push(0.5 + random() ** 3)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  geometry.setAttribute('time', new BufferAttribute(new Float32Array(time), 1))
  geometry.setAttribute('size', new BufferAttribute(new Float32Array(size), 1))
  return geometry
})
