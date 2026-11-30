import { useState } from 'react'
import {
  addUniversityDepartment,
  addUniversityExpertise,
  addUniversityMembership,
  deleteUniversityDepartment,
  deleteUniversityExpertise,
  deleteUniversityMembership,
  updateUniversity,
} from '../api'
import type { UniversityDetail } from '../types'

type Props = {
  token: string
  university: UniversityDetail
  onClose: () => void
  onChanged: () => Promise<void>
}

export function UniversityProfileModal({ token, university, onClose, onChanged }: Props) {
  const [editingProfile, setEditingProfile] = useState(false)
  const [name, setName] = useState(university.name)
  const [acronym, setAcronym] = useState(university.acronym ?? '')
  const [country, setCountry] = useState(university.country)
  const [region, setRegion] = useState(university.region ?? '')
  const [websiteUrl, setWebsiteUrl] = useState(university.websiteUrl ?? '')
  const [description, setDescription] = useState(university.description ?? '')

  const [deptName, setDeptName] = useState('')
  const [expName, setExpName] = useState('')
  const [memberEmail, setMemberEmail] = useState('')
  const [memberRole, setMemberRole] = useState('FACULTY')
  const [memberDeptId, setMemberDeptId] = useState('')
  const [memberTitle, setMemberTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run(fn: () => Promise<unknown>) {
    setBusy(true)
    setError('')
    try {
      await fn()
      await onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operation failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <article className="detail-modal review-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="close" onClick={onClose}>
          ×
        </button>
        <p className="eyebrow">
          {university.acronym || 'UNIVERSITY'} · {[university.region, university.country].filter(Boolean).join(', ')}
        </p>
        <h2>{university.name}</h2>
        {university.websiteUrl && (
          <p className="detail-location">
            <a href={university.websiteUrl} target="_blank" rel="noreferrer">
              {university.websiteUrl} ↗
            </a>
          </p>
        )}

        {error && <div className="notice error">{error}</div>}

        {university.canManage && (
          <div className="detail-actions">
            <button type="button" className="action-btn" onClick={() => setEditingProfile(!editingProfile)}>
              {editingProfile ? 'Cancel edit' : 'Edit institutional profile'}
            </button>
          </div>
        )}

        {editingProfile && university.canManage && (
          <form
            className="review-panel stack-form"
            onSubmit={(e) => {
              e.preventDefault()
              void run(async () => {
                await updateUniversity(token, university.id, {
                  name,
                  acronym: acronym || null,
                  country,
                  region: region || null,
                  websiteUrl: websiteUrl || null,
                  description: description || null,
                })
                setEditingProfile(false)
              })
            }}
          >
            <div className="two-fields">
              <label>
                Name
                <input required value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <label>
                Acronym
                <input value={acronym} onChange={(e) => setAcronym(e.target.value)} />
              </label>
            </div>
            <div className="two-fields">
              <label>
                Country
                <input required value={country} onChange={(e) => setCountry(e.target.value)} />
              </label>
              <label>
                Region
                <input value={region} onChange={(e) => setRegion(e.target.value)} />
              </label>
            </div>
            <label>
              Website URL
              <input type="url" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} />
            </label>
            <label>
              Description
              <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
            </label>
            <button type="submit" className="primary" disabled={busy}>
              Save profile <span>↗</span>
            </button>
          </form>
        )}

        <p className="detail-description">{university.description || 'No institutional description provided.'}</p>

        <h3>Departments ({university.departments.length})</h3>
        <ul className="attachment-list">
          {university.departments.map((d) => (
            <li key={d.id}>
              <span>{d.name}</span>
              {university.canManage && (
                <button
                  type="button"
                  className="text-toggle"
                  disabled={busy}
                  onClick={() => void run(() => deleteUniversityDepartment(token, university.id, d.id))}
                >
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
        {university.canManage && (
          <form
            className="two-fields"
            style={{ marginTop: 10 }}
            onSubmit={(e) => {
              e.preventDefault()
              if (!deptName.trim()) return
              void run(async () => {
                await addUniversityDepartment(token, university.id, deptName.trim())
                setDeptName('')
              })
            }}
          >
            <input placeholder="Add department name…" value={deptName} onChange={(e) => setDeptName(e.target.value)} />
            <button type="submit" className="action-btn" disabled={busy}>
              Add department
            </button>
          </form>
        )}

        <h3>Expertise &amp; Research Areas ({university.expertise.length})</h3>
        <div className="tag-row">
          {university.expertise.map((exp) => (
            <span key={exp.id}>
              {exp.name}
              {university.canManage && (
                <button
                  type="button"
                  style={{ border: 0, background: 'transparent', marginLeft: 6, color: '#9b3d32' }}
                  onClick={() => void run(() => deleteUniversityExpertise(token, university.id, exp.id))}
                >
                  ×
                </button>
              )}
            </span>
          ))}
        </div>
        {university.canManage && (
          <form
            className="two-fields"
            style={{ marginTop: 10 }}
            onSubmit={(e) => {
              e.preventDefault()
              if (!expName.trim()) return
              void run(async () => {
                await addUniversityExpertise(token, university.id, expName.trim())
                setExpName('')
              })
            }}
          >
            <input placeholder="Add expertise area…" value={expName} onChange={(e) => setExpName(e.target.value)} />
            <button type="submit" className="action-btn" disabled={busy}>
              Add expertise
            </button>
          </form>
        )}

        <h3>Memberships ({university.memberships.length})</h3>
        <ul className="attachment-list">
          {university.memberships.map((m) => (
            <li key={m.id}>
              <span>
                {m.user.profile?.displayName ?? m.user.email ?? 'Member'} · {m.role}
                {m.department ? ` · ${m.department.name}` : ''}
                {m.title ? ` (${m.title})` : ''}
              </span>
              {university.canManage && (
                <button
                  type="button"
                  className="text-toggle"
                  disabled={busy}
                  onClick={() => void run(() => deleteUniversityMembership(token, university.id, m.id))}
                >
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
        {university.canManage && (
          <form
            className="stack-form review-panel"
            style={{ marginTop: 12 }}
            onSubmit={(e) => {
              e.preventDefault()
              void run(async () => {
                await addUniversityMembership(token, university.id, {
                  email: memberEmail,
                  role: memberRole,
                  ...(memberDeptId ? { departmentId: memberDeptId } : {}),
                  ...(memberTitle ? { title: memberTitle } : {}),
                })
                setMemberEmail('')
                setMemberTitle('')
              })
            }}
          >
            <div className="two-fields">
              <label>
                User email
                <input type="email" required value={memberEmail} onChange={(e) => setMemberEmail(e.target.value)} placeholder="member@university.edu" />
              </label>
              <label>
                Membership role
                <select value={memberRole} onChange={(e) => setMemberRole(e.target.value)}>
                  <option value="FACULTY">FACULTY</option>
                  <option value="STUDENT">STUDENT</option>
                  <option value="RESEARCHER">RESEARCHER</option>
                  <option value="STAFF">STAFF</option>
                  <option value="ADMINISTRATOR">ADMINISTRATOR</option>
                </select>
              </label>
            </div>
            <div className="two-fields">
              <label>
                Department (optional)
                <select value={memberDeptId} onChange={(e) => setMemberDeptId(e.target.value)}>
                  <option value="">None</option>
                  {university.departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Title (optional)
                <input value={memberTitle} onChange={(e) => setMemberTitle(e.target.value)} placeholder="e.g. Associate Professor" />
              </label>
            </div>
            <button type="submit" className="action-btn" disabled={busy}>
              Add member
            </button>
          </form>
        )}

        {university.aiMatches.length > 0 && (
          <div>
            <h3>AI-Recommended Challenge Matches (Advisory)</h3>
            <ul className="attachment-list">
              {university.aiMatches.map((m) => (
                <li key={m.id}>
                  <div>
                    <strong>
                      {m.challenge.title} ({Math.round(Number(m.score) * 100)}% match)
                    </strong>
                    {m.rationale && <div>{m.rationale}</div>}
                  </div>
                  <span>{m.reviewState}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </article>
    </div>
  )
}
