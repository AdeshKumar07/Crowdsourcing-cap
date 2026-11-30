import { useEffect, useState } from 'react'
import { api } from '../api'

type Props = {
  onAuthenticated: (token: string) => void
  initialMode?: 'login' | 'register'
  onNavigate?: (path: string) => void
}

export function AuthScreen({ onAuthenticated, initialMode = 'login', onNavigate }: Props) {
  const [authMode, setAuthMode] = useState<'login' | 'register'>(initialMode)

  useEffect(() => {
    setAuthMode(initialMode)
  }, [initialMode])
  const [authError, setAuthError] = useState('')
  const [busy, setBusy] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')

  async function authenticate(event: React.FormEvent) {
    event.preventDefault()
    setAuthError('')
    setBusy(true)
    try {
      if (authMode === 'register') {
        await api('/api/auth/register', '', {
          method: 'POST',
          body: JSON.stringify({ email, password, name: displayName }),
        })
      }
      const result = await api<{ accessToken: string }>('/api/auth/login', '', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })
      localStorage.setItem('sih_access_token', result.accessToken)
      onAuthenticated(result.accessToken)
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
          {authError && <p className="error">{authError}</p>}
          <button className="primary" type="submit" disabled={busy}>
            {busy ? 'Please wait…' : authMode === 'login' ? 'Sign in' : 'Join the platform'} <span>→</span>
          </button>
        </form>
        <p className="tiny muted">Registration creates a citizen account. Your password is securely hashed.</p>
      </section>
    </main>
  )
}
