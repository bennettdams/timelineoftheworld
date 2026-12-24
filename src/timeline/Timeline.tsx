import { Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { events } from '../events'
import { categories, type HistoryEvent } from '../events/schema'
import { categoryColor } from './color'
import { demoEvents } from './demo'
import { axisLayout, drawAxis } from './draw'
import { placeMarkers } from './place'
import { describeRange, eventExtent, eventYearsLabel } from './time'
import { clampView, fullView, lastView, panView, toSearch, zoomView, type View } from './view'

const ROW_HEIGHT = 66
const HEADER_HEIGHT = 130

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
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const markerRefs = useRef<(HTMLElement | null)[]>([])
  /** Set by the effect below. The view lives outside React, so zooming never re-renders. */
  const controls = useRef<{ move: (change: (view: View) => View) => void }>(null)
  const initial = useRef({ from, to })
  const [range, setRange] = useState('')

  const showDemo = import.meta.env.DEV && demo
  const shown = useMemo(() => (showDemo ? [...events, ...demoEvents()] : events), [showDemo])
  const shownCategories = categories.filter((category) => shown.some((event) => event.category === category))

  useEffect(() => {
    const root = rootRef.current!
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)')

    const start = initial.current
    let target =
      start.from !== undefined && start.to !== undefined && start.to > start.from
        ? clampView({ from: start.from, to: start.to })
        : fullView()
    let view = target
    let size = { width: 0, height: 0 }
    let frame = 0
    let lastTime = 0
    let saveTimer = 0
    let widths: number[] = []
    const extents = shown.map(eventExtent)

    const measure = () => {
      widths = shown.map((_, i) => markerRefs.current[i]?.querySelector<HTMLElement>('.marker-label')?.offsetWidth ?? 0)
    }

    const draw = () => {
      drawAxis(ctx, size, view)
      const { axisY } = axisLayout(size)
      const rows = Math.max(1, Math.floor((axisY - HEADER_HEIGHT) / ROW_HEIGHT))
      const placements = placeMarkers(
        shown.map((event, i) => ({ ...extents[i], importance: event.importance, labelWidth: widths[i] })),
        view,
        size.width,
        rows,
      )
      placements.forEach((placement, i) => {
        const element = markerRefs.current[i]
        if (!element) return
        element.dataset.state = !placement ? 'away' : placement.row === -1 ? 'dot' : 'open'
        if (!placement) return
        element.dataset.flipped = `${placement.flipped}`
        element.style.transform = `translate(${placement.x}px, ${axisY}px)`
        element.style.opacity = `${placement.opacity}`
        element.style.setProperty('--row', `${Math.max(0, placement.row)}`)
        element.style.setProperty('--bar-left', `${placement.barLeft - placement.x}px`)
        element.style.setProperty('--bar-width', `${placement.barWidth}px`)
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

    const move = (change: (view: View) => View, immediately = false) => {
      target = change(target)
      if (immediately) view = target
      wake()
      window.clearTimeout(saveTimer)
      saveTimer = window.setTimeout(save, 300)
    }
    controls.current = { move }

    const resize = () => {
      size = { width: root.clientWidth, height: root.clientHeight }
      const ratio = Math.min(2, window.devicePixelRatio)
      canvas.width = size.width * ratio
      canvas.height = size.height * ratio
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      measure()
      draw()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(root)
    setRange(describeRange(target.from, target.to))
    lastView.search = toSearch(target)

    let mounted = true
    const family = '"Sofia Sans Extra Condensed Variable"'
    Promise.all([document.fonts.load(`750 40px ${family}`), document.fonts.load(`600 20px ${family}`)]).then(() => {
      if (mounted) resize()
    })

    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const unit = event.deltaMode === 1 ? 32 : 1
      const dx = event.deltaX * unit
      const dy = event.deltaY * unit
      if (event.shiftKey || Math.abs(dx) > Math.abs(dy)) {
        move((v) => panView(v, (dx || dy) / size.width))
        return
      }
      // Trackpad pinches arrive as wheel events with ctrlKey set and much smaller deltas.
      const strength = event.ctrlKey ? 0.012 : 0.0022
      const anchor = (event.clientX - root.getBoundingClientRect().left) / size.width
      move((v) => zoomView(v, Math.exp(Math.max(-240, Math.min(240, dy)) * strength), anchor))
    }

    const pointers = new Map<number, number>()
    let dragged = false
    let pressX = 0
    let velocity = 0
    let moveTime = 0

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || (event.target as Element).closest('button')) return
      pointers.set(event.pointerId, event.clientX)
      if (pointers.size === 1) {
        dragged = false
        pressX = event.clientX
        velocity = 0
      }
    }
    const onPointerMove = (event: PointerEvent) => {
      const before = pointers.get(event.pointerId)
      if (before === undefined) return
      // Small movements still count as a click on an event.
      if (!dragged && pointers.size === 1 && Math.abs(event.clientX - pressX) < 5) return
      if (!dragged) {
        dragged = true
        root.dataset.dragging = 'true'
        for (const id of pointers.keys()) root.setPointerCapture(id)
      }
      const others = [...pointers].filter(([id]) => id !== event.pointerId)
      pointers.set(event.pointerId, event.clientX)
      if (others.length === 0) {
        const shift = (before - event.clientX) / size.width
        velocity = shift / Math.max(1, event.timeStamp - moveTime)
        moveTime = event.timeStamp
        move((v) => panView(v, shift), true)
        return
      }
      // Two fingers: keep the moments under both fingers in place.
      const other = others[0][1]
      const left = root.getBoundingClientRect().left
      const middleBefore = (before + other) / 2 - left
      const middle = (event.clientX + other) / 2 - left
      const factor = Math.max(24, Math.abs(before - other)) / Math.max(24, Math.abs(event.clientX - other))
      move((v) => panView(zoomView(v, factor, middle / size.width), (middleBefore - middle) / size.width), true)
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
      const action = KEYS[event.key]
      if (!action) return
      event.preventDefault()
      move(action)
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
    <main className="timeline" ref={rootRef}>
      <canvas ref={canvasRef} className="timeline-axis" aria-hidden="true" />
      <header className="timeline-header">
        <h1>Timeline of the World</h1>
        <p className="hint-mouse">Scroll to zoom, drag to move. Choose an event to step inside.</p>
        <p className="hint-touch">Pinch to zoom, drag to move. Tap an event to step inside.</p>
      </header>

      <nav aria-label="Events">
        {shown.map((event, i) => {
          const content = (
            <>
              <span className="marker-bar" />
              <span className="marker-stem" />
              <span className="marker-label">
                <span className="marker-title">{event.title}</span>
                <span className="marker-years">{eventYearsLabel(event)}</span>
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
          <button type="button" aria-label="Zoom out" onClick={() => move((v) => zoomView(v, 2, 0.5))}>−</button>
          <button type="button" aria-label="Zoom in" onClick={() => move((v) => zoomView(v, 0.5, 0.5))}>+</button>
        </div>
      </footer>
    </main>
  )
}
