import { useCallback, useEffect, useState } from 'react'
import {
  fetchAdminUsers,
  updateAdminUserRoles,
  updateAdminUserStatus,
  type AdminUserItem,
} from '../../api'
import type { AppRoleCode } from '../../types'
import { DashboardPageHeader, ErrorState, LoadingState } from '../dashboard/DashboardWidgets'

const ALL_ROLES: AppRoleCode[] = [
  'CITIZEN',
  'STUDENT',
  'FACULTY_MENTOR',
  'UNIVERSITY_ADMIN',
  'GOVERNMENT_REVIEWER',
  'INDUSTRY_PARTNER',
  'PLATFORM_ADMIN',
]

export function AdminUsersPanel({ token, currentUserId }: { token: string; currentUserId: string }) {
  const [users, setUsers] = useState<AdminUserItem[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<string>('ALL')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchAdminUsers(token)
      setUsers(res.data.users)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load users.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  async function changeStatus(userId: string, status: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED') {
    setBusyId(userId)
    setError('')
    setNotice('')
    try {
      const res = await updateAdminUserStatus(token, userId, status)
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, status: res.data.status } : u)))
      setNotice(`Updated status for ${res.data.email} to ${res.data.status}.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update user status.')
    } finally {
      setBusyId('')
    }
  }

  async function changePrimaryRole(userId: string, role: AppRoleCode) {
    setBusyId(userId)
    setError('')
    setNotice('')
    try {
      const res = await updateAdminUserRoles(token, userId, [role])
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, roles: res.data.roles } : u)))
      setNotice(`Updated role for ${res.data.email} to ${res.data.roles.join(', ')}.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update user role.')
    } finally {
      setBusyId('')
    }
  }

  if (loading) return <LoadingState message="Loading user accounts…" />

  const q = searchQuery.trim().toLowerCase()
  const filteredUsers = users.filter((u) => {
    if (roleFilter !== 'ALL' && !u.roles.includes(roleFilter as AppRoleCode)) return false
    if (statusFilter !== 'ALL' && u.status !== statusFilter) return false
    if (q && !(u.email.toLowerCase().includes(q) || (u.name ?? '').toLowerCase().includes(q))) return false
    return true
  })

  return (
    <section className="db-overview">
      <DashboardPageHeader
        eyebrow="USER & ROLE GOVERNANCE"
        title="User & Role Management"
        subtitle="Approve pending reviewer accounts, manage account status, and administer role assignments."
        actions={
          <button type="button" className="action-btn" onClick={() => void load()}>
            Refresh
          </button>
        }
      />

      {error && <ErrorState message={error} onRetry={() => void load()} />}
      {notice && <div className="notice success">{notice}</div>}

      <div className="filters" style={{ marginBottom: '0.85rem' }}>
        <label className="search-box">
          <span>⌕</span>
          <input
            aria-label="Search users"
            placeholder="Search by name or email…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </label>
        <select aria-label="Filter by role" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
          <option value="ALL">All roles ({users.length})</option>
          {ALL_ROLES.map((role) => (
            <option key={role} value={role}>
              {role}
            </option>
          ))}
        </select>
        <select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="ALL">All statuses</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="SUSPENDED">SUSPENDED</option>
          <option value="DEACTIVATED">DEACTIVATED</option>
        </select>
      </div>

      <div className="chart-card db-table-wrap">
        <table className="db-table">
          <thead>
            <tr>
              <th>User ({filteredUsers.length})</th>
              <th>Status</th>
              <th>Assigned Role</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.map((u) => {
              const isSelf = u.id === currentUserId
              return (
                <tr key={u.id}>
                  <td>
                    <strong>{u.name ?? 'Unnamed'}</strong>
                    <div className="tiny muted">{u.email}</div>
                  </td>
                  <td>
                    <span className={`status ${u.status === 'ACTIVE' ? 'status-approved' : ''}`}>{u.status}</span>
                  </td>
                  <td>
                    <select
                      aria-label={`Role for ${u.email}`}
                      value={u.roles[0] ?? 'CITIZEN'}
                      disabled={busyId === u.id || isSelf}
                      onChange={(e) => void changePrimaryRole(u.id, e.target.value as AppRoleCode)}
                    >
                      {ALL_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <div className="detail-actions">
                      {u.status !== 'ACTIVE' ? (
                        <button
                          type="button"
                          className="action-btn approve"
                          disabled={busyId === u.id}
                          onClick={() => void changeStatus(u.id, 'ACTIVE')}
                        >
                          Approve / Activate
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="action-btn danger"
                          disabled={busyId === u.id || isSelf}
                          onClick={() => void changeStatus(u.id, 'SUSPENDED')}
                        >
                          Suspend
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
