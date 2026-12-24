import { z } from 'zod'

/** "1712", "1789-07" or "1789-07-14". Years before year 1 are negative: "-3200" is 3200 BCE. */
const historicalDate = z
  .string()
  .regex(/^-?\d{1,4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/, 'Use "1712", "1789-07" or "1789-07-14"')
  .refine((date) => parseInt(date, 10) !== 0, 'There is no year 0')

export const categories = ['politics', 'technology', 'science', 'culture', 'society'] as const
export type Category = (typeof categories)[number]

export const eventSchema = z
  .strictObject({
    slug: z.string().regex(/^\d{1,4}(-bce)?(-[a-z0-9]+)+$/),
    title: z.string().min(1),
    summary: z.string().min(1).max(160),
    start: historicalDate,
    end: historicalDate.optional(),
    approximate: z.boolean().optional(),
    importance: z.number().int().min(1).max(5),
    category: z.enum(categories),
    place: z.string().min(1),
    sceneType: z.enum(['living-scene', 'exploded-view', 'live-diagram']),
  })
  .refine((event) => {
    const year = parseInt(event.start, 10)
    return event.slug.startsWith(year < 0 ? `${-year}-bce-` : `${year}-`)
  }, 'The slug must begin with the start year')

export const eventsSchema = z
  .array(eventSchema)
  .refine((events) => new Set(events.map((event) => event.slug)).size === events.length, 'Slugs must be unique')

export type HistoryEvent = z.infer<typeof eventSchema>

const text = z.string().min(1)

/** The long texts of one event, stored in its details.json. */
export const detailsSchema = z.strictObject({
  intro: text,
  sections: z.array(z.strictObject({ heading: text, text })),
  /** Things in the scene that can be selected. Each id matches a <Part> in Scene.tsx. */
  annotations: z.array(z.strictObject({ id: text, title: text, text })),
  /** The story of the event, shown in the step player. `time` is optional: "1:30 pm". */
  steps: z.array(z.strictObject({ title: z.string().min(1).max(32), time: z.string().max(18).optional(), text })).min(2).max(6),
  sources: z.array(z.strictObject({ title: text, url: z.url() })).min(1),
})

export type EventDetails = z.infer<typeof detailsSchema>
