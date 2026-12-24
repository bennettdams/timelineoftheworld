import { useEffect, useRef, type RefObject } from 'react'
import { countAt } from './growth'

/** The year and the size of the network, rolling along with the story. */
export function Counter({ position }: { position: RefObject<number> }) {
  const year = useRef<HTMLSpanElement>(null)
  const count = useRef<HTMLSpanElement>(null)

  // Written directly to the page, because it changes on every frame.
  useEffect(() => {
    let frame = 0
    const update = () => {
      const now = countAt(position.current)
      const yearText = String(now.year)
      const countText = now.people ? `${label(now.count)} people` : `${label(now.count)} computers`
      if (year.current!.textContent !== yearText) year.current!.textContent = yearText
      if (count.current!.textContent !== countText) count.current!.textContent = countText
      frame = requestAnimationFrame(update)
    }
    update()
    return () => cancelAnimationFrame(frame)
  }, [position])

  return (
    <div className="scene-counter" aria-hidden="true">
      <span className="scene-counter-year" ref={year} />
      <span ref={count} />
    </div>
  )
}

/** Two digits are all we know, so do not pretend to know more. */
function label(count: number) {
  if (count >= 1e9) return `${(count / 1e9).toFixed(1)} billion`
  if (count >= 1e6) return `${count >= 1e7 ? Math.round(count / 1e6) : (count / 1e6).toFixed(1)} million`
  const digits = Math.max(1, 10 ** (Math.floor(Math.log10(count) + 1e-9) - 1))
  return (Math.round(count / digits + 1e-9) * digits).toLocaleString('en')
}
