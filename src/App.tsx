import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Introduction } from './components/Introduction'
import { RadarScope } from './components/RadarScope'
import { AircraftList } from './components/AircraftList'
import { AdvisoryDialog } from './components/AdvisoryDialog'
import { Divider } from './components/Divider'
import { initial, owner, reducer, traffic } from './simulation/engine'
import { timing } from './simulation/config'

function stamp(ms: number) {
  const sec = Math.floor(ms / 1000)
  return [Math.floor(sec / 60), sec % 60].map((n) => String(n).padStart(2, '0')).join(':')
}
export default function App() {
  const [s, dispatch] = useReducer(reducer, undefined, initial)
  const [entered, setEntered] = useState(false)
  const previousTick = useRef<number | null>(null)
  const [split, setSplit] = useState(46)
  const [full, setFull] = useState(false)
  const [screenError, setScreenError] = useState('')
  const rows = useMemo(() => traffic(s), [s])
  const tick = useCallback(() => {
    if (previousTick.current === null) return
    const now = performance.now()
    dispatch({ type: 'tick', ms: now - previousTick.current })
    previousTick.current = now
  }, [])
  useEffect(() => {
    if (s.mode !== 'running' || s.pending) return
    previousTick.current = performance.now()
    const interval = window.setInterval(tick, 100)
    return () => {
      window.clearInterval(interval)
      previousTick.current = null
    }
  }, [s.mode, s.pending, tick])
  useEffect(() => {
    const change = () => setFull(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', change)
    return () => document.removeEventListener('fullscreenchange', change)
  }, [])
  useEffect(() => {
    const kind = s.dialog
    if (!kind) return
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape' && kind) dispatch({ type: 'close', kind, id: owner[kind] })
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [s.dialog])
  async function toggleScreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
      setScreenError('')
    } catch {
      setScreenError('Full screen unavailable in this window.')
    }
  }
  if (!entered) {
    return <Introduction onStart={() => {
      setEntered(true)
      dispatch({ type: 'start' })
    }} />
  }
  const time = stamp(s.elapsed)
  const clock = '18' + time.replace(':', ' ')
  const kind = s.dialog
  const focusFlight = kind ? rows.find((r) => r.flight.id === owner[kind])?.flight : undefined
  const status = s.pending
    ? 'Review hold'
    : { ready: 'Ready', running: 'Running', paused: 'Paused', ended: 'Complete' }[s.mode]
  const play = s.mode === 'ready' ? 'Start' : s.mode === 'paused' ? 'Resume' : 'Pause'
  return (
    <main>
      <header className="shell-head">
        <div>
          <strong>ZAE</strong>
          <span>Aero Center</span>
          <i />
          Sector 66 <b>Jackson Low</b>
        </div>
        <small>TRAINING SIMULATION | NOT FOR OPERATIONAL USE</small>
      </header>
      <div className="stations" style={{ '--split': split + '%' } as CSSProperties}>
        <RadarScope targets={rows} clock={clock} />
        <Divider value={split} onChange={setSplit} />
        <AircraftList
          rows={rows}
          clock={clock}
          onOpen={(kind) => dispatch({ type: 'open', kind, id: owner[kind] })}
          onOpenRoute={() => dispatch({ type: 'openRoute' })}
        >
          {kind && focusFlight && (
            <AdvisoryDialog
              kind={kind}
              flight={focusFlight}
              confirm={() =>
                dispatch(kind === 'route' ? { type: 'acknowledgeRoute' } : {
                  type: 'yes', kind, id: focusFlight.id,
                })
              }
              close={() => dispatch({ type: 'close', kind, id: focusFlight.id })}
            />
          )}
        </AircraftList>
      </div>
      <footer aria-label="Presentation controls">
        <b>Presentation controls</b>
        <span className={'state ' + (s.pending ? 'hold' : '')} role="status">
          {status}
        </span>
        <time className="timer">
          {time} / {stamp(timing.durationMs)}
        </time>
        <button
          autoFocus
          className="primary"
          disabled={s.mode === 'ended' || !!s.pending}
          onClick={() => {
            tick()
            dispatch({
              type: s.mode === 'ready' ? 'start' : s.mode === 'paused' ? 'resume' : 'pause',
            })
          }}
        >
          {play}
        </button>
        <button
          aria-pressed={s.speed === 2}
          disabled={s.mode === 'ended'}
          onClick={() => {
            // Account for the partial clock interval at its original speed.
            tick()
            dispatch({ type: 'toggleSpeed' })
          }}
        >
          2× speed
        </button>
        <button
          disabled={s.mode === 'ready' || s.mode === 'ended' || !!s.pending}
          onClick={() => dispatch({ type: 'next' })}
        >
          Next event
        </button>
        <button disabled={s.mode === 'ready'} onClick={() => dispatch({ type: 'reset' })}>
          Reset
        </button>
        <span className="screen-error" role="status">
          {screenError}
        </span>
        <button className="full" onClick={toggleScreen}>
          {full ? 'Exit full screen' : 'Full screen'}
        </button>
      </footer>
    </main>
  )
}
