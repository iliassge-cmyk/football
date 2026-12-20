import { useAuth, useAutoAccount } from '../lib/AuthContext'
import { loadOwnedRound, ownedKey, roundOwner } from '../lib/roundStore'
import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Check, User, X } from '@phosphor-icons/react'
import data from '../data/guess_player.json'
import pool from '../data/triple.json'
import { GUESS_ROUNDS, dayNumber, guessPlayersFor, save, todayKey } from '../lib/dailySeries'
import { GUESS_ROUND_ELO, eloGuess } from '../lib/elo'
import { useDailyResult } from '../lib/useDailyResult'
import { Crest, Flag, Pitch } from './Visuals'
import NameInput from './NameInput'
import ShareResult from './ShareResult'
import Confetti from './Confetti'
import EloResult from './EloResult'
import Celebration, { CountUp, ScrollToTop } from './Celebration'

const byName = new Map(data.players.map((p) => [p.name, p]))
const NAMES = [...new Set([...pool.players.map((p) => p[0]), ...data.players.map((p) => p.name)])]
const HINTS = ['Curve', 'Values', 'Nation', 'Clubs']
const TRIES = HINTS.length // the fewer hints you need, the more points: 4, 3, 2, 1
const MAX_SCORE = GUESS_ROUNDS * TRIES
const SKIPPED = 'Skipped'

const money = (v) => (v >= 1e6 ? `€${(v / 1e6).toFixed(v >= 1e8 ? 0 : 1).replace(/\.0$/, '')}m` : `€${Math.round(v / 1e3)}k`)
const yearOf = (day) => new Date(day * 864e5).getUTCFullYear()

export default function GuessPlayer() {
  useAutoAccount() // ranked every day: an account in the background, so the result counts
  const { user, loading, isAnonymous } = useAuth()
  if (loading) return null // which account's round to show is only known once the session is read
  const owner = roundOwner(user)
  // key: a new account (log-out, other log-in) starts from its own saved round, nothing of the previous one stays
  return <GuessRound key={owner} owner={owner} isAnonymous={isAnonymous} />
}

function GuessRound({ owner, isAnonymous }) {
  const date = todayKey()
  const number = dayNumber(data.start, date) + 1
  const names = guessPlayersFor(data, date)
  const baseKey = `topbin:guess-player:v2:${date}`
  const storeKey = ownedKey(baseKey, owner)
  const [initial] = useState(() => loadOwnedRound(baseKey, owner, isAnonymous))
  const [guesses, setGuesses] = useState(() => initial?.guesses ?? [[], [], []])
  const [shown, setShown] = useState(() => initial?.shown ?? 0)
  const [startedHere] = useState(() => (initial?.shown ?? 0) < GUESS_ROUNDS) // finished during this visit: celebrate

  useEffect(() => {
    save(storeKey, { guesses, shown })
  }, [storeKey, guesses, shown])

  const solved = (r) => guesses[r].includes(names[r])
  const isOver = (r) => solved(r) || guesses[r].length >= TRIES
  const points = (r) => (solved(r) ? TRIES - guesses[r].indexOf(names[r]) : 0)
  const score = names.reduce((s, _, r) => s + points(r), 0)
  const allOver = names.every((_, r) => isOver(r))
  const finished = shown >= GUESS_ROUNDS

  const roundPoints = names.map((_, r) => points(r))
  const { earlier, earlierRounds } = useDailyResult('guess_the_player', date, allOver, score, roundPoints)
  const playedElsewhere = earlier !== null && guesses.every((g) => g.length === 0)

  function guess(name) {
    if (finished || isOver(shown)) return
    setGuesses((all) => all.map((g, i) => (i === shown ? [...g, name] : g)))
  }

  const squares = names.map((_, r) => (points(r) ? ['🟧', '🟨', '🟩', '⭐'][points(r) - 1] : '🟥')).join('')

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-3 text-center">
        <p className="text-xs font-semibold uppercase tracking-wide text-orange-glow">Today · #{number} · ranked</p>
        <h2 className="font-display text-3xl font-bold text-white">Who is this player?</h2>
        <div className="mt-2 flex justify-center gap-2">
          {names.map((n, r) => (
            <span key={n} className={`h-2 w-10 rounded-full ${isOver(r) ? (solved(r) ? 'bg-emerald-400' : 'bg-red-500') : r === shown ? 'bg-orange-glow' : 'bg-white/15'}`} />
          ))}
        </div>
      </div>

      {playedElsewhere ? (
        <div className="text-center">
          <Score score={earlier} />
          <p className="mt-1 text-white/70">You already played today's challenge.</p>
          <EloResult delta={eloGuess(earlier, earlierRounds)} live={false} />
          <p className="mt-3 text-sm text-white/40">Three new players tomorrow.</p>
        </div>
      ) : finished ? (
        <div className="text-center">
          {startedHere && <ScrollToTop />}
          {startedHere && <DelayedCelebration level={score === MAX_SCORE ? 'perfect' : score >= 8 ? 'good' : score >= 1 ? 'small' : null} delay={1900} />}
          <div className="grid grid-cols-3 gap-2" style={{ perspective: 900 }}>
            {names.map((n, r) => (
              <RevealCard key={n} player={byName.get(n)} points={points(r)} delay={startedHere ? 0.25 + r * 0.45 : 0} />
            ))}
          </div>
          <div className="mt-4">
            <Score score={startedHere ? <CountUp to={score} delay={1.6} duration={0.7} /> : score} />
          </div>
          <p className="mt-1 text-white/70">{score === MAX_SCORE ? 'Perfect. Are you a scout?' : score >= 8 ? 'Serious ball knowledge.' : score >= 4 ? 'Not bad at all.' : 'Tough one today.'}</p>
          <EloResult delta={eloGuess(score, roundPoints)} live={startedHere} />
          <div className="mt-5 flex justify-center">
            <ShareResult gameName={`Guess the Player #${number}`} lines={[`${squares} ${score}/${MAX_SCORE}`]} card={{ title: 'Three players, four hints each', score, max: MAX_SCORE, label: 'points' }} url={`${window.location.origin}/game/guess-the-player`} />
          </div>
          <p className="mt-3 text-sm text-white/40">Three new players tomorrow.</p>
        </div>
      ) : (
        <Round
          key={shown}
          player={byName.get(names[shown])}
          round={shown}
          guesses={guesses[shown]}
          over={isOver(shown)}
          points={points(shown)}
          score={score}
          onGuess={guess}
          onNext={() => setShown(shown + 1)}
        />
      )}
    </div>
  )
}

function Round({ player, round, guesses, over, points, score, onGuess, onNext }) {
  const stage = over ? TRIES - 1 : guesses.length // how many extra hints are open
  const worth = TRIES - guesses.length
  const roundRef = useRef(null)
  return (
    <motion.div ref={roundRef} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }}>
      <div className="mb-2 flex items-center justify-between text-xs font-semibold text-white/60">
        <span>
          Player {round + 1} of {GUESS_ROUNDS}
        </span>
        <span>{score} points</span>
      </div>
      <div className="mb-3 grid grid-cols-4 gap-1.5">
        {HINTS.map((h, i) => (
          <span key={h} className={`rounded-xl py-1.5 text-center text-[11px] font-semibold ${i === stage && !over ? 'bg-orange-glow text-ink-950' : i < stage || over ? 'bg-white/15 text-white/70' : 'bg-white/5 text-white/30'}`}>
            {h}
            <span className="block text-[10px] opacity-70">
              {TRIES - i} {TRIES - i === 1 ? 'pt' : 'pts'}
            </span>
          </span>
        ))}
      </div>

      {over && points > 0 && <Confetti />}
      <ValueChart curve={player.curve} showValues={stage >= 1} />

      {stage >= 2 && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="glass-card mt-3 flex items-center justify-center gap-4 rounded-2xl p-3">
          <Flag nation={player.nat} className="h-9 w-[54px]" />
          <span className="text-sm font-semibold text-white">{player.nat}</span>
          <Pitch position={player.pos} className="h-14" />
          <span className="text-sm font-semibold text-white">{player.pos}</span>
        </motion.div>
      )}

      {stage >= 3 && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="glass-card mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-3 rounded-2xl p-3">
          {player.clubs.map((c, i) => (
            <span key={`${c}-${i}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/80">
              {i > 0 && <span className="text-white/30">→</span>}
              <Crest club={c} className="h-7 w-7" />
              {c}
            </span>
          ))}
        </motion.div>
      )}

      {guesses.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {guesses.map((g, i) => (
            <li key={`${g}-${i}`} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${g === player.name ? 'border-emerald-500/60 bg-emerald-500/15 text-white' : 'border-red-500/40 bg-red-500/10 text-white/70'}`}>
              {g === player.name ? <Check weight="bold" className="text-emerald-400" /> : <X weight="bold" className="text-red-400" />}
              {g}
            </li>
          ))}
        </ul>
      )}

      {!over ? (
        <div className="mt-4">
          <p className="mb-2 text-center text-xs text-white/50">
            Right now it is worth {worth} {worth === 1 ? 'point' : 'points'} · +{GUESS_ROUND_ELO[worth]} ELO
          </p>
          <NameInput names={NAMES} onPick={onGuess} pinRef={roundRef} />
          <button onClick={() => onGuess(SKIPPED)} className="mt-2 w-full text-center text-sm text-white/50 hover:text-white">
            {worth === 1 ? 'Give up' : 'Show the next hint (−1 point)'}
          </button>
        </div>
      ) : (
        <div className="mt-5 text-center">
          <p className="font-display text-2xl font-bold text-white">{points ? `+${points} ${points === 1 ? 'point' : 'points'}` : 'No points'}</p>
          <p className="mt-1 inline-flex items-center gap-2 font-display text-3xl font-bold text-orange-glow">
            <Flag nation={player.nat} className="h-6 w-9" /> {player.name}
          </p>
          <div>
            <button onClick={onNext} className="mt-4 rounded-xl bg-orange-glow px-6 py-2.5 text-sm font-bold text-ink-950 transition hover:brightness-110">
              {round === GUESS_ROUNDS - 1 ? 'See your score' : 'Next player →'}
            </button>
          </div>
        </div>
      )}
    </motion.div>
  )
}

/** Celebration that starts after the cards have turned. */
function DelayedCelebration({ level, delay }) {
  const [go, setGo] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setGo(true), delay)
    return () => clearTimeout(t)
  }, [delay])
  return go ? <Celebration level={level} /> : null
}

/** A mystery card that turns over and shows the player (finale of the day). */
function RevealCard({ player, points, delay }) {
  const solved = points > 0
  const face = 'absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-2xl border p-2 [backface-visibility:hidden]'
  return (
    <div className="relative h-36">
      <motion.div
        className="relative h-full w-full [transform-style:preserve-3d]"
        initial={{ rotateY: delay ? 0 : 180 }}
        animate={{ rotateY: 180 }}
        transition={{ delay, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className={`${face} border-white/10 bg-gradient-to-br from-amber-900/40 to-ink-950`}>
          <User weight="fill" size={56} className="text-white/15 blur-[1px]" />
          <span className="font-display text-3xl font-extrabold text-white/70">?</span>
        </div>
        <div
          className={`${face} ${solved ? 'border-amber-glow/70 bg-amber-glow/10 shadow-[0_0_22px_rgba(245,185,66,0.35)]' : 'border-red-500/50 bg-red-500/10'}`}
          style={{ transform: 'rotateY(180deg)' }}
        >
          <div className="flex items-center gap-1.5">
            <Flag nation={player.nat} className="h-4 w-6" />
            <Crest club={player.clubs.at(-1)} className="h-6 w-6" fallback />
          </div>
          <span className="text-center text-xs font-semibold leading-tight text-white">{player.name}</span>
          <span className={`font-display text-2xl font-extrabold ${solved ? 'text-amber-glow' : 'text-red-400'}`}>{solved ? `+${points}` : <X weight="bold" />}</span>
        </div>
      </motion.div>
    </div>
  )
}

function Score({ score }) {
  return (
    <p className="font-display text-7xl font-extrabold text-orange-glow">
      {score}
      <span className="text-3xl text-white/40">/{MAX_SCORE}</span>
    </p>
  )
}

/** Up to six value labels (peak, end, start, quarters), never on top of each other. */
function labelPoints(curve) {
  const max = Math.max(...curve.map((c) => c[1]))
  const x = (i) => (curve[i][0] - curve[0][0]) / (curve.at(-1)[0] - curve[0][0])
  const n = curve.length
  const chosen = [curve.findIndex((c) => c[1] === max)]
  for (const i of [n - 1, 0, Math.floor(n / 2), Math.floor(n / 4), Math.floor((n * 3) / 4)]) {
    if (chosen.every((c) => Math.abs(x(c) - x(i)) > 0.15)) chosen.push(i)
  }
  return chosen
}

function ValueChart({ curve, showValues }) {
  const W = 600, H = 300, L = 36, R = 36, T = 40, B = 34
  const t0 = curve[0][0], t1 = curve.at(-1)[0]
  const max = Math.max(...curve.map((c) => c[1]))
  const points = curve.map(([d, v]) => ({ x: L + ((d - t0) / (t1 - t0)) * (W - L - R), y: H - B - Math.sqrt(v / max) * (H - T - B), v }))
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')

  return (
    <div className="glass-card rounded-2xl p-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Market value curve from ${yearOf(t0)} to ${yearOf(t1)}`}>
        <defs>
          <linearGradient id="gp-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f59e0b" stopOpacity="0.35" />
            <stop offset="1" stopColor="#f59e0b" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1={L} y1={H - B} x2={W - R} y2={H - B} stroke="#fff" strokeOpacity="0.25" />
        <motion.path d={`${line} L${W - R},${H - B} L${L},${H - B} Z`} fill="url(#gp-area)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1, duration: 0.6 }} />
        <motion.path d={line} fill="none" stroke="#f59e0b" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.4, ease: 'easeOut' }} />
        <text x={L} y={H - 10} fill="#fff" fillOpacity="0.6" fontSize="15" fontWeight="700">{yearOf(t0)}</text>
        <text x={W - R} y={H - 10} fill="#fff" fillOpacity="0.6" fontSize="15" fontWeight="700" textAnchor="end">{yearOf(t1)}</text>
        {showValues &&
          labelPoints(curve).map((i) => {
            const p = points[i]
            const x = Math.min(W - 40, Math.max(40, p.x))
            return (
              <motion.g key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <circle cx={p.x} cy={p.y} r="6" fill="#f59e0b" stroke="#000" strokeWidth="2" />
                <rect x={x - 36} y={p.y - 34} width="72" height="24" rx="7" fill="#000" fillOpacity="0.8" />
                <text x={x} y={p.y - 17} fill="#fff" fontSize="15" fontWeight="800" textAnchor="middle">{money(p.v)}</text>
              </motion.g>
            )
          })}
      </svg>
    </div>
  )
}
