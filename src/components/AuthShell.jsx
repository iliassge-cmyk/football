import { useState } from 'react'
import { motion } from 'framer-motion'
import { CalendarCheck, Eye, EyeSlash, Medal, Trophy, UsersThree } from '@phosphor-icons/react'

// Shared look for Log in / Sign up / Forgot password / Reset password (2026-12-19): one glass card with an orange glow,
// and on wide screens a panel with what an account gives you.

const PERKS = [
  { icon: Trophy, title: 'Monthly ELO ranking', text: 'Everybody starts at 400. Climb the table with every daily challenge.' },
  { icon: CalendarCheck, title: 'Daily challenges', text: 'Four ranked puzzles every day. Your last 14 days at a glance.' },
  { icon: Medal, title: 'Badges', text: 'From Bronze to Platinum for every game.' },
  { icon: UsersThree, title: 'Friends', text: 'Add friends and compare your profiles.' },
]

export default function AuthShell({ title, subtitle, children, footer, perks = false }) {
  return (
    <div className={`mx-auto grid items-center gap-10 py-4 sm:py-10 ${perks ? 'max-w-5xl lg:grid-cols-[1fr_440px]' : 'max-w-md'}`}>
      {perks && (
        <div className="hidden lg:block">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-glow">Free account</p>
          <h2 className="mt-2 font-display text-4xl font-extrabold leading-tight text-white">
            Your ball knowledge,
            <br />
            <span className="text-orange-glow">on the record.</span>
          </h2>
          <div className="mt-8 space-y-5">
            {PERKS.map(({ icon: Icon, title: t, text }, i) => (
              <motion.div key={t} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.08 * i }} className="flex gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-orange-glow/15 text-orange-glow">
                  <Icon weight="fill" size={22} />
                </span>
                <div>
                  <p className="font-semibold text-white">{t}</p>
                  <p className="text-sm text-white/55">{text}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="relative w-full">
        <div className="pointer-events-none absolute -inset-px rounded-3xl bg-gradient-to-b from-orange-glow/50 via-orange-glow/10 to-transparent" aria-hidden="true" />
        <div className="relative rounded-3xl bg-ink-950/90 p-6 shadow-2xl shadow-orange-glow/10 backdrop-blur-md sm:p-8">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-24 rounded-t-3xl bg-[radial-gradient(ellipse_at_top,rgba(251,122,36,0.25),transparent_70%)]" aria-hidden="true" />
          <div className="relative">
            <h1 className="font-display text-3xl font-extrabold text-white">{title}</h1>
            {subtitle && <p className="mt-1.5 text-sm text-white/60">{subtitle}</p>}
            <div className="mt-6">{children}</div>
          </div>
        </div>
        {footer && <div className="mt-5 text-center text-sm text-white/55">{footer}</div>}
      </motion.div>
    </div>
  )
}

/** Text input with a label; type="password" gets a show/hide button. */
export function Field({ label, type = 'text', hint, right, ...props }) {
  const [shown, setShown] = useState(false)
  const isPassword = type === 'password'
  return (
    <label className="block">
      <span className="flex items-baseline justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-white/60">{label}</span>
        {right}
      </span>
      <span className="relative mt-1.5 block">
        <input
          type={isPassword && shown ? 'text' : type}
          className="w-full rounded-xl border border-white/12 bg-white/[0.04] px-4 py-3 text-white placeholder:text-white/25 transition focus:border-orange-glow focus:bg-white/[0.07] focus:outline-none focus:ring-4 focus:ring-orange-glow/15"
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShown((s) => !s)}
            className="absolute inset-y-0 right-0 grid w-11 place-items-center text-white/40 transition hover:text-white"
            aria-label={shown ? 'Hide password' : 'Show password'}
          >
            {shown ? <EyeSlash size={18} /> : <Eye size={18} />}
          </button>
        )}
      </span>
      {hint && <span className="mt-1 block text-xs text-white/40">{hint}</span>}
    </label>
  )
}

export function SubmitButton({ loading, children, loadingText }) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="w-full rounded-xl bg-gradient-to-r from-orange-glow to-amber-glow px-4 py-3 text-sm font-bold text-ink-950 shadow-lg shadow-orange-glow/25 transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50"
    >
      {loading ? loadingText : children}
    </button>
  )
}

export function Notice({ kind = 'error', children }) {
  const style = kind === 'error' ? 'border-red-500/30 bg-red-500/10 text-red-300' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
  return <div className={`rounded-xl border px-3.5 py-2.5 text-sm ${style}`}>{children}</div>
}

/** Supabase auth errors in plain words. */
export function friendlyAuthError(err) {
  const m = String(err?.message ?? err ?? '')
  if (/invalid login credentials/i.test(m)) return 'Wrong email or password.'
  if (/email not confirmed/i.test(m)) return 'Please confirm your email first - check your inbox (and spam).'
  if (/already registered|already been registered/i.test(m)) return 'There is already an account with this email. Log in instead.'
  if (/rate limit|too many/i.test(m)) return 'Too many tries - please wait a minute and try again.'
  if (/should be different/i.test(m)) return 'Your new password must be different from the old one.'
  if (/password should be at least/i.test(m)) return 'The password needs at least 8 characters.'
  return m || 'Something went wrong. Please try again.'
}
