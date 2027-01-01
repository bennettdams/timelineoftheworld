import { Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { hasLearned, remember } from '../discovery'
import { events, thumbnailFor } from '../events'
import { categories, type Category, type HistoryEvent } from '../events/schema'
import { demoEvents } from './demo'
import { drawFlows, drawRule, edgeStrip, stripColor, type Flow, type Label, type Layout } from './draw'
import { placeMarkers, type Placement } from './place'
import { describeRange, eventDateLabel, eventExtent, eventYearsLabel } from './time'
import { clampView, fullView, isClosestView, isFullView, lastView, panView, toSearch, zoomView, type View } from './view'

/** What a marker looks like right now. It glides towards its placement. */
type Shown = { start: number; size: number; opacity: number }
/** The events closest to an empty stretch of time. */
type Nearest = { before?: HistoryEvent; after?: HistoryEvent }

type Hint = 'open' | 'zoom' | 'pan' | 'full' | 'closest' | null

const KEYS: Record<string, (view: View) => View> = {
  '+': (view) => zoomView(view, 0.6, 0.5),
  '=': (view) => zoomView(view, 0.6, 0.5),
  '-': (view) => zoomView(view, 1 / 0.6, 0.5),
  ArrowLeft: (view) => panView(view, -0.15),
  ArrowRight: (view) => panView(view, 0.15),
  Home: fullView,
}

type Props = { from?: number; to?: number; demo?: boolean }

export function Timeline({ from, to, demo }: Props) {
  const navigate = useNavigate({ from: '/' })
  const rootRef = useRef<HTMLDivElement>(null)
  const wallRef = useRef<HTMLDivElement>(null)
  const flowsRef = useRef<HTMLCanvasElement>(null)
  const ruleRef = useRef<HTMLCanvasElement>(null)
  const markerRefs = useRef<(HTMLElement | null)[]>([])
  /** The view lives outside React. Only hints and range changes need a render. */
  const controls = useRef<{
    move: (change: (view: View) => View) => void
    open: (index: number | null) => void
    show: (category: Category | null) => void
  }>(null)
  const initial = useRef({ from, to })
  const [range, setRange] = useState('')
  const [hint, setHint] = useState<Hint>(null)
  const [limit, setLimit] = useState<'full' | 'closest' | null>(null)

  const [category, setCategory] = useState<Category | null>(lastView.category ?? null)
  const [nearest, setNearest] = useState<Nearest | null>(null)

  const showDemo = import.meta.env.DEV && demo
  const shown = useMemo(
    () => (showDemo ? [...events, ...demoEvents()].sort((a, b) => eventExtent(a).from - eventExtent(b).from) : events),
    [showDemo],
  )
  const shownCategories = categories.filter((category) => shown.some((event) => event.category === category))

  useEffect(() => {
    const root = rootRef.current!
    const wall = wallRef.current!
    const flowsCanvas = flowsRef.current!
    const ruleCanvas = ruleRef.current!
    const flowsContext = flowsCanvas.getContext('2d')!
    const ruleContext = ruleCanvas.getContext('2d')!
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)')

    const start = initial.current
    let target =
      start.from !== undefined && start.to !== undefined && start.to > start.from
        ? clampView({ from: start.from, to: start.to })
        : fullView()
    let view = target
    let layout: Layout = { vertical: false, length: 0, depth: 0, wall: 0 }
    /** Room for a title above its picture. */
    let titleSpace = 0
    let opened: number | null = null
    let empty = ''
    let frame = 0
    let lastTime = 0
    let saveTimer = 0
    let hintTimer = 0
    const zoomLimit = () => isFullView(target) ? 'full' : isClosestView(target) ? 'closest' : null
    setLimit(zoomLimit())
    let learnedPan = hasLearned('pan')
    function suggest(next: Hint) {
      window.clearTimeout(hintTimer)
      setHint(next)
      if (next) hintTimer = window.setTimeout(() => setHint(null), 3600)
    }
    setHint(hasLearned('open') ? null : 'open')
    hintTimer = window.setTimeout(() => suggest(hasLearned('zoom') ? null : 'zoom'), 3400)
    const markers = shown.map((event) => ({
      ...eventExtent(event),
      importance: event.importance,
      hidden: lastView.category !== undefined && event.category !== lastView.category,
    }))
    const glide: (Shown | null)[] = shown.map(() => null)
    const strips = new Map<number, HTMLCanvasElement>()
    let hang = { cover: 0, reach: 0 }

    /** Pictures grow with the room they get, and leave enough wall for the eye to follow them down to the rule. */
    const hangAt = (size: number) => {
      if (layout.vertical) return { cover: 84, reach: 40 }
      const space = layout.wall - titleSpace
      const cover = Math.max(90, Math.min(size * 3, space - Math.max(44, space * 0.3)))
      return { cover, reach: Math.min(space - cover, space * 0.46) }
    }

    /** Draws the current view and returns whether anything still moves. `blend` is 1 to skip ahead. */
    const draw = (blend: number) => {
      const { length, vertical } = layout
      if (!length) return false

      const edge = vertical ? 2 : root.clientWidth < 1000 ? 18 : 36
      const gap = vertical ? 5 : 6
      const min = vertical ? 46 : 80
      const space = layout.wall - titleSpace
      const room = { length, min, max: vertical ? 120 : Math.min(space * 1.4, length * 0.44), gap, edge }
      const openSize = vertical ? 0 : Math.min(length * 0.3, space * 0.9)
      const { placements, even } = placeMarkers(markers, view, { ...room, open: opened === null ? null : { index: opened, size: openSize } })

      const target = hangAt(even)
      let moving = false
      const approach = (from: number, to: number, close: number) => {
        if (Math.abs(to - from) < close) return to
        if (blend < 1) moving = true
        return from + (to - from) * blend
      }
      hang = hang.cover
        ? { cover: approach(hang.cover, target.cover, 0.4), reach: approach(hang.reach, target.reach, 0.4) }
        : target

      const flows: Flow[] = []
      placements.forEach((placement: Placement | null, i) => {
        const element = markerRefs.current[i]
        if (!element) return
        const picture = placement?.picture
        const before = glide[i]
        if (!placement || (!picture && !before)) {
          glide[i] = null
          element.dataset.state = placement ? 'mark' : 'away'
        } else {
          // Pictures unfold from their date and fold back into it.
          const middle = (placement.from + placement.to) / 2
          const goal = picture ? { ...picture, opacity: placement.opacity } : { start: middle, size: 0, opacity: 0 }
          const from = before ?? { start: middle, size: 0, opacity: 0 }
          const next = {
            start: approach(from.start, goal.start, 0.3),
            size: approach(from.size, goal.size, 0.3),
            opacity: approach(from.opacity, goal.opacity, 0.01),
          }
          glide[i] = !picture && next.opacity === 0 ? null : next
          element.dataset.state = glide[i] ? 'open' : 'mark'
          const { style } = element
          style.setProperty('--start', `${next.start}px`)
          style.setProperty('--size', `${next.size}px`)
          style.setProperty('--shown', `${next.opacity}`)
          if (picture) {
            style.setProperty('--room', `${Math.round(picture.size)}`)
            element.dataset.wide = `${!vertical && picture.size >= 230}`
            // A title this long takes two lines, which leaves one for the summary.
            element.dataset.long = `${shown[i].title.length * (picture.size < 260 ? 12 : 14) > picture.size}`
          }
          const strip = strips.get(i)
          if (strip && next.size > 1) {
            flows.push({ strip, ...next, cover: hang.cover, from: placement.from, to: placement.to })
          }
        }
        if (placement) {
          element.style.setProperty('--from', `${placement.from}px`)
          element.style.setProperty('--length', `${placement.to - placement.from}px`)
        }
      })
      // Whole pixels, so that the pictures and the flows meet without a gap.
      const reach = Math.round(hang.reach)
      wall.style.setProperty('--cover', `${Math.round(hang.cover)}px`)
      wall.style.setProperty('--reach', `${reach}px`)
      drawFlows(flowsContext, layout, flows, reach)

      // Close up, the day matters. A period that is long enough on screen names its end as well.
      const dateLabel = view.to - view.from < 5 ? eventDateLabel : eventYearsLabel
      const labels = placements.flatMap((placement, i): Label[] => {
        if (!placement?.picture || placement.opacity < 0.5) return []
        const { from, to } = placement
        const text = dateLabel(shown[i])
        return [{ at: (from + to) / 2, text: to - from > text.length * 9 ? text : text.split(' to ')[0], open: i === opened }]
      })
      drawRule(ruleContext, layout, view, labels)

      // In an empty stretch of time, point to the events on either side.
      let found: Nearest | null = null
      if (!placements.some(Boolean)) {
        const visible = shown.filter((_, i) => !markers[i].hidden)
        found = {
          before: visible.findLast((event) => eventExtent(event).to <= view.from),
          after: visible.find((event) => eventExtent(event).from >= view.to),
        }
      }
      const key = found ? `${found.before?.slug} ${found.after?.slug}` : ''
      if (key !== empty) {
        empty = key
        setNearest(found)
      }
      root.dataset.ready = 'true'
      return moving
    }

    const save = () => {
      const search = toSearch(target)
      lastView.search = search
      setRange(describeRange(target.from, target.to))
      navigate({ search: (previous) => ({ ...previous, ...search }), replace: true, resetScroll: false })
    }

    const tick = (time: number) => {
      const elapsed = Math.min(50, time - lastTime || 16)
      lastTime = time
      const blend = calm.matches ? 1 : 1 - Math.exp(-elapsed / 65)
      view = { from: view.from + (target.from - view.from) * blend, to: view.to + (target.to - view.to) * blend }
      const distance = Math.abs(target.from - view.from) + Math.abs(target.to - view.to)
      const settled = distance < (target.to - target.from) * 0.0004
      if (settled) view = target
      const moving = draw(blend)
      frame = settled && !moving ? 0 : requestAnimationFrame(tick)
    }

    const wake = () => {
      if (frame) return
      lastTime = 0
      frame = requestAnimationFrame(tick)
    }

    const move = (change: (view: View) => View, immediately = false, gesture?: 'zoom' | 'pinch' | 'pan') => {
      const previous = target
      target = change(previous)
      const limit = zoomLimit()
      const zoomed = Math.abs((previous.to - previous.from) - (target.to - target.from)) > 1e-9
      if (!zoomed && limit && gesture && (limit === 'full' || gesture !== 'pan')) {
        root.dataset.pinch = String(gesture === 'pinch')
        suggest(limit)
      }
      if (!zoomed && Math.abs(previous.from - target.from) < 1e-9) return
      setLimit(limit)
      if (zoomed) {
        remember('zoom')
        suggest(!limit && !learnedPan ? 'pan' : null)
      } else if (gesture === 'pan' && !learnedPan) {
        learnedPan = true
        remember('pan')
        suggest(null)
      }
      if (immediately) view = target
      wake()
      window.clearTimeout(saveTimer)
      saveTimer = window.setTimeout(save, 300)
    }
    controls.current = {
      move,
      open: (index) => {
        if (opened === index || root.dataset.dragging) return
        opened = index
        wake()
      },
      show: (category) => {
        lastView.category = category ?? undefined
        markers.forEach((marker, i) => {
          marker.hidden = category !== null && shown[i].category !== category
        })
        opened = null
        wake()
      },
    }

    const fit = (canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D) => {
      const ratio = Math.min(2, window.devicePixelRatio)
      canvas.width = canvas.clientWidth * ratio
      canvas.height = canvas.clientHeight * ratio
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    }
    const resize = () => {
      const { clientWidth: width, clientHeight: height } = ruleCanvas
      const vertical = height > width
      if (vertical !== layout.vertical) strips.clear()
      layout = {
        vertical,
        length: vertical ? height : width,
        depth: vertical ? width : height,
        wall: vertical ? wall.clientWidth : wall.clientHeight,
      }
      titleSpace = parseFloat(getComputedStyle(wall).getPropertyValue('--title-space'))
      fit(flowsCanvas, flowsContext)
      fit(ruleCanvas, ruleContext)
      readStrips()
      hang = { cover: 0, reach: 0 }
      draw(1)
    }
    const readStrips = () => {
      markerRefs.current.forEach((element, i) => {
        const image = element?.querySelector('img')
        if (!element || !image?.complete || !image.naturalWidth || strips.has(i)) return
        const strip = edgeStrip(image, layout.vertical)
        strips.set(i, strip)
        element.style.setProperty('--tone', stripColor(strip))
      })
    }
    const onLoad = () => {
      readStrips()
      wake()
    }
    // Load events do not bubble, but they can be captured.
    wall.addEventListener('load', onLoad, true)
    const observer = new ResizeObserver(resize)
    observer.observe(wall)
    observer.observe(ruleCanvas)
    resize()
    setRange(describeRange(target.from, target.to))
    lastView.search = toSearch(target)

    // Coming back from an event, its scene shrinks into the picture it came from.
    const origin = shown.findIndex((event) => event.slug === lastView.slug)
    const originPicture = markerRefs.current[origin]?.querySelector<HTMLElement>('.marker-picture')
    if (originPicture) originPicture.style.viewTransitionName = 'event-scene'

    let mounted = true
    const family = '"Archivo Variable"'
    Promise.all([document.fonts.load(`800 extra-condensed 40px ${family}`), document.fonts.load(`650 condensed 20px ${family}`)]).then(() => {
      if (mounted) draw(1)
    })

    const coordinate = (event: globalThis.MouseEvent) =>
      layout.vertical ? event.clientY - wall.getBoundingClientRect().top : event.clientX

    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const unit = event.deltaMode === 1 ? 32 : 1
      const dx = event.deltaX * unit
      const dy = event.deltaY * unit
      if (event.shiftKey || Math.abs(dx) > Math.abs(dy)) {
        move((v) => panView(v, (dx || dy) / layout.length), false, 'pan')
        return
      }
      // Trackpad pinches arrive as wheel events with ctrlKey set and much smaller deltas.
      const strength = event.ctrlKey ? 0.012 : 0.0022
      const anchor = Math.max(0, Math.min(1, coordinate(event) / layout.length))
      move((v) => zoomView(v, Math.exp(Math.max(-240, Math.min(240, dy)) * strength), anchor), false, event.ctrlKey ? 'pinch' : 'zoom')
    }

    const pointers = new Map<number, PointerEvent>()
    let dragged = false
    let press = 0
    let velocity = 0
    let moveTime = 0

    const onPointerDown = (event: PointerEvent) => {
      if (!pointers.size) dragged = false
      if (event.button !== 0 || (event.target as Element).closest('button')) return
      pointers.set(event.pointerId, event)
      if (pointers.size === 1) {
        press = coordinate(event)
        velocity = 0
      }
    }
    const onPointerMove = (event: PointerEvent) => {
      const before = pointers.get(event.pointerId)
      if (before === undefined) return
      // Small movements still count as a click on an event.
      if (!dragged && pointers.size === 1 && Math.abs(coordinate(event) - press) < 5) return
      if (!dragged) {
        dragged = true
        controls.current?.open(null)
        root.dataset.dragging = 'true'
        for (const id of pointers.keys()) root.setPointerCapture(id)
      }
      const others = [...pointers].filter(([id]) => id !== event.pointerId)
      pointers.set(event.pointerId, event)
      if (others.length === 0) {
        const shift = (coordinate(before) - coordinate(event)) / layout.length
        velocity = shift / Math.max(1, event.timeStamp - moveTime)
        moveTime = event.timeStamp
        move((v) => panView(v, shift), true, 'pan')
        return
      }
      // Two fingers: keep the moments under both fingers in place.
      const other = others[0][1]
      velocity = 0
      const middleBefore = (coordinate(before) + coordinate(other)) / 2
      const middle = (coordinate(event) + coordinate(other)) / 2
      const distance = (point: PointerEvent) =>
        Math.max(24, Math.hypot(point.clientX - other.clientX, point.clientY - other.clientY))
      const factor = distance(before) / distance(event)
      const anchor = middleBefore / layout.length
      const shift = (middleBefore - middle) / layout.length
      move((v) => panView(zoomView(v, factor, anchor), shift), true, 'pinch')
    }
    const onPointerUp = (event: PointerEvent) => {
      if (!pointers.delete(event.pointerId) || pointers.size > 0) return
      delete root.dataset.dragging
      // A quick flick keeps gliding for a moment.
      if (dragged && event.timeStamp - moveTime < 60 && !calm.matches) move((v) => panView(v, velocity * 160))
    }
    const onClick = (event: globalThis.MouseEvent) => {
      if (!dragged) return
      event.preventDefault()
      event.stopPropagation()
      dragged = false
    }

    // On the window, so the keys work without clicking the timeline first.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      let key = event.key
      if (layout.vertical && key === 'ArrowUp') key = 'ArrowLeft'
      if (layout.vertical && key === 'ArrowDown') key = 'ArrowRight'
      const action = KEYS[key]
      if (!action) return
      event.preventDefault()
      move(action, false, key.startsWith('Arrow') ? 'pan' : key === 'Home' ? undefined : 'zoom')
    }

    window.addEventListener('keydown', onKeyDown)
    root.addEventListener('wheel', onWheel, { passive: false })
    root.addEventListener('pointerdown', onPointerDown)
    root.addEventListener('pointermove', onPointerMove)
    root.addEventListener('pointerup', onPointerUp)
    root.addEventListener('pointercancel', onPointerUp)
    root.addEventListener('click', onClick, true)
    return () => {
      mounted = false
      observer.disconnect()
      wall.removeEventListener('load', onLoad, true)
      cancelAnimationFrame(frame)
      window.clearTimeout(saveTimer)
      window.clearTimeout(hintTimer)
      lastView.search = toSearch(target)
      window.removeEventListener('keydown', onKeyDown)
      root.removeEventListener('wheel', onWheel)
      root.removeEventListener('pointerdown', onPointerDown)
      root.removeEventListener('pointermove', onPointerMove)
      root.removeEventListener('pointerup', onPointerUp)
      root.removeEventListener('pointercancel', onPointerUp)
      root.removeEventListener('click', onClick, true)
    }
  }, [shown, navigate])

  const move = (change: (view: View) => View) => controls.current?.move(change)

  const goTo = (event: HistoryEvent) => {
    const { from: start } = eventExtent(event)
    move((v) => {
      const span = v.to - v.from
      return start > v.from && start < v.to ? v : clampView({ from: start - span / 2, to: start + span / 2 })
    })
  }

  const choose = (next: Category | null) => {
    setCategory(next)
    controls.current?.show(next)
  }

  return (
    <main className="timeline" ref={rootRef} data-hint={hint}>
      <header className="timeline-header">
        <h1>Timeline of the World</h1>
        <div className="timeline-guide">
          <p><span className="hint-mouse">Click</span><span className="hint-touch">Tap</span> an event to explore it in 3D.</p>
          <p role="status" className="timeline-hint">
            {hint === 'pan' ? (
              <><span className="drag-icon" aria-hidden="true">↔</span> Drag to move through time</>
            ) : (
              <>
                <span className="hint-touch">
                  <span className="fingers" aria-hidden="true" />
                  {limit === 'closest' ? 'Pinch together to zoom out' : 'Spread two fingers to zoom in'}
                </span>
                <span className="hint-mouse">
                  <span className="scroll-icon" aria-hidden="true" />
                  {limit === 'closest' ? 'Scroll down to zoom out' : 'Scroll up to zoom in'}
                </span>
              </>
            )}
          </p>
        </div>
      </header>

      <div className="timeline-wall" ref={wallRef}>
        <canvas ref={flowsRef} className="timeline-flows" aria-hidden="true" />
        <nav aria-label="Events" onPointerLeave={() => controls.current?.open(null)}>
          {shown.map((event, i) => {
            const thumbnail = thumbnailFor(event.slug)
            const content = (
              <>
                <span className="marker-body">
                  <span className="marker-copy">
                    <span className="marker-title">{event.title}</span>
                    <span className="marker-years">{eventYearsLabel(event)}</span>
                    <span className="marker-summary">{event.summary}</span>
                  </span>
                  <span className="marker-picture">
                    {thumbnail && <img src={thumbnail} alt="" draggable={false} loading="lazy" />}
                  </span>
                </span>
                <span className="marker-mark" />
              </>
            )
            const common = { className: 'marker', 'data-state': 'away' }
            const ref = (element: HTMLElement | null) => {
              markerRefs.current[i] = element
            }
            if (event.slug.startsWith('demo-')) {
              return <span key={event.slug} ref={ref} {...common}>{content}</span>
            }
            return (
              <Link
                key={event.slug}
                ref={ref}
                to="/$slug"
                params={{ slug: event.slug }}
                viewTransition
                draggable={false}
                onPointerEnter={(e) => e.pointerType === 'mouse' && controls.current?.open(i)}
                onFocus={(e) => {
                  if (!e.currentTarget.matches(':focus-visible')) return
                  goTo(event)
                  controls.current?.open(i)
                }}
                onBlur={() => controls.current?.open(null)}
                onClick={(e) => {
                  remember('open')
                  setHint(null)
                  // The picture grows into the scene on the event page.
                  for (const marker of markerRefs.current) {
                    const picture = marker?.querySelector<HTMLElement>('.marker-picture')
                    if (picture) picture.style.viewTransitionName = marker === e.currentTarget ? 'event-scene' : ''
                  }
                }}
                {...common}
              >
                {content}
              </Link>
            )
          })}
        </nav>
        {nearest && (
          <div className="timeline-empty">
            <p>No {category ? `${category} events` : 'events'} here yet</p>
            {nearest.before && <button type="button" onClick={() => goTo(nearest.before!)}>Earlier: {nearest.before.title}</button>}
            {nearest.after && <button type="button" onClick={() => goTo(nearest.after!)}>Later: {nearest.after.title}</button>}
          </div>
        )}
      </div>

      <canvas ref={ruleRef} className="timeline-rule" aria-hidden="true" />

      <footer className="timeline-footer">
        <div className="filter" role="group" aria-label="Show events about">
          <button type="button" aria-pressed={category === null} onClick={() => choose(null)}>Everything</button>
          {shownCategories.map((name) => (
            <button key={name} type="button" aria-pressed={category === name} onClick={() => choose(name)}>
              {name[0].toUpperCase() + name.slice(1)}
            </button>
          ))}
        </div>
        <p className="range" aria-live="polite">{range}</p>
        <div className="zoom-buttons">
          <button type="button" onClick={() => move(fullView)}>All of history</button>
          <button type="button" disabled={limit === 'full'} aria-label="Zoom out" onClick={() => move((v) => zoomView(v, 2, 0.5))}>−</button>
          <button type="button" disabled={limit === 'closest'} aria-label="Zoom in" onClick={() => move((v) => zoomView(v, 0.5, 0.5))}>+</button>
        </div>
      </footer>
    </main>
  )
}
