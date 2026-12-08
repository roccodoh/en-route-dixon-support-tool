import type { ReactNode } from 'react'
import type { Track } from '../simulation/config'
import type { Notice } from '../simulation/engine'
export const notices = { pvd: '[PVD 67]', moa: '[MOA]', handoff: '[HO H40]' }
export interface Listing {
  flight: Track
  advisory?: Notice
  pvd?: boolean
  entered?: string | null
}

function RouteText({ route, onAmendment }: { route: string; onAmendment: () => void }) {
  return route.split(/(\[[^\]]+\])/).map((part, index) =>
    part.startsWith('[') ? (
      <button
        type="button"
        className="amendment"
        key={index}
        onClick={onAmendment}
        aria-haspopup="dialog"
      >
        {part}
      </button>
    ) : (
      part
    ),
  )
}

function Tabs({ clock, count }: { clock: string; count: number }) {
  const tabs = [
    ['ACL', String(count)],
    ['DEP', '0'],
    ['GPD', ''],
    ['PLANS', ''],
    ['WX REPORT', ''],
    ['SIG', ''],
    ['NOT', ''],
    ['GI', ''],
    ['UA', ''],
  ]
  return (
    <div className="edst-rail" aria-label="EDST display status">
      {tabs.map(([name, value]) => (
        <span className={'tab ' + (name === 'ACL' ? 'current' : '')} key={name}>
          {name}
          <small>{value || '\u00a0'}</small>
        </span>
      ))}
      <span className="tab stacked">
        STATUS<small>ACTIVE</small>
      </span>
      <span className="tab">
        OUTAGE<small>66</small>
      </span>
      <time>{clock}</time>
      <span className="tab">
        NON-<small>ADSB</small>
      </span>
      <span className="tab">
        MSG<small>WAIT</small>
      </span>
    </div>
  )
}

function Toolbar() {
  return (
    <>
      <div className="window-title">
        <b>Aircraft List</b>
        <b>Aircraft ID</b>
        <b>Manual</b>
      </div>
      <div className="acl-tools">
        {[
          'Plan Options...',
          'Hold...',
          'Show',
          'Show All',
          'Sort...',
          'Tools...',
          'Posting Mode',
          'Template...',
          'Clean Up',
        ].map((item, i) => (
          <span className={'tool tool-' + i} key={item}>
            {item}
          </span>
        ))}
      </div>
      <div className="find-row">
        <span className="tool">Add/Find</span>
        <span className="find-field">_</span>
        <span className="facilities">Facilities: D F H T I K</span>
      </div>
    </>
  )
}

export function AircraftList({
  rows,
  clock,
  onOpen,
  onOpenRoute,
  children,
}: {
  rows: Listing[]
  clock: string
  onOpen: (kind: Notice) => void
  onOpenRoute: () => void
  children?: ReactNode
}) {
  return (
    <section className="edst" aria-label="D-side EDST Aircraft List">
      <Tabs clock={clock} count={rows.length} />
      <div className="acl-window">
        <Toolbar />
        <div className="table-scroll">
          <table aria-label="Aircraft List">
            <colgroup>
              {['flags', 'flight-id', 'pa', 'box', 'type', 'alt', 'code', 'heading', 'route'].map(
                (c) => (
                  <col className={'col-' + c} key={c} />
                ),
              )}
            </colgroup>
            <thead>
              <tr>
                <th aria-label="Conflict indicators">
                  <span className="flag-key">
                    <svg aria-hidden="true" viewBox="0 0 12 12">
                      <path d="M1 10V2Q8 2 10 10ZM3 5Q6 5 7 8H3Z" />
                    </svg>
                    <i>R</i>
                    <i>Y</i>
                    <i>A</i>
                  </span>
                </th>
                <th>Flight ID</th>
                <th>PA</th>
                <th aria-label="Equipment indicator"></th>
                <th>Type</th>
                <th>Alt.</th>
                <th>Code</th>
                <th>Hdg/Spd</th>
                <th>Route</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ flight: f, advisory, pvd, entered }) => (
                <tr
                  key={f.id}
                  data-row={f.id}
                  tabIndex={-1}
                  className={f.id === 'aal' ? 'posted' : ''}
                >
                  <td>
                    <span className="flags">
                      <span className="posting">{f.id === 'aal' ? '' : 'N'}</span>
                      {['R', 'Y', 'A'].map((v) => (
                        <i className={v === f.flag ? 'flag-' + v : ''} key={v}>
                          {v === f.flag ? '1' : ''}
                        </i>
                      ))}
                    </span>
                  </td>
                  <td>
                    <span className="cid">{f.cid}</span> {f.call}
                    {advisory && (
                      <>
                        {' '}
                        <button
                          data-alert={advisory}
                          className="notice"
                          onClick={() => onOpen(advisory)}
                        >
                          {notices[advisory]}
                        </button>
                      </>
                    )}
                    {pvd && (
                      <>
                        {' '}
                        <span className="sent">{notices.pvd}</span>
                      </>
                    )}
                  </td>
                  <td></td>
                  <td>
                    <span className="type-box" />
                  </td>
                  <td>{f.type}</td>
                  <td>{f.altitude}</td>
                  <td>{f.code}</td>
                  <td>/</td>
                  <td className="route">
                    <RouteText route={entered ?? f.filedRoute} onAmendment={onOpenRoute} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="edst-readout" aria-hidden="true">
        <span>_</span>
      </div>
      <svg
        className="gpd-fragment"
        viewBox="0 535 900 430"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <use href="#sector-map" />
      </svg>
      {children}
    </section>
  )
}
