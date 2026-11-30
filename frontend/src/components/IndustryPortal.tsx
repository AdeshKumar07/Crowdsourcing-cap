import { useCallback, useEffect, useState } from 'react'
import {
  createCollaboration,
  createIndustryPartner,
  createPartnerSupport,
  decideCollaborationRequest,
  fetchCollaborations,
  fetchIndustryOpportunities,
  fetchIndustryPartners,
  fetchPartnerSupports,
} from '../api'
import type { CollaborationRequestItem, IndustryPartnerItem, PartnerSupportItem, SafeUser } from '../types'

type Props = {
  token: string
  currentUser: SafeUser | null
}

const SUPPORT_TYPES = ['MENTORING', 'FUNDING', 'EQUIPMENT', 'DATA', 'TECHNICAL_ASSISTANCE', 'OTHER']

export function IndustryPortal({ token, currentUser }: Props) {
  const isPartner = Boolean(currentUser?.roles.includes('INDUSTRY_PARTNER'))
  const isAdmin = Boolean(currentUser?.roles.some((r) => r === 'PLATFORM_ADMIN' || r === 'UNIVERSITY_ADMIN'))

  const [partners, setPartners] = useState<IndustryPartnerItem[]>([])
  const [collaborations, setCollaborations] = useState<CollaborationRequestItem[]>([])
  const [supports, setSupports] = useState<PartnerSupportItem[]>([])
  const [challenges, setChallenges] = useState<{ id: string; title: string; status: string; category: { name: string } }[]>([])
  const [projects, setProjects] = useState<{ id: string; title: string; status: string }[]>([])

  const [search, setSearch] = useState('')
  const [industryFilter, setIndustryFilter] = useState('')
  const [showRegister, setShowRegister] = useState(false)
  const [partnerForm, setPartnerForm] = useState({
    organizationName: '',
    organizationType: '',
    industry: '',
    location: '',
    websiteUrl: '',
    contactInfo: '',
    expertise: '',
    description: '',
  })
  const [collabForm, setCollabForm] = useState({ challengeId: '', supportType: 'TECHNICAL_ASSISTANCE', details: '' })
  const [supportForm, setSupportForm] = useState({ projectId: '', supportType: 'FUNDING', amount: '', currency: 'INR', description: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setBusy(true)
    setError('')
    try {
      const [partnerRes, collabRes, supportRes, oppRes] = await Promise.all([
        fetchIndustryPartners(token, {
          page: '1',
          pageSize: '20',
          ...(search ? { search } : {}),
          ...(industryFilter ? { industry: industryFilter } : {}),
        }),
        fetchCollaborations(token, { page: '1', pageSize: '20' }),
        fetchPartnerSupports(token),
        fetchIndustryOpportunities(token),
      ])
      setPartners(partnerRes.data)
      setCollaborations(collabRes.data)
      setSupports(supportRes.data)
      setChallenges(oppRes.data.challenges)
      setProjects(oppRes.data.projects)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load industry collaboration data.')
    } finally {
      setBusy(false)
    }
  }, [token, search, industryFilter])

  useEffect(() => {
    void load()
  }, [load])

  const myPartner = partners.find((p) => p.userId === currentUser?.id)

  async function handleRegisterPartner(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await createIndustryPartner(token, {
        organizationName: partnerForm.organizationName,
        ...(partnerForm.organizationType ? { organizationType: partnerForm.organizationType } : {}),
        ...(partnerForm.industry ? { industry: partnerForm.industry } : {}),
        ...(partnerForm.location ? { location: partnerForm.location } : {}),
        ...(partnerForm.websiteUrl ? { websiteUrl: partnerForm.websiteUrl } : {}),
        ...(partnerForm.contactInfo ? { contactInfo: partnerForm.contactInfo } : {}),
        ...(partnerForm.description ? { description: partnerForm.description } : {}),
        expertise: partnerForm.expertise.split(',').map((s) => s.trim()).filter(Boolean),
      })
      setShowRegister(false)
      setNotice('Industry partner profile registered (pending platform verification).')
      void load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register partner profile.')
    } finally {
      setBusy(false)
    }
  }

  async function handleSubmitCollab(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await createCollaboration(token, collabForm)
      setCollabForm({ challengeId: '', supportType: 'TECHNICAL_ASSISTANCE', details: '' })
      setNotice('Collaboration request submitted.')
      void load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit collaboration request.')
    } finally {
      setBusy(false)
    }
  }

  async function handleCreateSupport(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await createPartnerSupport(token, {
        projectId: supportForm.projectId,
        supportType: supportForm.supportType,
        ...(supportForm.amount ? { amount: Number(supportForm.amount), currency: supportForm.currency || 'INR' } : {}),
        ...(supportForm.description ? { description: supportForm.description } : {}),
      })
      setSupportForm({ projectId: '', supportType: 'FUNDING', amount: '', currency: 'INR', description: '' })
      setNotice('Partner support offer recorded.')
      void load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record partner support.')
    } finally {
      setBusy(false)
    }
  }

  async function handleReviewCollab(id: string, action: 'approve' | 'reject' | 'request-changes') {
    setBusy(true)
    setError('')
    try {
      const body: Record<string, string> =
        action === 'request-changes' ? { message: 'Please provide additional resource and timeline details.' } : {}
      await decideCollaborationRequest(token, id, action, body)
      setNotice(`Collaboration ${action.replace('-', ' ')} completed.`)
      void load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update collaboration status.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="gov-section">
      <div className="section-heading">
        <div>
          <p className="eyebrow">INDUSTRY &amp; CSR COLLABORATION</p>
          <h2>Industry partners &amp; collaboration hub</h2>
        </div>
        {(isPartner || currentUser?.roles.includes('PLATFORM_ADMIN')) && !myPartner && (
          <button type="button" className="action-btn approve" onClick={() => setShowRegister(!showRegister)}>
            {showRegister ? 'Close registration' : '+ Register partner organization'}
          </button>
        )}
      </div>

      {error && <div className="notice error">{error}</div>}
      {notice && <div className="notice success">{notice}</div>}

      {showRegister && (
        <div className="review-panel" style={{ marginBottom: 24 }}>
          <h3>Register Industry Partner</h3>
          <form onSubmit={handleRegisterPartner} className="stack-form">
            <div className="two-fields">
              <label>
                Organization name
                <input required minLength={2} value={partnerForm.organizationName} onChange={(e) => setPartnerForm({ ...partnerForm, organizationName: e.target.value })} />
              </label>
              <label>
                Organization type
                <input value={partnerForm.organizationType} onChange={(e) => setPartnerForm({ ...partnerForm, organizationType: e.target.value })} placeholder="Enterprise, Startup, MSME, CSR" />
              </label>
            </div>
            <div className="two-fields">
              <label>
                Industry sector
                <input value={partnerForm.industry} onChange={(e) => setPartnerForm({ ...partnerForm, industry: e.target.value })} placeholder="CleanTech, Healthcare, FinTech" />
              </label>
              <label>
                Location
                <input value={partnerForm.location} onChange={(e) => setPartnerForm({ ...partnerForm, location: e.target.value })} placeholder="City, Country" />
              </label>
            </div>
            <div className="two-fields">
              <label>
                Website URL
                <input type="url" value={partnerForm.websiteUrl} onChange={(e) => setPartnerForm({ ...partnerForm, websiteUrl: e.target.value })} />
              </label>
              <label>
                Contact information
                <input value={partnerForm.contactInfo} onChange={(e) => setPartnerForm({ ...partnerForm, contactInfo: e.target.value })} placeholder="partnerships@company.com" />
              </label>
            </div>
            <label>
              Expertise &amp; capabilities <span className="label-hint">comma separated</span>
              <input value={partnerForm.expertise} onChange={(e) => setPartnerForm({ ...partnerForm, expertise: e.target.value })} placeholder="Cloud infrastructure, Lab testing, Field deployment" />
            </label>
            <label>
              Description
              <textarea rows={2} value={partnerForm.description} onChange={(e) => setPartnerForm({ ...partnerForm, description: e.target.value })} />
            </label>
            <button type="submit" className="primary" disabled={busy}>
              Register partner <span>→</span>
            </button>
          </form>
        </div>
      )}

      {isPartner && myPartner && (
        <div className="content-grid" style={{ paddingTop: 0, paddingBottom: 32 }}>
          <div className="review-panel" style={{ margin: 0 }}>
            <h3>Submit Collaboration Request</h3>
            <p className="muted">
              Organization: <strong>{myPartner.organizationName}</strong> ({myPartner.verifiedAt ? 'Verified' : 'Pending Verification'})
            </p>
            <form onSubmit={handleSubmitCollab} className="stack-form">
              <label>
                Validated challenge
                <select required value={collabForm.challengeId} onChange={(e) => setCollabForm({ ...collabForm, challengeId: e.target.value })}>
                  <option value="">Select an approved challenge…</option>
                  {challenges.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.category.name})
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Support type
                <select value={collabForm.supportType} onChange={(e) => setCollabForm({ ...collabForm, supportType: e.target.value })}>
                  {SUPPORT_TYPES.map((t) => (
                    <option key={t} value={t}>{t.replaceAll('_', ' ')}</option>
                  ))}
                </select>
              </label>
              <label>
                Proposed contribution &amp; expected impact
                <textarea required minLength={15} rows={3} value={collabForm.details} onChange={(e) => setCollabForm({ ...collabForm, details: e.target.value })} placeholder="Describe funding, equipment, mentoring, or technical resources…" />
              </label>
              <button type="submit" className="primary" disabled={busy}>
                Submit collaboration request <span>↗</span>
              </button>
            </form>
          </div>

          <aside className="submit-card">
            <p className="eyebrow">PROJECT SUPPORT</p>
            <h3>Offer Direct Project Support</h3>
            {projects.length === 0 ? (
              <p className="muted">No active projects available yet. Projects are created from approved team proposals.</p>
            ) : (
              <form onSubmit={handleCreateSupport} className="stack-form">
                <label>
                  Target project
                  <select required value={supportForm.projectId} onChange={(e) => setSupportForm({ ...supportForm, projectId: e.target.value })}>
                    <option value="">Select project…</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>{p.title}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Support type
                  <select value={supportForm.supportType} onChange={(e) => setSupportForm({ ...supportForm, supportType: e.target.value })}>
                    {SUPPORT_TYPES.map((t) => (
                      <option key={t} value={t}>{t.replaceAll('_', ' ')}</option>
                    ))}
                  </select>
                </label>
                <div className="two-fields">
                  <label>
                    Amount (optional)
                    <input type="number" min="0" step="0.01" value={supportForm.amount} onChange={(e) => setSupportForm({ ...supportForm, amount: e.target.value })} />
                  </label>
                  <label>
                    Currency
                    <input maxLength={3} value={supportForm.currency} onChange={(e) => setSupportForm({ ...supportForm, currency: e.target.value.toUpperCase() })} />
                  </label>
                </div>
                <label>
                  Details
                  <textarea rows={2} value={supportForm.description} onChange={(e) => setSupportForm({ ...supportForm, description: e.target.value })} />
                </label>
                <button type="submit" className="action-btn approve" disabled={busy}>
                  Record support offer
                </button>
              </form>
            )}
          </aside>
        </div>
      )}

      <h3>Collaboration Requests ({collaborations.length})</h3>
      <div className="challenge-list" style={{ marginBottom: 28 }}>
        {collaborations.map((col) => (
          <div className="challenge-card" key={col.id}>
            <div className="card-top">
              <span className="category-pill">
                <i />
                {col.partner.organizationName} · {col.supportType.replaceAll('_', ' ')}
              </span>
              <span className={`status ${col.status === 'ACCEPTED' ? 'status-approved' : ''}`}>{col.status}</span>
            </div>
            <div className="card-body">
              <span className="card-index">→</span>
              <div>
                <h3>{col.challenge.title}</h3>
                <p>{col.details}</p>
              </div>
            </div>
            {isAdmin && (col.status === 'REQUESTED' || col.status === 'UNDER_REVIEW') && (
              <div className="detail-actions">
                <button type="button" className="action-btn approve" disabled={busy} onClick={() => void handleReviewCollab(col.id, 'approve')}>
                  Approve
                </button>
                <button type="button" className="action-btn" disabled={busy} onClick={() => void handleReviewCollab(col.id, 'request-changes')}>
                  Request changes
                </button>
                <button type="button" className="action-btn danger" disabled={busy} onClick={() => void handleReviewCollab(col.id, 'reject')}>
                  Reject
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <h3>Partner Directory ({partners.length})</h3>
      <div className="filters extra-filters" style={{ marginTop: 0, marginBottom: 14 }}>
        <input placeholder="Search partner organizations…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <input placeholder="Filter by industry sector" value={industryFilter} onChange={(e) => setIndustryFilter(e.target.value)} />
      </div>
      {busy && <div className="loading">Loading industry directory…</div>}
      <div className="challenge-list" style={{ marginBottom: 28 }}>
        {partners.map((p, idx) => (
          <div className="challenge-card" key={p.id}>
            <div className="card-top">
              <span className="category-pill">
                <i />
                {p.industry || 'INDUSTRY PARTNER'} {p.organizationType ? `· ${p.organizationType}` : ''}
              </span>
              <span className={`status ${p.verifiedAt ? 'status-approved' : ''}`}>{p.verifiedAt ? 'VERIFIED' : 'UNVERIFIED'}</span>
            </div>
            <div className="card-body">
              <span className="card-index">{String(idx + 1).padStart(2, '0')}</span>
              <div>
                <h3>{p.organizationName}</h3>
                <p>{p.description || 'No organization description yet.'}</p>
              </div>
            </div>
            <div className="card-bottom">
              <span>{p.location || 'Location not specified'} · Expertise: {p.expertise.join(', ') || 'General'}</span>
              <span>{p._count?.requests ?? 0} requests · {p._count?.supports ?? 0} supports</span>
            </div>
          </div>
        ))}
      </div>

      {supports.length > 0 && (
        <div>
          <h3>Partner Support Contributions ({supports.length})</h3>
          <ul className="attachment-list">
            {supports.map((s) => (
              <li key={s.id}>
                <span>
                  <strong>{s.partner.organizationName}</strong> → {s.project.title} ({s.supportType.replaceAll('_', ' ')})
                  {s.amount ? ` · ${s.amount} ${s.currency ?? ''}` : ''}
                </span>
                <span>{s.project.status}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
