import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { resendConfirmation, signIn } from '../lib/auth'
import { useNoIndex } from '../lib/useNoIndex'
import AuthShell, { Field, Notice, SubmitButton, friendlyAuthError } from '../components/AuthShell'
import { GoogleButton, OrDivider } from '../components/AccountPrompt'

export default function Login() {
  useNoIndex()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [unconfirmed, setUnconfirmed] = useState(false)
  const [resent, setResent] = useState(false)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setUnconfirmed(false)
    setLoading(true)
    try {
      await signIn({ email: email.trim(), password })
      navigate('/dashboard')
    } catch (err) {
      setError(friendlyAuthError(err))
      setUnconfirmed(/email not confirmed/i.test(err?.message ?? ''))
    } finally {
      setLoading(false)
    }
  }

  async function handleResend() {
    try {
      await resendConfirmation(email.trim())
      setResent(true)
    } catch (err) {
      setError(friendlyAuthError(err))
    }
  }

  return (
    <AuthShell
      perks
      title="Welcome back"
      subtitle="Log in to play ranked and climb the monthly ELO ranking."
      footer={
        <>
          New here?{' '}
          <Link to="/signup" className="font-semibold text-orange-glow hover:underline underline-offset-2">
            Create a free account
          </Link>
        </>
      }
    >
      <GoogleButton />
      <OrDivider />
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Email" type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field
          label="Password"
          type="password"
          required
          autoComplete="current-password"
          placeholder="Your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          right={
            <Link to="/forgot-password" state={{ email }} className="text-xs font-semibold text-orange-glow hover:underline underline-offset-2">
              Forgot password?
            </Link>
          }
        />
        {error && (
          <Notice>
            {error}
            {unconfirmed && !resent && (
              <button type="button" onClick={handleResend} className="ml-1 font-semibold underline underline-offset-2">
                Send the email again
              </button>
            )}
          </Notice>
        )}
        {resent && <Notice kind="ok">Confirmation email sent. Click the link in it, then log in.</Notice>}
        <SubmitButton loading={loading} loadingText="Logging in…">
          Log in
        </SubmitButton>
      </form>
    </AuthShell>
  )
}
