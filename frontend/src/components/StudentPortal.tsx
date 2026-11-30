import { useCallback, useEffect, useState } from 'react'
import { fetchMyStudentProfile, fetchStudents, fetchUniversities, requestStudentMembership, saveMyStudentProfile } from '../api'
import type { SafeUser, StudentProfileData, UniversityListItem } from '../types'

type Props = {
  token: string
  currentUser: SafeUser | null
}

export function StudentPortal({ token, currentUser }: Props) {
  const isStudent = Boolean(currentUser?.roles.includes('STUDENT'))
  const [myProfile, setMyProfile] = useState<StudentProfileData | null>(null)
  const [universities, setUniversities] = useState<UniversityListItem[]>([])
  const [students, setStudents] = useState<StudentProfileData[]>([])
  const [search, setSearch] = useState('')
  const [skill, setSkill] = useState('')
  const [academicYear, setAcademicYear] = useState('')
  const [universityId, setUniversityId] = useState('')
  const [reqUniversityId, setReqUniversityId] = useState('')
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [form, setForm] = useState({
    displayName: '',
    enrollmentNumber: '',
    academicYear: '',
    degreeProgram: '',
    skills: '',
    interests: '',
    experience: '',
    portfolioUrl: '',
  })

  const loadDirectory = useCallback(async () => {
    setBusy(true)
    setError('')
    try {
      const [studRes, uniRes] = await Promise.all([
        fetchStudents(token, {
          page: String(page),
          pageSize: '9',
          ...(search ? { search } : {}),
          ...(skill ? { skill } : {}),
          ...(academicYear ? { academicYear } : {}),
          ...(universityId ? { universityId } : {}),
        }),
        fetchUniversities(token, { page: '1', pageSize: '50' }),
      ])
      setStudents(studRes.data)
      setPages(Math.max(1, studRes.pagination.pages))
      setUniversities(uniRes.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load student directory.')
    } finally {
      setBusy(false)
    }
  }, [token, page, search, skill, academicYear, universityId])

  const loadMyProfile = useCallback(async () => {
    if (!isStudent) return
    try {
      const res = await fetchMyStudentProfile(token)
      setMyProfile(res.data)
      setForm({
        displayName: res.data.displayName ?? '',
        enrollmentNumber: res.data.enrollmentNumber ?? '',
        academicYear: res.data.academicYear ?? '',
        degreeProgram: res.data.degreeProgram ?? '',
        skills: res.data.skills.join(', '),
        interests: res.data.interests.join(', '),
        experience: res.data.experience ?? '',
        portfolioUrl: res.data.portfolioUrl ?? '',
      })
    } catch {
      // Profile not yet populated
    }
  }, [token, isStudent])

  useEffect(() => {
    void loadDirectory()
  }, [loadDirectory])

  useEffect(() => {
    void loadMyProfile()
  }, [loadMyProfile])

  async function handleSaveProfile(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const res = await saveMyStudentProfile(token, {
        displayName: form.displayName,
        ...(form.enrollmentNumber ? { enrollmentNumber: form.enrollmentNumber } : {}),
        ...(form.academicYear ? { academicYear: form.academicYear } : {}),
        ...(form.degreeProgram ? { degreeProgram: form.degreeProgram } : {}),
        skills: form.skills.split(',').map((s) => s.trim()).filter(Boolean),
        interests: form.interests.split(',').map((s) => s.trim()).filter(Boolean),
        ...(form.experience ? { experience: form.experience } : {}),
        ...(form.portfolioUrl ? { portfolioUrl: form.portfolioUrl } : {}),
      })
      setMyProfile(res.data)
      setNotice('Student profile saved.')
      void loadDirectory()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save student profile.')
    } finally {
      setBusy(false)
    }
  }

  async function handleRequestMembership(event: React.FormEvent) {
    event.preventDefault()
    if (!reqUniversityId) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await requestStudentMembership(token, reqUniversityId)
      setNotice('University membership request sent to university administrators.')
      setReqUniversityId('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send membership request.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="gov-section">
      <div className="section-heading">
        <div>
          <p className="eyebrow">STUDENT COLLABORATORS</p>
          <h2>{isStudent ? 'Student dashboard & directory' : 'Student directory'}</h2>
        </div>
      </div>

      {error && <div className="notice error">{error}</div>}
      {notice && <div className="notice success">{notice}</div>}

      {isStudent && (
        <div className="content-grid" style={{ paddingTop: 0, paddingBottom: 36 }}>
          <div className="review-panel" style={{ margin: 0 }}>
            <h3>My Student Profile</h3>
            <form onSubmit={handleSaveProfile} className="stack-form">
              <div className="two-fields">
                <label>
                  Full name
                  <input required value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
                </label>
                <label>
                  Enrollment / Registration No.
                  <input value={form.enrollmentNumber} onChange={(e) => setForm({ ...form, enrollmentNumber: e.target.value })} />
                </label>
              </div>
              <div className="two-fields">
                <label>
                  Degree / Program
                  <input value={form.degreeProgram} onChange={(e) => setForm({ ...form, degreeProgram: e.target.value })} placeholder="e.g. B.Tech Computer Science" />
                </label>
                <label>
                  Academic year / Semester
                  <input value={form.academicYear} onChange={(e) => setForm({ ...form, academicYear: e.target.value })} placeholder="e.g. 3rd Year" />
                </label>
              </div>
              <label>
                Skills <span className="label-hint">comma separated</span>
                <input value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} placeholder="React, Python, GIS, IoT" />
              </label>
              <label>
                Areas of interest <span className="label-hint">comma separated</span>
                <input value={form.interests} onChange={(e) => setForm({ ...form, interests: e.target.value })} placeholder="Water quality, Urban mobility" />
              </label>
              <label>
                Portfolio / GitHub URL
                <input type="url" value={form.portfolioUrl} onChange={(e) => setForm({ ...form, portfolioUrl: e.target.value })} placeholder="https://github.com/..." />
              </label>
              <label>
                Relevant experience
                <textarea rows={2} value={form.experience} onChange={(e) => setForm({ ...form, experience: e.target.value })} />
              </label>
              <button type="submit" className="primary" disabled={busy}>
                Save student profile <span>↗</span>
              </button>
            </form>
          </div>

          <aside className="submit-card">
            <p className="eyebrow">ACADEMIC AFFILIATION</p>
            <h3>Memberships &amp; Teams</h3>
            <p className="muted">
              Universities: {myProfile?.universityMemberships.length ?? 0} · Teams: {myProfile?.teamMemberships?.length ?? 0}
            </p>
            {myProfile?.universityMemberships.map((m) => (
              <div key={m.id} className="notice success">
                {m.university.name} ({m.role})
              </div>
            ))}
            {myProfile?.teamMemberships?.map((tm) => (
              <div key={tm.team.id} className="notice" style={{ background: '#f6f8f2' }}>
                <strong>{tm.team.name}</strong> · {tm.role}
              </div>
            ))}
            <form onSubmit={handleRequestMembership} className="stack-form" style={{ marginTop: 12 }}>
              <label>
                Request university membership
                <select value={reqUniversityId} onChange={(e) => setReqUniversityId(e.target.value)}>
                  <option value="">Select university</option>
                  {universities.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" className="action-btn" disabled={busy || !reqUniversityId}>
                Request membership
              </button>
            </form>
          </aside>
        </div>
      )}

      <div className="filters extra-filters" style={{ marginTop: 0, marginBottom: 18 }}>
        <input placeholder="Search students…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
        <select value={universityId} onChange={(e) => { setUniversityId(e.target.value); setPage(1) }}>
          <option value="">All universities</option>
          {universities.map((u) => (
            <option key={u.id} value={u.id}>{u.name}</option>
          ))}
        </select>
        <input placeholder="Filter by skill" value={skill} onChange={(e) => { setSkill(e.target.value); setPage(1) }} />
        <input placeholder="Academic year" value={academicYear} onChange={(e) => { setAcademicYear(e.target.value); setPage(1) }} />
      </div>

      {busy && <div className="loading">Loading students…</div>}
      {!busy && students.length === 0 && (
        <div className="empty">
          <span>✳</span>
          <h3>No student profiles found</h3>
          <p>Students will appear here once registered and assigned the STUDENT role.</p>
        </div>
      )}

      <div className="challenge-list">
        {students.map((s, idx) => (
          <div className="challenge-card" key={s.userId}>
            <div className="card-top">
              <span className="category-pill">
                <i />
                {s.degreeProgram || 'STUDENT'} {s.academicYear ? `· ${s.academicYear}` : ''}
              </span>
              <span className="card-date">{s.universityMemberships.map((m) => m.university.acronym || m.university.name).join(', ') || 'No university yet'}</span>
            </div>
            <div className="card-body">
              <span className="card-index">{String((page - 1) * 9 + idx + 1).padStart(2, '0')}</span>
              <div>
                <h3>{s.displayName}</h3>
                <p>Skills: {s.skills.length ? s.skills.join(', ') : 'Not listed'}</p>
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
