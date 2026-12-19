// Home page opener (2026-12-20): the first screen says at once what to do today. Today's four ranked games as a matchday,
// one big button that leads to the next unplayed game, and the time until the next puzzles.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Bomb, ChartLineUp, CheckCircle, Target, Trophy } from '@phosphor-icons/react'

const DAILY = [
  { key: 'guess_the_player', short: 'Guess', name: 'Guess the Player', to: '/game/guess-the-player', icon: ChartLineUp },
  { key: 'triple_challenge', short: 'Triple', name: 'Triple Challenge', to: '/game/triple-challenge', icon: Target },
  { key: 'daily_top10', short: 'Top 10', name: 'Daily Top 10', to: '/game/daily-top10', icon: Trophy },
  { key: 'minefield', short: 'Minefield', name: 'Minefield', to: '/game/minefield', icon: Bomb },
]

function untilTomorrow() {
  const [h, m] = new Date().toLocaleTimeString('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).split(':').map(Number)
  const left = 24 * 60 - (h * 60 + m)
  return `${Math.floor(left / 60)}h ${String(left % 60).padStart(2, '0')}m`
}

function useCountdown() {
  const [text, setText] = useState(untilTomorrow)
  useEffect(() => {
    const t = setInterval(() => setText(untilTomorrow()), 30000)
    return () => clearInterval(t)
  }, [])
  return text
}

/** status: { guess_the_player: { playedToday }, ... } for signed-in players, else null. */
export default function HomeHero({ status }) {
  const countdown = useCountdown()
  const played = (key) => !!status?.[key]?.playedToday
  const done = DAILY.filter((g) => played(g.key)).length
  const next = DAILY.find((g) => !played(g.key))
  const day = new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })

  return (
    <section className="relative isolate -mx-4 -mt-6 mb-8 overflow-hidden px-4 pb-8 pt-8 text-center sm:mx-0 sm:mt-0 sm:rounded-3xl sm:border sm:border-white/10">
      {/* moving floodlight glow and faint pitch lines */}
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
        <motion.div
          className="absolute -top-24 left-1/2 size-[30rem] -translate-x-1/2 rounded-full bg-orange-glow/25 blur-3xl"
          animate={{ x: ['-60%', '-40%', '-60%'], opacity: [0.7, 1, 0.7] }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute -bottom-32 right-0 size-80 rounded-full bg-amber-glow/15 blur-3xl"
          animate={{ y: [0, -30, 0] }}
          transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
        />
        <svg viewBox="0 0 400 300" className="absolute inset-0 h-full w-full opacity-[0.07]" preserveAspectRatio="xMidYMid slice">
          <g fill="none" stroke="white" strokeWidth="1.5">
            <circle cx="200" cy="300" r="70" />
            <line x1="0" y1="300" x2="400" y2="300" />
            <rect x="120" y="0" width="160" height="50" />
            <rect x="160" y="0" width="80" height="20" />
          </g>
        </svg>
      </div>

      <motion.p
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        className="inline-flex items-center gap-2 rounded-full border border-orange-glow/40 bg-black/30 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-orange-glow"
      >
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-orange-glow opacity-75" />
          <span className="relative inline-flex size-2 rounded-full bg-orange-glow" />
        </span>
        Matchday · {day}
      </motion.p>

      <motion.h1
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="mx-auto mt-4 max-w-2xl font-display text-[2.6rem] font-extrabold leading-[1.05] text-white sm:text-6xl"
      >
        How good is your <span className="bg-gradient-to-r from-orange-glow to-amber-glow bg-clip-text text-transparent">ball knowledge?</span>
      </motion.h1>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }} className="mx-auto mt-3 max-w-md text-sm text-white/65 sm:text-base">
        Four new football puzzles every day. Every result counts for the monthly ELO table.
      </motion.p>

      <div className="mx-auto mt-6 grid max-w-md grid-cols-4 gap-2">
        {DAILY.map((g, i) => {
          const Icon = g.icon
          const isPlayed = played(g.key)
          const isNext = next?.key === g.key
          return (
            <motion.div key={g.key} initial={{ opacity: 0, y: 16, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.2 + i * 0.07, type: 'spring', stiffness: 300, damping: 20 }}>
              <Link to={g.to} className="group flex flex-col items-center gap-1.5" aria-label={g.name}>
                <span
                  className={`relative grid size-14 place-items-center rounded-2xl border transition group-hover:-translate-y-0.5 ${
                    isPlayed
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-400'
                      : isNext
                        ? 'border-amber-glow bg-amber-glow/15 text-amber-glow shadow-[0_0_22px_rgba(245,185,66,0.45)]'
                        : 'border-white/15 bg-white/[0.06] text-white/80'
                  }`}
                >
                  <Icon weight="fill" size={26} />
                  {isPlayed && <CheckCircle weight="fill" size={18} className="absolute -right-1.5 -top-1.5 rounded-full bg-ink-950 text-emerald-400" />}
                </span>
                <span className={`text-[11px] font-semibold ${isPlayed ? 'text-emerald-400/90' : 'text-white/70'}`}>{g.short}</span>
              </Link>
            </motion.div>
          )
        })}
      </div>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="mt-6">
        {next ? (
          <Link
            to={next.to}
            className="group relative inline-flex items-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-r from-orange-glow to-amber-glow px-7 py-4 font-display text-xl font-extrabold text-ink-950 shadow-lg shadow-orange-glow/30 transition hover:scale-[1.03]"
          >
            <span className="absolute inset-y-0 -left-1/3 w-1/3 -skew-x-12 animate-[shine_2.8s_ease-in-out_infinite] bg-white/40" aria-hidden="true" />
            {done === 0 ? "Play today's Matchday" : `Next up: ${next.name}`}
            <ArrowRight weight="bold" size={22} className="transition group-hover:translate-x-1" />
          </Link>
        ) : (
          <Link to="/leaderboard/elo" className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/50 bg-emerald-500/15 px-7 py-4 font-display text-xl font-extrabold text-emerald-300">
            <CheckCircle weight="fill" size={24} /> Matchday complete · see the table
          </Link>
        )}
        <p className="mt-3 text-xs text-white/50">
          {status ? `${done}/4 played today · ` : 'No signup needed · '}new puzzles in <span className="font-semibold tabular-nums text-white/75">{countdown}</span>
        </p>
      </motion.div>
      <style>{`@keyframes shine { 0%, 55% { transform: translateX(0) skewX(-12deg); } 100% { transform: translateX(520%) skewX(-12deg); } }`}</style>
    </section>
  )
}
