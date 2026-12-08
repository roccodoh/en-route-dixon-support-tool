import { departure, flights, h40Boundary, pvdProjection, reroute, timing } from './config.ts'
import type { Point, Track } from './config.ts'

export type Notice = 'pvd' | 'moa' | 'handoff'
export type DialogKind = Notice | 'route'
export const owner = { pvd: 'aal', moa: departure.id, handoff: 'dal', route: departure.id } as const
type Decision = { kind: Notice; id: string }
export interface State {
  mode: 'ready' | 'running' | 'paused' | 'ended'
  speed: 1 | 2
  elapsed: number
  spawnedAt: number | null
  pending: Notice | null
  dialog: DialogKind | null
  pvdStatus: 'none' | 'sentAwaitingApproval'
  handoffStatus: 'none' | 'initiatedAwaitingAcceptance'
  routing: {
    filed: string
    proposed: string
    entered: string | null
    issued: string
    acknowledged: boolean
  }
}
export function initial(): State {
  return {
    mode: 'ready',
    speed: 1,
    elapsed: 0,
    spawnedAt: null,
    pending: null,
    dialog: null,
    pvdStatus: 'none',
    handoffStatus: 'none',
    routing: {
      filed: departure.filedRoute,
      proposed: reroute.proposed,
      entered: null,
      issued: departure.filedRoute,
      acknowledged: false,
    },
  }
}
export type Action =
  | { type: 'start' | 'pause' | 'resume' | 'reset' | 'next' | 'toggleSpeed' }
  | { type: 'tick'; ms: number }
  | ({ type: 'open' | 'yes' } & Decision)
  | { type: 'close'; kind: DialogKind; id: string }
  | { type: 'openRoute' | 'acknowledgeRoute' }

function interpolate(a: Point, b: Point, fraction: number): Point {
  const t = Math.max(0, Math.min(1, fraction))
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
}
function scanTime(elapsed: number) {
  return Math.floor(elapsed / timing.scanMs) * timing.scanMs
}
export function remainingNm(elapsed: number) {
  const p = pvdProjection
  return Math.max(p.stopNm, p.initialNm - Math.floor(elapsed / timing.scanMs) * p.closingNmPerScan)
}
export function position(f: Track, s: State): Point {
  const time = scanTime(s.elapsed)
  if (f.id === owner.pvd) {
    const p = pvdProjection
    return interpolate(f.from, f.to, (p.initialNm - remainingNm(time)) / (p.initialNm - p.stopNm))
  }
  if (f.id === departure.id) {
    // File and clearance remain separate. The depicted climb-out passes MHZ
    // and follows the original northeast leg throughout the demonstration.
    const age = Math.max(0, time - (s.spawnedAt ?? time))
    const via: Point = [508, 579]
    if (age <= timing.scanMs * 2) return interpolate(f.from, via, age / (timing.scanMs * 2))
    return interpolate(
      via,
      f.to,
      (age - timing.scanMs * 2) / (timing.departurePathMs - timing.scanMs * 2),
    )
  }
  return interpolate(f.from, f.to, time / timing.durationMs)
}
export function distanceToH40(p: Point) {
  const { from: a, to: b } = h40Boundary
  const dx = b[0] - a[0],
    dy = b[1] - a[1]
  const nearest = interpolate(a, b, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))
  return Math.hypot(p[0] - nearest[0], p[1] - nearest[1])
}
const dal = flights.find((f) => f.id === owner.handoff)!
function scanEvents(s: State): State {
  if (s.pvdStatus === 'none') {
    if (pvdProjection.clipsSector67 && remainingNm(s.elapsed) <= pvdProjection.thresholdNm)
      return { ...s, pending: 'pvd' }
    return s
  }
  if (s.spawnedAt === null && s.elapsed >= timing.departureMs) return { ...s, spawnedAt: s.elapsed }
  if (
    s.spawnedAt !== null &&
    !s.routing.entered &&
    s.elapsed >= s.spawnedAt + timing.moaLookaheadMs
  )
    return { ...s, pending: 'moa' }
  if (
    s.routing.entered &&
    s.handoffStatus === 'none' &&
    s.elapsed >= timing.handoffEarliestMs &&
    distanceToH40(position(dal, s)) <= h40Boundary.triggerUnits
  )
    return { ...s, pending: 'handoff' }
  return s
}
function advance(s: State, ms: number, oneEvent = false): State {
  if (s.pending || !Number.isFinite(ms) || ms <= 0) return s
  const goal = Math.min(s.elapsed + ms, timing.durationMs)
  while (s.elapsed < goal) {
    const nextScan = scanTime(s.elapsed) + timing.scanMs
    const elapsed = Math.min(goal, nextScan)
    const priorSpawn = s.spawnedAt
    s = { ...s, elapsed }
    if (elapsed === nextScan) s = scanEvents(s)
    if (s.pending || (oneEvent && priorSpawn !== s.spawnedAt)) break
    if (elapsed === timing.durationMs) s = { ...s, mode: 'ended' }
  }
  return s
}
export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'reset':
      return initial()
    case 'start':
      return s.mode === 'ready' ? { ...s, mode: 'running' } : s
    case 'pause':
      return s.mode === 'running' ? { ...s, mode: 'paused' } : s
    case 'resume':
      return s.mode === 'paused' ? { ...s, mode: 'running' } : s
    case 'toggleSpeed':
      return s.mode === 'ended' ? s : { ...s, speed: s.speed === 1 ? 2 : 1 }
    case 'tick':
      return s.mode === 'running' ? advance(s, a.ms * s.speed) : s
    case 'next':
      return s.mode === 'running' || s.mode === 'paused' ? advance(s, timing.durationMs, true) : s
    case 'open':
      return s.pending === a.kind && owner[a.kind] === a.id ? { ...s, dialog: a.kind } : s
    case 'openRoute':
      return s.routing.entered && (!s.dialog || s.dialog === 'route')
        ? { ...s, dialog: 'route' }
        : s
    case 'acknowledgeRoute':
      return s.dialog === 'route' && s.routing.entered
        ? { ...s, dialog: null, routing: { ...s.routing, acknowledged: true } }
        : s
    case 'close':
      return s.dialog === a.kind && owner[a.kind] === a.id ? { ...s, dialog: null } : s
    case 'yes': {
      if (s.pending !== a.kind || s.dialog !== a.kind || owner[a.kind] !== a.id) return s
      const closed = { ...s, pending: null, dialog: null }
      if (a.kind === 'pvd') return { ...closed, pvdStatus: 'sentAwaitingApproval' }
      if (a.kind === 'handoff') return { ...closed, handoffStatus: 'initiatedAwaitingAcceptance' }
      return {
        ...closed,
        routing: { ...s.routing, entered: reroute.prefix + reroute.embedded + reroute.suffix },
      }
    }
  }
}

export function traffic(s: State) {
  const roster =
    s.spawnedAt === null ? flights : [...flights.slice(0, 2), departure, ...flights.slice(2)]
  return roster.map((flight) => {
    const pending = s.pending
    return {
      flight,
      position: position(flight, s),
      advisory: pending && owner[pending] === flight.id ? pending : undefined,
      pvd: flight.id === owner.pvd && s.pvdStatus === 'sentAwaitingApproval',
      handoff: flight.id === owner.handoff && s.handoffStatus === 'initiatedAwaitingAcceptance',
      entered: flight.id === departure.id ? s.routing.entered : null,
    }
  })
}
