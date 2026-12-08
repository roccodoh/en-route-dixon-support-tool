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
import {
  departure,
  flights,
  h40Boundary,
  meridianWest,
  rerouteFixes,
  timing,
} from '../src/simulation/config.ts'

const start = () => run(initial(), { type: 'start' })
const next = (s) => run(s, { type: 'next' })
const tick = (s, ms) => run(s, { type: 'tick', ms })
const decide = (s, type, kind = s.pending[0]) => run(s, { type, kind, id: owner[kind] })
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
  assert.deepEqual(before.pending, [])
  assert.ok(remainingNm(before.elapsed) > 20)
  const s = tick(before, 1)
  assert.equal(remainingNm(s.elapsed), 20)
  assert.equal(s.dialog, null)
  assert.equal(track(s, 'aal').advisory, 'pvd')
  assert.equal(decide(s, 'yes'), s)
  const closed = decide(decide(s, 'open'), 'close')
  assert.equal(tick(closed, 6000).elapsed, 36000)
  assert.equal(next(closed).elapsed, 60000)
  assert.equal(closed.dialog, null)
  assert.deepEqual(closed.pending, ['pvd'])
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
  assert.deepEqual(s.pending, [])
  assert.deepEqual(tick(s, 14999).pending, [])
  assert.equal(moa().elapsed, 75000)
  assert.deepEqual(moa().pending, ['moa'])
  assert.equal(moa().dialog, null)
})
test('all unresolved advisories coexist and remain actionable after the clock ends', () => {
  const openPvd = decide(pvd(), 'open', 'pvd')
  const later = tick(openPvd, 900000)
  assert.equal(later.mode, 'ended')
  assert.equal(later.elapsed, timing.durationMs)
  assert.deepEqual(later.pending, ['pvd', 'moa', 'handoff'])
  assert.equal(later.dialog, 'pvd')
  assert.equal(decide(later, 'open', 'handoff'), later)
  const declined = decide(later, 'close', 'pvd')
  const amended = accept(declined)
  assert.deepEqual(amended.pending, ['moa', 'handoff'])
  assert.equal(tick(amended, 1000), amended)
  assert.equal(decide(amended, 'open', 'handoff').dialog, 'handoff')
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
test('route acknowledgment finalizes the route and starts movement on the next scan', () => {
  const amended = accept(moa())
  const open = (s) => run(s, { type: 'openRoute' })
  const acknowledge = (s) => run(s, { type: 'acknowledgeRoute' })
  const beforeEntry = moa()
  assert.equal(open(beforeEntry), beforeEntry)
  assert.equal(acknowledge(amended), amended)
  const dialog = open(tick(amended, 1500))
  assert.equal(dialog.dialog, 'route')
  const canceled = decide(dialog, 'close', 'route')
  assert.deepEqual(canceled, tick(amended, 1500))
  assert.deepEqual(
    position(departure, tick(canceled, 1500)),
    position(departure, tick(amended, 3000)),
  )
  const finalized = acknowledge(dialog)
  const route = 'KJAN./.MHZ..SQS..IGB..KCBM'
  assert.equal(finalized.routing.entered, route)
  assert.equal(finalized.routing.issued, route)
  assert.equal(finalized.dialog, null)
  assert.equal(open(finalized), finalized)
  assert.deepEqual(track(finalized, 'n573').position, track(dialog, 'n573').position)
  assert.equal(track(finalized, 'n573').heading, track(dialog, 'n573').heading)
  const firstScan = track(tick(finalized, 1500), 'n573')
  assert.ok(firstScan.position[1] < track(dialog, 'n573').position[1])
  assert.notEqual(firstScan.heading, track(dialog, 'n573').heading)
  assert.deepEqual(run(finalized, { type: 'reset' }), initial())
})

function insideMeridian([x, y]) {
  return meridianWest.reduce((inside, [ax, ay], i) => {
    const [bx, by] = meridianWest[(i + 1) % meridianWest.length]
    return ay > y !== by > y && x < ax + ((bx - ax) * (y - ay)) / (by - ay) ? !inside : inside
  }, false)
}

test('early and late reroutes stay clear of Meridian West and fly via SQS and IGB to KCBM', () => {
  const amended = accept(moa())
  for (let delay = 0; delay <= 102000; delay += 3000) {
    const dialog = run(tick(amended, delay), { type: 'openRoute' })
    const cleared = run(dialog, { type: 'acknowledgeRoute' })
    let previous = position(departure, cleared)
    const reached = []
    let headingAtIgb
    for (let scan = 1; scan <= 500; scan++) {
      const target = track({ ...cleared, elapsed: cleared.elapsed + scan * timing.scanMs }, 'n573')
      const [x, y] = target.position
      assert.ok(Math.hypot(x - previous[0], y - previous[1]) <= 1.75001)
      for (let sample = 0; sample <= 10; sample++) {
        const fraction = sample / 10
        assert.equal(
          insideMeridian([
            previous[0] + fraction * (x - previous[0]),
            previous[1] + fraction * (y - previous[1]),
          ]),
          false,
          `reroute delay ${delay}, scan ${scan}`,
        )
      }
      const fix = Object.keys(rerouteFixes).find(
        (name) => String(rerouteFixes[name]) === String(target.position),
      )
      if (fix === 'IGB') headingAtIgb = target.heading
      if (fix && !reached.includes(fix)) reached.push(fix)
      if (fix === 'KCBM') break
      previous = [x, y]
    }
    assert.deepEqual(reached, ['SQS', 'IGB', 'KCBM'])
    assert.ok(Math.abs(headingAtIgb) < 5)
  }
})

test('H40 posts at the configured time and proximity even while an earlier popup is open', () => {
  const s = decide(moa(), 'open', 'moa')
  const before = tick(s, 57000)
  const event = next(before)
  assert.ok(distanceToH40(track(initial(), 'dal').position) > h40Boundary.triggerUnits)
  assert.deepEqual(before.pending, ['moa'])
  assert.equal(event.elapsed, 135000)
  assert.ok(distanceToH40(track(event, 'dal').position) <= h40Boundary.triggerUnits)
  assert.deepEqual(event.pending, ['moa', 'handoff'])
  assert.equal(event.dialog, 'moa')
})
test('handoff decision validates aircraft and dialog; initiates without changing CID', () => {
  const s = decide(handoff(), 'open')
  assert.equal(run(s, { type: 'yes', kind: 'handoff', id: 'aal' }), s)
  assert.equal(run(s, { type: 'yes', kind: 'moa', id: 'n573' }), s)
  const closed = decide(s, 'close')
  assert.deepEqual(closed.pending, ['handoff'])
  assert.equal(closed.handoffStatus, 'none')
  const done = accept(closed)
  assert.equal(done.handoffStatus, 'initiatedAwaitingAcceptance')
  assert.deepEqual(done.pending, [])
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
    assert.deepEqual(s.pending, kind ? [kind] : [])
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
    if (s.pending.length) {
      observed.push([s.elapsed, s.pending[0], s.dialog])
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
  assert.deepEqual(pending.pending, ['pvd'])
  assert.equal(pending.dialog, null)
  assert.equal(tick(pending, 90000).elapsed, 180000)
  const normal = run(accept(pending), { type: 'toggleSpeed' })
  assert.equal(tick(normal, 1000).elapsed, 31000)
  assert.equal(run(fast, { type: 'reset' }).speed, 1)
})
