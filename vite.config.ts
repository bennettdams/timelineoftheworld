import { existsSync, readFileSync } from 'node:fs'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import eventsJson from './src/events/events.json'
import { detailsSchema, eventsSchema } from './src/events/schema'

const events = eventsSchema.parse(eventsJson)

for (const { slug } of events) {
  for (const file of ['details.json', 'Scene.tsx']) {
    if (!existsSync(`src/events/${slug}/${file}`)) {
      throw new Error(`Missing src/events/${slug}/${file}`)
    }
  }
  const details = detailsSchema.safeParse(JSON.parse(readFileSync(`src/events/${slug}/details.json`, 'utf8')))
  if (!details.success) throw new Error(`src/events/${slug}/details.json: ${details.error.message}`)
}

export default defineConfig({
  plugins: [
    tanstackStart({
      prerender: {
        enabled: true,
        crawlLinks: false,
        autoStaticPathsDiscovery: false,
        failOnError: true,
      },
      pages: [
        { path: '/' },
        { path: '/404', prerender: { outputPath: '/404.html' } },
        ...events.map((event) => ({ path: `/${event.slug}` })),
      ],
    }),
    react(),
  ],
})
