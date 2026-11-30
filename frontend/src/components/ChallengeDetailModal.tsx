import { useState } from 'react'
import { archiveChallenge, getAttachmentDownloadUrl, resubmitChallenge } from '../api'
import type { Challenge, SafeUser } from '../types'
import { AiInsightsPanel } from './AiInsightsPanel'

type Props = {
  token: string
  challenge: Challenge
  currentUser: SafeUser | null
  onClose: () => void
  onEdit: (challenge: Challenge) => void
  onArchived: (id: string) => void
  onResubmitted: (updated: Challenge) => void
}

export function ChallengeDetailModal({ token, challenge, currentUser, onClose, onEdit, onArchived, onResubmitted }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const isOwner = Boolean(currentUser && (challenge.creatorId === currentUser.id || challenge.creator.id === currentUser.id))
  const isCitizen = Boolean(currentUser?.roles.includes('CITIZEN'))
  const canEdit = isOwner && isCitizen && (challenge.status === 'DRAFT' || challenge.status === 'NEEDS_INFORMATION')
  const canResubmit = isOwner && isCitizen && challenge.status === 'NEEDS_INFORMATION'
  const canArchive = isOwner && isCitizen && (challenge.status === 'DRAFT' || challenge.status === 'SUBMITTED')

  async function handleResubmit() {
    setBusy(true)
    setError('')
    try {
      const result = await resubmitChallenge(token, challenge.id)
      onResubmitted(result.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resubmit challenge.')
    } finally {
      setBusy(false)
    }
  }

  async function handleArchive() {
    if (!window.confirm('Archive this challenge? It will no longer appear in active submissions.')) return
    setBusy(true)
    setError('')
    try {
      await archiveChallenge(token, challenge.id)
      onArchived(challenge.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to archive challenge.')
    } finally {
      setBusy(false)
    }
  }

  async function handleDownload(attachmentId: string) {
    setError('')
    try {
      const result = await getAttachmentDownloadUrl(token, challenge.id, attachmentId)
      window.open(result.data.downloadUrl, '_blank', 'noopener,noreferrer')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch attachment download link.')
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <article className="detail-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="close" onClick={onClose}>
          ×
        </button>
        <p className="eyebrow">
          {challenge.category.name} · {challenge.status.replaceAll('_', ' ')}
        </p>
        <h2>{challenge.title}</h2>
        <p className="detail-location">
          ⌖ {[challenge.location?.address, challenge.location?.city, challenge.location?.region, challenge.location?.postalCode, challenge.location?.country].filter(Boolean).join(', ') || 'Location not specified'}
        </p>
        <p className="detail-location">
          Priority: {challenge.priority} · Submitted by {challenge.creator.profile?.displayName ?? 'Community member'}
        </p>

        {error && <div className="notice error">{error}</div>}

        {(canEdit || canResubmit || canArchive) && (
          <div className="detail-actions">
            {canEdit && (
              <button type="button" className="action-btn" onClick={() => onEdit(challenge)}>
                Edit challenge
              </button>
            )}
            {canResubmit && (
              <button type="button" className="action-btn approve" disabled={busy} onClick={() => void handleResubmit()}>
                {busy ? 'Resubmitting…' : 'Resubmit for review'}
              </button>
            )}
            {canArchive && (
              <button type="button" className="action-btn danger" disabled={busy} onClick={() => void handleArchive()}>
                {busy ? 'Archiving…' : 'Archive challenge'}
              </button>
            )}
          </div>
        )}

        <p className="detail-description">{challenge.description}</p>

        {challenge.tags.length > 0 && (
          <div className="tag-row">
            {challenge.tags.map(({ tag }) => (
              <span key={tag.name}>#{tag.name}</span>
            ))}
          </div>
        )}

        <AiInsightsPanel token={token} challengeId={challenge.id} canManageAi={false} />

        <h3>Submission history</h3>
        <ol className="history">
          {challenge.statusHistory.map((entry) => (
            <li key={entry.id}>
              <strong>{entry.toStatus.replaceAll('_', ' ')}</strong>
              <span>{new Date(entry.createdAt).toLocaleString()}</span>
              {entry.reason && <p>{entry.reason}</p>}
            </li>
          ))}
        </ol>

        {challenge.attachments.length > 0 && (
          <div>
            <h3>Attachments</h3>
            <ul className="attachment-list">
              {challenge.attachments.map((attachment) => (
                <li key={attachment.id}>
                  <span>
                    {attachment.fileName} · {attachment.mediaType} · {Math.max(1, Math.round(Number(attachment.sizeBytes) / 1024))} KB
                  </span>
                  <button type="button" className="text-toggle" onClick={() => void handleDownload(attachment.id)}>
                    Download ↗
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </article>
    </div>
  )
}
