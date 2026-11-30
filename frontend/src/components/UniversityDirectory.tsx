import { useCallback, useEffect, useState } from 'react'
import { createUniversity, fetchUniversities, fetchUniversityDetail } from '../api'
import type { SafeUser, UniversityDetail, UniversityListItem } from '../types'
import { UniversityProfileModal } from './UniversityProfileModal'

type Props = {
  token: string
  currentUser: SafeUser | null
}

const initialCreateForm = {
  name: '',
  acronym: '',
  country: '',
  region: '',
  websiteUrl: '',
  description: '',
  adminEmail: '',
}

export function UniversityDirectory({ token, currentUser }: Props) {
  const [universities, setUniversities] = useState<UniversityListItem[]>([])
  const [selected, setSelected] = useState<UniversityDetail | null>(null)
  const [showRegister, setShowRegister] = useState(false)
  const [form, setForm] = useState(initialCreateForm)
  const [search, setSearch] = useState('')
  const [location, setLocation] = useState('')
  const [expertise, setExpertise] = useState('')
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const isPlatformAdmin = Boolean(currentUser?.roles.includes('PLATFORM_ADMIN'))

  const load = useCallback(async () => {
    setBusy(true)
    setError('')
    try {
      const res = await fetchUniversities(token, {
        page: String(page),
        pageSize: '9',
        ...(search ? { search } : {}),
        ...(location ? { location } : {}),
        ...(expertise ? { expertise } : {}),
      })
      setUniversities(res.data)
      setPages(Math.max(1, res.pagination.pages))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load universities.')
    } finally {
      setBusy(false)
    }
  }, [token, page, search, location, expertise])

  useEffect(() => {
    void load()
  }, [load])

  async function openUniversity(id: string) {
    setError('')
    try {
      const res = await fetchUniversityDetail(token, id)
      setSelected(res.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load university profile.')
    }
  }

  async function handleRegister(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      await createUniversity(token, {
        name: form.name,
        country: form.country,
        ...(form.acronym ? { acronym: form.acronym } : {}),
        ...(form.region ? { region: form.region } : {}),
        ...(form.websiteUrl ? { websiteUrl: form.websiteUrl } : {}),
        ...(form.description ? { description: form.description } : {}),
        ...(form.adminEmail ? { adminEmail: form.adminEmail } : {}),
      })
      setForm(initialCreateForm)
      setShowRegister(false)
      setNotice('University registered.')
      void load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register university.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="gov-section">
      <div className="section-heading">
        <div>
          <p className="eyebrow">ACADEMIC PARTNER NETWORK</p>
          <h2>University directory</h2>
        </div>
        {isPlatformAdmin && (
          <button type="button" className="action-btn approve" onClick={() => setShowRegister(!showRegister)}>
            {showRegister ? 'Close registration' : '+ Register university'}
          </button>
        )}
      </div>

      {showRegister && isPlatformAdmin && (
        <div className="review-panel" style={{ marginBottom: 24 }}>
          <h3>Register University</h3>
          <form onSubmit={handleRegister} className="stack-form">
            <div className="two-fields">
              <label>
                University name
                <input required minLength={3} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. National Institute of Technology" />
              </label>
              <label>
                Acronym
                <input value={form.acronym} onChange={(e) => setForm({ ...form, acronym: e.target.value })} placeholder="e.g. NIT" />
              </label>
            </div>
            <div className="two-fields">
              <label>
                Country
                <input required minLength={2} value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} placeholder="Country" />
              </label>
              <label>
                Region / State
                <input value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} placeholder="State or region" />
              </label>
            </div>
            <div className="two-fields">
              <label>
                Website URL
                <input type="url" value={form.websiteUrl} onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })} placeholder="https://..." />
              </label>
              <label>
                Initial University Admin Email (optional)
                <input type="email" value={form.adminEmail} onChange={(e) => setForm({ ...form, adminEmail: e.target.value })} placeholder="Existing user email" />
              </label>
            </div>
            <label>
              Institutional description
              <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Research focus, engineering capabilities, and community programs…" />
            </label>
            <button type="submit" className="primary" disabled={busy}>
              {busy ? 'Registering…' : 'Create university'} <span>→</span>
            </button>
          </form>
        </div>
      )}

      <div className="filters extra-filters" style={{ marginTop: 0, marginBottom: 18 }}>
        <input
          placeholder="Search universities…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(1)
          }}
        />
        <input
          placeholder="Filter by country or region"
          value={location}
          onChange={(e) => {
            setLocation(e.target.value)
            setPage(1)
          }}
        />
        <input
          placeholder="Filter by expertise"
          value={expertise}
          onChange={(e) => {
            setExpertise(e.target.value)
            setPage(1)
          }}
        />
      </div>

      {error && <div className="notice error">{error}</div>}
      {notice && <div className="notice success">{notice}</div>}
      {busy && <div className="loading">Loading universities…</div>}

      {!busy && universities.length === 0 && (
        <div className="empty">
          <span>✳</span>
          <h3>No universities found</h3>
          <p>{isPlatformAdmin ? 'Register a partner university to begin matching challenges.' : 'No universities match your current filters.'}</p>
        </div>
      )}

      <div className="challenge-list">
        {universities.map((uni, idx) => (
          <button type="button" className="challenge-card" key={uni.id} onClick={() => void openUniversity(uni.id)}>
            <div className="card-top">
              <span className="category-pill">
                <i />
                {uni.acronym || 'UNIVERSITY'} · {[uni.region, uni.country].filter(Boolean).join(', ')}
              </span>
              <span className="card-date">
                {uni.departments.length} depts · {uni._count.memberships} members
              </span>
            </div>
            <div className="card-body">
              <span className="card-index">{String((page - 1) * 9 + idx + 1).padStart(2, '0')}</span>
              <div>
                <h3>{uni.name}</h3>
                <p>{uni.description || 'No institutional description added yet.'}</p>
              </div>
              <span className="card-arrow">↗</span>
            </div>
            <div className="card-bottom">
              <span>
                Expertise: {uni.expertise.length ? uni.expertise.slice(0, 4).map((e) => e.name).join(', ') : 'Not listed'}
              </span>
              <span className={`status ${uni.isActive ? 'status-approved' : ''}`}>{uni.isActive ? 'ACTIVE' : 'INACTIVE'}</span>
            </div>
          </button>
        ))}
      </div>

      <div className="pagination">
        <span>
          PAGE {page.toString().padStart(2, '0')} OF {pages.toString().padStart(2, '0')}
        </span>
        <div>
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            ←
          </button>
          <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            →
          </button>
        </div>
      </div>

      {selected && (
        <UniversityProfileModal
          token={token}
          university={selected}
          onClose={() => setSelected(null)}
          onChanged={async () => {
            const refreshed = await fetchUniversityDetail(token, selected.id)
            setSelected(refreshed.data)
            void load()
          }}
        />
      )}
    </section>
  )
}
