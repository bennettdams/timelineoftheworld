import { categories, type HistoryEvent } from '../events/schema'
import { TIMELINE_START, today } from './time'

/** Generated events for /?demo=true, to see how a full timeline behaves. Development only. */
export function demoEvents(count = 300): HistoryEvent[] {
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  return Array.from({ length: count }, (_, i) => {
    // More events towards the present, as in real history books.
    const position = today() - (today() - TIMELINE_START) * random() ** 2.4
    const year = Math.floor(position) <= 0 ? Math.floor(position) - 1 : Math.floor(position)
    const month = String(1 + Math.floor(random() * 12)).padStart(2, '0')
    return {
      slug: `demo-${i}`,
      title: `Demo event ${i + 1}`,
      summary: '',
      start: random() < 0.5 ? `${year}` : `${year}-${month}`,
      importance: 1 + Math.floor(random() ** 0.45 * 5),
      category: categories[Math.floor(random() * categories.length)],
      place: '',
      sceneType: 'living-scene',
    }
  })
}
