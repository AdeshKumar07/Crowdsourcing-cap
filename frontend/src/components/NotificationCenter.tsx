import { useCallback, useEffect, useState } from 'react'
import { deleteNotification, fetchNotifications, markAllNotificationsRead, markNotificationRead } from '../api'
import type { NotificationItem } from '../types'

type Props = {
  token: string
  onUnreadCountChange: (count: number) => void
  onNavigate: (target: { view: 'community' | 'teams' | 'industry' | 'projects'; challengeId?: string }) => void
}

const NOTIFICATION_TYPES = [
  'CHALLENGE_UPDATE',
  'REVIEW_UPDATE',
  'TEAM_INVITATION',
  'PROPOSAL_UPDATE',
  'PROJECT_UPDATE',
  'COLLABORATION_UPDATE',
  'SYSTEM',
]

export function NotificationCenter({ token, onUnreadCountChange, onNavigate }: Props) {
  const [items, setItems] = useState<NotificationItem[]>([])
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [typeFilter, setTypeFilter] = useState('')
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setBusy(true)
    setError('')
    try {
      const res = await fetchNotifications(token, {
        page: String(page),
        pageSize: '15',
        ...(unreadOnly ? { unreadOnly: 'true' } : {}),
        ...(typeFilter ? { type: typeFilter } : {}),
      })
      setItems(res.data)
      setPages(Math.max(1, res.pagination.pages))
      onUnreadCountChange(res.unreadCount)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load notifications.')
    } finally {
      setBusy(false)
    }
  }, [token, page, unreadOnly, typeFilter, onUnreadCountChange])

  useEffect(() => {
    void load()
  }, [load])

  async function handleOpen(item: NotificationItem) {
    if (!item.readAt) {
      await markNotificationRead(token, item.id).catch(() => undefined)
      void load()
    }
    const data = item.data ?? {}
    if (typeof data.projectId === 'string') {
      onNavigate({ view: 'projects' })
    } else if (typeof data.teamId === 'string') {
      onNavigate({ view: 'teams' })
    } else if (typeof data.collaborationId === 'string') {
      onNavigate({ view: 'industry' })
    } else if (typeof data.challengeId === 'string') {
      onNavigate({ view: 'community', challengeId: data.challengeId })
    }
  }

  async function handleMarkAllRead() {
    setBusy(true)
    setError('')
    try {
      await markAllNotificationsRead(token)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark notifications as read.')
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(id: string) {
    setBusy(true)
    setError('')
    try {
      await deleteNotification(token, id)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete notification.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="gov-section">
      <div className="section-heading">
        <div>
          <p className="eyebrow">IN-APP ALERTS</p>
          <h2>Notification center</h2>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="action-btn" disabled={busy} onClick={() => void load()}>
            Refresh
          </button>
          <button type="button" className="action-btn approve" disabled={busy} onClick={() => void handleMarkAllRead()}>
            Mark all as read
          </button>
        </div>
      </div>

      <div className="filters extra-filters" style={{ marginTop: 0, marginBottom: 18 }}>
        <select
          value={unreadOnly ? 'unread' : 'all'}
          onChange={(e) => {
            setUnreadOnly(e.target.value === 'unread')
            setPage(1)
          }}
        >
          <option value="all">All notifications</option>
          <option value="unread">Unread only</option>
        </select>
        <select
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value)
            setPage(1)
          }}
        >
          <option value="">All types</option>
          {NOTIFICATION_TYPES.map((t) => (
            <option key={t} value={t}>
              {t.replaceAll('_', ' ')}
            </option>
          ))}
        </select>
      </div>

      {error && <div className="notice error">{error}</div>}
      {busy && <div className="loading">Loading notifications…</div>}

      {!busy && items.length === 0 && (
        <div className="empty">
          <span>✳</span>
          <h3>No notifications</h3>
          <p>{unreadOnly ? 'You are all caught up.' : 'Activity updates will appear here as you collaborate.'}</p>
        </div>
      )}

      <div className="challenge-list">
        {items.map((item) => (
          <div className={`challenge-card ${!item.readAt ? 'notif-unread' : ''}`} key={item.id}>
            <div className="card-top">
              <span className="category-pill">
                <i />
                {item.type.replaceAll('_', ' ')}
              </span>
              <span className="card-date">{new Date(item.createdAt).toLocaleString()}</span>
            </div>
            <div className="card-body">
              <span className="card-index">{item.readAt ? '✓' : '●'}</span>
              <div>
                <h3>{item.title}</h3>
                {item.body && <p>{item.body}</p>}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="text-toggle" onClick={() => void handleOpen(item)}>
                  Open ↗
                </button>
                <button type="button" className="text-toggle" style={{ color: '#9b3d32' }} onClick={() => void handleDelete(item.id)}>
                  Delete
                </button>
              </div>
            </div>
          </div>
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
    </section>
  )
}
