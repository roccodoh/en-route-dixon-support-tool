import test from 'node:test'
import assert from 'node:assert/strict'
import {
  initial,
  reducer as run,
  traffic,
  position,
  remainingNm,
  distanceToH40,
  owner,
} from '../src/simulation/engine.ts'
import { departure, flights, h40Boundary, timing } from '../src/simulation/config.ts'

const start = () => run(initial(), { type: 'start' })
const next = (s) => run(s, { type: 'next' })
const tick = (s, ms) => run(s, { type: 'tick', ms })
const decide = (s, type, kind = s.pending) => run(s, { type, kind, id: owner[kind] })
const accept = (s) => decide(decide(s, 'open'), 'yes')
const pvd = () => next(start())
const spawn = () => next(accept(pvd()))
const moa = () => next(spawn())
const handoff = () => next(accept(moa()))
const track = (s, id) => traffic(s).find((r) => r.flight.id === id)

test('ready has seeded tracks, destination stored, no premature state changes', () => {
  const s = initial()
  for (const a of [
    { type: 'tick', ms: 180000 },
    { type: 'next' },
    { type: 'resume' },
    { type: 'yes', kind: 'handoff', id: 'dal' },
  ])
    assert.equal(run(s, a), s)
  assert.ok(track(s, 'aal'))
  assert.equal(track(s, 'dal').flight.destination, 'KIAH')
  assert.equal(track(s, 'n573'), undefined)
  assert.equal(s.dialog, null)
  assert.deepEqual(traffic(s), traffic(initial()))
})
test('active elapsed time drives discrete 3000 ms scans independent of tick partition', () => {
  const s = start(),
    early = tick(s, 2999),
    moved = tick(early, 1)
  assert.deepEqual(track(early, 'aal').position, track(s, 'aal').position)
  assert.notDeepEqual(track(moved, 'aal').position, track(s, 'aal').position)
  assert.deepEqual(moved, tick(s, 3000))
  assert.equal(run(s, { type: 'start' }), s)
  assert.deepEqual(
    tick(s, 23875),
    Array.from({ length: 191 }).reduce((a) => tick(a, 125), s),
  )
})
test('pause preserves partial scan and resume advances once', () => {
  const a = tick(start(), 2350),
    paused = run(a, { type: 'pause' })
  assert.equal(tick(paused, 99999), paused)
  const b = tick(run(paused, { type: 'resume' }), 650)
  assert.deepEqual(b, tick(start(), 3000))
  assert.equal(run(b, { type: 'resume' }), b)
})
test('projected boundary approach posts a clickable PVD at 20 simulated NM', () => {
  const before = tick(start(), 29999)
  assert.equal(before.pending, null)
  assert.ok(remainingNm(before.elapsed) > 20)
  const s = tick(before, 1)
  assert.equal(remainingNm(s.elapsed), 20)
  assert.equal(s.dialog, null)
  assert.equal(track(s, 'aal').advisory, 'pvd')
  assert.equal(decide(s, 'yes'), s)
  assert.deepEqual(tick(start(), 900000), s)
  const closed = decide(decide(s, 'open'), 'close')
  assert.equal(tick(closed, 900000), closed)
  assert.equal(next(closed), closed)
  assert.equal(closed.dialog, null)
  assert.equal(closed.pending, 'pvd')
  assert.equal(closed.pvdStatus, 'none')
  assert.equal(track(closed, 'aal').pvd, false)
  assert.equal(decide(closed, 'yes'), closed)
  assert.equal(decide(closed, 'open').dialog, 'pvd')
})
test('PVD confirmation sends once, affects only AAL and holds short of projected entry', () => {
  const s = pvd(),
    sent = accept(s)
  assert.equal(sent.pvdStatus, 'sentAwaitingApproval')
  assert.equal(track(sent, 'aal').pvd, true)
  assert.deepEqual(track(sent, 'dal'), track(s, 'dal'))
  assert.equal(run(sent, { type: 'yes', kind: 'pvd', id: 'aal' }), sent)
  const later = spawn()
  assert.ok(remainingNm(later.elapsed) > 0)
  assert.deepEqual(track(later, 'aal').position, flights[0].to)
})
test('separate KJAN departure event at 60 s, MOA lookahead at 75 s', () => {
  const s = spawn(),
    row = track(s, 'n573')
  assert.equal(s.elapsed, 60000)
  assert.equal(row.flight.altitude, '100')
  assert.equal(row.flight.filedRoute, 'KJAN./.MHZ.V245.IGB..KCBM')
  assert.deepEqual(row.position, departure.from)
  assert.equal(s.pending, null)
  assert.equal(tick(s, 14999).pending, null)
  assert.equal(moa().elapsed, 75000)
  assert.equal(moa().pending, 'moa')
  assert.equal(moa().dialog, null)
})
test('MOA dismissal retains filed route and gates H40 indefinitely', () => {
  const s = decide(decide(moa(), 'open'), 'close')
  assert.equal(s.routing.entered, null)
  assert.equal(s.pending, 'moa')
  assert.equal(tick(s, 900000), s)
  assert.equal(next(s), s)
  assert.equal(track(s, 'dal').handoff, false)
})
test('entered routing is distinct from filed and issued plan and does not turn the aircraft', () => {
  const s = moa(),
    amended = accept(s)
  assert.equal(amended.routing.entered, 'KJAN./.[MHZ..SQS..IGB]..KCBM')
  assert.equal(amended.routing.filed, departure.filedRoute)
  assert.equal(amended.routing.issued, departure.filedRoute)
  assert.equal(amended.routing.proposed, 'MHZ..SQS..IGB..KCBM')
  for (const elapsed of [75000, 78000, 90000, 135000])
    assert.deepEqual(
      position(departure, { ...s, elapsed }),
      position(departure, { ...amended, elapsed }),
    )
  assert.deepEqual(track(s, 'dal'), track(amended, 'dal'))
})
test('route acknowledgment records the entered amendment independently of the issued route and handoff', () => {
  const amended = accept(moa())
  const open = (s) => run(s, { type: 'openRoute' })
  const acknowledge = (s) => run(s, { type: 'acknowledgeRoute' })
  const beforeEntry = moa()
  assert.equal(open(beforeEntry), beforeEntry)
  assert.equal(acknowledge(amended), amended)
  const dialog = open(amended)
  assert.equal(dialog.dialog, 'route')
  assert.deepEqual(decide(dialog, 'close', 'route'), amended)
  const approaching = next(dialog)
  assert.equal(approaching.pending, 'handoff')
  assert.equal(approaching.elapsed, 135000)
  const acknowledged = acknowledge(approaching)
  assert.deepEqual(acknowledged, {
    ...approaching,
    dialog: null,
    routing: { ...amended.routing, acknowledged: true },
  })
  assert.deepEqual(position(departure, acknowledged), position(departure, approaching))
  assert.equal(acknowledge(acknowledged), acknowledged)
  assert.deepEqual(run(acknowledged, { type: 'reset' }), initial())
})

test('H40 requires amendment and approach to southwestern segment', () => {
  const s = accept(moa()),
    before = tick(s, 57000),
    event = handoff()
  assert.ok(distanceToH40(track(initial(), 'dal').position) > h40Boundary.triggerUnits)
  assert.equal(before.pending, null)
  assert.equal(event.elapsed, 135000)
  assert.ok(distanceToH40(track(event, 'dal').position) <= h40Boundary.triggerUnits)
  assert.equal(event.pending, 'handoff')
  assert.equal(event.dialog, null)
})
test('handoff decision validates aircraft and dialog; initiates without changing CID', () => {
  const s = decide(handoff(), 'open')
  assert.equal(run(s, { type: 'yes', kind: 'handoff', id: 'aal' }), s)
  assert.equal(run(s, { type: 'yes', kind: 'moa', id: 'n573' }), s)
  const closed = decide(s, 'close')
  assert.equal(closed.pending, 'handoff')
  assert.equal(closed.handoffStatus, 'none')
  const done = accept(closed)
  assert.equal(done.handoffStatus, 'initiatedAwaitingAcceptance')
  assert.equal(done.pending, null)
  assert.equal(track(done, 'dal').flight.cid, '315')
  assert.deepEqual(track(done, 'aal'), track(s, 'aal'))
  assert.equal(track(done, 'dal').handoff, true)
})
test('three-minute end latches all accepted states; reset restores entire initial model', () => {
  const done = tick(accept(handoff()), 60000)
  assert.equal(done.mode, 'ended')
  assert.equal(done.elapsed, timing.durationMs)
  for (const id of ['aal', 'n573', 'dal']) assert.ok(track(done, id))
  assert.equal(track(done, 'aal').pvd, true)
  assert.ok(track(done, 'n573').entered)
  assert.ok(track(done, 'dal').handoff)
  assert.equal(next(done), done)
  assert.equal(tick(done, 90000), done)
  for (const s of [done, pvd(), moa(), handoff()])
    assert.deepEqual(run(s, { type: 'reset' }), initial())
})
test('manual advance while paused stops on each event without restarting the clock', () => {
  let s = run(start(), { type: 'pause' })
  for (const kind of ['pvd', null, 'moa', 'handoff']) {
    s = next(s)
    assert.equal(s.mode, 'paused')
    assert.equal(s.pending, kind)
    if (kind) s = accept(s)
    assert.equal(tick(s, 3000), s)
  }
  assert.equal(next(s).mode, 'ended')
})

test('ordinary clock playback completes all scenarios without manual advancing', () => {
  let s = start()
  const observed = []
  while (s.mode === 'running') {
    s = tick(s, 1000)
    if (s.pending) {
      observed.push([s.elapsed, s.pending, s.dialog])
      s = accept(s)
    }
  }
  assert.deepEqual(observed, [
    [30000, 'pvd', null],
    [75000, 'moa', null],
    [135000, 'handoff', null],
  ])
  assert.equal(s.mode, 'ended')
  assert.equal(s.elapsed, 180000)
})

test('2× playback scales wall time while scans, event gates and reset use simulation time', () => {
  const fast = run(tick(start(), 500), { type: 'toggleSpeed' })
  assert.equal(fast.speed, 2)
  assert.deepEqual(track(tick(fast, 1249), 'aal').position, track(start(), 'aal').position)
  assert.deepEqual(
    track(tick(fast, 1250), 'aal').position,
    track(tick(start(), 3000), 'aal').position,
  )
  const pending = tick(fast, 14750)
  assert.equal(pending.elapsed, 30000)
  assert.equal(pending.pending, 'pvd')
  assert.equal(pending.dialog, null)
  assert.equal(tick(pending, 90000), pending)
  const normal = run(accept(pending), { type: 'toggleSpeed' })
  assert.equal(tick(normal, 1000).elapsed, 31000)
  assert.equal(run(fast, { type: 'reset' }).speed, 1)
})
