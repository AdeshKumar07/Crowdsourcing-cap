import { useState, type ReactNode } from 'react'
import type { SafeUser } from '../../types'
import { DashboardHeader } from './DashboardHeader'
import { DashboardSidebar } from './DashboardSidebar'
import { DashboardBreadcrumbs } from './DashboardWidgets'
import type { DashboardSectionId, RoleNavItem } from './roleNavigation'

export function DashboardLayout({
  user,
  roleLabel,
  navItems,
  activeSection,
  unreadCount,
  onSelectSection,
  onNavigateHome,
  onSignOut,
  children,
}: {
  user: SafeUser | null
  roleLabel: string
  navItems: RoleNavItem[]
  activeSection: DashboardSectionId
  unreadCount: number
  onSelectSection: (id: DashboardSectionId) => void
  onNavigateHome: () => void
  onSignOut: () => void
  children: ReactNode
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const activeLabel = navItems.find((i) => i.id === activeSection)?.label ?? 'Overview'

  return (
    <div className="app-shell db-shell">
      <DashboardHeader
        user={user}
        roleLabel={roleLabel}
        unreadCount={unreadCount}
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        onOpenNotifications={() => onSelectSection('notifications')}
        onNavigateHome={onNavigateHome}
        onSignOut={onSignOut}
      />

      <div className="db-body">
        <DashboardSidebar
          roleLabel={roleLabel}
          items={navItems}
          activeSection={activeSection}
          mobileOpen={sidebarOpen}
          onSelect={onSelectSection}
          onCloseMobile={() => setSidebarOpen(false)}
        />

        <main className="db-main">
          <div className="db-main-inner">
            <DashboardBreadcrumbs
              items={[
                { label: roleLabel, onClick: () => onSelectSection('overview') },
                { label: activeLabel },
              ]}
            />
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
