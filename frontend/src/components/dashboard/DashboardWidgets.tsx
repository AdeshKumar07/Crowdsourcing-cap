import type { ReactNode } from 'react'
import type { AppRoleCode, NotificationItem } from '../../types'

export function DashboardBreadcrumbs({
  items,
}: {
  items: { label: string; onClick?: () => void }[]
}) {
  return (
    <nav className="db-breadcrumbs" aria-label="Breadcrumb">
      {items.map((item, idx) => (
        <span key={item.label} className="db-crumb">
          {idx > 0 && <i aria-hidden="true">/</i>}
          {item.onClick ? (
            <button type="button" className="text-toggle" onClick={item.onClick}>
              {item.label}
            </button>
          ) : (
            <span>{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  )
}

export function DashboardPageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow: string
  title: string
  subtitle?: string
  actions?: ReactNode
}) {
  return (
    <div className="section-heading db-page-head">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
        {subtitle && <p className="muted db-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="detail-actions">{actions}</div>}
    </div>
  )
}

export function DashboardStatCard({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="stat-card">
      <span>{label}</span>
      <strong>{value}</strong>
      {hint && <small className="db-stat-hint">{hint}</small>}
    </div>
  )
}

export function DashboardChart({
  title,
  items,
}: {
  title: string
  items: { label: string; count: number }[]
}) {
  const max = Math.max(1, ...items.map((i) => i.count))
  return (
    <div className="chart-card">
      <h4>{title}</h4>
      {items.length === 0 ? (
        <p className="muted">No distribution data available yet.</p>
      ) : (
        <div className="bar-list">
          {items.map((item) => (
            <div key={item.label} className="bar-row">
              <span className="bar-label" title={item.label}>
                {item.label}
              </span>
              <div className="bar-track">
                <div
                  className="bar-fill"
                  style={{ width: `${Math.max(4, Math.round((item.count / max) * 100))}%`, background: '#244b3a' }}
                />
              </div>
              <span className="bar-val">{item.count}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function RecentActivity({
  title = 'Recent Activity',
  items,
  emptyText = 'No recent activity recorded.',
}: {
  title?: string
  items: { id: string; title: string; meta: string; badge?: string }[]
  emptyText?: string
}) {
  return (
    <div className="chart-card">
      <h4>{title}</h4>
      {items.length === 0 ? (
        <p className="muted">{emptyText}</p>
      ) : (
        <ul className="attachment-list">
          {items.map((item) => (
            <li key={item.id}>
              <div>
                <strong>{item.title}</strong>
                <span> · {item.meta}</span>
              </div>
              {item.badge && <span className="status">{item.badge}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function NotificationPanel({
  notifications,
  onOpenAll,
}: {
  notifications: NotificationItem[]
  onOpenAll: () => void
}) {
  return (
    <div className="chart-card">
      <div className="db-card-head">
        <h4>Notifications</h4>
        <button type="button" className="text-toggle" onClick={onOpenAll}>
          View all →
        </button>
      </div>
      {notifications.length === 0 ? (
        <p className="muted">You are caught up — no unread alerts.</p>
      ) : (
        <ul className="attachment-list">
          {notifications.slice(0, 5).map((n) => (
            <li key={n.id} className={!n.readAt ? 'notif-unread' : ''}>
              <span>{n.title}</span>
              <span>{new Date(n.createdAt).toLocaleDateString()}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      <p>{description}</p>
      {action && <div className="db-empty-action">{action}</div>}
    </div>
  )
}

export function LoadingState({ message = 'Loading workspace data…' }: { message?: string }) {
  return <div className="loading">{message}</div>
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="notice error">
      <strong>{message}</strong>
      {onRetry && (
        <div style={{ marginTop: 8 }}>
          <button type="button" className="action-btn" onClick={onRetry}>
            Retry
          </button>
        </div>
      )}
    </div>
  )
}

export function AccessDenied({
  requiredRole,
  onReturn,
}: {
  requiredRole?: string
  onReturn: () => void
}) {
  return (
    <section className="gov-section">
      <div className="review-panel">
        <p className="eyebrow">403 · ACCESS RESTRICTED</p>
        <h2>You do not have permission to view this dashboard.</h2>
        <p className="muted">
          {requiredRole
            ? `This workspace requires the ${requiredRole} role verified by your account.`
            : 'Your active account role does not permit access to this route.'}
        </p>
        <div className="detail-actions">
          <button type="button" className="action-btn approve" onClick={onReturn}>
            Return to Your Dashboard
          </button>
        </div>
      </div>
    </section>
  )
}

export function RoleGuard({
  userRoles,
  allowedRoles,
  onReturn,
  children,
}: {
  userRoles: AppRoleCode[] | undefined
  allowedRoles: AppRoleCode[]
  onReturn: () => void
  children: ReactNode
}) {
  if (!userRoles) {
    return <LoadingState message="Verifying account permissions…" />
  }
  if (!allowedRoles.some((r) => userRoles.includes(r))) {
    return <AccessDenied requiredRole={allowedRoles.join(', ')} onReturn={onReturn} />
  }
  return <>{children}</>
}
