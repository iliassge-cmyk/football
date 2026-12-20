import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, ArrowUp, Bomb, ChartLineUp, Target, TrendDown, TrendUp, Trophy, UsersThree, X } from '@phosphor-icons/react'
import { useAuth } from '../lib/AuthContext'
import { getEloTable } from '../lib/elo'
import { todayCET } from '../lib/challengeApi'
import { getPlayedToday } from '../lib/useRankedStatus'
import { step } from '../lib/celebrate'
import Celebration, { CountUp } from './Celebration'
import { NameCard, SaveAccountCard } from './AccountPrompt'

/**
 * What a finished ranked challenge is worth (2026-12-20): "+34 ELO" counts up, then the new monthly rating, the jump in the table
 * ("#7 → #4") and the players you just passed. `live` = the game was just finished (not opened again later).
 * After the fourth daily game of the day, "Matchday complete" follows (once a day).
 */
export default function EloResult({ delta, live = true }) {
  const { user } = useAuth()
  const [table, setTable] = useState(null)

  useEffect(() => {
    if (!user) return undefined
    let cancelled = false
    // a short wait, so the result that was just sent is already counted
    const t = setTimeout(() => getEloTable('month').then((rows) => !cancelled && setTable(rows)), 1500)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [user])

  const up = delta >= 0
  const me = user && table?.find((r) => r.userId === user.id)
  const before = me ? Math.max(0, me.rating - delta) : null
  const rankBefore = me ? 1 + table.filter((r) => r.userId !== user.id && r.rating > before).length : null
  const passed = me && live && delta > 0 ? table.filter((r) => r.userId !== user.id && r.rank > me.rank && r.rating >= before).slice(0, 3) : []
  const climbed = me && live && rankBefore > me.rank

  return (
    <>
    <motion.div
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', delay: 0.2 }}
      className={`mx-auto mt-4 max-w-xs overflow-hidden rounded-2xl border p-3 text-center ${up ? 'border-emerald-500/50 bg-emerald-500/10' : 'border-red-500/50 bg-red-500/10'}`}
    >
      <p className={`flex items-center justify-center gap-2 font-display text-4xl font-extrabold tabular-nums ${up ? 'text-emerald-400' : 'text-red-400'}`}>
        {up ? <TrendUp weight="bold" /> : <TrendDown weight="bold" />}
        {up ? '+' : ''}
        {live ? <CountUp to={delta} duration={1.1} delay={0.35} /> : delta} ELO
      </p>

      {!user ? (
        <Link to="/signup" className="mt-1 block text-sm text-white/70 underline underline-offset-2 hover:text-white">
          Sign up free to collect your ELO
        </Link>
      ) : !me ? (
        <Link to="/leaderboard/elo" className="mt-1 block text-sm text-white/70 hover:text-white">
          See the ranking →
        </Link>
      ) : (
        <Link to="/leaderboard/elo" className="mt-1 block text-sm text-white/70 hover:text-white">
          <span className="tabular-nums">
            {live && delta !== 0 ? (
              <>
                {before} → <CountUp to={me.rating} from={before} duration={0.9} sound={false} /> ELO
              </>
            ) : (
              `This month: ${me.rating} ELO`
            )}
          </span>
          <motion.span
            className={`ml-2 inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-bold ${climbed ? 'bg-amber-glow text-ink-950' : 'bg-white/10 text-white/80'}`}
            initial={climbed ? { scale: 0 } : false}
            animate={{ scale: 1 }}
            transition={{ delay: 0.5, type: 'spring', stiffness: 500, damping: 14 }}
          >
            {climbed && <ArrowUp weight="bold" size={11} />}
            {climbed ? `#${rankBefore} → #${me.rank}` : `#${me.rank}`}
          </motion.span>
        </Link>
      )}

      {passed.length > 0 && (
        <div className="mt-3 border-t border-white/10 pt-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-glow">You passed</p>
          <div className="mt-1 flex flex-wrap justify-center gap-1.5">
            {passed.map((p, i) => (
              <motion.span
                key={p.userId}
                className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-white/80"
                initial={{ y: -14, opacity: 0 }}
                animate={{ y: [-14, 0, 6], opacity: [0, 1, 0.55] }}
                transition={{ delay: 0.8 + i * 0.25, duration: 1.1, times: [0, 0.35, 1] }}
              >
                {p.username}
              </motion.span>
            ))}
          </div>
        </div>
      )}

      {user && live && <MatchdaySweep userId={user.id} />}
    </motion.div>
    {/* account made in the background: pick a name, later save it with Google */}
    <NameCard />
    <SaveAccountCard />
    <NextGame />
    </>
  )
}

const DAILY = [
  { key: 'guess_the_player', name: 'Guess the Player', icon: ChartLineUp, to: '/game/guess-the-player' },
  { key: 'triple_challenge', name: 'Triple Challenge', icon: Target, to: '/game/triple-challenge' },
  { key: 'daily_top10', name: 'Daily Top 10', icon: Trophy, to: '/game/daily-top10' },
  { key: 'minefield', name: 'Minefield', icon: Bomb, to: '/game/minefield' },
]

/**
 * "Next: Daily Top 10 →" under a finished daily game (2026-12-20): straight on to the next daily game not played yet
 * today, in the home page's order. All four done: on to the games for friends.
 */
function NextGame() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const [played, setPlayed] = useState(null)
  const current = DAILY.findIndex((g) => pathname.startsWith(g.to))

  useEffect(() => {
    let cancelled = false
    if (!user) {
      setPlayed({})
      return undefined
    }
    // a short wait, so the result that was just sent is already counted
    const t = setTimeout(() => {
      getPlayedToday(user.id)
        .then((p) => !cancelled && setPlayed(p))
        .catch(() => !cancelled && setPlayed({}))
    }, 1200)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [user])

  if (!played) return <div className="mt-5 h-14" />
  const others = current < 0 ? DAILY : [...DAILY.slice(current + 1), ...DAILY.slice(0, current)]
  const next = others.find((g) => !played[g.key])

  const cls = 'mx-auto mt-5 flex max-w-xs items-center justify-center gap-2 rounded-2xl px-5 py-4 font-display text-lg font-extrabold transition'
  if (!next) {
    return (
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <Link to="/#friends" className={`${cls} border border-orange-glow/50 bg-orange-glow/10 text-orange-glow hover:bg-orange-glow/20`}>
          <UsersThree weight="fill" size={22} />
          All done · Play with friends
          <ArrowRight weight="bold" size={20} />
        </Link>
      </motion.div>
    )
  }
  const Icon = next.icon
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <Link to={next.to} className={`${cls} bg-orange-glow text-ink-950 shadow-lg shadow-orange-glow/20 hover:brightness-110`}>
        <Icon weight="fill" size={22} />
        Next: {next.name}
        <ArrowRight weight="bold" size={20} />
      </Link>
    </motion.div>
  )
}

function untilTomorrow() {
  const [h, m] = new Date().toLocaleTimeString('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).split(':').map(Number)
  const left = 24 * 60 - (h * 60 + m)
  return `${Math.floor(left / 60)}h ${left % 60}m`
}

/** "Matchday complete": all four daily games played today. Shown once a day. */
function MatchdaySweep({ userId }) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const key = `topbin:matchday:${todayCET()}:${userId}`
    if (localStorage.getItem(key)) return undefined
    let cancelled = false
    const t = setTimeout(async () => {
      try {
        const played = await getPlayedToday(userId)
        if (!cancelled && DAILY.every((g) => played[g.key])) {
          localStorage.setItem(key, '1')
          setOpen(true)
        }
      } catch {
        /* nothing shown */
      }
    }, 3200)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [userId])

  useEffect(() => {
    if (!open) return undefined
    const timers = DAILY.map((_, i) => setTimeout(() => step(i), 500 + i * 380))
    return () => timers.forEach(clearTimeout)
  }, [open])

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setOpen(false)}
        >
          <motion.div
            className="relative w-full max-w-sm rounded-3xl border border-amber-glow/40 bg-gradient-to-br from-orange-glow/25 via-ink-900 to-ink-950 p-6 text-center shadow-2xl"
            initial={{ scale: 0.7, y: 30 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20 }}
            onClick={(e) => e.stopPropagation()}
          >
            <button onClick={() => setOpen(false)} className="absolute right-3 top-3 text-white/50 hover:text-white" aria-label="Close">
              <X size={20} weight="bold" />
            </button>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-orange-glow">All four done</p>
            <h2 className="mt-1 font-display text-4xl font-extrabold text-white">Matchday complete</h2>
            <div className="mt-5 grid grid-cols-4 gap-2">
              {DAILY.map((g, i) => {
                const Icon = g.icon
                return (
                  <motion.div
                    key={g.key}
                    className="flex flex-col items-center gap-1"
                    initial={{ opacity: 0.25, scale: 0.8 }}
                    animate={{ opacity: 1, scale: [0.8, 1.25, 1] }}
                    transition={{ delay: 0.5 + i * 0.38, duration: 0.45 }}
                  >
                    <span className="grid size-14 place-items-center rounded-2xl bg-amber-glow text-ink-950 shadow-[0_0_24px_rgba(245,185,66,0.6)]">
                      <Icon weight="fill" size={28} />
                    </span>
                    <span className="text-[10px] leading-tight text-white/60">{g.name}</span>
                  </motion.div>
                )
              })}
            </div>
            <p className="mt-5 text-sm text-white/70">Every ranked challenge of the day played. New ones in {untilTomorrow()}.</p>
            <Link to="/leaderboard/elo" className="mt-4 inline-block rounded-xl bg-gradient-to-r from-orange-glow to-amber-glow px-5 py-2.5 text-sm font-bold text-ink-950">
              See the ELO ranking
            </Link>
          </motion.div>
          <DelayedCelebration />
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

function DelayedCelebration() {
  const [go, setGo] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setGo(true), 500 + 4 * 380)
    return () => clearTimeout(t)
  }, [])
  return go ? <Celebration level="good" /> : null
}
