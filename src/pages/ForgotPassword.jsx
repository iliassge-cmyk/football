import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { EnvelopeSimpleOpen } from '@phosphor-icons/react'
import { requestPasswordReset } from '../lib/auth'
import { useNoIndex } from '../lib/useNoIndex'
import AuthShell, { Field, Notice, SubmitButton, friendlyAuthError } from '../components/AuthShell'

export default function ForgotPassword() {
  useNoIndex()
  const location = useLocation()
  const [email, setEmail] = useState(location.state?.email ?? '')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await requestPasswordReset(email.trim())
      setSent(true)
    } catch (err) {
      setError(friendlyAuthError(err))
    } finally {
      setLoading(false)
    }
  }

  const backToLogin = (
    <Link to="/login" className="font-semibold text-orange-glow hover:underline underline-offset-2">
      ← Back to log in
    </Link>
  )

  if (sent) {
    return (
      <AuthShell title="Check your inbox" footer={backToLogin}>
        <div className="flex flex-col items-center text-center">
          <span className="grid size-16 place-items-center rounded-2xl bg-orange-glow/15 text-orange-glow">
            <EnvelopeSimpleOpen weight="fill" size={34} />
          </span>
          <p className="mt-4 text-sm text-white/70">
            If there is an account for <span className="font-semibold text-white">{email.trim()}</span>, we just sent it a link to choose a new
            password. It can take a minute - also look in your spam folder.
          </p>
          <button type="button" onClick={() => setSent(false)} className="mt-4 text-xs font-semibold text-white/50 hover:text-white">
            Wrong email? Try again
          </button>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Forgot your password?" subtitle="No problem. Enter your email and we send you a link to choose a new one." footer={backToLogin}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Email" type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        {error && <Notice>{error}</Notice>}
        <SubmitButton loading={loading} loadingText="Sending…">
          Send reset link
        </SubmitButton>
      </form>
    </AuthShell>
  )
}
