import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { Timeline } from '../timeline/Timeline'

const position = z.number().optional().catch(undefined)

export const Route = createFileRoute('/')({
  validateSearch: z.object({ from: position, to: position, demo: z.boolean().optional().catch(undefined) }),
  head: () => ({
    meta: [
      { title: 'Timeline of the World' },
      { name: 'description', content: 'The history of the world on one zoomable timeline, with interactive 3D scenes.' },
    ],
  }),
  component: TimelinePage,
})

function TimelinePage() {
  const { from, to, demo } = Route.useSearch()
  return <Timeline from={from} to={to} demo={demo} />
}
