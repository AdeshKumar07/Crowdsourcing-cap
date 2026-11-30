import type { DashboardSectionId, RoleNavItem } from './roleNavigation'

export function DashboardSidebar({
  roleLabel,
  items,
  activeSection,
  mobileOpen,
  onSelect,
  onCloseMobile,
}: {
  roleLabel: string
  items: RoleNavItem[]
  activeSection: DashboardSectionId
  mobileOpen: boolean
  onSelect: (id: DashboardSectionId) => void
  onCloseMobile: () => void
}) {
  return (
    <aside className={`db-sidebar ${mobileOpen ? 'open' : ''}`} aria-label="Dashboard navigation">
      <div className="db-sidebar-role">
        <span className="eyebrow">ACTIVE WORKSPACE</span>
        <strong>{roleLabel}</strong>
      </div>
      <nav className="db-sidebar-nav">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`db-sidebar-link ${activeSection === item.id ? 'active' : ''}`}
            onClick={() => {
              onSelect(item.id)
              onCloseMobile()
            }}
          >
            {item.label}
          </button>
        ))}
      </nav>
    </aside>
  )
}
