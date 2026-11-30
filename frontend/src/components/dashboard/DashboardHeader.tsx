import type { SafeUser } from '../../types'

export function DashboardHeader({
  user,
  roleLabel,
  unreadCount,
  onToggleSidebar,
  onOpenNotifications,
  onNavigateHome,
  onSignOut,
}: {
  user: SafeUser | null
  roleLabel: string
  unreadCount: number
  onToggleSidebar: () => void
  onOpenNotifications: () => void
  onNavigateHome: () => void
  onSignOut: () => void
}) {
  return (
    <header className="topbar db-topbar">
      <div className="db-topbar-left">
        <button
          type="button"
          className="lp-menu-btn db-menu-toggle"
          aria-label="Toggle dashboard sidebar"
          onClick={onToggleSidebar}
        >
          ☰
        </button>
        <a
          className="brand"
          href="/"
          onClick={(e) => {
            e.preventDefault()
            onNavigateHome()
          }}
        >
          <span className="brand-mark small">SC</span>
          <span>
            Challenge<span className="brand-light"> Commons</span>
          </span>
        </a>
      </div>

      <div className="topbar-user">
        <button type="button" className="text-toggle" onClick={onNavigateHome}>
          Home
        </button>
        <button
          type="button"
          className="bell-btn"
          onClick={onOpenNotifications}
          aria-label="Notifications"
          title="Notification center"
        >
          🔔
          {unreadCount > 0 && <span className="bell-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>}
        </button>
        {user && (
          <span className="user-pill" title={`${user.email} (${roleLabel})`}>
            {user.name ?? user.email} · {roleLabel}
          </span>
        )}
        <button
          className="avatar"
          type="button"
          onClick={onSignOut}
          title="Sign out"
          aria-label="Sign out"
        >
          ↪
        </button>
      </div>
    </header>
  )
}
