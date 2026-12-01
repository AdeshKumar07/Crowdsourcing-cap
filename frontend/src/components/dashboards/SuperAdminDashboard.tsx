import { useCallback, useEffect, useState } from 'react'
import {
  fetchAdminUsers,
  fetchAnalyticsOverview,
  fetchMonitoringOverview,
  type AdminUsersResponse,
  type MonitoringOverview,
} from '../../api'
import type { SafeUser } from '../../types'
import {
  DashboardChart,
  DashboardPageHeader,
  DashboardStatCard,
  ErrorState,
  LoadingState,
  RecentActivity,
} from '../dashboard/DashboardWidgets'
import type { DashboardSectionId } from '../dashboard/roleNavigation'

interface ControlModule {
  id: DashboardSectionId
  badge: string
  title: string
  description: string
  actionLabel: string
}

const CONTROL_MODULES: ControlModule[] = [
  {
    id: 'admin-users',
    badge: 'RBAC & ACCOUNTS',
    title: 'Users, Roles & Approvals',
    description: 'Approve pending reviewers, suspend or reactivate accounts, and assign any of the 7 platform roles.',
    actionLabel: 'Manage Users',
  },
  {
    id: 'admin-categories',
    badge: 'TAXONOMY',
    title: 'Challenge Categories',
    description: 'Create new challenge categories and activate or disable categories used across submissions.',
    actionLabel: 'Manage Categories',
  },
  {
    id: 'explore',
    badge: 'CHALLENGE DIRECTORY',
    title: 'All Societal Challenges',
    description: 'Browse, search, filter, and inspect every challenge submitted across citizens and regions.',
    actionLabel: 'Open Challenges',
  },
  {
    id: 'review-queue',
    badge: 'TRIAGE & PRIORITY',
    title: 'Government Review Queue',
    description: 'Validate incoming challenges, assign priority levels, and run AI classification & duplicate checks.',
    actionLabel: 'Open Review Queue',
  },
  {
    id: 'university-profile',
    badge: 'INSTITUTIONS',
    title: 'Universities & Members',
    description: 'Verify participating universities and oversee academic admins, faculty mentors, and students.',
    actionLabel: 'Manage Institutions',
  },
  {
    id: 'teams',
    badge: 'COLLABORATION',
    title: 'Student Teams & Proposals',
    description: 'Inspect cross-disciplinary student teams, membership approvals, and solution proposals.',
    actionLabel: 'Manage Teams',
  },
  {
    id: 'projects',
    badge: 'DELIVERY',
    title: 'Projects & Milestones',
    description: 'Oversee active challenge projects, milestone progress, and deliverable reviews.',
    actionLabel: 'Manage Projects',
  },
  {
    id: 'industry',
    badge: 'PARTNERSHIPS',
    title: 'Industry Partners & Offers',
    description: 'Govern industry partner profiles, mentorship offers, and sponsorship commitments.',
    actionLabel: 'Manage Industry',
  },
  {
    id: 'analytics',
    badge: 'INSIGHTS',
    title: 'Cross-Platform Analytics',
    description: 'Explore challenge, government, university, project, industry, and societal impact metrics.',
    actionLabel: 'View Analytics',
  },
  {
    id: 'monitoring',
    badge: 'OBSERVABILITY',
    title: 'System Monitoring & Health',
    description: 'Monitor database, AI service, HTTP latency, error alerts, and sanitized system logs.',
    actionLabel: 'Open Monitoring',
  },
]

export function SuperAdminDashboard({
  token,
  currentUser,
  onNavigateSection,
}: {
  token: string
  currentUser: SafeUser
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
      setError(err instanceof Error ? err.message : 'Unable to load Super Admin Command Center.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  if (loading) return <LoadingState message="Loading Super Admin Command Center…" />
  if (error) return <ErrorState message={error} onRetry={() => void load()} />

  return (
    <section className="db-overview">
      <DashboardPageHeader
        eyebrow="SUPER ADMIN COMMAND CENTER"
        title={`Welcome, ${currentUser.name ?? 'Super Admin'}`}
        subtitle={`Signed in as ${currentUser.email} · Full control over users, challenges, institutions, teams, projects, industry partners, analytics, and system health.`}
        actions={
          <div className="detail-actions">
            <button type="button" className="action-btn approve" onClick={() => onNavigateSection('admin-users')}>
              Users &amp; Roles
            </button>
            <button type="button" className="action-btn" onClick={() => onNavigateSection('analytics')}>
              Platform Analytics
            </button>
            <button type="button" className="action-btn" onClick={() => onNavigateSection('monitoring')}>
              System Health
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

      <div className="chart-card" style={{ marginBottom: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
          <div>
            <p className="eyebrow" style={{ margin: 0 }}>FULL PLATFORM GOVERNANCE</p>
            <h3 style={{ margin: '0.2rem 0 0' }}>Manage Every Platform Module</h3>
          </div>
          <span className="status status-approved">SUPER ADMIN</span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: '0.85rem',
          }}
        >
          {CONTROL_MODULES.map((mod) => (
            <div
              key={mod.id}
              style={{
                border: '1px solid rgba(148, 163, 184, 0.25)',
                borderRadius: '12px',
                padding: '0.95rem',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '0.65rem',
                background: 'rgba(255, 255, 255, 0.72)',
              }}
            >
              <div>
                <span className="eyebrow" style={{ fontSize: '0.68rem' }}>
                  {mod.badge}
                </span>
                <h4 style={{ margin: '0.25rem 0 0.35rem', fontSize: '1rem' }}>{mod.title}</h4>
                <p className="muted" style={{ margin: 0, fontSize: '0.85rem', lineHeight: 1.45 }}>
                  {mod.description}
                </p>
              </div>
              <div>
                <button
                  type="button"
                  className="action-btn"
                  onClick={() => onNavigateSection(mod.id)}
                >
                  {mod.actionLabel} →
                </button>
              </div>
            </div>
          ))}
        </div>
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
