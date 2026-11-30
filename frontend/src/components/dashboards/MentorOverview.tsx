import { useCallback, useEffect, useState } from 'react'
import { fetchMyMentorProfile, fetchNotifications, fetchProjects, fetchTeams } from '../../api'
import type { MentorProfileData, NotificationItem, ProjectListItem, ProjectTeamItem } from '../../types'
import {
  DashboardPageHeader,
  DashboardStatCard,
  ErrorState,
  LoadingState,
  NotificationPanel,
  RecentActivity,
} from '../dashboard/DashboardWidgets'
import type { DashboardSectionId } from '../dashboard/roleNavigation'

export function MentorOverview({
  token,
  onNavigateSection,
}: {
  token: string
  onNavigateSection: (id: DashboardSectionId) => void
}) {
  const [profile, setProfile] = useState<MentorProfileData | null>(null)
  const [teams, setTeams] = useState<ProjectTeamItem[]>([])
  const [projects, setProjects] = useState<ProjectListItem[]>([])
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [mRes, tRes, pRes, nRes] = await Promise.all([
        fetchMyMentorProfile(token).catch(() => ({ data: null })),
        fetchTeams(token, {}),
        fetchProjects(token, {}),
        fetchNotifications(token, { page: '1', pageSize: '6' }),
      ])
      setProfile(mRes.data)
      setTeams(tRes.data)
      setProjects(pRes.data)
      setNotifications(nRes.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load mentor workspace.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  if (loading) return <LoadingState message="Loading faculty mentor workspace…" />
  if (error) return <ErrorState message={error} onRetry={() => void load()} />

  const activeProjects = projects.filter((p) => p.status === 'ACTIVE').length

  return (
    <section className="db-overview">
      <DashboardPageHeader
        eyebrow="FACULTY MENTOR WORKSPACE"
        title="Mentorship & Project Oversight"
        subtitle="Guide assigned student teams, review technical proposals, and monitor milestone progress."
        actions={
          <button type="button" className="action-btn approve" onClick={() => onNavigateSection('projects')}>
            Review Projects
          </button>
        }
      />

      <div className="stats-grid">
        <DashboardStatCard label="MENTOR PROFILE" value={profile ? 'Active' : 'Setup Needed'} />
        <DashboardStatCard label="ASSIGNED TEAMS" value={teams.length} />
        <DashboardStatCard label="ACTIVE PROJECTS" value={activeProjects} />
        <DashboardStatCard label="TOTAL PROJECTS" value={projects.length} />
        <DashboardStatCard label="UNREAD ALERTS" value={notifications.filter((n) => !n.readAt).length} />
      </div>

      <div className="charts-grid">
        <RecentActivity
          title="Assigned Teams"
          items={teams.slice(0, 6).map((t) => ({
            id: t.id,
            title: t.name,
            meta: `${t.university.name} · ${t._count?.members ?? 0} members`,
            badge: t.status,
          }))}
          emptyText="No teams assigned yet."
        />
        <RecentActivity
          title="Project Health & Progress"
          items={projects.slice(0, 6).map((p) => ({
            id: p.id,
            title: p.title,
            meta: `${p._count?.milestones ?? 0} milestones · ${p._count?.deliverables ?? 0} deliverables`,
            badge: p.status,
          }))}
          emptyText="No active mentored projects yet."
        />
      </div>

      <div className="charts-grid">
        <NotificationPanel notifications={notifications} onOpenAll={() => onNavigateSection('notifications')} />
      </div>
    </section>
  )
}
