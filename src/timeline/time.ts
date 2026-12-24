/**
 * All positions on the axis are plain numbers in years, with the day as a fraction.
 * There was no year 0, so 1 BCE sits at 0, 2 BCE at -1 and so on.
 */

const DAY_MS = 86_400_000
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

/** Historical year (-1 = 1 BCE) to axis year (0 = 1 BCE), and back. */
const toAxisYear = (year: number) => (year < 0 ? year + 1 : year)
const fromAxisYear = (axisYear: number) => (axisYear <= 0 ? axisYear - 1 : axisYear)

// setUTCFullYear is needed because Date.UTC reads the years 0 to 99 as 1900 to 1999.
function utc(axisYear: number, month: number, day: number) {
  return new Date(0).setUTCFullYear(axisYear, month, day)
}

export function toPosition(axisYear: number, month = 0, day = 1) {
  const yearStart = utc(axisYear, 0, 1)
  return axisYear + (utc(axisYear, month, day) - yearStart) / (utc(axisYear + 1, 0, 1) - yearStart)
}

function toDay(position: number) {
  const axisYear = Math.floor(position)
  const yearStart = utc(axisYear, 0, 1)
  const ms = (position - axisYear) * (utc(axisYear + 1, 0, 1) - yearStart)
  const date = new Date(yearStart + Math.round(ms / DAY_MS) * DAY_MS)
  return { axisYear: date.getUTCFullYear(), month: date.getUTCMonth(), day: date.getUTCDate() }
}

function parse(date: string) {
  const match = /^(-?\d+)(?:-(\d\d))?(?:-(\d\d))?$/.exec(date)
  if (!match) throw new Error(`Invalid date: ${date}`)
  return {
    year: Number(match[1]),
    month: match[2] ? Number(match[2]) - 1 : undefined,
    day: match[3] ? Number(match[3]) : undefined,
  }
}

/** The stretch of time a date covers: "1712" is the whole year, "1789-07-14" a single day. */
function extent(date: string): [number, number] {
  const { year, month, day } = parse(date)
  const axisYear = toAxisYear(year)
  if (month === undefined) return [axisYear, axisYear + 1]
  if (day === undefined) return [toPosition(axisYear, month), toPosition(axisYear, month + 1)]
  return [toPosition(axisYear, month, day), toPosition(axisYear, month, day + 1)]
}

export function eventExtent(event: { start: string; end?: string }) {
  return { from: extent(event.start)[0], to: extent(event.end ?? event.start)[1] }
}

export function yearLabel(year: number) {
  return year < 0 ? `${-year} BCE` : `${year}`
}

function dateLabel(date: string) {
  const { year, month, day } = parse(date)
  return [day, month === undefined ? undefined : MONTHS[month], yearLabel(year)].filter(Boolean).join(' ')
}

export function eventDateLabel(event: { start: string; end?: string; approximate?: boolean }) {
  const label = event.end ? `${dateLabel(event.start)} to ${dateLabel(event.end)}` : dateLabel(event.start)
  return event.approximate ? `c. ${label}` : label
}

export function eventYearsLabel(event: { start: string; end?: string; approximate?: boolean }) {
  const start = yearLabel(parse(event.start).year)
  const end = event.end && yearLabel(parse(event.end).year)
  const label = end && end !== start ? `${start} to ${end}` : start
  return event.approximate ? `c. ${label}` : label
}

/** How far apart two events begin: "77 years later". */
export function gapLabel(from: { start: string }, to: { start: string }) {
  const years = toAxisYear(parse(to.start).year) - toAxisYear(parse(from.start).year)
  if (years === 0) return 'the same year'
  const count = Math.abs(years)
  return `${count.toLocaleString('en')} ${count === 1 ? 'year' : 'years'} ${years < 0 ? 'earlier' : 'later'}`
}

export type Tick = { position: number; main: string; sub: string }
type Step = { unit: 'year' | 'month' | 'day'; size: number; years: number }

const STEPS: Step[] = [
  ...[2000, 1000, 500, 100, 50, 10, 5, 1].map((size): Step => ({ unit: 'year', size, years: size })),
  ...[6, 3, 1].map((size): Step => ({ unit: 'month', size, years: size / 12 })),
  ...[10, 5, 1].map((size): Step => ({ unit: 'day', size, years: size / 365.25 })),
]

function ticksFor({ unit, size }: Step, from: number, to: number): Tick[] {
  const ticks: Tick[] = []
  if (unit === 'year') {
    // Multiples of the step in the years people use: 1000 BCE, 500 BCE, 1, 500, 1000.
    for (let k = Math.floor(from / size) - 1; k * size <= to + 1; k++) {
      const year = k === 0 ? 1 : k * size
      if (size === 1 && k === 0) continue
      const position = toAxisYear(year)
      if (position < from || position > to) continue
      ticks.push({ position, main: `${Math.abs(year)}`, sub: year < 0 ? 'BCE' : year < 1000 ? 'CE' : '' })
    }
    return ticks
  }
  for (let axisYear = Math.floor(from); axisYear <= to; axisYear++) {
    const year = yearLabel(fromAxisYear(axisYear))
    for (let month = 0; month < 12; month += unit === 'month' ? size : 1) {
      const position = toPosition(axisYear, month)
      if (unit === 'month') {
        if (position >= from && position <= to) ticks.push({ position, main: MONTHS[month].slice(0, 3), sub: year })
        continue
      }
      const next = toPosition(axisYear, month + 1)
      if (next < from || position > to) continue
      const days = Math.round((next - position) * 365.25)
      for (let day = 1; day <= days; day += day === 1 && size > 1 ? size - 1 : size) {
        // Skip the 30th and 31st on coarser steps, so they do not crowd the 1st.
        if (size > 1 && day > 31 - size) break
        const at = toPosition(axisYear, month, day)
        if (at >= from && at <= to) ticks.push({ position: at, main: `${day}`, sub: `${MONTHS[month]} ${year}` })
      }
    }
  }
  return ticks
}

/**
 * Labelled ticks about `minGap` pixels apart, and finer unlabelled ones between them.
 * Labels that only fit since the last bit of zooming have a lower `strength`, so they fade in.
 */
export function axisTicks(from: number, to: number, width: number, minGap: number) {
  const pixelsPerYear = width / (to - from)
  const pad = minGap / pixelsPerYear
  const finest = (gap: number) => {
    const index = STEPS.findLastIndex((step) => step.years * pixelsPerYear >= gap)
    return index === -1 ? 0 : index
  }
  const index = finest(minGap * 0.88)
  const strength = Math.min(1, Math.max(0, (STEPS[index].years * pixelsPerYear) / minGap - 0.88) / 0.05)
  const settled = new Set(index > 0 ? ticksFor(STEPS[index - 1], from - pad, to + pad).map((tick) => tick.position) : [])
  return {
    major: ticksFor(STEPS[index], from - pad, to + pad).map((tick) => ({
      ...tick,
      strength: index === 0 || settled.has(tick.position) ? 1 : strength,
    })),
    minor: ticksFor(STEPS[finest(9)], from, to),
  }
}

/** 3200 BCE, around the first written records. Change this to start history earlier. */
export const TIMELINE_START = toAxisYear(-3200)

export function today() {
  const now = new Date()
  return toPosition(now.getFullYear(), now.getMonth(), now.getDate())
}

export function describeRange(from: number, to: number) {
  const span = to - from
  const a = toDay(Math.max(from, TIMELINE_START))
  const b = toDay(Math.min(to, today()))
  const label = ({ axisYear, month, day }: ReturnType<typeof toDay>) => {
    const year = yearLabel(fromAxisYear(axisYear))
    if (span > 5) return year
    return span > 0.4 ? `${MONTHS[month]} ${year}` : `${day} ${MONTHS[month]} ${year}`
  }
  return `${label(a)} to ${label(b)}`
}
