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
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'verify'>(initialMode)
  const [authError, setAuthError] = useState('')
  const [authNotice, setAuthNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [selectedRole, setSelectedRole] = useState<AppRoleCode | ''>('')
  const [otp, setOtp] = useState('')
  const [needsVerifyShortcut, setNeedsVerifyShortcut] = useState(false)

  useEffect(() => {
    setAuthMode(initialMode)
    setAuthError('')
    setAuthNotice('')
    setNeedsVerifyShortcut(false)
  }, [initialMode])

  const roleOptions = authMode === 'register' ? PUBLIC_ROLES : LOGIN_ROLES
  const selectedRoleInfo = roleOptions.find((item) => item.code === selectedRole)

  async function handleResendOtp() {
    if (!email) {
      setAuthError('Please enter your email address first.')
      return
    }
    setAuthError('')
    setAuthNotice('')
    setBusy(true)
    try {
      const res = await api<{ message: string }>('/api/auth/resend-verification-otp', '', {
        method: 'POST',
        body: JSON.stringify({ email }),
      })
      setAuthNotice(res.message)
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to resend OTP.')
    } finally {
      setBusy(false)
    }
  }

  async function authenticate(event: React.FormEvent) {
    event.preventDefault()
    setAuthError('')
    setAuthNotice('')
    setNeedsVerifyShortcut(false)

    if (authMode === 'verify') {
      setBusy(true)
      try {
        const res = await api<{
          verified: boolean
          requiresApproval: boolean
          user: { roles: AppRoleCode[] }
          accessToken?: string
        }>('/api/auth/verify-email-otp', '', {
          method: 'POST',
          body: JSON.stringify({ email, otp }),
        })
        if (res.requiresApproval || !res.accessToken) {
          setAuthNotice('Email verified! Your Government Authority account is pending administrator approval before sign-in.')
          setAuthMode('login')
          setOtp('')
          onNavigate?.('/login')
          return
        }
        localStorage.setItem('sih_access_token', res.accessToken)
        onAuthenticated(res.accessToken, res.user.roles)
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'OTP verification failed.')
      } finally {
        setBusy(false)
      }
      return
    }

    if (!selectedRole) {
      setAuthError(authMode === 'register' ? 'Please select your role to create an account.' : 'Please select a role to sign in.')
      return
    }

    setBusy(true)
    try {
      if (authMode === 'register') {
        await api<{
          user: { roles: AppRoleCode[] }
          requiresEmailVerification?: boolean
          requiresApproval?: boolean
        }>('/api/auth/register', '', {
          method: 'POST',
          body: JSON.stringify({ email, password, name: displayName, role: selectedRole }),
        })
        setAuthNotice(`A 6-digit verification OTP has been sent to ${email}. Enter it below to complete your registration.`)
        setAuthMode('verify')
        setOtp('')
        return
      }

      const result = await api<{ accessToken: string; user: { roles: AppRoleCode[] } }>('/api/auth/login', '', {
        method: 'POST',
        body: JSON.stringify({ email, password, role: selectedRole }),
      })
      localStorage.setItem('sih_access_token', result.accessToken)
      onAuthenticated(result.accessToken, result.user.roles)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.'
      setAuthError(msg)
      if (msg.toLowerCase().includes('verify your email')) {
        setNeedsVerifyShortcut(true)
      }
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
              setNeedsVerifyShortcut(false)
              onNavigate?.('/login')
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            className={authMode === 'register' || authMode === 'verify' ? 'active' : ''}
            onClick={() => {
              setAuthMode('register')
              setAuthError('')
              setAuthNotice('')
              setNeedsVerifyShortcut(false)
              if (selectedRole === 'PLATFORM_ADMIN') setSelectedRole('')
              onNavigate?.('/register')
            }}
          >
            Create account
          </button>
        </div>

        <form onSubmit={authenticate} className="stack-form">
          {authMode === 'verify' ? (
            <>
              <label>
                Email address
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
              </label>
              <label>
                6-digit verification OTP
                <input
                  required
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  placeholder="Enter 6-digit code"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  autoComplete="one-time-code"
                />
                <span className="label-hint">Check your inbox (or spam folder) for the code from ChallengeCommons.</span>
              </label>
            </>
          ) : (
            <>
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
                  <option value="">Select your role…</option>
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
            </>
          )}

          {authNotice && <p className="notice success">{authNotice}</p>}
          {authError && <p className="error">{authError}</p>}
          {needsVerifyShortcut && (
            <button
              type="button"
              className="text-toggle"
              onClick={() => {
                setAuthMode('verify')
                setAuthError('')
                setNeedsVerifyShortcut(false)
              }}
            >
              Verify email with OTP →
            </button>
          )}

          <button className="primary" type="submit" disabled={busy}>
            {busy
              ? 'Please wait…'
              : authMode === 'verify'
                ? 'Verify OTP & Continue'
                : authMode === 'login'
                  ? 'Sign in'
                  : 'Send verification OTP'}{' '}
            <span>→</span>
          </button>

          {authMode === 'verify' && (
            <button type="button" className="text-toggle" disabled={busy} onClick={() => void handleResendOtp()}>
              Didn&apos;t receive the code? Resend OTP
            </button>
          )}
        </form>
        <p className="tiny muted">
          {authMode === 'verify'
            ? 'Verification codes expire after 10 minutes.'
            : authMode === 'register'
              ? 'Email OTP verification is required before your account becomes active.'
              : 'Role selection is verified against your account permissions.'}
        </p>
      </section>
    </main>
  )
}
