import { useState } from 'react'
import { Link } from 'react-router-dom'
import { EnvelopeSimpleOpen } from '@phosphor-icons/react'
import { resendConfirmation, signUp } from '../lib/auth'
import { containsProfanity } from '../lib/profanity'
import { useNoIndex } from '../lib/useNoIndex'
import AuthShell, { Field, Notice, SubmitButton, friendlyAuthError } from '../components/AuthShell'
import { GoogleButton, OrDivider } from '../components/AccountPrompt'

const USERNAME_RE = /^[a-zA-Z0-9_]{3,20}$/

/** 0-4: length, mixed case, digits, symbols. */
function strength(pw) {
  if (!pw) return 0
  let s = pw.length >= 8 ? 1 : 0
  if (pw.length >= 12) s++
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++
  if (/\d/.test(pw) && /[^a-zA-Z0-9]/.test(pw)) s++
  return Math.min(4, s)
}
const STRENGTH = ['Too short', 'Okay', 'Good', 'Strong', 'Very strong']
const STRENGTH_COLOR = ['bg-red-500', 'bg-amber-glow', 'bg-amber-glow', 'bg-emerald-400', 'bg-emerald-400']

export default function Signup() {
  useNoIndex()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [resent, setResent] = useState(false)

  const usernameError = username && !USERNAME_RE.test(username) ? '3-20 characters: letters, numbers and _' : ''
  const pwStrength = strength(password)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (!USERNAME_RE.test(username)) return setError('Username: 3-20 characters, only letters, numbers and underscores.')
    if (containsProfanity(username)) return setError('That username is not allowed. Please choose another.')
    if (password.length < 8) return setError('The password needs at least 8 characters.')
    setLoading(true)
    try {
      await signUp({ email: email.trim(), password, username })
      setDone(true)
    } catch (err) {
      setError(friendlyAuthError(err))
    } finally {
      setLoading(false)
    }
  }

  if (done) {
    return (
      <AuthShell
        title="Check your inbox"
        footer={
          <Link to="/login" className="font-semibold text-orange-glow hover:underline underline-offset-2">
            Go to log in →
          </Link>
        }
      >
        <div className="flex flex-col items-center text-center">
          <span className="grid size-16 place-items-center rounded-2xl bg-orange-glow/15 text-orange-glow">
            <EnvelopeSimpleOpen weight="fill" size={34} />
          </span>
          <p className="mt-4 text-sm text-white/70">
            We sent a confirmation link to <span className="font-semibold text-white">{email.trim()}</span>. Click it, then log in as{' '}
            <span className="font-semibold text-white">{username}</span>.
          </p>
          {resent ? (
            <p className="mt-4 text-xs text-emerald-300">Sent again.</p>
          ) : (
            <button
              type="button"
              onClick={() => resendConfirmation(email.trim()).then(() => setResent(true), (err) => setError(friendlyAuthError(err)))}
              className="mt-4 text-xs font-semibold text-white/50 hover:text-white"
            >
              Nothing there? Send it again
            </button>
          )}
          {error && <div className="mt-3 w-full"><Notice>{error}</Notice></div>}
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      perks
      title="Create your account"
      subtitle="Free. Takes 20 seconds. Your scores count from the first game."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-orange-glow hover:underline underline-offset-2">
            Log in
          </Link>
        </>
      }
    >
      <GoogleButton />
      <OrDivider />
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field
          label="Username"
          required
          autoComplete="username"
          placeholder="e.g. BallKnower_10"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          hint={usernameError || 'Shown on the leaderboard.'}
        />
        <Field label="Email" type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <div>
          <Field
            label="Password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {password && (
            <div className="mt-2 flex items-center gap-2">
              <div className="flex flex-1 gap-1">
                {[1, 2, 3, 4].map((i) => (
                  <span key={i} className={`h-1 flex-1 rounded-full transition ${i <= Math.max(1, pwStrength) ? STRENGTH_COLOR[pwStrength] : 'bg-white/10'}`} />
                ))}
              </div>
              <span className="w-20 text-right text-[11px] text-white/50">{STRENGTH[pwStrength]}</span>
            </div>
          )}
        </div>
        {error && <Notice>{error}</Notice>}
        <SubmitButton loading={loading} loadingText="Creating account…">
          Create account
        </SubmitButton>
        <p className="text-center text-xs text-white/40">
          By signing up you agree to our{' '}
          <Link to="/legal#terms" className="underline underline-offset-2 hover:text-white">
            Terms
          </Link>{' '}
          and{' '}
          <Link to="/legal#privacy" className="underline underline-offset-2 hover:text-white">
            Privacy Policy
          </Link>
          .
        </p>
      </form>
    </AuthShell>
  )
}
