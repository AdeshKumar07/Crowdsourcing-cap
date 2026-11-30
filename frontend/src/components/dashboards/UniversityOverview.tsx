import { useCallback, useEffect, useState } from 'react'
import { fetchChallenges, fetchProjects, fetchTeams, fetchUniversities } from '../../api'
import type { Challenge, ProjectListItem, ProjectTeamItem, UniversityListItem } from '../../types'
import {
  DashboardPageHeader,
  DashboardStatCard,
  ErrorState,
  LoadingState,
  RecentActivity,
} from '../dashboard/DashboardWidgets'
import type { DashboardSectionId } from '../dashboard/roleNavigation'

export function UniversityOverview({
  token,
  onNavigateSection,
}: {
  token: string
  onNavigateSection: (id: DashboardSectionId) => void
}) {
  const [universities, setUniversities] = useState<UniversityListItem[]>([])
  const [teams, setTeams] = useState<ProjectTeamItem[]>([])
  const [projects, setProjects] = useState<ProjectListItem[]>([])
  const [challenges, setChallenges] = useState<Challenge[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [uRes, tRes, pRes, cRes] = await Promise.all([
        fetchUniversities(token, {}),
        fetchTeams(token, {}),
        fetchProjects(token, {}),
        fetchChallenges(token, { page: '1', pageSize: '6', sort: 'newest' }),
      ])
      setUniversities(uRes.data)
      setTeams(tRes.data)
      setProjects(pRes.data)
      setChallenges(cRes.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load university overview.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  if (loading) return <LoadingState message="Loading university workspace…" />
  if (error) return <ErrorState message={error} onRetry={() => void load()} />

  const primaryUni = universities[0] ?? null
  const totalMembers = universities.reduce((acc, u) => acc + (u._count?.memberships ?? 0), 0)

  return (
    <section className="db-overview">
      <DashboardPageHeader
        eyebrow="UNIVERSITY WORKSPACE"
        title={primaryUni ? primaryUni.name : 'Institutional Collaboration'}
        subtitle="Manage your university profile, approve student and faculty memberships, and sponsor solution teams."
        actions={
          <button type="button" className="action-btn approve" onClick={() => onNavigateSection('university-profile')}>
            Manage Institution
          </button>
        }
      />

      <div className="stats-grid">
        <DashboardStatCard
          label="INSTITUTION STATUS"
          value={primaryUni ? (primaryUni.isActive ? 'Active' : 'Inactive') : 'Not Registered'}
        />
        <DashboardStatCard label="INSTITUTIONS" value={universities.length} />
        <DashboardStatCard label="APPROVED MEMBERS" value={totalMembers} />
        <DashboardStatCard label="ACTIVE TEAMS" value={teams.length} />
        <DashboardStatCard label="ONGOING PROJECTS" value={projects.length} />
      </div>

      <div className="charts-grid">
        <RecentActivity
          title="Active Student Teams"
          items={teams.slice(0, 6).map((t) => ({
            id: t.id,
            title: t.name,
            meta: `${t.university.name} · ${t._count?.members ?? 0} members`,
            badge: t.status,
          }))}
          emptyText="No teams registered yet."
        />
        <RecentActivity
          title="Available Validated Challenges"
          items={challenges.slice(0, 6).map((c) => ({
            id: c.id,
            title: c.title,
            meta: `${c.category.name} · ${c.priority}`,
            badge: c.status,
          }))}
          emptyText="No validated challenges available."
        />
      </div>
    </section>
  )
}
