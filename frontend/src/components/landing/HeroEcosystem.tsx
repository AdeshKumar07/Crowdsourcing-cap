import { BuildingIcon, ShieldCheckIcon, SparklesIcon, UsersIcon } from './LandingIcons'

export function HeroEcosystem() {
  return (
    <div className="lp-hero-visual" aria-label="Connected civic innovation ecosystem illustration">
      <div className="lp-orbit lp-orbit-outer" aria-hidden="true" />
      <div className="lp-orbit lp-orbit-inner" aria-hidden="true" />
      <div className="lp-sun-glow" aria-hidden="true" />

      <div className="lp-eco-panel">
        <div className="lp-eco-head">
          <span className="lp-eco-eyebrow">COLLECTIVE INTELLIGENCE HUB</span>
          <span className="lp-eco-pill">RBAC · AI-Assisted</span>
        </div>

        <div className="lp-eco-core">
          <span className="lp-eco-core-icon">
            <SparklesIcon />
          </span>
          <div>
            <strong>AI Triage &amp; Institutional Matching</strong>
            <small>Categorization · Priority Scoring · Duplicate Guard</small>
          </div>
        </div>

        <div className="lp-eco-nodes">
          <div className="lp-eco-node">
            <span className="lp-eco-node-icon">
              <UsersIcon />
            </span>
            <div>
              <strong>Citizens</strong>
              <small>Local challenge intake</small>
            </div>
          </div>
          <div className="lp-eco-node">
            <span className="lp-eco-node-icon">
              <ShieldCheckIcon />
            </span>
            <div>
              <strong>Government</strong>
              <small>Validated review queue</small>
            </div>
          </div>
          <div className="lp-eco-node">
            <span className="lp-eco-node-icon">
              <BuildingIcon />
            </span>
            <div>
              <strong>Universities &amp; Mentors</strong>
              <small>Verified research teams</small>
            </div>
          </div>
          <div className="lp-eco-node">
            <span className="lp-eco-node-icon">
              <SparklesIcon />
            </span>
            <div>
              <strong>Industry Partners</strong>
              <small>Mentorship &amp; rollout</small>
            </div>
          </div>
        </div>

        <div className="lp-eco-signal-card">
          <span>LOCAL SIGNAL → SOLUTION</span>
          <strong>Submitted → AI Analyzed → Validated → Team Active</strong>
        </div>
      </div>
    </div>
  )
}
