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
import { ProjectsPortal } from './components/ProjectsPortal'
import { StudentPortal } from './components/StudentPortal'
import { SubmitChallenge } from './components/SubmitChallenge'
import { TeamsHub } from './components/TeamsHub'
import { UniversityDirectory } from './components/UniversityDirectory'
import { SystemMonitoringDashboard } from './components/admin/SystemMonitoringDashboard'
import type { Category, Challenge, AppRoleCode, SafeUser, StorageStatus } from './types'

type DashboardView =
  | 'community'
  | 'government'
  | 'universities'
  | 'students'
  | 'mentors'
  | 'teams'
  | 'industry'
  | 'projects'
  | 'notifications'
  | 'analytics'
  | 'monitoring'

function defaultViewForRoles(roles?: AppRoleCode[]): DashboardView {
  if (!roles?.length) return 'community'
  if (roles.includes('PLATFORM_ADMIN')) return 'monitoring'
  if (roles.includes('GOVERNMENT_REVIEWER')) return 'government'
  if (roles.includes('UNIVERSITY_ADMIN')) return 'universities'
  if (roles.includes('FACULTY_MENTOR')) return 'mentors'
  if (roles.includes('STUDENT')) return 'students'
  if (roles.includes('INDUSTRY_PARTNER')) return 'industry'
  return 'community'
}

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
  const [view, setView] = useState<DashboardView>('community')
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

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
      // Errors on list load will surface in the UI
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
    if (!token) return
    const poll = () => {
      void fetchUnreadNotificationCount(token)
        .then((res) => setUnreadCount(res.data.unreadCount))
        .catch(() => undefined)
    }
    poll()
    const timer = window.setInterval(poll, 30000)
    return () => window.clearInterval(timer)
  }, [token])

  useEffect(() => {
    void loadChallenges()
  }, [loadChallenges])

  async function openChallenge(id: string) {
    try {
      const result = await fetchChallenge(token, id)
      setSelected(result.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open challenge.')
    }
  }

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

  function signOut() {
    localStorage.removeItem('sih_access_token')
    setToken('')
    setCurrentUser(null)
    setSelected(null)
    setEditing(null)
    setChallenges([])
    navigate('/')
  }

  useEffect(() => {
    const onExpired = () => {
      localStorage.removeItem('sih_access_token')
      setToken('')
      setCurrentUser(null)
      navigate('/login')
    }
    window.addEventListener('sih:auth-expired', onExpired)
    return () => window.removeEventListener('sih:auth-expired', onExpired)
  }, [navigate])

  if (pathname === '/') {
    return <LandingPage isAuthenticated={Boolean(token)} onNavigate={navigate} onSignOut={signOut} />
  }

  if (!token) {
    return (
      <AuthScreen
        initialMode={pathname === '/register' ? 'register' : 'login'}
        onAuthenticated={(nextToken, roles) => {
          setToken(nextToken)
          setView(defaultViewForRoles(roles))
          navigate('/dashboard')
        }}
        onNavigate={navigate}
      />
    )
  }

  const canCreate = Boolean(!currentUser || currentUser.roles.includes('CITIZEN'))
  const canReview = Boolean(
    currentUser?.roles.some((role) => role === 'GOVERNMENT_REVIEWER' || role === 'PLATFORM_ADMIN'),
  )
  const isAdmin = Boolean(currentUser?.roles.includes('PLATFORM_ADMIN'))

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top">
          <span className="brand-mark small">SC</span>
          <span>
            Challenge<span className="brand-light"> Commons</span>
          </span>
        </a>
        <nav>
          <button
            type="button"
            className={`nav-btn ${view === 'community' && !mine ? 'active' : ''}`}
            onClick={() => {
              setView('community')
              setMine(false)
              setPage(1)
              document.getElementById('discover')?.scrollIntoView({ behavior: 'smooth' })
            }}
          >
            Discover
          </button>
          <button
            type="button"
            className={`nav-btn ${view === 'community' && mine ? 'active' : ''}`}
            onClick={() => {
              setView('community')
              setMine(true)
              setPage(1)
              document.getElementById('discover')?.scrollIntoView({ behavior: 'smooth' })
            }}
          >
            My Challenges
          </button>
          {canReview && (
            <button
              type="button"
              className={`nav-btn ${view === 'government' ? 'active' : ''}`}
              onClick={() => setView('government')}
            >
              Review Queue
            </button>
          )}
          <button
            type="button"
            className={`nav-btn ${view === 'universities' ? 'active' : ''}`}
            onClick={() => setView('universities')}
          >
            Universities
          </button>
          <button
            type="button"
            className={`nav-btn ${view === 'students' ? 'active' : ''}`}
            onClick={() => setView('students')}
          >
            Students
          </button>
          <button
            type="button"
            className={`nav-btn ${view === 'mentors' ? 'active' : ''}`}
            onClick={() => setView('mentors')}
          >
            Mentors
          </button>
          <button
            type="button"
            className={`nav-btn ${view === 'teams' ? 'active' : ''}`}
            onClick={() => setView('teams')}
          >
            Teams
          </button>
          <button
            type="button"
            className={`nav-btn ${view === 'industry' ? 'active' : ''}`}
            onClick={() => setView('industry')}
          >
            Industry
          </button>
          <button
            type="button"
            className={`nav-btn ${view === 'projects' ? 'active' : ''}`}
            onClick={() => setView('projects')}
          >
            Projects
          </button>
          <button
            type="button"
            className={`nav-btn ${view === 'analytics' ? 'active' : ''}`}
            onClick={() => setView('analytics')}
          >
            Analytics
          </button>
          {isAdmin && (
            <button
              type="button"
              className={`nav-btn ${view === 'monitoring' ? 'active' : ''}`}
              onClick={() => setView('monitoring')}
            >
              Monitoring
            </button>
          )}
          <a
            href="#submit"
            onClick={() => {
              setView('community')
            }}
          >
            Submit a challenge
          </a>
        </nav>
        <div className="topbar-user">
          <button
            type="button"
            className="bell-btn"
            title="Notifications"
            onClick={() => setView('notifications')}
          >
            🔔
            {unreadCount > 0 && <span className="bell-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}
          </button>
          {currentUser && (
            <span className="user-pill" title={currentUser.roles.join(', ')}>
              {currentUser.name ?? currentUser.email}
            </span>
          )}
          <button type="button" className="avatar" title="Sign out" onClick={signOut}>
            ↗
          </button>
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">GOOD IDEAS START WITH A REAL PROBLEM</p>
            <h1>
              What could be better
              <br />
              in your community?
            </h1>
            <p>Put the challenges people live with every day in front of the people ready to solve them.</p>
            <a className="hero-cta" href="#submit">
              Share a challenge <span>↘</span>
            </a>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <div className="sun" />
            <div className="art-card">
              <span>LOCAL SIGNAL</span>
              <strong>
                Better water.
                <br />
                Safer streets.
                <br />A brighter future.
              </strong>
              <i>↗</i>
            </div>
            <span className="art-dot dot-a" />
            <span className="art-dot dot-b" />
          </div>
          <div className="hero-foot">
            <span>
              01 <i /> EVERY VOICE COUNTS
            </span>
            <span>BUILT FOR SHARED PROGRESS</span>
          </div>
        </section>

        <ErrorBoundary>
        {view === 'government' && canReview ? (
          <GovernmentDashboard token={token} categories={categories} />
        ) : view === 'monitoring' && isAdmin ? (
          <SystemMonitoringDashboard token={token} />
        ) : view === 'universities' ? (
          <UniversityDirectory token={token} currentUser={currentUser} />
        ) : view === 'students' ? (
          <StudentPortal token={token} currentUser={currentUser} />
        ) : view === 'mentors' ? (
          <MentorPortal token={token} currentUser={currentUser} />
        ) : view === 'teams' ? (
          <TeamsHub token={token} currentUser={currentUser} />
        ) : view === 'industry' ? (
          <IndustryPortal token={token} currentUser={currentUser} />
        ) : view === 'projects' ? (
          <ProjectsPortal token={token} currentUser={currentUser} />
        ) : view === 'analytics' ? (
          <AnalyticsDashboard token={token} currentUser={currentUser} />
        ) : view === 'notifications' ? (
          <NotificationCenter
            token={token}
            onUnreadCountChange={setUnreadCount}
            onNavigate={(target) => {
              setView(target.view)
              if (target.challengeId) {
                void openChallenge(target.challengeId)
              }
            }}
          />
        ) : (
          <section id="discover" className="content-grid">
            <ChallengeList
              challenges={challenges}
              categories={categories}
              mine={mine}
              query={query}
              categoryId={categoryId}
              filterStatus={filterStatus}
              filterPriority={filterPriority}
              filterLocation={filterLocation}
              page={page}
              pages={pages}
              busy={busy}
              error={error}
              notice={notice}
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

            <SubmitChallenge
              token={token}
              categories={categories}
              storageStatus={storageStatus}
              canCreate={canCreate}
              onSubmitted={(message) => {
                setMine(true)
                setPage(1)
                setNotice(message)
                void loadChallenges()
              }}
            />
          </section>
        )}
        </ErrorBoundary>

        <footer>
          <span>A PLATFORM FOR SHARED PROGRESS</span>
          <span>LOCAL KNOWLEDGE. COLLECTIVE ACTION.</span>
        </footer>
      </main>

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
            setNotice('Challenge resubmitted for government review.')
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
    </div>
  )
}
