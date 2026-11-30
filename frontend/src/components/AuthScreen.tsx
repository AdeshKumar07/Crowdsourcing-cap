import { useEffect, useState } from 'react'
import { api } from '../api'
import type { AppRoleCode } from '../types'

type Props = {
  onAuthenticated: (token: string, roles?: AppRoleCode[]) => void
  initialMode?: 'login' | 'register'
  onNavigate?: (path: string) => void
}

const PUBLIC_ROLES: { code: Exclude<AppRoleCode, 'PLATFORM_ADMIN'>; label: string; description: string }[] = [
  { code: 'CITIZEN', label: 'Citizen', description: 'Submit and track societal challenges.' },
  { code: 'STUDENT', label: 'Student', description: 'Join teams and develop solutions.' },
  { code: 'FACULTY_MENTOR', label: 'Faculty Mentor', description: 'Guide student teams and projects.' },
  { code: 'UNIVERSITY_ADMIN', label: 'University Representative', description: 'Manage institutional participation.' },
  {
    code: 'GOVERNMENT_REVIEWER',
    label: 'Government Authority',
    description: 'Review and validate societal challenges. Requires administrator approval before sign-in.',
  },
  { code: 'INDUSTRY_PARTNER', label: 'Industry Partner', description: 'Support innovation through expertise and resources.' },
]

const LOGIN_ROLES: { code: AppRoleCode; label: string; description: string }[] = [
  ...PUBLIC_ROLES,
  { code: 'PLATFORM_ADMIN', label: 'Platform Administrator', description: 'Manage platform governance and monitoring.' },
]

export function AuthScreen({ onAuthenticated, initialMode = 'login', onNavigate }: Props) {
  const [authMode, setAuthMode] = useState<'login' | 'register'>(initialMode)
  const [authError, setAuthError] = useState('')
  const [authNotice, setAuthNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [selectedRole, setSelectedRole] = useState<AppRoleCode | ''>('')

  useEffect(() => {
    setAuthMode(initialMode)
    setAuthError('')
    setAuthNotice('')
  }, [initialMode])

  const roleOptions = authMode === 'register' ? PUBLIC_ROLES : LOGIN_ROLES
  const selectedRoleInfo = roleOptions.find((item) => item.code === selectedRole)

  async function authenticate(event: React.FormEvent) {
    event.preventDefault()
    setAuthError('')
    setAuthNotice('')

    if (!selectedRole) {
      setAuthError(authMode === 'register' ? 'Please select your role to create an account.' : 'Please select a role to sign in.')
      return
    }

    setBusy(true)
    try {
      if (authMode === 'register') {
        const regResult = await api<{
          user: { roles: AppRoleCode[] }
          requiresApproval?: boolean
        }>('/api/auth/register', '', {
          method: 'POST',
          body: JSON.stringify({ email, password, name: displayName, role: selectedRole }),
        })
        if (regResult.requiresApproval) {
          setAuthNotice('Account created and pending administrator approval before you can sign in.')
          setAuthMode('login')
          onNavigate?.('/login')
          return
        }
      }

      const result = await api<{ accessToken: string; user: { roles: AppRoleCode[] } }>('/api/auth/login', '', {
        method: 'POST',
        body: JSON.stringify({ email, password, role: selectedRole }),
      })
      localStorage.setItem('sih_access_token', result.accessToken)
      onAuthenticated(result.accessToken, result.user.roles)
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-screen">
      <section className="auth-card">
        {onNavigate && (
          <button type="button" className="text-toggle auth-back-link" onClick={() => onNavigate('/')}>
            ← Back to Home
          </button>
        )}
        <div className="brand-mark">SC</div>
        <p className="eyebrow">COMMUNITY INNOVATION</p>
        <h1>Make local problems impossible to ignore.</h1>
        <p className="muted">Share a challenge. Help your community find the people who can solve it.</p>
        <div className="auth-tabs">
          <button
            type="button"
            className={authMode === 'login' ? 'active' : ''}
            onClick={() => {
              setAuthMode('login')
              setAuthError('')
              onNavigate?.('/login')
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            className={authMode === 'register' ? 'active' : ''}
            onClick={() => {
              setAuthMode('register')
              setAuthError('')
              setAuthNotice('')
              if (selectedRole === 'PLATFORM_ADMIN') setSelectedRole('')
              onNavigate?.('/register')
            }}
          >
            Create account
          </button>
        </div>
        <form onSubmit={authenticate} className="stack-form">
          {authMode === 'register' && (
            <label>
              Your name
              <input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} autoComplete="name" />
            </label>
          )}
          <label>
            Email address
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </label>
          <label>
            {authMode === 'register' ? 'Select your role' : 'Sign in as'}
            <select
              required
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value as AppRoleCode | '')}
              aria-label={authMode === 'register' ? 'Select your role' : 'Sign in as'}
            >
              <option value="">{authMode === 'register' ? 'Select your role…' : 'Select your role…'}</option>
              {roleOptions.map((role) => (
                <option key={role.code} value={role.code}>
                  {role.label}
                </option>
              ))}
            </select>
            <span className="label-hint">
              {selectedRoleInfo
                ? selectedRoleInfo.description
                : authMode === 'register'
                  ? 'Choose how you want to participate in ChallengeCommons.'
                  : 'Select the role associated with your account.'}
            </span>
          </label>
          <label>
            Password
            <input
              type="password"
              required
              minLength={authMode === 'register' ? 12 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
            />
          </label>
          {authNotice && <p className="notice success">{authNotice}</p>}
          {authError && <p className="error">{authError}</p>}
          <button className="primary" type="submit" disabled={busy}>
            {busy ? 'Please wait…' : authMode === 'login' ? 'Sign in' : 'Join the platform'} <span>→</span>
          </button>
        </form>
        <p className="tiny muted">
          {authMode === 'register'
            ? 'Your selected role is validated by the server. Your password is securely hashed.'
            : 'Role selection is verified against your account permissions.'}
        </p>
      </section>
    </main>
  )
}
