import { useCallback, useEffect, useState } from 'react'
import {
  fetchAnalyticsOverview,
  fetchChallengeAnalytics,
  fetchGovernmentAnalytics,
  fetchImpactAnalytics,
  fetchIndustryAnalytics,
  fetchProjectAnalytics,
  fetchUniversityAnalytics,
} from '../api'
import type { SafeUser } from '../types'
import { BarChart, DonutChart, LineChart } from './AnalyticsCharts'

type Props = {
  token: string
  currentUser: SafeUser | null
}

type Range = '7d' | '30d' | '90d' | 'all'

export function AnalyticsDashboard({ token, currentUser }: Props) {
  const [range, setRange] = useState<Range>('all')
  const [overview, setOverview] = useState<{ scope: string; kpis: Record<string, number> } | null>(null)
  const [challenges, setChallenges] = useState<Awaited<ReturnType<typeof fetchChallengeAnalytics>>['data'] | null>(null)
  const [government, setGovernment] = useState<Awaited<ReturnType<typeof fetchGovernmentAnalytics>>['data'] | null>(null)
  const [universities, setUniversities] = useState<Awaited<ReturnType<typeof fetchUniversityAnalytics>>['data'] | null>(null)
  const [projects, setProjects] = useState<Awaited<ReturnType<typeof fetchProjectAnalytics>>['data'] | null>(null)
  const [industry, setIndustry] = useState<Awaited<ReturnType<typeof fetchIndustryAnalytics>>['data'] | null>(null)
  const [impact, setImpact] = useState<Awaited<ReturnType<typeof fetchImpactAnalytics>>['data'] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const roles = currentUser?.roles ?? []
  const canGov = roles.some((r) => r === 'PLATFORM_ADMIN' || r === 'GOVERNMENT_REVIEWER')
  const canUni = roles.some((r) => r === 'PLATFORM_ADMIN' || r === 'GOVERNMENT_REVIEWER' || r === 'UNIVERSITY_ADMIN')
  const canInd = roles.some((r) => r === 'PLATFORM_ADMIN' || r === 'GOVERNMENT_REVIEWER' || r === 'UNIVERSITY_ADMIN' || r === 'INDUSTRY_PARTNER')

  const load = useCallback(async () => {
    setBusy(true)
    setError('')
    try {
      const [ov, ch, pr, im, gv, un, ind] = await Promise.all([
        fetchAnalyticsOverview(token, range),
        fetchChallengeAnalytics(token, range),
        fetchProjectAnalytics(token, range),
        fetchImpactAnalytics(token, range),
        canGov ? fetchGovernmentAnalytics(token, range).catch(() => null) : Promise.resolve(null),
        canUni ? fetchUniversityAnalytics(token).catch(() => null) : Promise.resolve(null),
        canInd ? fetchIndustryAnalytics(token, range).catch(() => null) : Promise.resolve(null),
      ])
      setOverview(ov.data)
      setChallenges(ch.data)
      setProjects(pr.data)
      setImpact(im.data)
      setGovernment(gv ? gv.data : null)
      setUniversities(un ? un.data : null)
      setIndustry(ind ? ind.data : null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load analytics.')
    } finally {
      setBusy(false)
    }
  }, [token, range, canGov, canUni, canInd])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <section className="gov-section">
      <div className="section-heading">
        <div>
          <p className="eyebrow">REAL-TIME PLATFORM INSIGHTS · {overview?.scope ?? 'LOADING'}</p>
          <h2>Analytics &amp; dashboards</h2>
        </div>
        <div className="detail-actions" style={{ margin: 0 }}>
          {(['7d', '30d', '90d', 'all'] as Range[]).map((r) => (
            <button
              key={r}
              type="button"
              className={`action-btn ${range === r ? 'approve' : ''}`}
              onClick={() => setRange(r)}
            >
              {r === 'all' ? 'All time' : `Last ${r}`}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="notice error">{error}</div>}
      {busy && <div className="loading">Aggregating live database metrics…</div>}

      {overview && (
        <div className="stats-grid">
          <div className="stat-card"><span>TOTAL CHALLENGES</span><strong>{overview.kpis.totalChallenges}</strong></div>
          <div className="stat-card"><span>PENDING REVIEWS</span><strong>{overview.kpis.pendingReviews}</strong></div>
          <div className="stat-card"><span>APPROVED CHALLENGES</span><strong>{overview.kpis.approvedChallenges}</strong></div>
          <div className="stat-card"><span>ACTIVE UNIVERSITIES</span><strong>{overview.kpis.activeUniversities}</strong></div>
          <div className="stat-card"><span>ACTIVE PROJECTS</span><strong>{overview.kpis.activeProjects}</strong></div>
          <div className="stat-card"><span>COMPLETED PROJECTS</span><strong>{overview.kpis.completedProjects}</strong></div>
          <div className="stat-card"><span>STUDENTS</span><strong>{overview.kpis.registeredStudents}</strong></div>
          <div className="stat-card"><span>MENTORS</span><strong>{overview.kpis.registeredMentors}</strong></div>
          <div className="stat-card"><span>INDUSTRY PARTNERS</span><strong>{overview.kpis.industryPartners}</strong></div>
          <div className="stat-card"><span>REJECTED CHALLENGES</span><strong>{overview.kpis.rejectedChallenges}</strong></div>
        </div>
      )}

      {challenges && (
        <div className="charts-grid">
          <DonutChart title="Challenges by Status" data={challenges.byStatus} />
          <BarChart title="Challenges by Category" data={challenges.byCategory} />
          <DonutChart title="Priority Distribution" data={challenges.byPriority} />
          <LineChart title="Challenges Over Time" data={challenges.overTime} />
        </div>
      )}

      {government && (
        <div style={{ marginTop: 28 }}>
          <h3>Government Review Workload</h3>
          <p className="muted">
            Pending workload: <strong>{government.pendingWorkload}</strong> · Average review turnaround:{' '}
            <strong>{government.averageReviewHours !== null ? `${government.averageReviewHours} hrs` : 'Insufficient completed reviews'}</strong>
          </p>
          <div className="charts-grid">
            <DonutChart title="Review Decisions" data={government.byDecision} />
            <BarChart
              title="Reviewer Activity"
              data={government.reviewerActivity.map((r) => ({ label: r.reviewerName, count: r.count }))}
            />
          </div>
        </div>
      )}

      {universities && (
        <div style={{ marginTop: 28 }}>
          <h3>University Participation ({universities.activeUniversities}/{universities.totalUniversities} active)</h3>
          <div className="charts-grid">
            <BarChart
              title="Memberships by University"
              data={universities.participation.map((u) => ({ label: u.name, count: u.memberships }))}
            />
            <BarChart title="Top University Expertise" data={universities.topExpertise} />
          </div>
        </div>
      )}

      {projects && (
        <div style={{ marginTop: 28 }}>
          <h3>Project Execution &amp; Milestones</h3>
          <p className="muted">
            Milestone completion: <strong>{projects.milestones.completed}/{projects.milestones.total} ({projects.milestones.completionPercent}%)</strong> · Overdue:{' '}
            <strong>{projects.milestones.overdue}</strong>
          </p>
          <div className="charts-grid">
            <DonutChart title="Projects by Lifecycle Status" data={projects.byStatus} />
            <BarChart title="Deliverables by Status" data={projects.deliverablesByStatus} />
          </div>
        </div>
      )}

      {industry && (
        <div style={{ marginTop: 28 }}>
          <h3>Industry Collaboration ({industry.verifiedPartners}/{industry.totalPartners} verified partners)</h3>
          {industry.fundingByCurrency.length > 0 && (
            <p className="muted">
              Recorded support commitments:{' '}
              {industry.fundingByCurrency.map((f) => `${f.totalAmount} ${f.currency}`).join(' · ')}
            </p>
          )}
          <div className="charts-grid">
            <DonutChart title="Collaborations by Status" data={industry.collaborationsByStatus} />
            <BarChart title="Support Offers by Type" data={industry.supportsByType} />
          </div>
        </div>
      )}

      {impact && (
        <div className="review-panel" style={{ marginTop: 28 }}>
          <h3>Societal Impact Summary</h3>
          <p className="detail-location">
            Implemented solutions: <strong>{impact.implementedSolutions}</strong> · Completed projects:{' '}
            <strong>{impact.completedProjects}</strong> · Approved challenges: <strong>{impact.approvedChallenges}</strong> · Accepted collaborations:{' '}
            <strong>{impact.acceptedCollaborations}</strong>
          </p>
          <p className="tiny muted">{impact.limitationNote}</p>
        </div>
      )}
    </section>
  )
}
