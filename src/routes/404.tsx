import { createFileRoute } from '@tanstack/react-router'
import { NotFound } from '../NotFound'

export const Route = createFileRoute('/404')({
  head: () => ({ meta: [{ title: 'Page not found | Timeline of the World' }] }),
  component: NotFound,
})
