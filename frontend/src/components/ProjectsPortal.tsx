import { useCallback, useEffect, useState } from 'react'
import {
  approveProjectProposal,
  createProject,
  createProjectProposal,
  fetchChallenges,
  fetchProjectDetail,
  fetchProjectProposals,
  fetchProjects,
  fetchTeams,
} from '../api'
import type {
  Challenge,
  ProjectDetail,
  ProjectListItem,
  ProjectProposalItem,
  ProjectSummaryStats,
  ProjectTeamItem,
  SafeUser,
} from '../types'
import { ProjectDetailModal } from './ProjectDetailModal'

type Props = {
  token: string
  currentUser: SafeUser | null
}

const PROJECT_STATUSES = ['PLANNED', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED']

export function ProjectsPortal({ token, currentUser }: Props) {
  const [projects, setProjects] = useState<ProjectListItem[]>([])
  const [summary, setSummary] = useState<ProjectSummaryStats | null>(null)
  const [proposals, setProposals] = useState<ProjectProposalItem[]>([])
  const [challenges, setChallenges] = useState<Challenge[]>([])
  const [teams, setTeams] = useState<ProjectTeamItem[]>([])
  const [selected, setSelected] = useState<ProjectDetail | null>(null)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [showProposalForm, setShowProposalForm] = useState(false)
  const [propForm, setPropForm] = useState({ challengeId: '', teamId: '', title: '', summary: '', description: '' })
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const isReviewerOrAdmin = Boolean(
    currentUser?.roles.some((r) => r === 'PLATFORM_ADMIN' || r === 'UNIVERSITY_ADMIN' || r === 'GOVERNMENT_REVIEWER'),
  )

  const load = useCallback(async () => {
    setBusy(true)
    setError('')
    try {
      const [projRes, propRes, chalRes, teamRes] = await Promise.all([
        fetchProjects(token, {
          page: String(page),
          pageSize: '9',
          ...(search ? { search } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
        }),
        fetchProjectProposals(token),
        fetchChallenges(token, { page: '1', pageSize: '50', status: 'APPROVED' }),
        fetchTeams(token, { page: '1', pageSize: '50' }),
      ])
      setProjects(projRes.data)
      setPages(Math.max(1, projRes.pagination.pages))
      setSummary(projRes.summary)
      setProposals(propRes.data)
      setChallenges(chalRes.data)
      setTeams(teamRes.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load projects.')
    } finally {
      setBusy(false)
    }
  }, [token, page, search, statusFilter])

  useEffect(() => {
    void load()
  }, [load])

  async function openProject(id: string) {
    setError('')
    try {
      const res = await fetchProjectDetail(token, id)
      setSelected(res.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open project.')
    }
  }

  async function handleSubmitProposal(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await createProjectProposal(token, propForm)
      setPropForm({ challengeId: '', teamId: '', title: '', summary: '', description: '' })
      setShowProposalForm(false)
      setNotice('Project proposal submitted.')
      void load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit proposal.')
    } finally {
      setBusy(false)
    }
  }

  async function handleApproveProposal(proposalId: string) {
    setBusy(true)
    setError('')
    try {
      await approveProjectProposal(token, proposalId)
      setNotice('Proposal approved. A project can now be initialized.')
      void load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to approve proposal.')
    } finally {
      setBusy(false)
    }
  }

  async function handleInitializeProject(proposalId: string) {
    setBusy(true)
    setError('')
    try {
      await createProject(token, { proposalId })
      setNotice('Project initialized from approved proposal.')
      void load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to initialize project.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="gov-section">
      <div className="section-heading">
        <div>
          <p className="eyebrow">SOLUTION DELIVERY</p>
          <h2>Projects &amp; lifecycle execution</h2>
        </div>
        <button type="button" className="action-btn approve" onClick={() => setShowProposalForm(!showProposalForm)}>
          {showProposalForm ? 'Close proposal form' : '+ Submit project proposal'}
        </button>
      </div>

      {summary && (
        <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
          <div className="stat-card">
            <span>TOTAL PROJECTS</span>
            <strong>{summary.totalProjects}</strong>
          </div>
          <div className="stat-card">
            <span>ACTIVE</span>
            <strong>{summary.activeProjects}</strong>
          </div>
          <div className="stat-card">
            <span>COMPLETED</span>
            <strong>{summary.completedProjects}</strong>
          </div>
          <div className="stat-card">
            <span>PENDING APPROVALS</span>
            <strong>{summary.pendingApprovals}</strong>
          </div>
        </div>
      )}

      {error && <div className="notice error">{error}</div>}
      {notice && <div className="notice success">{notice}</div>}

      {showProposalForm && (
        <div className="review-panel" style={{ marginBottom: 24 }}>
          <h3>Submit Project Proposal</h3>
          <form onSubmit={handleSubmitProposal} className="stack-form">
            <div className="two-fields">
              <label>
                Approved challenge
                <select required value={propForm.challengeId} onChange={(e) => setPropForm({ ...propForm, challengeId: e.target.value })}>
                  <option value="">Select challenge…</option>
                  {challenges.map((c) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </select>
              </label>
              <label>
                Project team
                <select required value={propForm.teamId} onChange={(e) => setPropForm({ ...propForm, teamId: e.target.value })}>
                  <option value="">Select team…</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>{t.name} ({t.university.name})</option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Proposal title
              <input required minLength={5} value={propForm.title} onChange={(e) => setPropForm({ ...propForm, title: e.target.value })} />
            </label>
            <label>
              Executive summary
              <input required minLength={10} value={propForm.summary} onChange={(e) => setPropForm({ ...propForm, summary: e.target.value })} />
            </label>
            <label>
              Technical plan &amp; expected outcomes
              <textarea required minLength={20} rows={3} value={propForm.description} onChange={(e) => setPropForm({ ...propForm, description: e.target.value })} />
            </label>
            <button type="submit" className="primary" disabled={busy}>
              Submit proposal <span>→</span>
            </button>
          </form>
        </div>
      )}

      {proposals.length > 0 && (
        <div style={{ marginBottom: 28 }}>
          <h3>Project Proposals ({proposals.length})</h3>
          <ul className="attachment-list">
            {proposals.map((p) => (
              <li key={p.id}>
                <span>
                  <strong>{p.title}</strong> · {p.team.name} → {p.challenge.title} ({p.status})
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
                  {isReviewerOrAdmin && p.status === 'SUBMITTED' && (
                    <button type="button" className="text-toggle" onClick={() => void handleApproveProposal(p.id)}>
                      Approve proposal
                    </button>
                  )}
                  {p.status === 'APPROVED' && !p.project && (
                    <button type="button" className="text-toggle" onClick={() => void handleInitializeProject(p.id)}>
                      Initialize project →
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="filters extra-filters" style={{ marginTop: 0, marginBottom: 18 }}>
        <input placeholder="Search projects…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
        <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}>
          <option value="">Any status</option>
          {PROJECT_STATUSES.map((s) => (
            <option key={s} value={s}>{s.replaceAll('_', ' ')}</option>
          ))}
        </select>
      </div>

      {busy && <div className="loading">Loading projects…</div>}
      {!busy && projects.length === 0 && (
        <div className="empty">
          <span>✳</span>
          <h3>No projects initialized yet</h3>
          <p>Approve a team proposal above to start a project.</p>
        </div>
      )}

      <div className="challenge-list">
        {projects.map((p, idx) => (
          <button type="button" className="challenge-card" key={p.id} onClick={() => void openProject(p.id)}>
            <div className="card-top">
              <span className="category-pill">
                <i />
                {p.proposal.team.university.acronym || p.proposal.team.university.name} · {p.proposal.team.name}
              </span>
              <span className="card-date">
                {p._count?.milestones ?? 0} milestones · {p._count?.deliverables ?? 0} deliverables
              </span>
            </div>
            <div className="card-body">
              <span className="card-index">{String((page - 1) * 9 + idx + 1).padStart(2, '0')}</span>
              <div>
                <h3>{p.title}</h3>
                <p>{p.description || p.proposal.challenge.title}</p>
              </div>
              <span className="card-arrow">↗</span>
            </div>
            <div className="card-bottom">
              <span>Challenge: {p.proposal.challenge.title}</span>
              <span className={`status ${p.status === 'ACTIVE' || p.status === 'COMPLETED' ? 'status-approved' : ''}`}>{p.status}</span>
            </div>
          </button>
        ))}
      </div>

      <div className="pagination">
        <span>PAGE {page.toString().padStart(2, '0')} OF {pages.toString().padStart(2, '0')}</span>
        <div>
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>←</button>
          <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)}>→</button>
        </div>
      </div>

      {selected && (
        <ProjectDetailModal
          token={token}
          project={selected}
          currentUser={currentUser}
          onClose={() => setSelected(null)}
          onChanged={async () => {
            const refreshed = await fetchProjectDetail(token, selected.id)
            setSelected(refreshed.data)
            void load()
          }}
        />
      )}
    </section>
  )
}
