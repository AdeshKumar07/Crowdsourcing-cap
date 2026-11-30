import { useCallback, useEffect, useState } from 'react'
import { fetchChallenges, fetchNotifications } from '../../api'
import type { Challenge, NotificationItem, SafeUser } from '../../types'
import {
  DashboardChart,
  DashboardPageHeader,
  DashboardStatCard,
  EmptyState,
  ErrorState,
  LoadingState,
  NotificationPanel,
  RecentActivity,
} from '../dashboard/DashboardWidgets'
import type { DashboardSectionId } from '../dashboard/roleNavigation'

export function CitizenOverview({
  token,
  user,
  onNavigateSection,
  onOpenChallenge,
}: {
  token: string
  user: SafeUser | null
  onNavigateSection: (id: DashboardSectionId) => void
  onOpenChallenge: (id: string) => void
}) {
  const [mine, setMine] = useState<Challenge[]>([])
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [mineRes, notifRes] = await Promise.all([
        fetchChallenges(token, { mine: 'true', page: '1', pageSize: '50', sort: 'newest' }),
        fetchNotifications(token, { page: '1', pageSize: '8' }),
      ])
      setMine(mineRes.data)
      setNotifications(notifRes.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load citizen overview.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  if (loading) return <LoadingState message="Loading your citizen workspace…" />
  if (error) return <ErrorState message={error} onRetry={() => void load()} />

  const pendingCount = mine.filter((c) => ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'NEEDS_INFORMATION'].includes(c.status)).length
  const approvedCount = mine.filter((c) => c.status === 'APPROVED').length
  const rejectedCount = mine.filter((c) => c.status === 'REJECTED').length
  const solvingCount = mine.filter((c) => c.status === 'IN_PROGRESS' || c.status === 'COMPLETED').length

  const statusDistribution = ['SUBMITTED', 'UNDER_REVIEW', 'NEEDS_INFORMATION', 'APPROVED', 'IN_PROGRESS', 'REJECTED']
    .map((s) => ({ label: s, count: mine.filter((c) => c.status === s).length }))
    .filter((d) => d.count > 0)

  return (
    <section className="db-overview">
      <DashboardPageHeader
        eyebrow="CITIZEN WORKSPACE"
        title={`Welcome back${user?.name ? `, ${user.name}` : ''}`}
        subtitle="Submit local societal challenges, respond to reviewer clarification requests, and track solution progress."
        actions={
          <button type="button" className="action-btn approve" onClick={() => onNavigateSection('submit')}>
            + Submit New Challenge
          </button>
        }
      />

      <div className="stats-grid">
        <DashboardStatCard label="TOTAL SUBMITTED" value={mine.length} />
        <DashboardStatCard label="PENDING REVIEW" value={pendingCount} />
        <DashboardStatCard label="APPROVED" value={approvedCount} />
        <DashboardStatCard label="REJECTED" value={rejectedCount} />
        <DashboardStatCard label="BEING SOLVED" value={solvingCount} />
      </div>

      <div className="charts-grid">
        <div className="chart-card">
          <div className="db-card-head">
            <h4>My Challenges</h4>
            <button type="button" className="text-toggle" onClick={() => onNavigateSection('my-challenges')}>
              View all →
            </button>
          </div>
          {mine.length === 0 ? (
            <EmptyState
              title="No challenges submitted yet"
              description="Share a local issue so authorities and student teams can review and solve it."
              action={
                <button type="button" className="action-btn approve" onClick={() => onNavigateSection('submit')}>
                  Submit your first challenge
                </button>
              }
            />
          ) : (
            <ul className="attachment-list">
              {mine.slice(0, 6).map((c) => (
                <li key={c.id}>
                  <button type="button" className="text-toggle" onClick={() => onOpenChallenge(c.id)}>
                    {c.title}
                  </button>
                  <span className="status">{c.status}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <DashboardChart title="My Submissions by Status" items={statusDistribution} />
      </div>

      <div className="charts-grid">
        <RecentActivity
          title="Recent Challenge Activity"
          items={mine.slice(0, 5).map((c) => ({
            id: c.id,
            title: c.title,
            meta: `${c.category.name} · ${new Date(c.createdAt).toLocaleDateString()}`,
            badge: c.status,
          }))}
          emptyText="Your challenge status updates will appear here."
        />
        <NotificationPanel notifications={notifications} onOpenAll={() => onNavigateSection('notifications')} />
      </div>
    </section>
  )
}
