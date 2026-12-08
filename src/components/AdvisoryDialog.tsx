import { useLayoutEffect, useRef } from 'react'
import { reroute } from '../simulation/config'
import type { Track } from '../simulation/config'
import type { Notice } from '../simulation/engine'
const titles = { pvd: 'Point Out', moa: 'Route Amendment', handoff: 'Initiate Handoff' }
export function AdvisoryDialog({
  kind,
  flight,
  yes,
  close,
}: {
  kind: Notice
  flight: Track
  yes: () => void
  close: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const panel = ref.current!,
      area = panel.parentElement!
    const row = area.querySelector<HTMLElement>(`[data-row="${flight.id}"]`)!
    const place = () => {
      const a = area.getBoundingClientRect(),
        r = row.getBoundingClientRect(),
        d = panel.getBoundingClientRect()
      const left = row.children[1].getBoundingClientRect().left - a.left + 8
      const below = r.bottom - a.top + 4
      const top = below + d.height < a.height ? below : r.top - a.top - d.height - 4
      panel.style.left = Math.max(2, Math.min(left, a.width - d.width - 2)) + 'px'
      panel.style.top = Math.max(2, Math.min(top, a.height - d.height - 2)) + 'px'
    }
    place()
    panel.focus({ preventScroll: true })
    const observer = new ResizeObserver(place)
    for (const el of [panel, area, row]) observer.observe(el)
    return () => {
      observer.disconnect()
      queueMicrotask(() => {
        if (!row.isConnected || document.activeElement !== document.body) return
        const target = row.querySelector<HTMLButtonElement>('.notice') ?? row
        target.focus({ preventScroll: true })
      })
    }
  }, [flight.id])
  return (
    <div
      role="dialog"
      aria-labelledby="dialog-title"
      aria-describedby="dialog-body"
      ref={ref}
      tabIndex={-1}
      className="dialog"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          close()
        }
      }}
    >
      <div className="dialog-title">
        <span id="dialog-title">{titles[kind]}</span>
        <button aria-label="Close dialog" onClick={close}>
          ×
        </button>
      </div>
      <div id="dialog-body">
        <div className="dialog-id">
          {flight.cid} {flight.call}
        </div>
        {kind === 'pvd' ? (
          <>
            <p>Projected to clip Sector 67 airspace.</p>
            <p>Send PVD to 67?</p>
          </>
        ) : kind === 'handoff' ? (
          <p>Initiate handoff to H40?</p>
        ) : (
          <>
            <p>
              N573MD is routed through <span className="airspace-name">MERIDIAN 1 WEST</span>,
              ACTIVE MOA.
            </p>
            <p>
              Advised reroute:
              <br />
              {reroute.proposed}
            </p>
            <p>Would you like to proceed?</p>
          </>
        )}
      </div>
      <div className="responses">
        <button onClick={yes}>YES</button>
        <button onClick={close}>NO</button>
      </div>
    </div>
  )
}
