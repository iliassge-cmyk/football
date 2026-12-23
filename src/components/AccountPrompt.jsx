// Cards for accounts made without signup (2026-12-20):
// - NameCard: after the first ranked game, pick the name the leaderboard shows (instead of player_123456).
// - SaveAccountCard: after a ranked game, link Google or an email so the account (and its ELO) is not lost with the browser data.
// - GoogleButton: log in / sign up with Google; only shown once Google is switched on in Supabase.
import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { EnvelopeSimple, GoogleLogo, ShieldCheck } from '@phosphor-icons/react'
import { useAuth } from '../lib/AuthContext'
import { getAuthProviders, linkEmail, linkGoogle, setUsername, signInWithGoogle } from '../lib/auth'

export function useGoogleEnabled() {
  const [on, setOn] = useState(false)
  useEffect(() => {
    let alive = true
    getAuthProviders().then((p) => alive && setOn(!!p.google))
    return () => {
      alive = false
    }
  }, [])
  return on
}

export function GoogleButton({ label = 'Continue with Google', link = false, className = '' }) {
  const enabled = useGoogleEnabled()
  const [error, setError] = useState('')
  if (!enabled) return null
  async function go() {
    setError('')
    try {
      await (link ? linkGoogle() : signInWithGoogle())
    } catch (e) {
      setError(/already|exists|linked/i.test(e.message) ? 'This Google account already has a TopBin account. Log in with it instead.' : e.message)
    }
  }
  return (
    <div className={className}>
      <button
        onClick={go}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-ink-950 transition hover:bg-white/90"
      >
        <GoogleLogo weight="bold" size={18} /> {label}
      </button>
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
    </div>
  )
}

export function NameCard() {
  const { user, profile, refreshProfile } = useAuth()
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  if (!user || profile?.name_chosen !== false) return null

  async function submit(e) {
    e.preventDefault()
    const clean = name.trim()
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(clean)) return setError('3–20 letters, numbers or _ only.')
    setBusy(true)
    setError('')
    try {
      await setUsername(user.id, clean)
      await refreshProfile()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <motion.form
      onSubmit={submit}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 1.2 }}
      className="mx-auto mt-4 max-w-xs rounded-2xl border border-amber-glow/50 bg-amber-glow/10 p-4 text-left"
    >
      <p className="font-display text-lg font-bold text-white">You're on the leaderboard</p>
      <p className="mt-0.5 text-xs text-white/60">Pick the name everybody sees. No email, no password.</p>
      <div className="mt-3 flex gap-2">
        <input
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            setError('')
          }}
          placeholder={profile.username}
          maxLength={20}
          autoComplete="off"
          aria-label="Your name"
          className="min-w-0 flex-1 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-sm text-white placeholder:text-white/30 focus:border-orange-glow focus:outline-none"
        />
        <button disabled={busy} className="rounded-xl bg-orange-glow px-4 py-2 text-sm font-bold text-ink-950 disabled:opacity-60">
          {busy ? '…' : 'Save'}
        </button>
      </div>
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
    </motion.form>
  )
}

/**
 * "Save your account" after a ranked game (2026-12-23: from the first game, not the second day). The account made in the
 * background lives only in this browser; Google or an email keeps it (same account, same ELO). `rank`: the player's
 * place, to say what is at stake. `always`: also on the profile page.
 */
export function SaveAccountCard({ always = false, rank = null }) {
  const { isAnonymous, profile } = useAuth()
  const google = useGoogleEnabled()
  const [mode, setMode] = useState('pick') // pick | email | sent
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  if (!isAnonymous || !profile) return null
  if (!always && profile.name_chosen === false) return null // the name card comes first

  async function sendLink(e) {
    e.preventDefault()
    const clean = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return setError('That email does not look right.')
    if (password.length < 8) return setError('The password needs at least 8 characters.')
    setBusy(true)
    setError('')
    try {
      const { pending } = await linkEmail(clean, password)
      if (pending) setMode('sent') // else the account is saved: the card goes away with the anonymous state
    } catch (err) {
      setError(/already|registered|exists/i.test(err.message) ? 'This email already has an account. Log in with it instead.' : err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: always ? 0 : 1.6 }}
      className="mx-auto mt-4 max-w-xs rounded-2xl border border-emerald-400/40 bg-gradient-to-br from-emerald-500/15 to-white/[0.03] p-4 text-left"
    >
      <p className="flex items-center gap-1.5 font-display text-lg font-bold text-white">
        <ShieldCheck weight="fill" className="text-emerald-400" /> {rank ? `Keep your #${rank} spot` : 'Save your progress'}
      </p>
      <p className="mt-0.5 text-xs text-white/60">
        You play as <span className="font-semibold text-white/85">{profile.username}</span>. Right now that account lives only in this browser. Save it to keep
        your ELO on any device.
      </p>

      {mode === 'sent' ? (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-white/[0.06] p-3 text-xs text-white/80">
          <EnvelopeSimple weight="fill" size={16} className="mt-0.5 shrink-0 text-emerald-400" />
          <span>
            Check <span className="font-semibold text-white">{email.trim()}</span> and click the link. Then pick a password. Your ELO stays.
          </span>
        </p>
      ) : mode === 'email' ? (
        <form onSubmit={sendLink} className="mt-3 space-y-2">
          <input
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              setError('')
            }}
            placeholder="you@example.com"
            autoComplete="email"
            aria-label="Your email"
            autoFocus
            className="w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-orange-glow focus:outline-none"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              setError('')
            }}
            placeholder="Password (8+ characters)"
            autoComplete="new-password"
            aria-label="Password"
            minLength={8}
            className="w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-orange-glow focus:outline-none"
          />
          <button disabled={busy} className="w-full rounded-xl bg-orange-glow px-4 py-2.5 text-sm font-bold text-ink-950 disabled:opacity-60">
            {busy ? 'Saving…' : 'Save my account'}
          </button>
          <button type="button" onClick={() => setMode('pick')} className="w-full text-center text-xs text-white/50 hover:text-white">
            Back
          </button>
        </form>
      ) : (
        <div className="mt-3 space-y-2">
          {google && <GoogleButton link label="Save with Google" />}
          <button
            onClick={() => setMode('email')}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/[0.06] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/10"
          >
            <EnvelopeSimple weight="bold" size={18} /> Save with email
          </button>
          <p className="pt-1 text-center text-xs text-white/50">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-orange-glow hover:underline underline-offset-2">
              Log in
            </Link>
          </p>
        </div>
      )}
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
    </motion.div>
  )
}

/** "or" line between the Google button and the email form (hidden while Google is off). */
export function OrDivider() {
  const enabled = useGoogleEnabled()
  if (!enabled) return null
  return (
    <div className="my-4 flex items-center gap-3 text-xs text-white/40">
      <span className="h-px flex-1 bg-white/10" /> or with email <span className="h-px flex-1 bg-white/10" />
    </div>
  )
}

const FIELD =
  'w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-orange-glow focus:outline-none'

/**
 * "Stay on the leaderboard" under a ranked result (2026-12-23), in the page (no pop-up): name, email and password, or
 * Google, in one card. Saving keeps the account made in the background (same ELO). Only a name, no email: the name is
 * saved and the card stays, so the account can still be saved later. `rank`: the player's place this month.
 */
export function StayCard({ rank = null }) {
  const { user, isAnonymous, profile, refreshProfile } = useAuth()
  const google = useGoogleEnabled()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  if (!user || !isAnonymous || !profile) return null

  const clean = name.trim()
  async function saveName() {
    if (!clean || clean === profile.username) return
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(clean)) throw new Error('Name: 3–20 letters, numbers or _ only.')
    await setUsername(user.id, clean)
  }

  async function submit(e) {
    e.preventDefault()
    setError('')
    setNote('')
    const mail = email.trim()
    if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return setError('That email does not look right.')
    if (mail && password.length < 8) return setError('The password needs at least 8 characters.')
    if (!mail && !clean) return setError('Enter a name, or an email and a password.')
    setBusy(true)
    try {
      await saveName()
      if (mail) {
        const { pending } = await linkEmail(mail, password)
        if (pending) setNote(`Check ${mail} and click the link to finish.`)
      } else {
        setNote('Name saved. Add an email to keep your ELO on any device.')
      }
      await refreshProfile()
    } catch (err) {
      setError(/already|registered|exists/i.test(err.message) ? 'This email already has an account. Log in with it instead.' : err.message)
    } finally {
      setBusy(false)
    }
  }

  async function withGoogle() {
    setError('')
    try {
      await saveName()
      await linkGoogle()
    } catch (err) {
      setError(/already|exists|linked/i.test(err.message) ? 'This Google account already has a TopBin account. Log in with it instead.' : err.message)
    }
  }

  return (
    <motion.form
      onSubmit={submit}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 1.4 }}
      className="mx-auto mt-4 max-w-sm rounded-2xl border border-amber-glow/50 bg-gradient-to-br from-amber-glow/15 to-white/[0.03] p-4 text-left"
    >
      <p className="font-display text-xl font-bold text-white">{rank ? `Stay on the leaderboard at #${rank}` : 'Stay on the leaderboard'}</p>
      <p className="mt-0.5 text-xs text-white/60">
        You play as <span className="font-semibold text-white/85">{profile.username}</span>, saved only in this browser. Pick your name and save it to keep your
        ELO on any device.
      </p>

      <div className="mt-3 space-y-2">
        <input value={name} onChange={(e) => { setName(e.target.value); setError('') }} placeholder={profile.username} maxLength={20} autoComplete="username" aria-label="Your name" className={FIELD} />
        <input type="email" value={email} onChange={(e) => { setEmail(e.target.value); setError('') }} placeholder="you@example.com" autoComplete="email" aria-label="Email" className={FIELD} />
        <input type="password" value={password} onChange={(e) => { setPassword(e.target.value); setError('') }} placeholder="Password (8+ characters)" autoComplete="new-password" aria-label="Password" className={FIELD} />
        <button disabled={busy} className="w-full rounded-xl bg-orange-glow px-4 py-2.5 text-sm font-bold text-ink-950 disabled:opacity-60">
          {busy ? 'Saving…' : 'Save my spot'}
        </button>
      </div>

      {google && (
        <>
          <div className="my-3 flex items-center gap-3 text-xs text-white/40">
            <span className="h-px flex-1 bg-white/10" /> or <span className="h-px flex-1 bg-white/10" />
          </div>
          <button type="button" onClick={withGoogle} className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-ink-950 transition hover:bg-white/90">
            <GoogleLogo weight="bold" size={18} /> Continue with Google
          </button>
        </>
      )}

      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
      {note && <p className="mt-2 text-xs text-emerald-300">{note}</p>}
      <p className="mt-3 text-center text-xs text-white/50">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-orange-glow hover:underline underline-offset-2">
          Log in
        </Link>
      </p>
    </motion.form>
  )
}
