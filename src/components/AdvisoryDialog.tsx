import { useLayoutEffect, useRef } from 'react'
import { reroute } from '../simulation/config'
import type { Track } from '../simulation/config'
import type { DialogKind } from '../simulation/engine'
const titles = {
  pvd: 'Point Out',
  moa: 'Route Amendment',
  handoff: 'Initiate Handoff',
  route: 'Send/Acknowledge Route',
}
export function AdvisoryDialog({
  kind,
  flight,
  confirm,
  close,
}: {
  kind: DialogKind
  flight: Track
  confirm: () => void
  close: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const isRoute = kind === 'route'
  useLayoutEffect(() => {
    const panel = ref.current!,
      area = panel.parentElement!
    const row = area.querySelector<HTMLElement>(`[data-row="${flight.id}"]`)!
    const anchor = isRoute ? row.querySelector<HTMLButtonElement>('.amendment')! : row.children[1]
    const place = () => {
      const a = area.getBoundingClientRect(),
        r = row.getBoundingClientRect(),
        d = panel.getBoundingClientRect()
      const left = anchor.getBoundingClientRect().left - a.left + (isRoute ? 0 : 8)
      const below = r.bottom - a.top + 4
      const top = below + d.height < a.height ? below : r.top - a.top - d.height - 4
      panel.style.left = Math.max(2, Math.min(left, a.width - d.width - 2)) + 'px'
      panel.style.top = Math.max(2, Math.min(top, a.height - d.height - 2)) + 'px'
    }
    place()
    panel.focus({ preventScroll: true })
    const observer = new ResizeObserver(place)
    for (const el of [panel, area, row, anchor]) observer.observe(el)
    if (isRoute) area.addEventListener('scroll', place, true)
    return () => {
      observer.disconnect()
      if (isRoute) area.removeEventListener('scroll', place, true)
      queueMicrotask(() => {
        if (!row.isConnected || document.activeElement !== document.body) return
        const target =
          row.querySelector<HTMLButtonElement>(isRoute ? '.amendment' : '.notice') ?? row
        target.focus({ preventScroll: true })
      })
    }
  }, [flight.id, isRoute])
  return (
    <div
      role="dialog"
      aria-labelledby="dialog-title"
      aria-describedby="dialog-body"
      ref={ref}
      tabIndex={-1}
      className={isRoute ? 'dialog route-dialog' : 'dialog'}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          close()
        }
      }}
    >
      <div className="dialog-title">
        {!isRoute && (
          <>
            <span id="dialog-title">{titles[kind]}</span>
            <button aria-label="Close dialog" onClick={close}>
              ×
            </button>
          </>
        )}
      </div>
      <div id="dialog-body">
        <div className="dialog-id">
          {flight.cid} {flight.call}
        </div>
        {isRoute ? (
          <p id="dialog-title">{titles.route}</p>
        ) : kind === 'pvd' ? (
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
        <button onClick={confirm}>{isRoute ? 'OK' : 'YES'}</button>
        <button onClick={close}>{isRoute ? 'Cancel' : 'NO'}</button>
      </div>
    </div>
  )
}
