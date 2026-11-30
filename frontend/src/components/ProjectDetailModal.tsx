import { useState } from 'react'
import {
  createProjectDeliverable,
  createProjectMilestone,
  submitProjectApproval,
  submitProjectTestResult,
  updateProjectDeliverableStatus,
  updateProjectMilestone,
  upsertProjectImplementation,
} from '../api'
import type { ProjectDetail, SafeUser } from '../types'

type Props = {
  token: string
  project: ProjectDetail
  currentUser: SafeUser | null
  onClose: () => void
  onChanged: () => Promise<void>
}

export function ProjectDetailModal({ token, project, currentUser, onClose, onChanged }: Props) {
  const [msTitle, setMsTitle] = useState('')
  const [msDueAt, setMsDueAt] = useState('')
  const [delivTitle, setDelivTitle] = useState('')
  const [delivFile, setDelivFile] = useState('report.pdf')
  const [testTitle, setTestTitle] = useState('')
  const [testOutcome, setTestOutcome] = useState('PASSED')
  const [testSummary, setTestSummary] = useState('')
  const [approvalComment, setApprovalComment] = useState('')
  const [implAgency, setImplAgency] = useState(project.implementation?.implementingAgency ?? '')
  const [implStatus, setImplStatus] = useState(project.implementation?.status ?? 'PLANNED')
  const [implNotes, setImplNotes] = useState(project.implementation?.notes ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const canReview = Boolean(
    currentUser?.roles.some((r) => r === 'FACULTY_MENTOR' || r === 'UNIVERSITY_ADMIN' || r === 'PLATFORM_ADMIN'),
  )

  async function run(fn: () => Promise<unknown>) {
    setBusy(true)
    setError('')
    try {
      await fn()
      await onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <article className="detail-modal review-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="close" onClick={onClose}>×</button>
        <p className="eyebrow">
          {project.proposal.team.university.name} · {project.proposal.team.name} · {project.status}
        </p>
        <h2>{project.title}</h2>
        <p className="detail-location">Challenge: {project.proposal.challenge.title}</p>

        {error && <div className="notice error">{error}</div>}

        <div className="review-panel">
          <h3>Progress Summary</h3>
          <p className="detail-location">
            Milestones: {project.progress.completedMilestones}/{project.progress.totalMilestones} ({project.progress.milestoneCompletionPercent}%)
            {project.progress.overdueMilestones > 0 ? ` · ${project.progress.overdueMilestones} overdue` : ''}
            {' · '}Deliverables accepted: {project.progress.acceptedDeliverables}/{project.progress.totalDeliverables}
            {' · '}Tests passed: {project.progress.testsPassed}/{project.progress.testsTotal}
          </p>
        </div>

        <p className="detail-description">{project.description || 'No description provided.'}</p>

        <h3>Milestones ({project.milestones.length})</h3>
        <ul className="attachment-list">
          {project.milestones.map((m) => (
            <li key={m.id}>
              <span>
                #{m.sequence} <strong>{m.title}</strong> · {m.status}
                {m.dueAt ? ` · Due ${new Date(m.dueAt).toLocaleDateString()}` : ''}
              </span>
              {m.status !== 'COMPLETED' && (
                <button
                  type="button"
                  className="text-toggle"
                  disabled={busy}
                  onClick={() => void run(() => updateProjectMilestone(token, project.id, m.id, 'COMPLETED'))}
                >
                  Mark completed
                </button>
              )}
            </li>
          ))}
        </ul>
        <form
          className="two-fields"
          style={{ marginTop: 10 }}
          onSubmit={(e) => {
            e.preventDefault()
            if (!msTitle.trim()) return
            void run(async () => {
              await createProjectMilestone(token, project.id, {
                title: msTitle.trim(),
                ...(msDueAt ? { dueAt: new Date(msDueAt).toISOString() } : {}),
              })
              setMsTitle('')
              setMsDueAt('')
            })
          }}
        >
          <input placeholder="New milestone title…" value={msTitle} onChange={(e) => setMsTitle(e.target.value)} />
          <div style={{ display: 'flex', gap: 6 }}>
            <input type="date" value={msDueAt} onChange={(e) => setMsDueAt(e.target.value)} />
            <button type="submit" className="action-btn" disabled={busy}>Add</button>
          </div>
        </form>

        <h3>Deliverables ({project.deliverables.length})</h3>
        <ul className="attachment-list">
          {project.deliverables.map((d) => (
            <li key={d.id}>
              <span>
                <strong>{d.title}</strong> ({d.status}) · {d.mediaType}
              </span>
              {canReview && d.status === 'SUBMITTED' && (
                <button
                  type="button"
                  className="text-toggle"
                  disabled={busy}
                  onClick={() => void run(() => updateProjectDeliverableStatus(token, project.id, d.id, 'ACCEPTED'))}
                >
                  Accept
                </button>
              )}
            </li>
          ))}
        </ul>
        <form
          className="two-fields"
          style={{ marginTop: 10 }}
          onSubmit={(e) => {
            e.preventDefault()
            if (!delivTitle.trim()) return
            void run(async () => {
              await createProjectDeliverable(token, project.id, {
                title: delivTitle.trim(),
                fileName: delivFile || 'deliverable.pdf',
                mediaType: 'application/pdf',
                sizeBytes: 1024,
              })
              setDelivTitle('')
            })
          }}
        >
          <input placeholder="Deliverable title…" value={delivTitle} onChange={(e) => setDelivTitle(e.target.value)} />
          <div style={{ display: 'flex', gap: 6 }}>
            <input placeholder="Filename" value={delivFile} onChange={(e) => setDelivFile(e.target.value)} />
            <button type="submit" className="action-btn" disabled={busy}>Submit</button>
          </div>
        </form>

        <h3>Testing &amp; Validation ({project.testResults.length})</h3>
        <ul className="attachment-list">
          {project.testResults.map((t) => (
            <li key={t.id}>
              <span>
                <strong>{t.metadata?.title || 'Test Run'}</strong> · {t.outcome} — {t.summary}
              </span>
              <span>{new Date(t.testedAt).toLocaleDateString()}</span>
            </li>
          ))}
        </ul>
        <form
          className="stack-form review-panel"
          style={{ marginTop: 10 }}
          onSubmit={(e) => {
            e.preventDefault()
            if (!testTitle.trim() || !testSummary.trim()) return
            void run(async () => {
              await submitProjectTestResult(token, project.id, {
                title: testTitle.trim(),
                outcome: testOutcome,
                summary: testSummary.trim(),
              })
              setTestTitle('')
              setTestSummary('')
            })
          }}
        >
          <div className="two-fields">
            <input required placeholder="Test title…" value={testTitle} onChange={(e) => setTestTitle(e.target.value)} />
            <select value={testOutcome} onChange={(e) => setTestOutcome(e.target.value)}>
              <option value="PASSED">PASSED</option>
              <option value="FAILED">FAILED</option>
              <option value="BLOCKED">BLOCKED</option>
              <option value="NOT_RUN">NOT RUN</option>
            </select>
          </div>
          <input required placeholder="Test summary & actual result…" value={testSummary} onChange={(e) => setTestSummary(e.target.value)} />
          <button type="submit" className="action-btn" disabled={busy}>Record test result</button>
        </form>

        <h3>Approvals ({project.approvals.length})</h3>
        <ol className="history">
          {project.approvals.map((a) => (
            <li key={a.id}>
              <strong>{a.decision} — {a.approver.profile?.displayName ?? 'Reviewer'}</strong>
              <span>{new Date(a.createdAt).toLocaleString()}</span>
              {a.comments && <p>{a.comments}</p>}
            </li>
          ))}
        </ol>
        {canReview && (
          <div className="stack-form" style={{ marginTop: 10 }}>
            <input placeholder="Approval / revision comments…" value={approvalComment} onChange={(e) => setApprovalComment(e.target.value)} />
            <div className="detail-actions">
              <button type="button" className="action-btn approve" disabled={busy} onClick={() => void run(() => submitProjectApproval(token, project.id, 'APPROVED', approvalComment || undefined))}>
                Approve Project
              </button>
              <button type="button" className="action-btn" disabled={busy} onClick={() => void run(() => submitProjectApproval(token, project.id, 'NEEDS_REVISION', approvalComment))}>
                Request Revision
              </button>
              <button type="button" className="action-btn danger" disabled={busy} onClick={() => void run(() => submitProjectApproval(token, project.id, 'REJECTED', approvalComment))}>
                Reject
              </button>
            </div>
          </div>
        )}

        <h3>Implementation Tracking</h3>
        <form
          className="stack-form review-panel"
          onSubmit={(e) => {
            e.preventDefault()
            void run(() =>
              upsertProjectImplementation(token, project.id, {
                ...(implAgency ? { implementingAgency: implAgency } : {}),
                status: implStatus,
                ...(implNotes ? { notes: implNotes } : {}),
              }),
            )
          }}
        >
          <div className="two-fields">
            <label>
              Implementing agency / partner
              <input value={implAgency} onChange={(e) => setImplAgency(e.target.value)} placeholder="Municipal / University / Partner org" />
            </label>
            <label>
              Implementation status
              <select value={implStatus} onChange={(e) => setImplStatus(e.target.value)}>
                <option value="PLANNED">PLANNED</option>
                <option value="APPROVED">APPROVED</option>
                <option value="IN_PROGRESS">IN PROGRESS</option>
                <option value="PAUSED">PAUSED</option>
                <option value="IMPLEMENTED">IMPLEMENTED</option>
                <option value="CANCELLED">CANCELLED</option>
              </select>
            </label>
          </div>
          <label>
            Deployment notes
            <textarea rows={2} value={implNotes} onChange={(e) => setImplNotes(e.target.value)} />
          </label>
          <button type="submit" className="action-btn" disabled={busy}>
            Save implementation status
          </button>
        </form>
      </article>
    </div>
  )
}
