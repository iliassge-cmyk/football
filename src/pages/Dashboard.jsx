import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Bomb, ChartLineUp, CheckCircle, Flame, Key, Lightning, SignOut, Target, Trash, Trophy } from '@phosphor-icons/react'
import { useAuth } from '../lib/AuthContext'
import { isBackendConfigured, supabase } from '../lib/supabaseClient'
import { getDashboardStats } from '../lib/dashboardStats'
import { deleteAccount, signOut } from '../lib/auth'
import { isFriend } from '../lib/friends'
import { computeBadges } from '../lib/badges'
import { gameLabel } from '../lib/gameLabels'
import { daysAgoCET, todayCET } from '../lib/challengeApi'
import { START_ELO } from '../lib/elo'
import Badges from '../components/Badges'
import { useNoIndex } from '../lib/useNoIndex'

// Profile (route /dashboard, redesigned 2026-12-19): ELO hero, today's four daily games, streaks, the last 14 days, best runs,
// badges, account. Streak freezes are gone (the monthly ELO ranking replaced them).

const RUN_GAMES = ['goal_duel', 'market_value_duel', 'assist_duel', 'transfer_duel', 'guess_the_year']
const DAILY = [
  { key: 'guess_the_player', short: 'Guess', name: 'Guess the Player', to: '/game/guess-the-player', icon: ChartLineUp },
  { key: 'triple_challenge', short: 'Triple', name: 'Triple Challenge', to: '/game/triple-challenge', icon: Target },
  { key: 'daily_top10', short: 'Top 10', name: 'Daily Top 10', to: '/game/daily-top10', icon: Trophy },
  { key: 'minefield', short: 'Minefield', name: 'Minefield', to: '/game/minefield', icon: Bomb },
]
const GRID_DAYS = 14

export default function Dashboard() {
  useNoIndex()
  const { userId: viewedUserId } = useParams()
  const { user, profile: myProfile, loading: authLoading } = useAuth()
  const [stats, setStats] = useState(null)
  const [viewedProfile, setViewedProfile] = useState(null)
  const [allowed, setAllowed] = useState(true)
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  const demo = import.meta.env.DEV && new URLSearchParams(window.location.search).has('demo') // local design check without an account
  const isOwnDashboard = !viewedUserId || viewedUserId === user?.id

  useEffect(() => {
    if (demo) {
      setStats(demoStats())
      setLoading(false)
      return
    }
    if (!user) {
      setLoading(false)
      return
    }
    setLoading(true)
    async function load() {
      if (!isOwnDashboard) {
        const friend = await isFriend(viewedUserId)
        if (!friend) {
          setAllowed(false)
          return
        }
        const { data } = await supabase.from('profiles').select('id, username, created_at').eq('id', viewedUserId).maybeSingle()
        setViewedProfile(data)
      }
      setAllowed(true)
      setStats(await getDashboardStats(isOwnDashboard ? undefined : viewedUserId))
    }
    load().finally(() => setLoading(false))
  }, [user, viewedUserId, isOwnDashboard, demo])

  if (!isBackendConfigured && !demo) return <p className="text-white/60">The profile needs a connected Supabase project.</p>
  if ((authLoading || loading) && !demo) return <ProfileSkeleton />
  if (!user && !demo) return <SignedOut />
  if (!allowed) {
    return (
      <div className="glass-card mx-auto max-w-md rounded-2xl p-6 text-center">
        <p className="text-white/70">You can only see the profiles of your friends.</p>
        <Link to="/friends" className="mt-3 inline-block text-sm font-semibold text-orange-glow hover:underline underline-offset-2">
          ← Back to Friends
        </Link>
      </div>
    )
  }

  const profile = demo ? { username: 'BallKnower_10', created_at: '2026-09-26' } : isOwnDashboard ? myProfile : viewedProfile
  const { special, categories } = computeBadges(stats, profile)

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {!isOwnDashboard && (
        <Link to="/friends" className="inline-block text-xs text-white/50 hover:text-white underline underline-offset-2">
          ← Back to Friends
        </Link>
      )}

      <Hero profile={profile} elo={stats?.elo} own={isOwnDashboard} />

      <Section title="Today" sub={new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {DAILY.map((g, i) => (
            <TodayTile key={g.key} game={g} result={stats?.history?.[g.key]?.[todayCET()]} own={isOwnDashboard} delay={i * 0.05} />
          ))}
        </div>
      </Section>

      <div className="grid gap-4 md:grid-cols-2">
        <StreakCard title="Daily Top 10" to="/leaderboard/daily_top10" data={stats?.dailyTop10} rank={stats?.dailyRank} won="won" />
        <StreakCard title="Minefield" to="/leaderboard/minefield" data={stats?.minefield} rank={stats?.minefieldRank} won="cleared" />
      </div>

      <Section title="Last 14 days" sub="Every ranked daily challenge. Brighter = better result.">
        <HistoryGrid history={stats?.history} />
      </Section>

      <Section title="Best runs" sub="Most right answers in a row in one round.">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {RUN_GAMES.map((key) => {
            const r = stats?.duelRanks?.[key]
            return (
              <div key={key} className="glass-card rounded-2xl p-4">
                <p className="text-xs text-white/50">{gameLabel(key)}</p>
                <p className="mt-1 inline-flex items-center gap-1.5 font-display text-3xl font-extrabold text-white">
                  <Lightning weight="fill" className="text-amber-glow" size={22} /> {r?.streak ?? 0}
                </p>
                <p className="text-xs text-white/40">{r ? `#${r.rank} of ${r.of}` : 'Not ranked yet'}</p>
              </div>
            )
          })}
        </div>
      </Section>

      <Badges special={special} categories={categories} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MiniStat label="Rounds played" value={stats?.totalRounds ?? 0} />
        <MiniStat label="Most played" value={stats?.mostPlayed ? gameLabel(stats.mostPlayed) : '-'} small />
        <MiniStat label="Top 10 success" value={`${stats?.dailyTop10?.successRate ?? 0}%`} />
        <MiniStat label="Minefield success" value={`${stats?.minefield?.successRate ?? 0}%`} />
      </div>

      {isOwnDashboard && !demo && <Account username={myProfile?.username} email={user?.email} onSignedOut={() => navigate('/')} />}
    </div>
  )
}

// ---- pieces ---------------------------------------------------------------------------------------------------------------------------------------

function Section({ title, sub, children }) {
  return (
    <section>
      <div className="mb-3">
        <h2 className="font-display text-xl font-bold text-white">{title}</h2>
        {sub && <p className="text-sm text-white/45">{sub}</p>}
      </div>
      {children}
    </section>
  )
}

function Hero({ profile, elo, own }) {
  const name = profile?.username ?? '…'
  const since = profile?.created_at ? new Date(profile.created_at).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : null
  const month = new Date().toLocaleDateString('en-GB', { month: 'long' })
  const m = elo?.month
  const delta = m ? m.rating - START_ELO : 0
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden rounded-3xl border border-amber-glow/30 bg-gradient-to-br from-orange-glow/20 via-ink-900 to-ink-950 p-6 sm:p-8"
    >
      <div className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-amber-glow/20 blur-3xl" aria-hidden="true" />
      <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-orange-glow to-amber-glow font-display text-3xl font-extrabold text-ink-950 shadow-lg shadow-orange-glow/30 sm:size-20 sm:text-4xl">
            {name.slice(0, 1).toUpperCase()}
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-glow">{own ? 'Your profile' : 'Friend'}</p>
            <h1 className="font-display text-3xl font-extrabold text-white sm:text-4xl">{name}</h1>
            {since && <p className="text-sm text-white/50">Playing since {since}</p>}
          </div>
        </div>

        <Link to="/leaderboard/elo" className="group rounded-2xl border border-white/10 bg-black/30 px-5 py-4 backdrop-blur transition hover:border-amber-glow/60 sm:min-w-64">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-glow">
            <Trophy weight="fill" size={14} /> ELO · {month}
          </p>
          <div className="mt-1 flex items-end gap-3">
            <span className="font-display text-5xl font-extrabold leading-none text-white">{m?.rating ?? START_ELO}</span>
            {m && delta !== 0 && (
              <span className={`mb-1 rounded-full px-2 py-0.5 text-xs font-bold ${delta > 0 ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'}`}>
                {delta > 0 ? '+' : ''}
                {delta}
              </span>
            )}
          </div>
          <p className="mt-2 text-xs text-white/55">
            {m?.rank ? `#${m.rank} of ${m.of} this month` : 'Play a daily challenge to enter the ranking'}
            {elo?.all ? ` · ${elo.all.rating} all time` : ''}
          </p>
          <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-white/60 transition group-hover:text-amber-glow">
            Leaderboard <ArrowRight size={12} weight="bold" />
          </p>
        </Link>
      </div>
    </motion.div>
  )
}

function TodayTile({ game, result, own, delay }) {
  const Icon = game.icon
  const played = !!result
  const body = (
    <>
      <div className="flex items-center justify-between">
        <span className={`grid size-10 place-items-center rounded-xl ${played ? 'bg-emerald-500/15 text-emerald-400' : 'bg-orange-glow/15 text-orange-glow'}`}>
          <Icon weight="fill" size={22} />
        </span>
        {played && <CheckCircle weight="fill" size={20} className="text-emerald-400" />}
      </div>
      <p className="mt-3 text-sm font-semibold text-white">{game.name}</p>
      {played ? (
        <p className="font-display text-2xl font-extrabold text-white">{result.label}</p>
      ) : (
        <p className={`mt-1 inline-flex items-center gap-1 text-sm font-semibold ${own ? 'text-orange-glow' : 'text-white/40'}`}>
          {own ? (
            <>
              Play now <ArrowRight size={14} weight="bold" />
            </>
          ) : (
            'Not played yet'
          )}
        </p>
      )}
    </>
  )
  const cls = `glass-card block h-full rounded-2xl p-4 transition ${played ? 'border-emerald-500/30' : own ? 'hover:border-orange-glow/60' : ''}`
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }} whileHover={own ? { y: -3 } : undefined}>
      {own ? (
        <Link to={game.to} className={cls}>
          {body}
        </Link>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </motion.div>
  )
}

function StreakCard({ title, to, data, rank, won }) {
  const cur = data?.currentStreak ?? 0
  const longest = data?.longestStreak ?? 0
  const pct = longest ? Math.min(100, Math.round((cur / longest) * 100)) : 0
  return (
    <Link to={to} className="glass-card group block rounded-3xl p-5 transition hover:border-orange-glow/50">
      <div className="flex items-start justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-orange-glow">{title} · streak</p>
        <span className="text-xs text-white/45">{rank ? `#${rank.rank} of ${rank.of}` : 'Not ranked yet'}</span>
      </div>
      <div className="mt-2 flex items-end gap-2">
        <Flame weight="fill" size={40} className={cur > 0 ? 'text-orange-glow drop-shadow-[0_0_12px_rgba(251,122,36,0.6)]' : 'text-white/20'} />
        <span className="font-display text-5xl font-extrabold leading-none text-white">{cur}</span>
        <span className="mb-1 text-sm text-white/50">{cur === 1 ? 'day' : 'days'}</span>
      </div>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-gradient-to-r from-orange-glow to-amber-glow" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-2 flex justify-between text-xs text-white/50">
        <span>Best: {longest}</span>
        <span>
          {data?.rankedDaysWon ?? 0} of {data?.rankedDaysPlayed ?? 0} days {won}
        </span>
      </div>
    </Link>
  )
}

function HistoryGrid({ history }) {
  const days = Array.from({ length: GRID_DAYS }, (_, i) => daysAgoCET(GRID_DAYS - 1 - i))
  return (
    <div className="glass-card rounded-2xl p-3 sm:p-4">
      <div>
        {DAILY.map((g) => (
          <div key={g.key} className="flex items-center gap-3 py-1">
            <span className="w-16 shrink-0 truncate text-xs text-white/60 sm:w-32">
              <span className="sm:hidden">{g.short}</span>
              <span className="hidden sm:inline">{g.name}</span>
            </span>
            <div className="grid flex-1 gap-1" style={{ gridTemplateColumns: `repeat(${GRID_DAYS}, minmax(0, 1fr))` }}>
              {days.map((d) => {
                const r = history?.[g.key]?.[d]
                const v = r ? Math.max(0.15, r.value) : 0
                return (
                  <span
                    key={d}
                    title={`${d}: ${r ? r.label : 'not played'}`}
                    className="h-5 rounded-[4px] sm:h-7 sm:rounded-[5px]"
                    style={{ background: r ? `rgba(251,122,36,${0.18 + v * 0.82})` : 'rgba(255,255,255,0.05)', boxShadow: r && r.value >= 1 ? '0 0 10px rgba(245,185,66,0.55)' : undefined }}
                  />
                )
              })}
            </div>
          </div>
        ))}
        <div className="mt-2 flex items-center gap-3">
          <span className="w-16 shrink-0 sm:w-32" />
          <div className="flex flex-1 justify-between text-[10px] text-white/35">
            <span>{new Date(days[0]).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
            <span>Today</span>
          </div>
        </div>
      </div>
    </div>
  )
}

function MiniStat({ label, value, small }) {
  return (
    <div className="glass-card rounded-2xl p-4">
      <p className="text-xs text-white/50">{label}</p>
      <p className={`mt-1 font-display font-extrabold text-white ${small ? 'text-lg leading-tight' : 'text-2xl'}`}>{value}</p>
    </div>
  )
}

function Account({ username, email, onSignedOut }) {
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  async function handleDelete() {
    setDeleting(true)
    try {
      await deleteAccount()
      onSignedOut()
    } catch {
      setDeleting(false)
    }
  }
  return (
    <section className="glass-card rounded-2xl p-5">
      <h2 className="font-display text-lg font-bold text-white">Account</h2>
      <p className="mt-1 text-sm text-white/50">
        Signed in as <span className="text-white">{username}</span>
        {email && <span className="text-white/40"> · {email}</span>}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/reset-password" className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/15">
          <Key size={14} weight="bold" /> Change password
        </Link>
        <button
          onClick={() => signOut().then(onSignedOut)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
        >
          <SignOut size={14} weight="bold" /> Log out
        </button>
        {!confirming && (
          <button
            onClick={() => setConfirming(true)}
            className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-red-400/80 transition hover:bg-red-500/10 hover:text-red-400"
          >
            <Trash size={14} weight="bold" /> Delete account
          </button>
        )}
      </div>
      {confirming && (
        <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm">
          <p className="text-red-300">This permanently deletes your profile, friends, scores and history. It cannot be undone.</p>
          <div className="mt-3 flex gap-2">
            <button disabled={deleting} onClick={handleDelete} className="rounded-lg bg-red-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-50">
              {deleting ? 'Deleting…' : 'Yes, delete my account'}
            </button>
            <button onClick={() => setConfirming(false)} className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20">
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

function SignedOut() {
  return (
    <div className="mx-auto max-w-md py-10 text-center">
      <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-orange-glow/15 text-orange-glow">
        <Trophy weight="fill" size={34} />
      </span>
      <h1 className="mt-4 font-display text-3xl font-extrabold text-white">Your profile</h1>
      <p className="mt-2 text-sm text-white/60">Log in to see your ELO, streaks, badges and the last 14 days.</p>
      <div className="mt-6 flex justify-center gap-3">
        <Link to="/login" className="rounded-xl bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15">
          Log in
        </Link>
        <Link to="/signup" className="rounded-xl bg-gradient-to-r from-orange-glow to-amber-glow px-5 py-2.5 text-sm font-bold text-ink-950 shadow-lg shadow-orange-glow/25">
          Sign up free
        </Link>
      </div>
    </div>
  )
}

function ProfileSkeleton() {
  return (
    <div className="mx-auto max-w-5xl animate-pulse space-y-6">
      <div className="h-40 rounded-3xl bg-white/5" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-32 rounded-2xl bg-white/5" />
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="h-40 rounded-3xl bg-white/5" />
        <div className="h-40 rounded-3xl bg-white/5" />
      </div>
    </div>
  )
}

/** Made-up numbers for ?demo in local development only. */
function demoStats() {
  const h = (n, f) => Object.fromEntries(Array.from({ length: n }, (_, i) => [daysAgoCET(i), f(i)]).filter(([, v]) => v))
  return {
    elo: { month: { rating: 512, games: 34, rank: 3, of: 21 }, all: { rating: 688 } },
    dailyTop10: { currentStreak: 6, longestStreak: 11, rankedDaysPlayed: 40, rankedDaysWon: 28, successRate: 70 },
    minefield: { currentStreak: 2, longestStreak: 9, rankedDaysPlayed: 31, rankedDaysWon: 19, successRate: 61 },
    dailyRank: { rank: 2, of: 17 },
    minefieldRank: { rank: 5, of: 15 },
    duelRanks: { goal_duel: { streak: 14, rank: 2, of: 9 }, market_value_duel: { streak: 9, rank: 4, of: 11 }, guess_the_year: { streak: 6, rank: 1, of: 5 } },
    totalRounds: 180,
    mostPlayed: 'daily_top10',
    history: {
      guess_the_player: h(14, (i) => (i % 4 === 3 ? null : { label: `${(i * 5) % 13}/12`, value: ((i * 5) % 13) / 12 })),
      triple_challenge: h(10, (i) => (i % 3 === 2 ? null : { label: `${(i * 4) % 10}/9`, value: ((i * 4) % 10) / 9 })),
      daily_top10: h(14, (i) => (i === 0 ? null : { label: `${10 - (i % 5)}/10`, value: (10 - (i % 5)) / 10 })),
      minefield: h(14, (i) => (i % 5 === 4 ? null : { label: i % 2 ? 'Cleared' : '6/10', value: i % 2 ? 1 : 0.5 })),
    },
  }
}
