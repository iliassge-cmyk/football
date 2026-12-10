import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Check, X } from '@phosphor-icons/react'
import data from '../data/guess_player.json'
import pool from '../data/triple.json'
import { dayNumber, loadSaved, save, todayKey } from '../lib/dailySeries'
import { Crest, Flag, Pitch } from './Visuals'
import NameInput from './NameInput'
import GameIntroModal from './GameIntroModal'
import ShareResult from './ShareResult'
import Confetti from './Confetti'

const byName = new Map(data.players.map((p) => [p.name, p]))
const NAMES = [...new Set([...pool.players.map((p) => p[0]), ...data.players.map((p) => p.name)])]
const HINTS = ['Curve', 'Values', 'Nation', 'Clubs']
const TRIES = HINTS.length

const money = (v) => (v >= 1e6 ? `€${(v / 1e6).toFixed(v >= 1e8 ? 0 : 1).replace(/\.0$/, '')}m` : `€${Math.round(v / 1e3)}k`)
const yearOf = (day) => new Date(day * 864e5).getUTCFullYear()

export default function GuessPlayer() {
  const date = todayKey()
  const number = dayNumber(data.start, date) + 1
  const [practice, setPractice] = useState(null) // name of a random practice player, null = today's
  const dailyName = data.order[(number - 1) % data.order.length]
  const player = byName.get(practice ?? dailyName)
  const storeKey = `topbin:guess-player:${date}`
  const [guesses, setGuesses] = useState(() => loadSaved(storeKey)?.guesses ?? [])
  const [practiceGuesses, setPracticeGuesses] = useState([])
  const list = practice ? practiceGuesses : guesses

  useEffect(() => {
    save(storeKey, { guesses })
  }, [storeKey, guesses])

  const won = list.includes(player.name)
  const over = won || list.length >= TRIES
  const stage = over ? TRIES - 1 : list.length // how many extra hints are open

  function guess(name) {
    if (over) return
    const add = (g) => [...g, name]
    if (practice) setPracticeGuesses(add)
    else setGuesses(add)
  }

  function nextPractice() {
    const others = data.players.filter((p) => p.name !== player.name && p.name !== dailyName)
    setPractice(others[Math.floor(Math.random() * others.length)].name)
    setPracticeGuesses([])
  }

  const squares = Array.from({ length: TRIES }, (_, i) => (i >= list.length ? '⬛' : list[i] === player.name ? '🟩' : '🟥')).join('')

  return (
    <div className="mx-auto max-w-xl">
      <GameIntroModal title="Guess the Player">
        <p>The line is a footballer's market value over his career. Name him. Every wrong guess opens the next hint: the values, then nationality and position, then his clubs. You have {TRIES} tries.</p>
      </GameIntroModal>

      <div className="mb-3 text-center">
        <p className="text-xs font-semibold uppercase tracking-wide text-orange-glow">{practice ? 'Practice' : `Today · #${number}`}</p>
        <h2 className="font-display text-3xl font-bold text-white">Who is this player?</h2>
      </div>

      <div className="mb-3 flex justify-center gap-1.5">
        {HINTS.map((h, i) => (
          <span key={h} className={`rounded-full px-3 py-1 text-[11px] font-semibold ${i <= stage ? 'bg-orange-glow text-ink-950' : 'bg-white/10 text-white/40'}`}>
            {h}
          </span>
        ))}
      </div>

      {won && <Confetti />}
      <ValueChart key={player.name} curve={player.curve} showValues={stage >= 1} />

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

      {list.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {list.map((g, i) => (
            <li key={`${g}-${i}`} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${g === player.name ? 'border-emerald-500/60 bg-emerald-500/15 text-white' : 'border-red-500/40 bg-red-500/10 text-white/70'}`}>
              {g === player.name ? <Check weight="bold" className="text-emerald-400" /> : <X weight="bold" className="text-red-400" />}
              {g}
            </li>
          ))}
        </ul>
      )}

      {!over ? (
        <div className="mt-4">
          <NameInput key={player.name} names={NAMES} onPick={guess} />
          <button onClick={() => guess('Skipped')} className="mt-2 w-full text-center text-sm text-white/50 hover:text-white">
            {list.length === TRIES - 1 ? 'Give up' : 'Skip, show the next hint'}
          </button>
        </div>
      ) : (
        <div className="mt-5 text-center">
          <p className="text-sm text-white/50">{won ? `Solved on try ${list.length} of ${TRIES}` : 'The answer was'}</p>
          <p className="mt-1 inline-flex items-center gap-2 font-display text-3xl font-bold text-white">
            <Flag nation={player.nat} className="h-6 w-9" /> {player.name}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <button onClick={nextPractice} className="rounded-xl bg-orange-glow px-5 py-2.5 text-sm font-bold text-ink-950 transition hover:brightness-110">
              Play another
            </button>
            {!practice && <ShareResult gameName={`Guess the Player #${number}`} lines={[squares]} url={`${window.location.origin}/game/guess-the-player`} />}
          </div>
          <p className="mt-3 text-sm text-white/40">A new player every day.</p>
        </div>
      )}
    </div>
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
