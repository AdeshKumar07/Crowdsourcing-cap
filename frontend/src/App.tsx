import { useCallback, useEffect, useState } from 'react'
import { fetchCategories, fetchChallenge, fetchChallenges, fetchMe, fetchStorageStatus, fetchUnreadNotificationCount } from './api'
import { AnalyticsDashboard } from './components/AnalyticsDashboard'
import { AuthScreen } from './components/AuthScreen'
import { ChallengeDetailModal } from './components/ChallengeDetailModal'
import { ChallengeList } from './components/ChallengeList'
import { EditChallengeModal } from './components/EditChallengeModal'
import { ErrorBoundary } from './components/ErrorBoundary'
import { GovernmentDashboard } from './components/GovernmentDashboard'
import { IndustryPortal } from './components/IndustryPortal'
import { LandingPage } from './components/LandingPage'
import { MentorPortal } from './components/MentorPortal'
import { NotificationCenter } from './components/NotificationCenter'
import { PlatformChatbot } from './components/PlatformChatbot'
import { ProjectsPortal } from './components/ProjectsPortal'
import { StudentPortal } from './components/StudentPortal'
import { SubmitChallenge } from './components/SubmitChallenge'
import { TeamsHub } from './components/TeamsHub'
import { UniversityDirectory } from './components/UniversityDirectory'
import { SystemMonitoringDashboard } from './components/admin/SystemMonitoringDashboard'
import { DashboardLayout } from './components/dashboard/DashboardLayout'
import {
  DashboardPageHeader,
  LoadingState,
  RoleGuard,
} from './components/dashboard/DashboardWidgets'
import {
  ROLE_META,
  dashboardPathForRole,
  isSuperAdminUser,
  primaryRoleForUser,
  roleFromDashboardPath,
  type DashboardSectionId,
} from './components/dashboard/roleNavigation'
import { AdminCategoriesPanel } from './components/dashboards/AdminCategoriesPanel'
import { AdminOverview } from './components/dashboards/AdminOverview'
import { AdminUsersPanel } from './components/dashboards/AdminUsersPanel'
import { CitizenOverview } from './components/dashboards/CitizenOverview'
import { GovernmentOverview } from './components/dashboards/GovernmentOverview'
import { IndustryOverview } from './components/dashboards/IndustryOverview'
import { MentorOverview } from './components/dashboards/MentorOverview'
import { StudentOverview } from './components/dashboards/StudentOverview'
import { SuperAdminDashboard } from './components/dashboards/SuperAdminDashboard'
import { UniversityOverview } from './components/dashboards/UniversityOverview'
import type { Category, Challenge, SafeUser, StorageStatus } from './types'

const initialToken = localStorage.getItem('sih_access_token') ?? ''

export function App() {
  const [pathname, setPathname] = useState(() => window.location.pathname || '/')
  const [token, setToken] = useState(initialToken)
  const [currentUser, setCurrentUser] = useState<SafeUser | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [storageStatus, setStorageStatus] = useState<StorageStatus | null>(null)
  const [challenges, setChallenges] = useState<Challenge[]>([])
  const [selected, setSelected] = useState<Challenge | null>(null)
  const [editing, setEditing] = useState<Challenge | null>(null)
  const [query, setQuery] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterPriority, setFilterPriority] = useState('')
  const [filterLocation, setFilterLocation] = useState('')
  const [mine, setMine] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const [section, setSection] = useState<DashboardSectionId>('overview')
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const navigate = useCallback((to: string) => {
    const next = to.startsWith('/') ? to : `/${to}`
    if (window.location.pathname !== next) {
      window.history.pushState({}, '', next)
    }
    setPathname(next)
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [])

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname || '/')
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const loadMetadata = useCallback(async () => {
    if (!token) return
    try {
      const [meRes, catRes, storageRes] = await Promise.all([
        fetchMe(token),
        fetchCategories(token),
        fetchStorageStatus(token),
      ])
      setCurrentUser(meRes.user)
      setCategories(catRes.data)
      setStorageStatus(storageRes.data)
    } catch {
      // Auth expiration is handled globally via sih:auth-expired
    }
  }, [token])

  const loadChallenges = useCallback(async () => {
    if (!token) return
    setBusy(true)
    setError('')
    try {
      const listResult = await fetchChallenges(token, {
        page: String(page),
        pageSize: '9',
        sort: 'newest',
        ...(query ? { search: query } : {}),
        ...(categoryId ? { categoryId } : {}),
        ...(filterStatus ? { status: filterStatus } : {}),
        ...(filterPriority ? { priority: filterPriority } : {}),
        ...(filterLocation ? { location: filterLocation } : {}),
        ...(mine ? { mine: 'true' } : {}),
      })
      setChallenges(listResult.data)
      setPages(Math.max(1, listResult.pagination.pages))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load challenges.')
    } finally {
      setBusy(false)
    }
  }, [token, page, query, categoryId, filterStatus, filterPriority, filterLocation, mine])

  useEffect(() => {
    void loadMetadata()
  }, [loadMetadata])

  useEffect(() => {
    if (!token || !currentUser) return
    if (
      pathname === '/dashboard' ||
      pathname === '/login' ||
      pathname === '/register' ||
      (isSuperAdminUser(currentUser) && pathname === '/dashboard/admin')
    ) {
      const target = dashboardPathForRole(primaryRoleForUser(currentUser.roles), currentUser.email)
      navigate(target)
    }
  }, [token, currentUser, pathname, navigate])

  useEffect(() => {
    if (!token) return
    const poll = () => {
      fetchUnreadNotificationCount(token)
        .then((res) => setUnreadCount(res.data.unreadCount))
        .catch(() => undefined)
    }
    poll()
    const timer = window.setInterval(poll, 30000)
    return () => window.clearInterval(timer)
  }, [token])

  useEffect(() => {
    if (!token) return
    if (section === 'my-challenges' || section === 'explore' || section === 'validated') {
      void loadChallenges()
    }
  }, [token, section, loadChallenges])

  async function openChallenge(id: string) {
    try {
      const result = await fetchChallenge(token, id)
      setSelected(result.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open challenge.')
    }
  }

  function signOut() {
    localStorage.removeItem('sih_access_token')
    setToken('')
    setCurrentUser(null)
    setSelected(null)
    setEditing(null)
    setChallenges([])
    setSection('overview')
    navigate('/')
  }

  useEffect(() => {
    const onExpired = () => {
      localStorage.removeItem('sih_access_token')
      setToken('')
      setCurrentUser(null)
      setSection('overview')
      navigate('/login')
    }
    window.addEventListener('sih:auth-expired', onExpired)
    return () => window.removeEventListener('sih:auth-expired', onExpired)
  }, [navigate])

  const chatbot = <PlatformChatbot currentPath={pathname} userRole={currentUser?.roles[0]} />

  if (pathname === '/') {
    return (
      <>
        <LandingPage isAuthenticated={Boolean(token)} onNavigate={navigate} onSignOut={signOut} />
        {chatbot}
      </>
    )
  }

  if (!token) {
    return (
      <>
        <AuthScreen
          initialMode={pathname === '/register' ? 'register' : 'login'}
          onAuthenticated={(nextToken, roles) => {
            setToken(nextToken)
            setSection('overview')
            navigate(dashboardPathForRole(primaryRoleForUser(roles)))
          }}
          onNavigate={navigate}
        />
        {chatbot}
      </>
    )
  }

  const activeRole = primaryRoleForUser(currentUser?.roles)
  const roleMeta = ROLE_META[activeRole]
  const requestedRole = roleFromDashboardPath(pathname)
  const effectiveRole = requestedRole ?? activeRole
  const effectiveMeta = ROLE_META[effectiveRole]

  function handleSelectSection(next: DashboardSectionId) {
    if (next === 'my-challenges') {
      setMine(true)
      setPage(1)
    } else if (next === 'explore' || next === 'validated') {
      setMine(false)
      setPage(1)
    }
    setSection(next)
  }

  function renderOverview() {
    switch (effectiveRole) {
      case 'GOVERNMENT_REVIEWER':
        return <GovernmentOverview token={token} onNavigateSection={handleSelectSection} />
      case 'UNIVERSITY_ADMIN':
        return <UniversityOverview token={token} onNavigateSection={handleSelectSection} />
      case 'STUDENT':
        return (
          <StudentOverview
            token={token}
            user={currentUser}
            onNavigateSection={handleSelectSection}
            onOpenChallenge={(id) => void openChallenge(id)}
          />
        )
      case 'FACULTY_MENTOR':
        return <MentorOverview token={token} onNavigateSection={handleSelectSection} />
      case 'INDUSTRY_PARTNER':
        return <IndustryOverview token={token} onNavigateSection={handleSelectSection} />
      case 'PLATFORM_ADMIN':
        return currentUser && isSuperAdminUser(currentUser) ? (
          <SuperAdminDashboard
            token={token}
            currentUser={currentUser}
            onNavigateSection={handleSelectSection}
          />
        ) : (
          <AdminOverview token={token} onNavigateSection={handleSelectSection} />
        )
      case 'CITIZEN':
      default:
        return (
          <CitizenOverview
            token={token}
            user={currentUser}
            onNavigateSection={handleSelectSection}
            onOpenChallenge={(id) => void openChallenge(id)}
          />
        )
    }
  }

  function renderSection() {
    if (!currentUser) {
      return <LoadingState message="Loading your verified workspace…" />
    }

    switch (section) {
      case 'overview':
        return renderOverview()
      case 'submit':
        return (
          <section className="db-overview">
            <DashboardPageHeader
              eyebrow="CITIZEN INTAKE"
              title="Submit a Societal Challenge"
              subtitle="Provide clear location, urgency, and context for government review."
            />
            <SubmitChallenge
              token={token}
              categories={categories}
              storageStatus={storageStatus}
              canCreate={currentUser.roles.includes('CITIZEN')}
              onSubmitted={(message) => {
                setMine(true)
                setPage(1)
                setNotice(message)
                setSection('my-challenges')
                void loadChallenges()
              }}
            />
          </section>
        )
      case 'my-challenges':
      case 'explore':
      case 'validated':
        return (
          <section className="db-overview">
            {notice && <div className="notice success">{notice}</div>}
            <ChallengeList
              challenges={challenges}
              categories={categories}
              busy={busy}
              error={error}
              notice={notice}
              mine={mine}
              query={query}
              categoryId={categoryId}
              filterStatus={filterStatus}
              filterPriority={filterPriority}
              filterLocation={filterLocation}
              page={page}
              pages={pages}
              onToggleMine={(value) => {
                setMine(value)
                setPage(1)
              }}
              onQueryChange={(value) => {
                setQuery(value)
                setPage(1)
              }}
              onCategoryChange={(value) => {
                setCategoryId(value)
                setPage(1)
              }}
              onStatusChange={(value) => {
                setFilterStatus(value)
                setPage(1)
              }}
              onPriorityChange={(value) => {
                setFilterPriority(value)
                setPage(1)
              }}
              onLocationChange={(value) => {
                setFilterLocation(value)
                setPage(1)
              }}
              onPageChange={setPage}
              onOpenChallenge={(id) => void openChallenge(id)}
            />
          </section>
        )
      case 'review-queue':
      case 'priority':
      case 'review-history':
        return (
          <RoleGuard
            userRoles={currentUser.roles}
            allowedRoles={['GOVERNMENT_REVIEWER', 'PLATFORM_ADMIN']}
            onReturn={() => {
              setSection('overview')
              navigate(dashboardPathForRole(activeRole))
            }}
          >
            <GovernmentDashboard token={token} categories={categories} />
          </RoleGuard>
        )
      case 'university-profile':
      case 'members':
        return <UniversityDirectory token={token} currentUser={currentUser} />
      case 'students':
        return <StudentPortal token={token} currentUser={currentUser} />
      case 'mentors':
        return <MentorPortal token={token} currentUser={currentUser} />
      case 'teams':
        return <TeamsHub token={token} currentUser={currentUser} />
      case 'industry':
        return <IndustryPortal token={token} currentUser={currentUser} />
      case 'projects':
      case 'proposals':
      case 'milestones':
        return <ProjectsPortal token={token} currentUser={currentUser} />
      case 'analytics':
        return <AnalyticsDashboard token={token} currentUser={currentUser} />
      case 'admin-users':
        return (
          <RoleGuard
            userRoles={currentUser.roles}
            allowedRoles={['PLATFORM_ADMIN']}
            onReturn={() => {
              setSection('overview')
              navigate(dashboardPathForRole(activeRole))
            }}
          >
            <AdminUsersPanel token={token} currentUserId={currentUser.id} />
          </RoleGuard>
        )
      case 'admin-categories':
        return (
          <RoleGuard
            userRoles={currentUser.roles}
            allowedRoles={['PLATFORM_ADMIN']}
            onReturn={() => {
              setSection('overview')
              navigate(dashboardPathForRole(activeRole, currentUser.email))
            }}
          >
            <AdminCategoriesPanel token={token} onCategoriesChanged={() => void loadMetadata()} />
          </RoleGuard>
        )
      case 'monitoring':
        return (
          <RoleGuard
            userRoles={currentUser.roles}
            allowedRoles={['PLATFORM_ADMIN']}
            onReturn={() => {
              setSection('overview')
              navigate(dashboardPathForRole(activeRole))
            }}
          >
            <SystemMonitoringDashboard token={token} />
          </RoleGuard>
        )
      case 'notifications':
        return (
          <NotificationCenter
            token={token}
            onUnreadCountChange={setUnreadCount}
            onNavigate={(target) => {
              if (target.challengeId) {
                void openChallenge(target.challengeId)
              } else if (target.view === 'projects') {
                setSection('projects')
              } else {
                setSection('overview')
              }
            }}
          />
        )
      case 'profile':
        return (
          <section className="db-overview">
            <DashboardPageHeader
              eyebrow="ACCOUNT PROFILE"
              title={currentUser.name ?? 'User Profile'}
              subtitle="Verified account identity and assigned platform role."
            />
            <div className="chart-card">
              <ul className="attachment-list">
                <li>
                  <span>Email</span>
                  <strong>{currentUser.email}</strong>
                </li>
                <li>
                  <span>Status</span>
                  <strong className="status status-approved">{currentUser.status}</strong>
                </li>
                <li>
                  <span>Assigned Roles</span>
                  <strong>{currentUser.roles.join(', ')}</strong>
                </li>
              </ul>
            </div>
          </section>
        )
      default:
        return renderOverview()
    }
  }

  return (
    <>
      <DashboardLayout
        user={currentUser}
        roleLabel={isSuperAdminUser(currentUser) ? 'Super Admin' : effectiveMeta.label}
        navItems={roleMeta.nav}
        activeSection={section}
        unreadCount={unreadCount}
        onSelectSection={handleSelectSection}
        onNavigateHome={() => navigate('/')}
        onSignOut={signOut}
      >
        <ErrorBoundary>
          {requestedRole ? (
            <RoleGuard
              userRoles={currentUser?.roles}
              allowedRoles={[requestedRole]}
              onReturn={() => {
                setSection('overview')
                navigate(dashboardPathForRole(activeRole))
              }}
            >
              {renderSection()}
            </RoleGuard>
          ) : (
            renderSection()
          )}
        </ErrorBoundary>
      </DashboardLayout>

      {selected && !editing && (
        <ChallengeDetailModal
          token={token}
          challenge={selected}
          currentUser={currentUser}
          onClose={() => setSelected(null)}
          onEdit={(c) => setEditing(c)}
          onArchived={() => {
            setSelected(null)
            setNotice('Challenge archived.')
            void loadChallenges()
          }}
          onResubmitted={(updated) => {
            setSelected(updated)
            setNotice('Challenge resubmitted.')
            void loadChallenges()
          }}
        />
      )}

      {editing && (
        <EditChallengeModal
          token={token}
          challenge={editing}
          categories={categories}
          onClose={() => setEditing(null)}
          onUpdated={(updated) => {
            setEditing(null)
            setSelected(updated)
            setNotice('Challenge updated.')
            void loadChallenges()
          }}
        />
      )}

      {chatbot}
    </>
  )
}
