// Cards for accounts made without signup (2026-12-20):
// - NameCard: after the first ranked game, pick the name the leaderboard shows (instead of player_123456).
// - SaveAccountCard: from the second day, link Google so the account (and its ELO) is not lost with the browser data.
// - GoogleButton: log in / sign up with Google; only shown once Google is switched on in Supabase.
import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { GoogleLogo, ShieldCheck } from '@phosphor-icons/react'
import { useAuth } from '../lib/AuthContext'
import { getAuthProviders, linkGoogle, setUsername, signInWithGoogle } from '../lib/auth'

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

/** `always`: show on the profile page; else only from the account's second day (after the game result). */
export function SaveAccountCard({ always = false }) {
  const { isAnonymous, profile } = useAuth()
  const enabled = useGoogleEnabled()
  if (!isAnonymous || !enabled || !profile || profile.name_chosen === false) return null
  const ageDays = (Date.now() - new Date(profile.created_at).getTime()) / 86400000
  if (!always && ageDays < 1) return null
  return (
    <div className="mx-auto mt-4 max-w-xs rounded-2xl border border-white/15 bg-white/[0.04] p-4 text-left">
      <p className="flex items-center gap-1.5 font-display text-lg font-bold text-white">
        <ShieldCheck weight="fill" className="text-emerald-400" /> Save your progress
      </p>
      <p className="mt-0.5 text-xs text-white/60">Your account lives only in this browser. Link Google to keep your ELO on any device.</p>
      <GoogleButton link className="mt-3" />
    </div>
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
