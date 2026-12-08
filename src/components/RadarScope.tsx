import { Airspace } from './Airspace'
import type { Track, Point } from '../simulation/config'
export interface Target {
  flight: Track
  position: Point
  heading: number
  pvd?: boolean
  handoff?: boolean
}

function DataBlock({ flight: f, position: [x, y], heading, pvd, handoff }: Target) {
  let [dx, dy] = f.label
  if (f.id === 'n573') {
    // Keep the revised track's block on-scope near IGB and clear of N84KT near SQS.
    if (x > 805) dx = -73
    else if (y < 400 && x < 530) dx = 32
  }
  const line = 17
  const endX = dx > 0 ? dx - 11 : dx + 52
  const endY = dy > 0 ? dy - 14 : dy + 2 * line
  return (
    <g
      className="target"
      data-track={f.id}
      transform={`translate(${x} ${y})`}
      aria-label={f.call + ' radar target'}
    >
      <g transform={`translate(${dx} ${dy})`} className="block-underlay">
        <rect x="-2" y="-14" width={handoff ? 83 : 71} height="51" />
        <rect x="-2" y="37" width="44" height="17" />
      </g>
      <g transform={`rotate(${heading})`} className="target-symbol">
        <path d="M-2 -3L3 0 -2 3 -4 0Z M3 0H11" />
        <path className="history" d="M-6 -3L-8 3M-10 -2.6L-12 2.6M-14 -2L-16 2" />
      </g>
      <path className="leader" d={`M0 0L${endX} ${endY}`} />
      <g transform={`translate(${dx} ${dy})`}>
        <path className="bracket" d="M28 -14H-2V35" />
        {pvd && (
          <text className="p-marker" textAnchor="middle" x="29.4" y="-18">
            P
          </text>
        )}
        <g className="block-lines">
          <text className="block-call">{f.call}</text>
          <text y={line}>{f.altitude}</text>
          <text className="cid-line" y={2 * line}>
            {f.cid}
            {handoff ? '0-H40' : ''}
          </text>
          <text className="destination" y={3 * line}>
            {f.destination}
          </text>
        </g>
        {handoff && (
          <text className="r-marker" x="-6" textAnchor="end" y={2 * line}>
            R
          </text>
        )}
      </g>
    </g>
  )
}

export function RadarScope({ targets, clock }: { targets: Target[]; clock: string }) {
  return (
    <section className="scope" aria-label="R-side radar scope">
      <div className="scope-rail" aria-hidden="true">
        <span>
          Filter<small>OFF</small>
        </span>
        <span>
          Vector<small>3 MIN</small>
        </span>
        <time>{clock}</time>
      </div>
      <svg className="radar" viewBox="0 0 900 940" aria-label="Jackson Low radar map and aircraft">
        <Airspace />
        {targets.map((v) => (
          <DataBlock key={v.flight.id} {...v} />
        ))}
      </svg>
      <div className="scope-panels" aria-hidden="true">
        <div>
          <b>CRR</b>
          <b>ALTIM SET</b>
          <span>KGWO 1755 992　KJAN 1755 992</span>
          <span>KVKS 1755 992</span>
          <span>KMLU 1755 992</span>
        </div>
        <div className="scope-readout">
          <b>R66</b>
          <span>_</span>
        </div>
      </div>
    </section>
  )
}
