import { useCallback, useEffect, useState } from 'react'
import { fetchGovernmentChallengeDetail, fetchGovernmentChallenges } from '../api'
import type { Category, Challenge, GovernmentChallengeDetail, GovernmentSummary } from '../types'
import { GovernmentReviewModal } from './GovernmentReviewModal'

type Props = {
  token: string
  categories: Category[]
}

const STATUSES = ['SUBMITTED', 'UNDER_REVIEW', 'NEEDS_INFORMATION', 'APPROVED', 'REJECTED', 'IN_PROGRESS', 'COMPLETED', 'ARCHIVED']
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']
const DECISIONS = ['PENDING', 'APPROVED', 'REJECTED', 'NEEDS_INFORMATION']

export function GovernmentDashboard({ token, categories }: Props) {
  const [challenges, setChallenges] = useState<Challenge[]>([])
  const [summary, setSummary] = useState<GovernmentSummary | null>(null)
  const [selected, setSelected] = useState<GovernmentChallengeDetail | null>(null)
  const [query, setQuery] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [status, setStatus] = useState('')
  const [priority, setPriority] = useState('')
  const [reviewDecision, setReviewDecision] = useState('')
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadQueue = useCallback(async () => {
    setBusy(true)
    setError('')
    try {
      const result = await fetchGovernmentChallenges(token, {
        page: String(page),
        pageSize: '10',
        sort: 'newest',
        ...(query ? { search: query } : {}),
        ...(categoryId ? { categoryId } : {}),
        ...(status ? { status } : {}),
        ...(priority ? { priority } : {}),
        ...(reviewDecision ? { reviewDecision } : {}),
      })
      setChallenges(result.data)
      setPages(Math.max(1, result.pagination.pages))
      setSummary(result.summary)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load government review queue.')
    } finally {
      setBusy(false)
    }
  }, [token, page, query, categoryId, status, priority, reviewDecision])

  useEffect(() => {
    void loadQueue()
  }, [loadQueue])

  async function openDetail(id: string) {
    setError('')
    try {
      const result = await fetchGovernmentChallengeDetail(token, id)
      setSelected(result.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load challenge review details.')
    }
  }

  return (
    <section className="gov-section">
      <div className="section-heading">
        <div>
          <p className="eyebrow">GOVERNMENT REVIEW WORKBENCH</p>
          <h2>Challenge validation &amp; review queue</h2>
        </div>
      </div>

      {summary && (
        <div className="stats-grid">
          <div className="stat-card">
            <span>TOTAL SUBMITTED</span>
            <strong>{summary.totalSubmitted}</strong>
          </div>
          <div className="stat-card">
            <span>PENDING REVIEWS</span>
            <strong>{summary.pendingReviews}</strong>
          </div>
          <div className="stat-card">
            <span>APPROVED</span>
            <strong>{summary.approved}</strong>
          </div>
          <div className="stat-card">
            <span>NEEDS CORRECTIONS</span>
            <strong>{summary.needsInformation}</strong>
          </div>
          <div className="stat-card">
            <span>REJECTED</span>
            <strong>{summary.rejected}</strong>
          </div>
        </div>
      )}

      <div className="filters">
        <label className="search-box">
          <span>⌕</span>
          <input
            placeholder="Search submissions by title or description…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setPage(1)
            }}
          />
        </label>
        <select
          value={categoryId}
          onChange={(e) => {
            setCategoryId(e.target.value)
            setPage(1)
          }}
        >
          <option value="">All categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>
      </div>

      <div className="filters extra-filters">
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value)
            setPage(1)
          }}
        >
          <option value="">Any status</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replaceAll('_', ' ')}
            </option>
          ))}
        </select>
        <select
          value={priority}
          onChange={(e) => {
            setPriority(e.target.value)
            setPage(1)
          }}
        >
          <option value="">Any priority</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <select
          value={reviewDecision}
          onChange={(e) => {
            setReviewDecision(e.target.value)
            setPage(1)
          }}
        >
          <option value="">Any review decision</option>
          {DECISIONS.map((d) => (
            <option key={d} value={d}>
              {d.replaceAll('_', ' ')}
            </option>
          ))}
        </select>
      </div>

      {error && <div className="notice error">{error}</div>}
      {notice && <div className="notice success">{notice}</div>}
      {busy && <div className="loading">Loading review queue…</div>}

      {!busy && challenges.length === 0 && (
        <div className="empty">
          <span>✳</span>
          <h3>No challenges match these filters</h3>
          <p>Adjust your search or status filter to inspect other submissions.</p>
        </div>
      )}

      <div className="challenge-list">
        {challenges.map((item, index) => (
          <button type="button" className="challenge-card" key={item.id} onClick={() => void openDetail(item.id)}>
            <div className="card-top">
              <span className="category-pill">
                <i />
                {item.category.name} · {item.priority}
              </span>
              <span className="card-date">{new Date(item.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
            </div>
            <div className="card-body">
              <span className="card-index">{String((page - 1) * 10 + index + 1).padStart(2, '0')}</span>
              <div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </div>
              <span className="card-arrow">↗</span>
            </div>
            <div className="card-bottom">
              <span>
                ⌖ {[item.location?.city, item.location?.region, item.location?.country].filter(Boolean).join(', ') || 'Location not specified'} · By{' '}
                {item.creator.profile?.displayName ?? 'Citizen'}
              </span>
              <span className={`status status-${item.status.toLowerCase()}`}>{item.status.replaceAll('_', ' ')}</span>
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
        <GovernmentReviewModal
          token={token}
          challenge={selected}
          onClose={() => setSelected(null)}
          onUpdated={(updated, msg) => {
            setSelected(updated)
            setNotice(msg)
            void loadQueue()
          }}
        />
      )}
    </section>
  )
}
