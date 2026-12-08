import {
  departure,
  flights,
  h40Boundary,
  pvdProjection,
  reroute,
  rerouteFixes,
  timing,
} from './config.ts'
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
  pending: Notice[]
  dialog: DialogKind | null
  pvdStatus: 'none' | 'sentAwaitingApproval'
  handoffStatus: 'none' | 'initiatedAwaitingAcceptance'
  routing: {
    filed: string
    proposed: string
    entered: string | null
    issued: string
    clearance: { from: Point; scan: number } | null
  }
}
export function initial(): State {
  return {
    mode: 'ready',
    speed: 1,
    elapsed: 0,
    spawnedAt: null,
    pending: [],
    dialog: null,
    pvdStatus: 'none',
    handoffStatus: 'none',
    routing: {
      filed: departure.filedRoute,
      proposed: reroute.proposed,
      entered: null,
      issued: departure.filedRoute,
      clearance: null,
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
function originalPosition(f: Track, s: State): Point {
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
function heading(from: Point, to: Point): number {
  return (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI
}

function trackVector(f: Track, s: State): { position: Point; heading: number } {
  const clearance = s.routing.clearance
  if (f.id !== departure.id || !clearance || scanTime(s.elapsed) <= clearance.scan) {
    return { position: originalPosition(f, s), heading: heading(f.from, f.to) }
  }

  const waypoints: Point[] = [rerouteFixes.SQS, rerouteFixes.IGB, rerouteFixes.KCBM]
  // A late clearance needs a short westbound leg south of the MOA before turning north.
  if (clearance.from[0] > 530) waypoints.unshift([530, clearance.from[1] - 15])
  let from = clearance.from
  let scans = (scanTime(s.elapsed) - clearance.scan) / timing.scanMs
  let course = heading(f.from, f.to)
  for (const to of waypoints) {
    const legScans = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / reroute.unitsPerScan)
    course = heading(from, to)
    // Allocate whole scans to each leg so targets visit the fix before turning.
    if (scans <= legScans)
      return { position: interpolate(from, to, scans / legScans), heading: course }
    scans -= legScans
    from = to
  }
  return { position: from, heading: course }
}

export function position(f: Track, s: State): Point {
  return trackVector(f, s).position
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
  if (s.spawnedAt === null && s.elapsed >= timing.departureMs) s = { ...s, spawnedAt: s.elapsed }
  if (
    s.pvdStatus === 'none' &&
    !s.pending.includes('pvd') &&
    pvdProjection.clipsSector67 &&
    remainingNm(s.elapsed) <= pvdProjection.thresholdNm
  )
    s = { ...s, pending: [...s.pending, 'pvd'] }
  if (
    s.spawnedAt !== null &&
    !s.routing.entered &&
    !s.pending.includes('moa') &&
    s.elapsed >= s.spawnedAt + timing.moaLookaheadMs
  )
    s = { ...s, pending: [...s.pending, 'moa'] }
  if (
    s.handoffStatus === 'none' &&
    !s.pending.includes('handoff') &&
    s.elapsed >= timing.handoffEarliestMs &&
    distanceToH40(position(dal, s)) <= h40Boundary.triggerUnits
  )
    s = { ...s, pending: [...s.pending, 'handoff'] }
  return s
}
function advance(s: State, ms: number, oneEvent = false): State {
  if (!Number.isFinite(ms) || ms <= 0) return s
  const goal = Math.min(s.elapsed + ms, timing.durationMs)
  while (s.elapsed < goal) {
    const nextScan = scanTime(s.elapsed) + timing.scanMs
    const elapsed = Math.min(goal, nextScan)
    const priorSpawn = s.spawnedAt
    const priorPending = s.pending
    s = { ...s, elapsed }
    if (elapsed === nextScan) s = scanEvents(s)
    if (elapsed === timing.durationMs) return { ...s, mode: 'ended' }
    if (oneEvent && (priorSpawn !== s.spawnedAt || priorPending !== s.pending)) break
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
      return !s.dialog && s.pending.includes(a.kind) && owner[a.kind] === a.id
        ? { ...s, dialog: a.kind }
        : s
    case 'openRoute':
      return s.routing.entered && !s.routing.clearance && !s.dialog ? { ...s, dialog: 'route' } : s
    case 'acknowledgeRoute':
      if (s.dialog !== 'route' || !s.routing.entered || s.routing.clearance) return s
      return {
        ...s,
        dialog: null,
        routing: {
          ...s.routing,
          entered: reroute.finalized,
          issued: reroute.finalized,
          clearance: { from: position(departure, s), scan: scanTime(s.elapsed) },
        },
      }
    case 'close':
      return s.dialog === a.kind && owner[a.kind] === a.id ? { ...s, dialog: null } : s
    case 'yes': {
      if (!s.pending.includes(a.kind) || s.dialog !== a.kind || owner[a.kind] !== a.id) return s
      const closed = {
        ...s,
        pending: s.pending.filter((notice) => notice !== a.kind),
        dialog: null,
      }
      if (a.kind === 'pvd') return { ...closed, pvdStatus: 'sentAwaitingApproval' }
      if (a.kind === 'handoff') return { ...closed, handoffStatus: 'initiatedAwaitingAcceptance' }
      return {
        ...closed,
        routing: { ...s.routing, entered: reroute.amendment },
      }
    }
  }
}

export function traffic(s: State) {
  const roster =
    s.spawnedAt === null ? flights : [...flights.slice(0, 2), departure, ...flights.slice(2)]
  return roster.map((flight) => {
    const advisory = s.pending.find((notice) => owner[notice] === flight.id)
    return {
      flight,
      ...trackVector(flight, s),
      advisory,
      pvd: flight.id === owner.pvd && s.pvdStatus === 'sentAwaitingApproval',
      handoff: flight.id === owner.handoff && s.handoffStatus === 'initiatedAwaitingAcceptance',
      entered: flight.id === departure.id ? s.routing.entered : null,
    }
  })
}
