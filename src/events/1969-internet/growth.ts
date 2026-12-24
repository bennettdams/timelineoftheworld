/**
 * Everything that appears on the globe, and when. Times are positions in the story: 3.5 is halfway
 * through the fourth step. The routes are simplified. They show how the network spread, not every line.
 */

/** Longitude, latitude. */
export type Place = [number, number]

export const cities = {
  la: [-118.4, 34.1], barbara: [-119.9, 34.5], stanford: [-122.2, 37.5], utah: [-111.9, 40.8],
  denver: [-105, 39.7], houston: [-95.4, 29.8], illinois: [-88.2, 40.1], cleveland: [-81.6, 41.4],
  pittsburgh: [-80, 40.4], virginia: [-77.4, 38.9], boston: [-71.4, 42.4], jersey: [-74.4, 39.8], newYork: [-74, 40.9],
  atlanta: [-84.4, 33.7], miami: [-80.3, 25.9], seattle: [-122.2, 47.6], honolulu: [-157.9, 21.4],
  toronto: [-79.4, 43.7], vancouver: [-122.8, 49.4], anchorage: [-149.9, 61.2], mexico: [-99.1, 19.4],
  panama: [-79.6, 9], bogota: [-74.1, 4.7], caracas: [-66.9, 10.4], lima: [-77, -12], santiago: [-70.8, -33.4],
  buenosAires: [-58.6, -34.6], saoPaulo: [-46.6, -23.5], fortaleza: [-38.7, -3.9],
  kjeller: [11, 60], tanum: [11.9, 58.8], london: [-0.2, 51.5], cornwall: [-4.6, 50.7], brittany: [-4, 48],
  paris: [2.3, 48.9], amsterdam: [5, 52.3], geneva: [6.1, 46.2], frankfurt: [8.7, 50.1], stockholm: [17.8, 59.3],
  helsinki: [24.9, 60.5], moscow: [37.6, 55.8], warsaw: [21, 52.2], rome: [12.6, 42], madrid: [-3.7, 40.4],
  lisbon: [-9, 38.8], marseille: [5.4, 43.6], athens: [23.5, 38.3], istanbul: [28.8, 41.3], reykjavik: [-21.5, 64.3],
  nuuk: [-50.8, 64.3], cairo: [31.2, 30.1], dakar: [-17, 14.7], lagos: [3.4, 6.8], luanda: [13.6, -8.9],
  capeTown: [18.8, -33.7], johannesburg: [28, -26.2], nairobi: [36.8, -1.3], mombasa: [39.5, -4],
  djibouti: [42.8, 11.6], dubai: [55.3, 25], karachi: [67.2, 25.2], mumbai: [73, 19.1], delhi: [77.2, 28.6],
  chennai: [80, 13], colombo: [80.1, 7], bangkok: [100.6, 14], singapore: [103.7, 1.7], jakarta: [106.8, -6.7],
  manila: [121.1, 14.7], hongKong: [114, 22.7], shanghai: [121.2, 31.2], beijing: [116.4, 39.9], seoul: [127, 37.5],
  tokyo: [139.7, 35.8], guam: [144.8, 13.5], perth: [116.1, -31.9], sydney: [150.9, -33.8], melbourne: [145, -37.6],
  brisbane: [152.7, -27.4], auckland: [174.9, -37], fiji: [178, -17.8], novosibirsk: [82.9, 55], tashkent: [69.2, 41.3],
} satisfies Record<string, Place>
export type City = keyof typeof cities

export type Link = {
  from: City
  to: City
  start: number
  end: number
  /** Where a cable passes through the sea. Without it, the line takes the shortest way in a low arc. */
  via?: Place[]
}

const line = (from: City, to: City, start: number, via?: Place[], duration = 0.13): Link => ({ from, to, start, end: start + duration, via })

export const links = {
  /** ARPANET, which started with four sites and reached the east coast in 1970. */
  arpanet: [
    line('la', 'stanford', 0.92, undefined, 0.02),
    line('la', 'barbara', 1.2, undefined, 0.06),
    line('barbara', 'stanford', 1.27, undefined, 0.06),
    line('stanford', 'utah', 1.34, undefined, 0.08),
    line('la', 'boston', 1.5, undefined, 0.2),
    line('utah', 'illinois', 1.56, undefined, 0.12),
    line('illinois', 'boston', 1.69, undefined, 0.1),
    line('boston', 'virginia', 1.73, undefined, 0.07),
    line('virginia', 'pittsburgh', 1.8, undefined, 0.05),
    line('pittsburgh', 'cleveland', 1.84, undefined, 0.04),
    line('cleveland', 'illinois', 1.87, undefined, 0.05),
  ],
  /** The last stretch of the first link to Europe. The hop across the ocean goes by satellite. */
  europe: [
    line('tanum', 'kjeller', 2.62, undefined, 0.04),
    line('kjeller', 'london', 2.7, undefined, 0.12),
  ],
  /** TAT-8, with its fork near Europe. */
  atlantic: [
    { from: 'jersey', to: 'cornwall', start: 3.12, end: 3.9, via: [[-68, 40.2], [-55, 42.5], [-38, 46], [-22, 48.2], [-12, 48.8], [-8, 49.6]] },
    { from: 'cornwall', to: 'brittany', start: 3.9, end: 3.96, via: [[-6.2, 49.6], [-5.8, 48.8]] },
  ],
  /** The 1990s: first the large cities, then almost every country. */
  web: [
    line('cornwall', 'london', 4), line('brittany', 'paris', 4), line('london', 'amsterdam', 4.06), line('paris', 'geneva', 4.06),
    line('newYork', 'boston', 4), line('newYork', 'toronto', 4.05), line('virginia', 'atlanta', 4.05), line('atlanta', 'miami', 4.12),
    line('atlanta', 'houston', 4.12), line('utah', 'denver', 4.02), line('denver', 'illinois', 4.08), line('stanford', 'seattle', 4.05),
    line('seattle', 'vancouver', 4.14), line('houston', 'mexico', 4.2), line('geneva', 'rome', 4.14), line('geneva', 'madrid', 4.14),
    line('amsterdam', 'frankfurt', 4.12), line('frankfurt', 'warsaw', 4.2), line('kjeller', 'stockholm', 4.1), line('stockholm', 'helsinki', 4.2),
    line('warsaw', 'moscow', 4.3), line('madrid', 'lisbon', 4.25), line('rome', 'athens', 4.25), line('athens', 'istanbul', 4.33),
    line('athens', 'cairo', 4.36), line('miami', 'caracas', 4.25, [[-74.5, 21.5], [-68, 16]]), line('caracas', 'fortaleza', 4.36, [[-58, 11], [-44, 2]]),
    line('fortaleza', 'saoPaulo', 4.48), line('saoPaulo', 'buenosAires', 4.55), line('buenosAires', 'santiago', 4.65), line('mexico', 'panama', 4.35),
    line('panama', 'bogota', 4.45), line('bogota', 'lima', 4.5),
    line('la', 'honolulu', 4.2, [[-138, 29]]), line('honolulu', 'tokyo', 4.32, [[-178, 28], [160, 33]], 0.2), line('tokyo', 'seoul', 4.5),
    line('tokyo', 'hongKong', 4.5, [[136, 31], [125, 26]]), line('seoul', 'beijing', 4.6), line('hongKong', 'manila', 4.62, [[117.5, 19]]),
    line('hongKong', 'singapore', 4.62, [[113, 15], [108, 6]]), line('cairo', 'dubai', 4.5), line('dubai', 'mumbai', 4.6, [[59.8, 24.2], [66, 21]]),
    line('mumbai', 'delhi', 4.7), line('mumbai', 'chennai', 4.7), line('chennai', 'singapore', 4.72, [[88, 9], [95.5, 7], [100, 4]]),
    line('singapore', 'jakarta', 4.74), line('singapore', 'perth', 4.74, [[105.3, -5.6], [104, -12], [110, -26]]), line('perth', 'melbourne', 4.82),
    line('melbourne', 'sydney', 4.88), line('sydney', 'auckland', 4.86, [[162, -35.5]]), line('cairo', 'nairobi', 4.62),
    line('nairobi', 'johannesburg', 4.72), line('johannesburg', 'capeTown', 4.82), line('lisbon', 'dakar', 4.6, [[-15, 32], [-19, 23]]),
    line('dakar', 'lagos', 4.72, [[-19, 10], [-10, 2.5]]), line('singapore', 'bangkok', 4.8),
  ],
  today: [
    // The Atlantic
    line('newYork', 'cornwall', 5, [[-66, 40], [-45, 48], [-20, 51]], 0.2), line('newYork', 'brittany', 5.04, [[-62, 38.5], [-35, 43.5], [-12, 47]], 0.2),
    line('virginia', 'madrid', 5.08, [[-73, 36.5], [-45, 38.5], [-12, 44.6], [-4, 44.2]], 0.2), line('miami', 'lisbon', 5.1, [[-72, 28.5], [-45, 34], [-15, 37]], 0.2),
    line('boston', 'london', 5.02, [[-62, 42], [-42, 51.5], [-14, 50.6], [-7, 49.4], [0, 50.3]], 0.2), line('reykjavik', 'cornwall', 5.1, [[-19, 61], [-13, 56], [-11.5, 51]]),
    line('reykjavik', 'nuuk', 5.16, [[-32, 62.5], [-42, 58.6], [-52, 61.5]]), line('nuuk', 'boston', 5.24, [[-54, 58], [-49, 48], [-60, 42.5]]),
    line('fortaleza', 'lisbon', 5.14, [[-30, 7], [-25, 22], [-15, 35]], 0.2), line('fortaleza', 'luanda', 5.18, [[-22, -5], [0, -9]], 0.2),
    line('fortaleza', 'lagos', 5.2, [[-20, 0], [-4, 2]], 0.2), line('miami', 'fortaleza', 5.12, [[-73, 24], [-58, 16], [-44, 4]], 0.18),
    line('fortaleza', 'buenosAires', 5.24, [[-32.5, -8], [-36, -20], [-46, -31], [-54, -36]], 0.2), line('miami', 'panama', 5.12, [[-79, 24], [-85.8, 21.8], [-81, 14]]),
    // Around Africa
    line('cornwall', 'lagos', 5.1, [[-10.5, 46], [-13, 36], [-20.5, 22], [-20, 11], [-11, 3.5]], 0.24), line('lagos', 'luanda', 5.3, [[4, 2], [9, -4]]),
    line('luanda', 'capeTown', 5.36, [[9.5, -15], [12.5, -28]]), line('capeTown', 'mombasa', 5.38, [[19, -37], [32, -33], [38, -24], [42, -11]], 0.2),
    line('mombasa', 'djibouti', 5.34, [[46, -1], [54, 9], [50, 13.2]]), line('capeTown', 'fortaleza', 5.4, [[6, -30], [-15, -16]], 0.2),
    // Through the Red Sea to Asia
    line('marseille', 'cairo', 5.08, [[7.4, 40], [11.3, 37.8], [18, 35], [28, 32.5]]), line('cairo', 'djibouti', 5.18, [[33.8, 26.6], [38, 20.4], [42, 13.6]]),
    line('djibouti', 'mumbai', 5.26, [[48, 12.6], [58, 14.5], [67, 17]]), line('djibouti', 'karachi', 5.26, [[50, 13], [60.5, 19]]),
    line('mumbai', 'colombo', 5.34, [[72, 14], [76, 7]]), line('djibouti', 'colombo', 5.28, [[53, 10], [66, 6]], 0.18), line('colombo', 'singapore', 5.4, [[86, 4.5], [94.5, 6.6], [99.5, 4.4]]),
    line('dubai', 'karachi', 5.3, [[56.8, 26.6], [61, 24]]),
    // East Asia and the Pacific
    line('singapore', 'manila', 5.3, [[107, 4], [113, 10], [118, 13.4]]), line('singapore', 'shanghai', 5.32, [[109, 7.5], [115, 17], [121, 21.2], [124.5, 28]], 0.2),
    line('shanghai', 'tokyo', 5.4, [[127, 30], [135, 32.3]]), line('tokyo', 'seattle', 5.1, [[150, 40], [180, 48], [-145, 49.5], [-127, 47.8]], 0.24),
    line('tokyo', 'stanford', 5.14, [[148, 36], [178, 42.5], [-145, 41.5]], 0.24), line('tokyo', 'la', 5.18, [[150, 31.5], [180, 35.5], [-145, 34.5]], 0.24),
    line('manila', 'guam', 5.32, [[126, 15.5], [135, 14]]), line('guam', 'honolulu', 5.36, [[165, 17], [-175, 20.5]], 0.2), line('guam', 'tokyo', 5.4, [[143, 24], [141.5, 33]]),
    line('guam', 'sydney', 5.42, [[150, 5], [155.5, -5], [157, -20], [154.5, -31]], 0.2), line('sydney', 'fiji', 5.36, [[160, -29], [170, -21]]), line('fiji', 'honolulu', 5.44, [[-176, -8], [-164, 10]], 0.2),
    line('auckland', 'honolulu', 5.3, [[-178, -28], [-168, -5]], 0.24), line('la', 'sydney', 5.2, [[-135, 18], [-160, -8], [175, -26]], 0.28),
    line('la', 'panama', 5.2, [[-116, 28], [-107, 17], [-90, 9]]), line('panama', 'lima', 5.32, [[-82.5, 3], [-83, -6]]), line('lima', 'santiago', 5.4, [[-79, -16], [-73.5, -28]]),
    line('seattle', 'anchorage', 5.2, [[-128, 49], [-137, 55], [-147, 58.8]]), line('singapore', 'sydney', 5.42, [[107, -3.5], [111, -11.5], [122, -13], [130, -10.7], [142, -10], [147, -15], [155, -25]], 0.24),
    line('perth', 'colombo', 5.46, [[106, -25], [90, -7]], 0.2), line('perth', 'sydney', 5.44, [[113, -35.6], [130, -37], [146, -40], [152, -37]], 0.2),
    // Over land
    line('moscow', 'novosibirsk', 5.12), line('novosibirsk', 'beijing', 5.24), line('istanbul', 'tashkent', 5.16), line('tashkent', 'delhi', 5.26), line('beijing', 'hongKong', 5.3),
  ],
} satisfies Record<string, Link[]>

/** Places that get a name while the story is there. */
export const labels: { text: string; at: City; from: number; to: number }[] = [
  { text: 'UCLA', at: 'la', from: 1.1, to: 1.5 },
  { text: 'Stanford', at: 'stanford', from: 1.1, to: 1.5 },
  { text: 'Utah', at: 'utah', from: 1.4, to: 1.62 },
  { text: 'Boston', at: 'boston', from: 1.7, to: 2.05 },
  { text: 'Washington', at: 'virginia', from: 1.78, to: 2.42 },
  { text: 'Norway', at: 'kjeller', from: 2.62, to: 3.02 },
  { text: 'London', at: 'london', from: 2.8, to: 3.05 },
  { text: 'New Jersey', at: 'jersey', from: 3.1, to: 4 },
  { text: 'England', at: 'cornwall', from: 3.86, to: 4.05 },
]

/**
 * Computers on the network, from RFC 2235, and people online in 2026, from the ITU.
 * Between two entries the counter climbs evenly in powers of ten.
 */
const counts = [
  { at: 0, year: 1969, count: 2 },
  { at: 1.2, year: 1969, count: 2 },
  { at: 1.42, year: 1969, count: 4 },
  { at: 1.92, year: 1971, count: 23 },
  { at: 2.12, year: 1973, count: 45 },
  { at: 2.9, year: 1973, count: 60 },
  { at: 3.12, year: 1988, count: 33_000 },
  { at: 3.94, year: 1988, count: 80_000 },
  { at: 4.08, year: 1991, count: 376_000 },
  { at: 4.94, year: 1997, count: 19_540_000 },
  { at: 5.14, year: 2026, count: 6_300_000_000 },
]

export function countAt(time: number) {
  const next = counts.findIndex(({ at }) => at > time)
  const b = counts.at(next)!
  const a = next > 0 ? counts[next - 1] : b
  const t = a === b ? 1 : (time - a.at) / (b.at - a.at)
  const count = Math.exp(Math.log(a.count) + (Math.log(b.count) - Math.log(a.count)) * t)
  return { year: Math.floor(a.year + (b.year - a.year) * t + 1e-6), count, people: time > 5 }
}
