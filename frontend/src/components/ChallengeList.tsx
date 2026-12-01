import { useEffect, useState } from 'react'
import type { Category, Challenge } from '../types'

type Props = {
  challenges: Challenge[]
  categories: Category[]
  mine: boolean
  query: string
  categoryId: string
  filterStatus: string
  filterPriority: string
  filterLocation: string
  page: number
  pages: number
  busy: boolean
  error: string
  notice: string
  onToggleMine: (mine: boolean) => void
  onQueryChange: (value: string) => void
  onCategoryChange: (value: string) => void
  onStatusChange: (value: string) => void
  onPriorityChange: (value: string) => void
  onLocationChange: (value: string) => void
  onPageChange: (page: number) => void
  onOpenChallenge: (id: string) => void
}

const STATUSES = ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'NEEDS_INFORMATION', 'APPROVED', 'REJECTED', 'IN_PROGRESS', 'COMPLETED', 'ARCHIVED']
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']

export function ChallengeList({
  challenges,
  categories,
  mine,
  query,
  categoryId,
  filterStatus,
  filterPriority,
  filterLocation,
  page,
  pages,
  busy,
  error,
  notice,
  onToggleMine,
  onQueryChange,
  onCategoryChange,
  onStatusChange,
  onPriorityChange,
  onLocationChange,
  onPageChange,
  onOpenChallenge,
}: Props) {
  const [draftQuery, setDraftQuery] = useState(query)
  const [draftLocation, setDraftLocation] = useState(filterLocation)

  useEffect(() => {
    setDraftQuery(query)
  }, [query])

  useEffect(() => {
    setDraftLocation(filterLocation)
  }, [filterLocation])

  useEffect(() => {
    if (draftQuery === query) return
    const timer = window.setTimeout(() => onQueryChange(draftQuery), 300)
    return () => window.clearTimeout(timer)
  }, [draftQuery, query, onQueryChange])

  useEffect(() => {
    if (draftLocation === filterLocation) return
    const timer = window.setTimeout(() => onLocationChange(draftLocation), 300)
    return () => window.clearTimeout(timer)
  }, [draftLocation, filterLocation, onLocationChange])

  return (
    <div className="feed-column">
      <div className="section-heading">
        <div>
          <p className="eyebrow">{mine ? 'MY SUBMISSIONS' : 'FROM THE COMMUNITY'}</p>
          <h2>
            {mine ? 'Your challenges' : 'Challenges to explore'} <span className="count">{challenges.length}</span>
          </h2>
        </div>
        <button type="button" className={`text-toggle ${mine ? 'selected-toggle' : ''}`} onClick={() => onToggleMine(!mine)}>
          {mine ? 'Show all challenges ↗' : 'My submissions ↗'}
        </button>
      </div>

      <div className="filters">
        <label className="search-box">
          <span>⌕</span>
          <input placeholder="Search problems, places or ideas…" value={draftQuery} onChange={(e) => setDraftQuery(e.target.value)} />
        </label>
        <select value={categoryId} onChange={(e) => onCategoryChange(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </div>

      <div className="filters extra-filters">
        <select value={filterStatus} onChange={(e) => onStatusChange(e.target.value)}>
          <option value="">Any status</option>
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {status.replaceAll('_', ' ')}
            </option>
          ))}
        </select>
        <select value={filterPriority} onChange={(e) => onPriorityChange(e.target.value)}>
          <option value="">Any priority</option>
          {PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {priority}
            </option>
          ))}
        </select>
        <input aria-label="Filter by location" placeholder="City or region" value={draftLocation} onChange={(e) => setDraftLocation(e.target.value)} />
      </div>

      {error && <div className="notice error">{error}</div>}
      {notice && <div className="notice success">{notice}</div>}
      {busy && <div className="loading">Refreshing community challenges…</div>}

      {!busy && challenges.length === 0 && (
        <div className="empty">
          <span>✳</span>
          <h3>No challenges found yet</h3>
          <p>{mine ? 'You have not submitted any challenges matching these filters.' : 'Try another search, or be the first to share what needs to change.'}</p>
        </div>
      )}

      <div className="challenge-list">
        {challenges.map((item, index) => (
          <button type="button" className="challenge-card" key={item.id} onClick={() => onOpenChallenge(item.id)}>
            <div className="card-top">
              <span className="category-pill">
                <i />
                {item.category.name}
              </span>
              <span className="card-date">{new Date(item.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
            </div>
            <div className="card-body">
              <span className="card-index">{String((page - 1) * 9 + index + 1).padStart(2, '0')}</span>
              <div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </div>
              <span className="card-arrow">↗</span>
            </div>
            <div className="card-bottom">
              <span>⌖ {[item.location?.city, item.location?.region, item.location?.country].filter(Boolean).join(', ') || 'Location not specified'}</span>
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
          <button type="button" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
            ←
          </button>
          <button type="button" disabled={page >= pages} onClick={() => onPageChange(page + 1)}>
            →
          </button>
        </div>
      </div>
    </div>
  )
}
