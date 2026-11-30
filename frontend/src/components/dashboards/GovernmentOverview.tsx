import { useCallback, useEffect, useState } from 'react'
import { fetchGovernmentAnalytics, fetchGovernmentChallenges } from '../../api'
import type { Challenge, GovernmentSummary } from '../../types'
import {
  DashboardChart,
  DashboardPageHeader,
  DashboardStatCard,
  ErrorState,
  LoadingState,
  RecentActivity,
} from '../dashboard/DashboardWidgets'
import type { DashboardSectionId } from '../dashboard/roleNavigation'

export function GovernmentOverview({
  token,
  onNavigateSection,
}: {
  token: string
  onNavigateSection: (id: DashboardSectionId) => void
}) {
  const [summary, setSummary] = useState<GovernmentSummary | null>(null)
  const [queue, setQueue] = useState<Challenge[]>([])
  const [priorityDist, setPriorityDist] = useState<{ label: string; count: number }[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [queueRes, govAnalytics] = await Promise.all([
        fetchGovernmentChallenges(token, { page: '1', pageSize: '8' }),
        fetchGovernmentAnalytics(token, '30d'),
      ])
      setSummary(queueRes.summary)
      setQueue(queueRes.data)
      setPriorityDist(govAnalytics.data.priorityDistribution)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load government overview.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  if (loading) return <LoadingState message="Loading government validation queue…" />
  if (error) return <ErrorState message={error} onRetry={() => void load()} />

  return (
    <section className="db-overview">
      <DashboardPageHeader
        eyebrow="GOVERNMENT AUTHORITY WORKSPACE"
        title="Challenge Validation & Triage"
        subtitle="Review incoming societal challenges, inspect AI insights, and authorize validated problems for solution teams."
        actions={
          <button type="button" className="action-btn approve" onClick={() => onNavigateSection('review-queue')}>
            Open Review Queue
          </button>
        }
      />

      {summary && (
        <div className="stats-grid">
          <DashboardStatCard label="TOTAL SUBMITTED" value={summary.totalSubmitted} />
          <DashboardStatCard label="PENDING REVIEW" value={summary.pendingReviews} />
          <DashboardStatCard label="NEEDS INFO" value={summary.needsInformation} />
          <DashboardStatCard label="APPROVED" value={summary.approved} />
          <DashboardStatCard label="REJECTED" value={summary.rejected} />
        </div>
      )}

      <div className="charts-grid">
        <DashboardChart title="Priority Challenge Distribution" items={priorityDist} />
        <RecentActivity
          title="Recent Queue Submissions"
          items={queue.slice(0, 6).map((c) => ({
            id: c.id,
            title: c.title,
            meta: `${c.category.name} · ${c.priority}`,
            badge: c.status,
          }))}
          emptyText="No challenges currently waiting in the queue."
        />
      </div>
    </section>
  )
}
