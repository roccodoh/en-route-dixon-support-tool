import { Airspace } from './Airspace'
import './introduction.css'

function SectorChart() {
  return (
    <figure className="intro-chart">
      <svg
        className="intro-map"
        viewBox="70 155 830 660"
        role="img"
        aria-label="Sector 66 schematic showing airways, neighboring sectors and military airspace"
      >
        <Airspace />
      </svg>
      <figcaption>Airspace schematic <span>Sector 66 · Jackson Low</span></figcaption>
    </figure>
  )
}

export function Introduction({ onStart }: { onStart: () => void }) {
  return (
    <main className="intro">
      <header className="intro-masthead">
        <div className="intro-brand">
          <svg viewBox="0 0 34 34" aria-hidden="true">
            <rect width="34" height="34" rx="5" fill="#32195b" />
            <path d="m6 25 8-14 5 13 9-16" fill="none" stroke="#e6a8ff" strokeWidth="2.3" />
            <circle cx="14" cy="11" r="2.4" fill="#e6a8ff" />
          </svg>
          En Route Dixon Support Tool
        </div>
        <small>RESEARCH PROTOTYPE | NOT FOR OPERATIONAL USE</small>
      </header>
      <section className="intro-layout" aria-labelledby="intro-title">
        <div className="intro-copy">
          <p className="intro-subject">AI decision-support demo</p>
          <h1 id="intro-title">Enhancing En Route Air Traffic Control Through <em>Artificial Intelligence</em></h1>
          <p className="intro-summary">Explore how AI could help a radar associate spot the next coordination task. In three scripted encounters, review a point-out, a proposed reroute, and a handoff directly in the Aircraft List. You decide which actions to take.</p>
          <div className="intro-actions">
            <button onClick={onStart}>Start demo <span aria-hidden="true">→</span></button>
            <span>3 minutes at 1×</span>
          </div>
        </div>
        <SectorChart />
      </section>
    </main>
  )
}
