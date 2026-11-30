import { useState } from 'react'
import {
  approveGovernmentChallenge,
  getAttachmentDownloadUrl,
  postGovernmentComment,
  rejectGovernmentChallenge,
  requestGovernmentChanges,
  startGovernmentReview,
} from '../api'
import type { GovernmentChallengeDetail } from '../types'
import { AiInsightsPanel } from './AiInsightsPanel'

type Props = {
  token: string
  challenge: GovernmentChallengeDetail
  onClose: () => void
  onUpdated: (updated: GovernmentChallengeDetail, message: string) => void
}

export function GovernmentReviewModal({ token, challenge, onClose, onUpdated }: Props) {
  const [summary, setSummary] = useState('')
  const [priority, setPriority] = useState(challenge.priority)
  const [reason, setReason] = useState('')
  const [commentBody, setCommentBody] = useState('')
  const [isInternal, setIsInternal] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const canStartReview = challenge.status === 'SUBMITTED'
  const canDecide = challenge.status === 'UNDER_REVIEW'

  async function handleStartReview() {
    setBusy(true)
    setError('')
    try {
      const res = await startGovernmentReview(token, challenge.id)
      onUpdated(res.data, 'Challenge moved to UNDER REVIEW.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start review.')
    } finally {
      setBusy(false)
    }
  }

  async function handleApprove() {
    setBusy(true)
    setError('')
    try {
      const res = await approveGovernmentChallenge(token, challenge.id, {
        ...(summary.trim() ? { summary: summary.trim() } : {}),
        priority,
      })
      onUpdated(res.data, 'Challenge approved.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to approve challenge.')
    } finally {
      setBusy(false)
    }
  }

  async function handleRequestChanges() {
    if (reason.trim().length < 10) {
      setError('Please enter at least 10 characters explaining the requested corrections.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const res = await requestGovernmentChanges(token, challenge.id, reason.trim())
      setReason('')
      onUpdated(res.data, 'Corrections requested from citizen.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to request corrections.')
    } finally {
      setBusy(false)
    }
  }

  async function handleReject() {
    if (reason.trim().length < 10) {
      setError('Please enter at least 10 characters for the rejection reason.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const res = await rejectGovernmentChallenge(token, challenge.id, reason.trim())
      setReason('')
      onUpdated(res.data, 'Challenge rejected.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reject challenge.')
    } finally {
      setBusy(false)
    }
  }

  async function handleAddComment(event: React.FormEvent) {
    event.preventDefault()
    if (!commentBody.trim()) return
    setBusy(true)
    setError('')
    try {
      const res = await postGovernmentComment(token, challenge.id, commentBody.trim(), isInternal)
      setCommentBody('')
      onUpdated({ ...challenge, comments: [...challenge.comments, res.data] }, 'Comment added.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to post comment.')
    } finally {
      setBusy(false)
    }
  }

  async function handleDownload(attachmentId: string) {
    setError('')
    try {
      const res = await getAttachmentDownloadUrl(token, challenge.id, attachmentId)
      window.open(res.data.downloadUrl, '_blank', 'noopener,noreferrer')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download attachment.')
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <article className="detail-modal review-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="close" onClick={onClose}>
          ×
        </button>
        <p className="eyebrow">
          {challenge.category.name} · {challenge.status.replaceAll('_', ' ')} · PRIORITY: {challenge.priority}
        </p>
        <h2>{challenge.title}</h2>
        <p className="detail-location">
          Submitted by {challenge.creator.profile?.displayName ?? 'Citizen'} ({challenge.creator.email})
        </p>
        <p className="detail-location">
          ⌖ {[challenge.location?.address, challenge.location?.city, challenge.location?.region, challenge.location?.postalCode, challenge.location?.country].filter(Boolean).join(', ') || 'Location not specified'}
        </p>

        {error && <div className="notice error">{error}</div>}

        <p className="detail-description">{challenge.description}</p>

        {challenge.tags.length > 0 && (
          <div className="tag-row">
            {challenge.tags.map(({ tag }) => (
              <span key={tag.name}>#{tag.name}</span>
            ))}
          </div>
        )}

        {challenge.attachments.length > 0 && (
          <div>
            <h3>Attachments</h3>
            <ul className="attachment-list">
              {challenge.attachments.map((att) => (
                <li key={att.id}>
                  <span>
                    {att.fileName} · {att.mediaType} · {Math.max(1, Math.round(Number(att.sizeBytes) / 1024))} KB
                  </span>
                  <button type="button" className="text-toggle" onClick={() => void handleDownload(att.id)}>
                    Download ↗
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <AiInsightsPanel token={token} challengeId={challenge.id} canManageAi={true} />

        <div className="review-panel">
          <h3>Reviewer Actions</h3>
          {canStartReview && (
            <div className="detail-actions">
              <button type="button" className="primary" disabled={busy} onClick={() => void handleStartReview()}>
                {busy ? 'Starting…' : 'Claim & Start Review'} <span>→</span>
              </button>
            </div>
          )}

          {canDecide && (
            <div className="stack-form">
              <div className="two-fields">
                <label>
                  Set priority
                  <select value={priority} onChange={(e) => setPriority(e.target.value)}>
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="CRITICAL">CRITICAL</option>
                  </select>
                </label>
                <label>
                  Approval note (optional)
                  <input value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Optional approval summary" />
                </label>
              </div>
              <label>
                Rejection reason or requested corrections (min 10 chars for Reject / Request Changes)
                <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Explain why changes are needed or why the submission is rejected…" />
              </label>
              <div className="detail-actions">
                <button type="button" className="action-btn approve" disabled={busy} onClick={() => void handleApprove()}>
                  Approve
                </button>
                <button type="button" className="action-btn" disabled={busy} onClick={() => void handleRequestChanges()}>
                  Request Corrections
                </button>
                <button type="button" className="action-btn danger" disabled={busy} onClick={() => void handleReject()}>
                  Reject
                </button>
              </div>
            </div>
          )}

          {!canStartReview && !canDecide && (
            <p className="muted">No review decision actions are available in status {challenge.status.replaceAll('_', ' ')}.</p>
          )}
        </div>

        <h3>Review History</h3>
        {challenge.reviews.length === 0 ? (
          <p className="muted">No formal review records yet.</p>
        ) : (
          <ol className="history">
            {challenge.reviews.map((rev) => (
              <li key={rev.id}>
                <strong>
                  {rev.decision.replaceAll('_', ' ')} — {rev.reviewer.profile?.displayName ?? 'Reviewer'}
                </strong>
                <span>{new Date(rev.reviewedAt ?? rev.createdAt).toLocaleString()}</span>
                {rev.summary && <p>{rev.summary}</p>}
              </li>
            ))}
          </ol>
        )}

        <h3>Review Comments</h3>
        {challenge.comments.length > 0 && (
          <ul className="attachment-list">
            {challenge.comments.map((c) => (
              <li key={c.id}>
                <div>
                  <strong>{c.author.profile?.displayName ?? 'Reviewer'}</strong>{' '}
                  {c.isInternal && <span className="internal-badge">INTERNAL</span>}
                  <div>{c.body}</div>
                </div>
                <span>{new Date(c.createdAt).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={handleAddComment} className="stack-form" style={{ marginTop: 12 }}>
          <label>
            Add comment
            <textarea rows={2} required value={commentBody} onChange={(e) => setCommentBody(e.target.value)} placeholder="Add a public review comment or internal note…" />
          </label>
          <label className="checkbox-row">
            <input type="checkbox" checked={isInternal} onChange={(e) => setIsInternal(e.target.checked)} />
            Internal reviewer note (hidden from citizens)
          </label>
          <button type="submit" className="action-btn" disabled={busy}>
            Post comment
          </button>
        </form>

        <h3>Status History</h3>
        <ol className="history">
          {challenge.statusHistory.map((entry) => (
            <li key={entry.id}>
              <strong>{entry.toStatus.replaceAll('_', ' ')}</strong>
              <span>{new Date(entry.createdAt).toLocaleString()}</span>
              {entry.reason && <p>{entry.reason}</p>}
            </li>
          ))}
        </ol>
      </article>
    </div>
  )
}
