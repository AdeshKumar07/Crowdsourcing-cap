import { useCallback, useEffect, useState } from 'react'
import {
  decideAiSuggestion,
  fetchChallengeAiInsights,
  triggerAiAnalysis,
  triggerDuplicateDetection,
  triggerUniversityRecommendation,
} from '../api'
import type { ChallengeAiInsights } from '../types'

type Props = {
  token: string
  challengeId: string
  canManageAi: boolean
}

function reviewLabel(state: string): string {
  return state === 'PENDING' ? 'Pending Human Review' : state
}

export function AiInsightsPanel({ token, challengeId, canManageAi }: Props) {
  const [insights, setInsights] = useState<ChallengeAiInsights | null>(null)
  const [busyAction, setBusyAction] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const res = await fetchChallengeAiInsights(token, challengeId)
      setInsights(res.data)
    } catch {
      // Insights may not exist yet or user may not have access
    }
  }, [token, challengeId])

  useEffect(() => {
    void load()
  }, [load])

  async function runAction(label: string, fn: () => Promise<unknown>) {
    setBusyAction(label)
    setError('')
    try {
      await fn()
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI request failed.')
    } finally {
      setBusyAction('')
    }
  }

  const latest = insights?.classifications[0]
  const hasAnyInsights = Boolean(
    latest || (insights?.duplicateMatches.length ?? 0) > 0 || (insights?.universityMatches.length ?? 0) > 0,
  )

  if (!canManageAi && !hasAnyInsights) {
    return null
  }

  return (
    <div className="review-panel ai-panel">
      <div className="card-top">
        <h3>AI Insights (Advisory Only)</h3>
        <span className="internal-badge">AI SUGGESTED</span>
      </div>

      {canManageAi && (
        <div className="detail-actions" style={{ flexWrap: 'wrap' }}>
          <button
            type="button"
            className="action-btn"
            disabled={Boolean(busyAction)}
            onClick={() => void runAction('analyze', () => triggerAiAnalysis(token, challengeId))}
          >
            {busyAction === 'analyze' ? 'Analyzing…' : 'Classify & Prioritize'}
          </button>
          <button
            type="button"
            className="action-btn"
            disabled={Boolean(busyAction)}
            onClick={() => void runAction('duplicates', () => triggerDuplicateDetection(token, challengeId))}
          >
            {busyAction === 'duplicates' ? 'Checking…' : 'Detect Duplicates'}
          </button>
          <button
            type="button"
            className="action-btn"
            disabled={Boolean(busyAction)}
            onClick={() => void runAction('universities', () => triggerUniversityRecommendation(token, challengeId))}
          >
            {busyAction === 'universities' ? 'Matching…' : 'Recommend Universities'}
          </button>
        </div>
      )}

      {error && <div className="notice error">{error}</div>}

      {latest && (
        <div className="ai-block">
          <p className="detail-location">
            <strong>AI Suggested Category:</strong> {latest.suggestedCategory}
            {latest.confidence !== null && latest.confidence !== undefined
              ? ` (${Math.round(Number(latest.confidence) * 100)}% confidence)`
              : ''}
            {' · '}
            <strong>{reviewLabel(latest.reviewState)}</strong>
          </p>
          {latest.suggestedPriority && (
            <p className="detail-location">
              <strong>AI Suggested Priority:</strong> {latest.suggestedPriority}
            </p>
          )}
          {latest.explanation && <p className="muted">{latest.explanation}</p>}
          {latest.metadata?.impactSummary && (
            <p className="muted">
              <strong>Impact Summary:</strong> {latest.metadata.impactSummary}
            </p>
          )}
          {latest.metadata?.keywords && latest.metadata.keywords.length > 0 && (
            <div className="tag-row" style={{ marginBottom: 8 }}>
              {latest.metadata.keywords.map((kw) => (
                <span key={kw}>#{kw}</span>
              ))}
            </div>
          )}
          {canManageAi && latest.reviewState === 'PENDING' && (
            <div className="detail-actions">
              <button
                type="button"
                className="action-btn approve"
                disabled={Boolean(busyAction)}
                onClick={() => void runAction('accept-cls', () => decideAiSuggestion(token, 'classifications', latest.id, 'ACCEPTED'))}
              >
                Accept Suggestion
              </button>
              <button
                type="button"
                className="action-btn danger"
                disabled={Boolean(busyAction)}
                onClick={() => void runAction('reject-cls', () => decideAiSuggestion(token, 'classifications', latest.id, 'REJECTED'))}
              >
                Dismiss
              </button>
            </div>
          )}
        </div>
      )}

      {insights && insights.duplicateMatches.length > 0 && (
        <div className="ai-block">
          <p className="detail-location">
            <strong>Potential Duplicate Challenges</strong>
          </p>
          <ul className="attachment-list">
            {insights.duplicateMatches.map((m) => (
              <li key={m.id}>
                <span>
                  {m.candidateChallenge.title} ({Math.round(Number(m.similarityScore) * 100)}% match) · {reviewLabel(m.reviewState)}
                </span>
                {canManageAi && m.reviewState === 'PENDING' && (
                  <button
                    type="button"
                    className="text-toggle"
                    onClick={() => void runAction(`dup-${m.id}`, () => decideAiSuggestion(token, 'duplicates', m.id, 'DISMISSED'))}
                  >
                    Dismiss
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {insights && insights.universityMatches.length > 0 && (
        <div className="ai-block">
          <p className="detail-location">
            <strong>Recommended Universities (Advisory)</strong>
          </p>
          <ul className="attachment-list">
            {insights.universityMatches.map((u) => (
              <li key={u.id}>
                <div>
                  <strong>
                    {u.university.name} {u.university.acronym ? `(${u.university.acronym})` : ''} — {Math.round(Number(u.score) * 100)}%
                  </strong>
                  <div>{u.rationale}</div>
                </div>
                <span>{reviewLabel(u.reviewState)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
