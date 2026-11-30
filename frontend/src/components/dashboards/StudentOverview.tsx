import { useCallback, useEffect, useState } from 'react'
import { fetchChallenges, fetchMyStudentProfile, fetchNotifications, fetchProjects, fetchTeams } from '../../api'
import type { Challenge, NotificationItem, ProjectListItem, ProjectTeamItem, SafeUser, StudentProfileData } from '../../types'
import {
  DashboardPageHeader,
  DashboardStatCard,
  ErrorState,
  LoadingState,
  NotificationPanel,
  RecentActivity,
} from '../dashboard/DashboardWidgets'
import type { DashboardSectionId } from '../dashboard/roleNavigation'

export function StudentOverview({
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
  const [profile, setProfile] = useState<StudentProfileData | null>(null)
  const [teams, setTeams] = useState<ProjectTeamItem[]>([])
  const [projects, setProjects] = useState<ProjectListItem[]>([])
  const [challenges, setChallenges] = useState<Challenge[]>([])
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [pRes, tRes, prRes, cRes, nRes] = await Promise.all([
        fetchMyStudentProfile(token).catch(() => ({ data: null })),
        fetchTeams(token, {}),
        fetchProjects(token, {}),
        fetchChallenges(token, { page: '1', pageSize: '6', sort: 'newest' }),
        fetchNotifications(token, { page: '1', pageSize: '6' }),
      ])
      setProfile(pRes.data)
      setTeams(tRes.data)
      setProjects(prRes.data)
      setChallenges(cRes.data)
      setNotifications(nRes.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load student workspace.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  if (loading) return <LoadingState message="Loading student builder workspace…" />
  if (error) return <ErrorState message={error} onRetry={() => void load()} />

  return (
    <section className="db-overview">
      <DashboardPageHeader
        eyebrow="STUDENT BUILDER WORKSPACE"
        title={`Welcome${user?.name ? `, ${user.name}` : ''}`}
        subtitle="Explore validated societal challenges, join university teams, and deliver project milestones."
        actions={
          <button type="button" className="action-btn approve" onClick={() => onNavigateSection('teams')}>
            Manage My Teams
          </button>
        }
      />

      <div className="stats-grid">
        <DashboardStatCard label="PROFILE STATUS" value={profile ? 'Configured' : 'Incomplete'} />
        <DashboardStatCard label="VALIDATED CHALLENGES" value={challenges.length} />
        <DashboardStatCard label="MY TEAMS" value={teams.length} />
        <DashboardStatCard label="ACTIVE PROJECTS" value={projects.length} />
        <DashboardStatCard label="UNREAD ALERTS" value={notifications.filter((n) => !n.readAt).length} />
      </div>

      <div className="charts-grid">
        <div className="chart-card">
          <div className="db-card-head">
            <h4>Available Validated Challenges</h4>
            <button type="button" className="text-toggle" onClick={() => onNavigateSection('explore')}>
              Explore all →
            </button>
          </div>
          {challenges.length === 0 ? (
            <p className="muted">No public challenges available yet.</p>
          ) : (
            <ul className="attachment-list">
              {challenges.slice(0, 5).map((c) => (
                <li key={c.id}>
                  <button type="button" className="text-toggle" onClick={() => onOpenChallenge(c.id)}>
                    {c.title}
                  </button>
                  <span className="status">{c.priority}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <RecentActivity
          title="My Teams & Projects"
          items={[
            ...teams.slice(0, 3).map((t) => ({
              id: `t-${t.id}`,
              title: t.name,
              meta: t.university.name,
              badge: t.status,
            })),
            ...projects.slice(0, 3).map((p) => ({
              id: `p-${p.id}`,
              title: p.title,
              meta: `${p._count?.milestones ?? 0} milestones`,
              badge: p.status,
            })),
          ]}
          emptyText="Join a team or project to track your deliverables."
        />
      </div>

      <div className="charts-grid">
        <NotificationPanel notifications={notifications} onOpenAll={() => onNavigateSection('notifications')} />
      </div>
    </section>
  )
}
