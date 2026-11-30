import { useState } from 'react'
import { api } from '../api'

type Props = {
  onAuthenticated: (token: string) => void
}

export function AuthScreen({ onAuthenticated }: Props) {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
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
        <div className="brand-mark">SC</div>
        <p className="eyebrow">COMMUNITY INNOVATION</p>
        <h1>Make local problems impossible to ignore.</h1>
        <p className="muted">Share a challenge. Help your community find the people who can solve it.</p>
        <div className="auth-tabs">
          <button type="button" className={authMode === 'login' ? 'active' : ''} onClick={() => setAuthMode('login')}>
            Sign in
          </button>
          <button type="button" className={authMode === 'register' ? 'active' : ''} onClick={() => setAuthMode('register')}>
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
