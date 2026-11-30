import { useCallback, useEffect, useState } from 'react'
import { fetchMentors, fetchMyMentorProfile, fetchUniversities, saveMyMentorProfile } from '../api'
import type { MentorProfileData, SafeUser, UniversityListItem } from '../types'

type Props = {
  token: string
  currentUser: SafeUser | null
}

export function MentorPortal({ token, currentUser }: Props) {
  const isMentor = Boolean(currentUser?.roles.includes('FACULTY_MENTOR'))
  const [myProfile, setMyProfile] = useState<MentorProfileData | null>(null)
  const [universities, setUniversities] = useState<UniversityListItem[]>([])
  const [mentors, setMentors] = useState<MentorProfileData[]>([])
  const [search, setSearch] = useState('')
  const [expertise, setExpertise] = useState('')
  const [universityId, setUniversityId] = useState('')
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [form, setForm] = useState({
    displayName: '',
    designation: '',
    expertiseAreas: '',
    researchInterests: '',
    qualifications: '',
    experience: '',
    availability: 'AVAILABLE',
    websiteUrl: '',
  })

  const loadDirectory = useCallback(async () => {
    setBusy(true)
    setError('')
    try {
      const [mentorRes, uniRes] = await Promise.all([
        fetchMentors(token, {
          page: String(page),
          pageSize: '9',
          ...(search ? { search } : {}),
          ...(expertise ? { expertise } : {}),
          ...(universityId ? { universityId } : {}),
        }),
        fetchUniversities(token, { page: '1', pageSize: '50' }),
      ])
      setMentors(mentorRes.data)
      setPages(Math.max(1, mentorRes.pagination.pages))
      setUniversities(uniRes.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load mentor directory.')
    } finally {
      setBusy(false)
    }
  }, [token, page, search, expertise, universityId])

  const loadMyProfile = useCallback(async () => {
    if (!isMentor) return
    try {
      const res = await fetchMyMentorProfile(token)
      setMyProfile(res.data)
      setForm({
        displayName: res.data.displayName ?? '',
        designation: res.data.designation ?? '',
        expertiseAreas: res.data.expertiseAreas.join(', '),
        researchInterests: res.data.researchInterests.join(', '),
        qualifications: res.data.qualifications ?? '',
        experience: res.data.experience ?? '',
        availability: res.data.availability || 'AVAILABLE',
        websiteUrl: res.data.websiteUrl ?? '',
      })
    } catch {
      // Profile not yet populated
    }
  }, [token, isMentor])

  useEffect(() => {
    void loadDirectory()
  }, [loadDirectory])

  useEffect(() => {
    void loadMyProfile()
  }, [loadMyProfile])

  async function handleSave(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const res = await saveMyMentorProfile(token, {
        displayName: form.displayName,
        ...(form.designation ? { designation: form.designation } : {}),
        expertiseAreas: form.expertiseAreas.split(',').map((s) => s.trim()).filter(Boolean),
        researchInterests: form.researchInterests.split(',').map((s) => s.trim()).filter(Boolean),
        ...(form.qualifications ? { qualifications: form.qualifications } : {}),
        ...(form.experience ? { experience: form.experience } : {}),
        availability: form.availability,
        ...(form.websiteUrl ? { websiteUrl: form.websiteUrl } : {}),
      })
      setMyProfile(res.data)
      setNotice('Faculty mentor profile saved.')
      void loadDirectory()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save mentor profile.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="gov-section">
      <div className="section-heading">
        <div>
          <p className="eyebrow">ACADEMIC SUPERVISION</p>
          <h2>{isMentor ? 'Faculty mentor dashboard & directory' : 'Faculty mentor directory'}</h2>
        </div>
      </div>

      {error && <div className="notice error">{error}</div>}
      {notice && <div className="notice success">{notice}</div>}

      {isMentor && (
        <div className="content-grid" style={{ paddingTop: 0, paddingBottom: 36 }}>
          <div className="review-panel" style={{ margin: 0 }}>
            <h3>My Mentor Profile</h3>
            <form onSubmit={handleSave} className="stack-form">
              <div className="two-fields">
                <label>
                  Full name
                  <input required value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
                </label>
                <label>
                  Faculty designation
                  <input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} placeholder="e.g. Associate Professor" />
                </label>
              </div>
              <div className="two-fields">
                <label>
                  Availability
                  <select value={form.availability} onChange={(e) => setForm({ ...form, availability: e.target.value })}>
                    <option value="AVAILABLE">AVAILABLE</option>
                    <option value="LIMITED">LIMITED</option>
                    <option value="UNAVAILABLE">UNAVAILABLE</option>
                  </select>
                </label>
                <label>
                  Qualifications
                  <input value={form.qualifications} onChange={(e) => setForm({ ...form, qualifications: e.target.value })} placeholder="Ph.D. Environmental Engineering" />
                </label>
              </div>
              <label>
                Expertise areas <span className="label-hint">comma separated</span>
                <input value={form.expertiseAreas} onChange={(e) => setForm({ ...form, expertiseAreas: e.target.value })} placeholder="Hydrology, Embedded Systems, ML" />
              </label>
              <label>
                Research interests <span className="label-hint">comma separated</span>
                <input value={form.researchInterests} onChange={(e) => setForm({ ...form, researchInterests: e.target.value })} />
              </label>
              <label>
                Professional experience
                <textarea rows={2} value={form.experience} onChange={(e) => setForm({ ...form, experience: e.target.value })} />
              </label>
              <button type="submit" className="primary" disabled={busy}>
                Save mentor profile <span>↗</span>
              </button>
            </form>
          </div>

          <aside className="submit-card">
            <p className="eyebrow">SUPERVISED TEAMS</p>
            <h3>Active Mentorships ({myProfile?.mentoredTeams?.length ?? 0})</h3>
            {myProfile?.mentoredTeams?.length ? (
              myProfile.mentoredTeams.map((mt) => (
                <div key={mt.team.id} className="notice success">
                  <strong>{mt.team.name}</strong> · {mt.team.university.name}
                </div>
              ))
            ) : (
              <p className="muted">No active team mentorship assignments yet.</p>
            )}
          </aside>
        </div>
      )}

      <div className="filters extra-filters" style={{ marginTop: 0, marginBottom: 18 }}>
        <input placeholder="Search mentors…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
        <select value={universityId} onChange={(e) => { setUniversityId(e.target.value); setPage(1) }}>
          <option value="">All universities</option>
          {universities.map((u) => (
            <option key={u.id} value={u.id}>{u.name}</option>
          ))}
        </select>
        <input placeholder="Filter by expertise" value={expertise} onChange={(e) => { setExpertise(e.target.value); setPage(1) }} />
      </div>

      {busy && <div className="loading">Loading mentors…</div>}
      {!busy && mentors.length === 0 && (
        <div className="empty">
          <span>✳</span>
          <h3>No faculty mentors found</h3>
          <p>Faculty mentors will appear here once registered with the FACULTY_MENTOR role.</p>
        </div>
      )}

      <div className="challenge-list">
        {mentors.map((m, idx) => (
          <div className="challenge-card" key={m.userId}>
            <div className="card-top">
              <span className="category-pill">
                <i />
                {m.designation || 'FACULTY MENTOR'} · {m.availability}
              </span>
              <span className="card-date">{m.mentoredTeamCount ?? 0} teams mentored</span>
            </div>
            <div className="card-body">
              <span className="card-index">{String((page - 1) * 9 + idx + 1).padStart(2, '0')}</span>
              <div>
                <h3>{m.displayName}</h3>
                <p>Expertise: {m.expertiseAreas.length ? m.expertiseAreas.join(', ') : 'Not listed'}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="pagination">
        <span>PAGE {page.toString().padStart(2, '0')} OF {pages.toString().padStart(2, '0')}</span>
        <div>
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>←</button>
          <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)}>→</button>
        </div>
      </div>
    </section>
  )
}
