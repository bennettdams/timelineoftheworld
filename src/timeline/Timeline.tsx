import { Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { hasLearned, remember } from '../discovery'
import { events, thumbnailFor } from '../events'
import { categories, type HistoryEvent } from '../events/schema'
import { categoryColor } from './color'
import { demoEvents } from './demo'
import { axisLayout, drawAxis } from './draw'
import { placeMarkers } from './place'
import { describeRange, eventExtent, eventYearsLabel } from './time'
import { clampView, fullView, isClosestView, isFullView, lastView, panView, toSearch, zoomView, type View } from './view'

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
  const eventsRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const markerRefs = useRef<(HTMLElement | null)[]>([])
  /** The view lives outside React. Only hints and range changes need a render. */
  const controls = useRef<{ move: (change: (view: View) => View) => void }>(null)
  const initial = useRef({ from, to })
  const [range, setRange] = useState('')
  const [hint, setHint] = useState<Hint>(null)
  const [limit, setLimit] = useState<'full' | 'closest' | null>(null)

  const showDemo = import.meta.env.DEV && demo
  const shown = useMemo(() => (showDemo ? [...events, ...demoEvents()] : events), [showDemo])
  const shownCategories = categories.filter((category) => shown.some((event) => event.category === category))

  useEffect(() => {
    const root = rootRef.current!
    const column = eventsRef.current!
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)')

    const start = initial.current
    let target =
      start.from !== undefined && start.to !== undefined && start.to > start.from
        ? clampView({ from: start.from, to: start.to })
        : fullView()
    let view = target
    let layout = axisLayout(root, column)
    let frame = 0
    let lastTime = 0
    let saveTimer = 0
    let hintTimer = 0
    const zoomLimit = () => isFullView(target) ? 'full' : isClosestView(target) ? 'closest' : null
    setLimit(zoomLimit())
    let rows: number | null = null
    let learnedPan = hasLearned('pan')
    function suggest(next: Hint) {
      window.clearTimeout(hintTimer)
      setHint(next)
      if (next) hintTimer = window.setTimeout(() => setHint(null), 3600)
    }
    setHint(hasLearned('open') ? null : 'open')
    hintTimer = window.setTimeout(() => suggest(hasLearned('zoom') ? null : 'zoom'), 3400)
    const markers = shown.map((event) => ({ ...eventExtent(event), importance: event.importance, labelSize: 0 }))

    const draw = () => {
      const { axis, length, vertical } = layout
      if (!length) return
      drawAxis(ctx, layout, view)
      const placements = placeMarkers(markers, view, length, rows)
      placements.forEach((placement, i) => {
        const element = markerRefs.current[i]
        if (!element) return
        element.dataset.state = !placement ? 'away' : placement.row === -1 ? 'dot' : 'open'
        if (!placement) return
        element.dataset.flipped = `${placement.flipped}`
        element.style.transform = vertical
          ? `translateY(${placement.position}px)`
          : `translate(${placement.position}px, ${axis}px)`
        if (vertical) element.style.setProperty('--label-offset', `${placement.labelOffset}px`)
        element.style.opacity = `${placement.opacity}`
        element.style.setProperty('--row', `${Math.max(0, placement.row)}`)
        element.style.setProperty('--bar-start', `${placement.barStart - placement.position}px`)
        element.style.setProperty('--bar-length', `${placement.barLength}px`)
      })
      root.dataset.ready = 'true'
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
      draw()
      frame = settled ? 0 : requestAnimationFrame(tick)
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
    controls.current = { move }

    const resize = () => {
      layout = axisLayout(root, column)
      const rowHeight = parseFloat(getComputedStyle(column).getPropertyValue('--row-height'))
      const header = root.querySelector('header')!.getBoundingClientRect().bottom
      rows = layout.vertical ? null : Math.max(1, Math.floor((layout.axis - header - 16) / rowHeight))
      const ratio = Math.min(2, window.devicePixelRatio)
      canvas.width = layout.width * ratio
      canvas.height = layout.height * ratio
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      markers.forEach((marker, i) => {
        const label = markerRefs.current[i]?.querySelector<HTMLElement>('.marker-label')
        marker.labelSize = label ? (layout.vertical ? label.offsetHeight : label.offsetWidth) : 0
      })
      draw()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(root)
    observer.observe(column)
    setRange(describeRange(target.from, target.to))
    lastView.search = toSearch(target)

    let mounted = true
    const family = '"Sofia Sans Extra Condensed Variable"'
    Promise.all([document.fonts.load(`750 40px ${family}`), document.fonts.load(`600 20px ${family}`)]).then(() => {
      if (mounted) resize()
    })

    const coordinate = (event: globalThis.MouseEvent) =>
      layout.vertical ? event.clientY - layout.offset : event.clientX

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

  /** Brings an event into view when it is reached with the keyboard. */
  const reveal = (event: HistoryEvent, element: HTMLElement) => {
    if (!element.matches(':focus-visible')) return
    const { from: start } = eventExtent(event)
    move((v) => {
      const span = v.to - v.from
      return start > v.from && start < v.to ? v : clampView({ from: start - span / 2, to: start + span / 2 })
    })
  }

  return (
    <main className="timeline" ref={rootRef} data-hint={hint}>
      <canvas ref={canvasRef} className="timeline-axis" aria-hidden="true" />
      <header className="timeline-header">
        <h1>Timeline of the World</h1>
        <div className="timeline-guide">
          <strong><span className="hint-mouse">Click</span><span className="hint-touch">Tap</span> an event to explore it in 3D</strong>
          <p role="status">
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

      <nav ref={eventsRef} className="timeline-events" aria-label="Events">
        {shown.map((event, i) => {
          const thumbnail = thumbnailFor(event.slug)
          const content = (
            <>
              <span className="marker-bar" />
              <span className="marker-stem" />
              <span className="marker-label">
                {thumbnail && <img src={thumbnail} alt="" draggable={false} loading="lazy" />}
                <span className="marker-copy">
                  <span className="marker-title">{event.title}</span>
                  <span className="marker-years">{eventYearsLabel(event)}</span>
                </span>
                {!event.slug.startsWith('demo-') && (
                  <svg width="10" height="16" viewBox="0 0 10 16" aria-hidden="true">
                    <path d="m2 2 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                )}
              </span>
            </>
          )
          const common = {
            className: 'marker',
            style: { '--category': categoryColor[event.category] } as CSSProperties,
            'data-state': 'away',
          }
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
              title={event.summary}
              onFocus={(e) => reveal(event, e.currentTarget)}
              onClick={(e: MouseEvent<HTMLAnchorElement>) => {
                remember('open')
                setHint(null)
                // The title moves to its place on the event page.
                e.currentTarget.querySelector<HTMLElement>('.marker-title')!.style.viewTransitionName = 'event-title'
              }}
              {...common}
            >
              {content}
            </Link>
          )
        })}
      </nav>

      <footer className="timeline-footer">
        <ul className="legend" aria-label="Categories">
          {shownCategories.map((category) => (
            <li key={category} style={{ '--category': categoryColor[category] } as CSSProperties}>
              {category[0].toUpperCase() + category.slice(1)}
            </li>
          ))}
        </ul>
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
