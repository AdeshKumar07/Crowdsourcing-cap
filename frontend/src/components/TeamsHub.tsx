import { useCallback, useEffect, useState } from 'react'
import {
  approveTeamMember,
  approveTeamMentor,
  createTeam,
  fetchMentors,
  fetchTeamDetail,
  fetchTeams,
  fetchUniversities,
  removeTeamMember,
  removeTeamMentor,
  requestJoinTeam,
  requestTeamMentor,
} from '../api'
import type { MentorProfileData, ProjectTeamDetail, ProjectTeamItem, SafeUser, UniversityListItem } from '../types'

type Props = {
  token: string
  currentUser: SafeUser | null
}

export function TeamsHub({ token, currentUser }: Props) {
  const [teams, setTeams] = useState<ProjectTeamItem[]>([])
  const [universities, setUniversities] = useState<UniversityListItem[]>([])
  const [mentors, setMentors] = useState<MentorProfileData[]>([])
  const [selected, setSelected] = useState<ProjectTeamDetail | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [createForm, setCreateForm] = useState({ name: '', universityId: '', description: '' })
  const [search, setSearch] = useState('')
  const [universityId, setUniversityId] = useState('')
  const [approveUserId, setApproveUserId] = useState('')
  const [requestMentorId, setRequestMentorId] = useState('')
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const isStudent = Boolean(currentUser?.roles.includes('STUDENT'))
  const isMentor = Boolean(currentUser?.roles.includes('FACULTY_MENTOR'))
  const isAdmin = Boolean(currentUser?.roles.some((r) => r === 'PLATFORM_ADMIN' || r === 'UNIVERSITY_ADMIN'))

  const load = useCallback(async () => {
    setBusy(true)
    setError('')
    try {
      const [teamsRes, uniRes, mentorRes] = await Promise.all([
        fetchTeams(token, {
          page: String(page),
          pageSize: '9',
          ...(search ? { search } : {}),
          ...(universityId ? { universityId } : {}),
        }),
        fetchUniversities(token, { page: '1', pageSize: '50' }),
        fetchMentors(token, { page: '1', pageSize: '50' }),
      ])
      setTeams(teamsRes.data)
      setPages(Math.max(1, teamsRes.pagination.pages))
      setUniversities(uniRes.data)
      setMentors(mentorRes.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load teams.')
    } finally {
      setBusy(false)
    }
  }, [token, page, search, universityId])

  useEffect(() => {
    void load()
  }, [load])

  async function openTeam(id: string) {
    setError('')
    try {
      const res = await fetchTeamDetail(token, id)
      setSelected(res.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load team details.')
    }
  }

  async function handleCreateTeam(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await createTeam(token, {
        name: createForm.name,
        universityId: createForm.universityId,
        ...(createForm.description ? { description: createForm.description } : {}),
      })
      setCreateForm({ name: '', universityId: '', description: '' })
      setShowCreate(false)
      setNotice('Project team created.')
      void load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create team.')
    } finally {
      setBusy(false)
    }
  }

  async function runTeamAction(msg: string, fn: () => Promise<unknown>) {
    if (!selected) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await fn()
      setNotice(msg)
      const refreshed = await fetchTeamDetail(token, selected.id)
      setSelected(refreshed.data)
      void load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Team action failed.')
    } finally {
      setBusy(false)
    }
  }

  const isSelectedLead = Boolean(
    selected && currentUser && selected.members.some((m) => m.userId === currentUser.id && m.role === 'LEAD'),
  )
  const canManageSelected = isAdmin || isSelectedLead

  return (
    <section className="gov-section">
      <div className="section-heading">
        <div>
          <p className="eyebrow">MULTIDISCIPLINARY TEAMS</p>
          <h2>Project teams &amp; mentorship</h2>
        </div>
        {(isStudent || isAdmin) && (
          <button type="button" className="action-btn approve" onClick={() => setShowCreate(!showCreate)}>
            {showCreate ? 'Close' : '+ Create team'}
          </button>
        )}
      </div>

      {showCreate && (
        <div className="review-panel" style={{ marginBottom: 24 }}>
          <h3>Create Project Team</h3>
          <form onSubmit={handleCreateTeam} className="stack-form">
            <div className="two-fields">
              <label>
                Team name
                <input required minLength={3} value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })} />
              </label>
              <label>
                University
                <select required value={createForm.universityId} onChange={(e) => setCreateForm({ ...createForm, universityId: e.target.value })}>
                  <option value="">Select university</option>
                  {universities.map((u) => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Description
              <textarea rows={2} value={createForm.description} onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })} />
            </label>
            <button type="submit" className="primary" disabled={busy}>
              Create team <span>→</span>
            </button>
          </form>
        </div>
      )}

      <div className="filters extra-filters" style={{ marginTop: 0, marginBottom: 18 }}>
        <input placeholder="Search teams…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
        <select value={universityId} onChange={(e) => { setUniversityId(e.target.value); setPage(1) }}>
          <option value="">All universities</option>
          {universities.map((u) => (
            <option key={u.id} value={u.id}>{u.name}</option>
          ))}
        </select>
      </div>

      {error && <div className="notice error">{error}</div>}
      {notice && <div className="notice success">{notice}</div>}
      {busy && <div className="loading">Loading teams…</div>}

      {!busy && teams.length === 0 && (
        <div className="empty">
          <span>✳</span>
          <h3>No project teams found</h3>
          <p>Create a team to collaborate on approved challenges.</p>
        </div>
      )}

      <div className="challenge-list">
        {teams.map((t, idx) => (
          <button type="button" className="challenge-card" key={t.id} onClick={() => void openTeam(t.id)}>
            <div className="card-top">
              <span className="category-pill">
                <i />
                {t.university.acronym || t.university.name}
              </span>
              <span className="card-date">
                {t._count?.members ?? 0} members · {t._count?.mentors ?? 0} mentors
              </span>
            </div>
            <div className="card-body">
              <span className="card-index">{String((page - 1) * 9 + idx + 1).padStart(2, '0')}</span>
              <div>
                <h3>{t.name}</h3>
                <p>{t.description || 'No description provided.'}</p>
              </div>
              <span className="card-arrow">↗</span>
            </div>
            <div className="card-bottom">
              <span>{t.challenge ? `Challenge: ${t.challenge.title}` : 'No linked challenge yet'}</span>
              <span className={`status ${t.status === 'ACTIVE' ? 'status-approved' : ''}`}>{t.status}</span>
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
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <article className="detail-modal review-modal" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="close" onClick={() => setSelected(null)}>×</button>
            <p className="eyebrow">{selected.university.name} · {selected.status}</p>
            <h2>{selected.name}</h2>
            <p className="detail-description">{selected.description || 'No description provided.'}</p>

            <div className="detail-actions">
              {isStudent && (
                <button
                  type="button"
                  className="action-btn approve"
                  disabled={busy}
                  onClick={() => void runTeamAction('Join request submitted.', () => requestJoinTeam(token, selected.id))}
                >
                  Request to join team
                </button>
              )}
              {isMentor && currentUser && (
                <button
                  type="button"
                  className="action-btn approve"
                  disabled={busy}
                  onClick={() => void runTeamAction('Mentorship accepted.', () => approveTeamMentor(token, selected.id, currentUser.id))}
                >
                  Accept mentorship
                </button>
              )}
            </div>

            <h3>Members ({selected.members.length})</h3>
            <ul className="attachment-list">
              {selected.members.map((m) => (
                <li key={m.userId}>
                  <span>{m.user.profile?.displayName ?? m.userId} · {m.role}</span>
                  {(canManageSelected || currentUser?.id === m.userId) && (
                    <button
                      type="button"
                      className="text-toggle"
                      onClick={() => void runTeamAction('Member removed.', () => removeTeamMember(token, selected.id, m.userId))}
                    >
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>

            {canManageSelected && (
              <form
                className="two-fields"
                style={{ marginTop: 10 }}
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!approveUserId.trim()) return
                  void runTeamAction('Member approved.', async () => {
                    await approveTeamMember(token, selected.id, approveUserId.trim())
                    setApproveUserId('')
                  })
                }}
              >
                <input placeholder="Student User UUID to approve…" value={approveUserId} onChange={(e) => setApproveUserId(e.target.value)} />
                <button type="submit" className="action-btn" disabled={busy}>Approve member</button>
              </form>
            )}

            <h3>Faculty Mentors ({selected.mentors.length})</h3>
            <ul className="attachment-list">
              {selected.mentors.map((m) => (
                <li key={m.mentorId}>
                  <span>{m.mentor.profile?.displayName ?? m.mentorId}</span>
                  {(canManageSelected || currentUser?.id === m.mentorId) && (
                    <button
                      type="button"
                      className="text-toggle"
                      onClick={() => void runTeamAction('Mentor removed.', () => removeTeamMentor(token, selected.id, m.mentorId))}
                    >
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>

            {canManageSelected && (
              <form
                className="two-fields"
                style={{ marginTop: 10 }}
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!requestMentorId) return
                  void runTeamAction('Mentor request sent.', async () => {
                    await requestTeamMentor(token, selected.id, requestMentorId)
                    setRequestMentorId('')
                  })
                }}
              >
                <select value={requestMentorId} onChange={(e) => setRequestMentorId(e.target.value)}>
                  <option value="">Select faculty mentor to request…</option>
                  {mentors.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.displayName} ({m.availability})
                    </option>
                  ))}
                </select>
                <button type="submit" className="action-btn" disabled={busy || !requestMentorId}>Request mentor</button>
              </form>
            )}
          </article>
        </div>
      )}
    </section>
  )
}
