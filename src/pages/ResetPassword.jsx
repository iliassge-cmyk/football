import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CheckCircle } from '@phosphor-icons/react'
import { useAuth } from '../lib/AuthContext'
import { updatePassword } from '../lib/auth'
import { useNoIndex } from '../lib/useNoIndex'
import AuthShell, { Field, Notice, SubmitButton, friendlyAuthError } from '../components/AuthShell'

// Opened from the reset email: Supabase reads the token from the link and signs the visitor in, then they pick a new password.
export default function ResetPassword() {
  useNoIndex()
  const { user, loading: authLoading } = useAuth()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  // ?new=1: opened from the "save your account with email" link; the account is kept, only a password is missing
  const isNew = new URLSearchParams(window.location.search).has('new')

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (password.length < 8) return setError('The password needs at least 8 characters.')
    if (password !== confirm) return setError('The two passwords do not match.')
    setLoading(true)
    try {
      await updatePassword(password)
      setDone(true)
      setTimeout(() => navigate('/dashboard'), 2500)
    } catch (err) {
      setError(friendlyAuthError(err))
    } finally {
      setLoading(false)
    }
  }

  if (authLoading) return <p className="py-12 text-center text-white/50">Loading…</p>

  if (done) {
    return (
      <AuthShell title={isNew ? 'Account saved' : 'Password changed'}>
        <div className="flex flex-col items-center text-center">
          <CheckCircle weight="fill" size={56} className="text-emerald-400" />
          <p className="mt-3 text-sm text-white/70">All set - taking you to your profile…</p>
        </div>
      </AuthShell>
    )
  }

  if (!user) {
    return (
      <AuthShell
        title="Link expired"
        subtitle="This reset link is no longer valid (links work once and only for a short time)."
        footer={
          <Link to="/login" className="font-semibold text-orange-glow hover:underline underline-offset-2">
            ← Back to log in
          </Link>
        }
      >
        <Link to="/forgot-password" className="block w-full rounded-xl bg-gradient-to-r from-orange-glow to-amber-glow px-4 py-3 text-center text-sm font-bold text-ink-950">
          Send a new link
        </Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell title={isNew ? 'Pick your password' : 'Choose a new password'} subtitle={isNew ? `Email confirmed. Log in with ${user.email} on any device.` : `For ${user.email}`}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="New password" type="password" required minLength={8} autoComplete="new-password" placeholder="At least 8 characters" value={password} onChange={(e) => setPassword(e.target.value)} />
        <Field label="Repeat it" type="password" required minLength={8} autoComplete="new-password" placeholder="Same password again" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        {error && <Notice>{error}</Notice>}
        <SubmitButton loading={loading} loadingText="Saving…">
          {isNew ? 'Save my account' : 'Save new password'}
        </SubmitButton>
      </form>
    </AuthShell>
  )
}
