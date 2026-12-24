import { hopsBetween, linkBetween, LINK_LENGTHS, nextHop, type LinkId, type SiteId } from './network'

/** Index of each step in packetSteps.json. */
export const SPLIT = 0
export const TRAVEL = 1
export const ASSEMBLE = 2
export const DELIVERED = 3

const SPLIT_SECONDS = 0.55 // between two packets leaving the message
const SPEED = 2.6 // scene units per second

export type Packet = {
  state: 'message' | 'waiting' | 'travelling' | 'arrived'
  at: SiteId
  next: SiteId | null
  cameFrom: SiteId | null
  /** Progress along the current line, from 0 to 1. */
  progress: number
  /** The line was cut while the packet was on it, so it has to start over from the last IMP. */
  returning: boolean
  hops: number
  /** Seconds since the packet entered its current state. Negative while it waits in the message. */
  clock: number
}

export type Message = { letters: string[]; from: SiteId; to: SiteId }
export type Cut = ReadonlySet<LinkId>

export type Simulation = {
  packets: Packet[]
  step: number
  stuck: boolean
  /** For the step player: 1.5 is halfway through the second step. */
  position: number
}

export function start({ letters, from }: Message): Simulation {
  return {
    step: SPLIT,
    stuck: false,
    position: 0,
    packets: letters.map((_, i) => ({
      state: 'message',
      at: from,
      next: null,
      cameFrom: null,
      progress: 0,
      returning: false,
      hops: 0,
      clock: -1 - i * SPLIT_SECONDS,
    })),
  }
}

/** Runs the network until it reaches the given step, or gets stuck on the way. */
export function startAt(step: number, message: Message, cut: Cut) {
  const simulation = start(message)
  for (let i = 0; i < 4000 && simulation.step < step && !simulation.stuck; i++) advance(simulation, message, cut, 0.03)
  return simulation
}

export function advance(simulation: Simulation, { to }: Message, cut: Cut, delta: number) {
  const { packets } = simulation
  packets.forEach((packet, i) => {
    packet.clock += delta
    if (packet.state === 'message' && packet.clock > 0) packet.state = 'waiting'
    else if (packet.state === 'waiting' && packet.clock > 0.5) {
      // Every second packet takes a detour if there is one, to spread the traffic.
      const next = nextHop(packet.at, to, cut, i % 2 === 1, packet.cameFrom)
      if (next) Object.assign(packet, { state: 'travelling', next, progress: 0, returning: false })
    } else if (packet.state === 'travelling') {
      const link = linkBetween(packet.at, packet.next!)
      if (cut.has(link)) packet.returning = true
      packet.progress += ((packet.returning ? -2 : 1) * delta * SPEED) / LINK_LENGTHS[link]
      if (packet.progress <= 0 && packet.returning) {
        Object.assign(packet, { state: 'waiting', next: null, clock: 0 })
      } else if (packet.progress >= 1) {
        const at = packet.next!
        Object.assign(packet, { state: at === to ? 'arrived' : 'waiting', cameFrom: packet.at, at, next: null, clock: 0, hops: packet.hops + 1 })
      }
    }
  })

  const arrived = packets.filter((packet) => packet.state === 'arrived').length
  const moving = packets.some((packet) => packet.state === 'travelling' || packet.hops > 0)
  simulation.step = arrived === packets.length ? DELIVERED : arrived > 0 ? ASSEMBLE : moving ? TRAVEL : Math.max(SPLIT, Math.min(simulation.step, TRAVEL))
  simulation.stuck = packets.some(
    (packet) => packet.state === 'waiting' && packet.clock > 0.6 && !nextHop(packet.at, to, cut, false, null),
  )

  const within = [
    () => (packets[0].clock + 1) / 1.5,
    // How far the leading packet has come on its way.
    () => Math.max(...packets.map((packet) => {
      const done = packet.hops + packet.progress * Number(packet.state === 'travelling')
      const left = hopsBetween(packet.at, to, cut) ?? 3
      return done / Math.max(1, packet.hops + left)
    })),
    () => arrived / packets.length,
    () => Math.min(...packets.map((packet) => packet.clock)) / 1.2,
  ][simulation.step]()
  // Packets that have to turn back do not turn back the player.
  const position = simulation.step + Math.min(simulation.step === DELIVERED ? 1 : 0.99, Math.max(0, within))
  simulation.position = Math.max(simulation.position, position)
}
