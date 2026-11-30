import { useCallback, useEffect, useState } from 'react'
import {
  fetchAdminUsers,
  fetchAnalyticsOverview,
  fetchMonitoringOverview,
  type AdminUsersResponse,
  type MonitoringOverview,
} from '../../api'
import {
  DashboardChart,
  DashboardPageHeader,
  DashboardStatCard,
  ErrorState,
  LoadingState,
  RecentActivity,
} from '../dashboard/DashboardWidgets'
import type { DashboardSectionId } from '../dashboard/roleNavigation'

export function AdminOverview({
  token,
  onNavigateSection,
}: {
  token: string
  onNavigateSection: (id: DashboardSectionId) => void
}) {
  const [usersData, setUsersData] = useState<AdminUsersResponse | null>(null)
  const [totalChallenges, setTotalChallenges] = useState(0)
  const [activeProjects, setActiveProjects] = useState(0)
  const [monitoring, setMonitoring] = useState<MonitoringOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [uRes, aRes, mRes] = await Promise.all([
        fetchAdminUsers(token),
        fetchAnalyticsOverview(token, '30d'),
        fetchMonitoringOverview(token),
      ])
      setUsersData(uRes.data)
      setTotalChallenges(aRes.data.kpis.totalChallenges)
      setActiveProjects(aRes.data.kpis.activeProjects)
      setMonitoring(mRes.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load platform admin overview.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  if (loading) return <LoadingState message="Loading platform administration overview…" />
  if (error) return <ErrorState message={error} onRetry={() => void load()} />

  return (
    <section className="db-overview">
      <DashboardPageHeader
        eyebrow="PLATFORM ADMINISTRATION"
        title="Platform Operations & Governance"
        subtitle="Manage user approvals, role assignments, institutional governance, analytics, and system health."
        actions={
          <div className="detail-actions">
            <button type="button" className="action-btn approve" onClick={() => onNavigateSection('admin-users')}>
              Manage Users &amp; Roles
            </button>
            <button type="button" className="action-btn" onClick={() => onNavigateSection('monitoring')}>
              System Monitoring
            </button>
          </div>
        }
      />

      <div className="stats-grid">
        <DashboardStatCard label="TOTAL USERS" value={usersData?.total ?? 0} />
        <DashboardStatCard label="PENDING APPROVALS" value={usersData?.pendingApprovals ?? 0} />
        <DashboardStatCard label="TOTAL CHALLENGES" value={totalChallenges} />
        <DashboardStatCard label="ACTIVE PROJECTS" value={activeProjects} />
        <DashboardStatCard
          label="SYSTEM HEALTH"
          value={monitoring ? monitoring.overallStatus.toUpperCase() : 'UNKNOWN'}
        />
      </div>

      <div className="charts-grid">
        <DashboardChart
          title="User Distribution by Role"
          items={(usersData?.byRole ?? []).map((r) => ({ label: r.role, count: r.count }))}
        />
        <RecentActivity
          title="Recent Sanitized System Events"
          items={(monitoring?.metrics.recentEvents ?? []).slice(0, 6).map((e, idx) => ({
            id: `${e.timestamp}-${idx}`,
            title: e.message,
            meta: `${e.category} · ${new Date(e.timestamp).toLocaleTimeString()}`,
            badge: e.level,
          }))}
          emptyText="No system events recorded."
        />
      </div>
    </section>
  )
}
