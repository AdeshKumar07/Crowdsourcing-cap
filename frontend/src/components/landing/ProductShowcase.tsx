import { useState } from 'react'

type TabKey = 'discovery' | 'ai' | 'lifecycle'

const TABS: { key: TabKey; label: string; eyebrow: string; title: string; summary: string; points: string[] }[] = [
  {
    key: 'discovery',
    label: 'Challenge Discovery',
    eyebrow: 'ROLE-AWARE WORKSPACE',
    title: 'Filter validated challenges by category, urgency, and location',
    summary:
      'Authenticated users explore approved societal challenges while draft, internal, and pending submissions remain strictly scoped by role.',
    points: [
      'Search across titles, descriptions, and community tags',
      'Filter by domain category, priority level, and city/region',
      'Inspect full timestamped status history on every record',
    ],
  },
  {
    key: 'ai',
    label: 'AI Analysis',
    eyebrow: 'FASTAPI + GEMINI',
    title: 'Automated categorization, priority scoring, and duplicate checks',
    summary:
      'An internal token-authenticated AI service assists reviewers with structured insights while keeping final approval decisions human-owned.',
    points: [
      'Suggested category with confidence score and reasoning',
      'Urgency & impact priority recommendation',
      'Duplicate detection and university capability matching',
    ],
  },
  {
    key: 'lifecycle',
    label: 'Project Lifecycle',
    eyebrow: 'PROPOSAL TO IMPLEMENTATION',
    title: 'Move approved proposals through milestones to real-world delivery',
    summary:
      'University-verified student and mentor teams partner with industry to deliver tracked prototypes and implementations.',
    points: [
      'Proposal review and project workspace initialization',
      'Milestone tracking, deliverables, and mentor feedback',
      'Industry partnership offers and impact analytics',
    ],
  },
]

export function ProductShowcase({
  isAuthenticated,
  onNavigate,
}: {
  isAuthenticated: boolean
  onNavigate: (path: string) => void
}) {
  const [activeTab, setActiveTab] = useState<TabKey>('discovery')
  const current = TABS.find((t) => t.key === activeTab) ?? TABS[0]!

  return (
    <div className="lp-showcase-shell" id="explore">
      <div className="lp-showcase-tabs" role="tablist" aria-label="Platform workflow preview">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.key}
            className={`lp-tab-btn ${activeTab === tab.key ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="lp-showcase-grid" role="tabpanel">
        <div className="lp-showcase-copy">
          <p className="eyebrow">{current.eyebrow}</p>
          <h3>{current.title}</h3>
          <p className="muted">{current.summary}</p>
          <ul className="lp-check-list">
            {current.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
          <button
            type="button"
            className="primary lp-inline-primary"
            onClick={() => onNavigate(isAuthenticated ? '/dashboard' : '/login')}
          >
            {isAuthenticated ? 'Open Live Workspace' : 'Sign In to Explore Challenges'} <span>→</span>
          </button>
        </div>

        <div className="lp-preview-window" aria-label="Illustrative workspace preview">
          <div className="lp-preview-bar">
            <span>Illustrative Workspace View</span>
            <span className="category-pill">
              <i /> No Fake Live Data
            </span>
          </div>

          {activeTab === 'discovery' && (
            <div className="lp-preview-body">
              <div className="lp-mock-filters">
                <span>Search challenges…</span>
                <span>Category</span>
                <span>Priority</span>
              </div>
              <div className="lp-mock-row">
                <div>
                  <strong>Public Challenge Feed</strong>
                  <small>Approved · In Progress · Completed</small>
                </div>
                <span className="status status-approved">RBAC SCOPED</span>
              </div>
              <div className="lp-mock-row">
                <div>
                  <strong>Status History &amp; Audit Trail</strong>
                  <small>Every transition attributed and timestamped</small>
                </div>
                <span className="status">VERIFIED</span>
              </div>
            </div>
          )}

          {activeTab === 'ai' && (
            <div className="lp-preview-body">
              <div className="lp-mock-row">
                <div>
                  <strong>Category Classification</strong>
                  <small>Confidence score + structured reasoning</small>
                </div>
                <span className="status status-approved">GEMINI SDK</span>
              </div>
              <div className="lp-mock-row">
                <div>
                  <strong>Priority &amp; Duplicate Guard</strong>
                  <small>Reviewer accept/reject human-in-the-loop</small>
                </div>
                <span className="status">TOKEN AUTH</span>
              </div>
              <div className="lp-mock-row">
                <div>
                  <strong>University Capability Matching</strong>
                  <small>Recommends aligned academic departments</small>
                </div>
                <span className="status status-approved">AUTOMATED</span>
              </div>
            </div>
          )}

          {activeTab === 'lifecycle' && (
            <div className="lp-preview-body">
              <div className="lp-mock-row">
                <div>
                  <strong>Proposal → Active Project</strong>
                  <small>Approval initializes delivery workspace</small>
                </div>
                <span className="status status-approved">STAGE GATE</span>
              </div>
              <div className="lp-mock-row">
                <div>
                  <strong>Milestones &amp; Deliverables</strong>
                  <small>Tracked with faculty mentor &amp; industry input</small>
                </div>
                <span className="status">TRACKED</span>
              </div>
              <div className="lp-mock-row">
                <div>
                  <strong>Implementation &amp; Impact</strong>
                  <small>Surfaced in role-based analytics dashboards</small>
                </div>
                <span className="status status-approved">END-TO-END</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
