import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router'
import '@fontsource-variable/archivo/wdth.css'
import { NotFound } from '../NotFound'
import '../styles.css'

const icon = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#fff"/><path d="M0 9h32M5 32V20M12 32v-7M27 32V20" stroke="#000" stroke-width="3"/><circle cx="19" cy="9" r="6" fill="#d7261e" stroke="#000" stroke-width="3"/></svg>',
)}`

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      { title: 'Timeline of the World' },
    ],
    links: [{ rel: 'icon', href: icon }],
  }),
  notFoundComponent: NotFound,
  component: () => (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <Outlet />
        <Scripts />
      </body>
    </html>
  ),
})
