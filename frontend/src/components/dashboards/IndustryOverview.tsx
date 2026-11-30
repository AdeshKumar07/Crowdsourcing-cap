import { useCallback, useEffect, useState } from 'react'
import { fetchChallenges, fetchCollaborations, fetchIndustryPartners, fetchProjects } from '../../api'
import type { Challenge, CollaborationRequestItem, IndustryPartnerItem, ProjectListItem } from '../../types'
import {
  DashboardPageHeader,
  DashboardStatCard,
  ErrorState,
  LoadingState,
  RecentActivity,
} from '../dashboard/DashboardWidgets'
import type { DashboardSectionId } from '../dashboard/roleNavigation'

export function IndustryOverview({
  token,
  onNavigateSection,
}: {
  token: string
  onNavigateSection: (id: DashboardSectionId) => void
}) {
  const [partners, setPartners] = useState<IndustryPartnerItem[]>([])
  const [collaborations, setCollaborations] = useState<CollaborationRequestItem[]>([])
  const [challenges, setChallenges] = useState<Challenge[]>([])
  const [projects, setProjects] = useState<ProjectListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [pRes, cRes, chRes, prRes] = await Promise.all([
        fetchIndustryPartners(token, {}),
        fetchCollaborations(token, {}),
        fetchChallenges(token, { page: '1', pageSize: '6', sort: 'newest' }),
        fetchProjects(token, {}),
      ])
      setPartners(pRes.data)
      setCollaborations(cRes.data)
      setChallenges(chRes.data)
      setProjects(prRes.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load industry workspace.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  if (loading) return <LoadingState message="Loading industry partner workspace…" />
  if (error) return <ErrorState message={error} onRetry={() => void load()} />

  const acceptedCollabs = collaborations.filter((c) => c.status === 'ACCEPTED').length

  return (
    <section className="db-overview">
      <DashboardPageHeader
        eyebrow="INDUSTRY PARTNER WORKSPACE"
        title="Partnerships & Solution Support"
        subtitle="Manage your organization profile, offer mentorship or funding, and collaborate on validated challenges."
        actions={
          <button type="button" className="action-btn approve" onClick={() => onNavigateSection('industry')}>
            Manage Collaborations
          </button>
        }
      />

      <div className="stats-grid">
        <DashboardStatCard label="PARTNER ORGS" value={partners.length} />
        <DashboardStatCard label="COLLAB REQUESTS" value={collaborations.length} />
        <DashboardStatCard label="ACCEPTED OFFERS" value={acceptedCollabs} />
        <DashboardStatCard label="APPROVED CHALLENGES" value={challenges.length} />
        <DashboardStatCard label="SUPPORTED PROJECTS" value={projects.length} />
      </div>

      <div className="charts-grid">
        <RecentActivity
          title="Collaboration Requests"
          items={collaborations.slice(0, 6).map((c) => ({
            id: c.id,
            title: c.challenge.title,
            meta: `${c.supportType} · ${c.partner.organizationName}`,
            badge: c.status,
          }))}
          emptyText="No collaboration requests submitted yet."
        />
        <RecentActivity
          title="Approved Challenges for Partnership"
          items={challenges.slice(0, 6).map((c) => ({
            id: c.id,
            title: c.title,
            meta: `${c.category.name} · ${c.priority}`,
            badge: c.status,
          }))}
          emptyText="No approved challenges available yet."
        />
      </div>
    </section>
  )
}
