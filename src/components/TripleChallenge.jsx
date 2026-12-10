import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Check, X } from '@phosphor-icons/react'
import data from '../data/triple.json'
import { loadSaved, save, todayKey } from '../lib/dailySeries'
import { LABEL, fits, kindsOf, meets } from '../lib/triple'
import Requirements from './Requirements'
import NameInput from './NameInput'
import GameIntroModal from './GameIntroModal'
import ShareResult from './ShareResult'
import Confetti from './Confetti'

const DATES = Object.keys(data.days)
const PLAYERS = data.players.map(([name, nat, pos, first, last, clubs]) => ({ name, nat, pos, first, last, clubs: clubs.map((i) => data.clubs[i]) }))
const byName = new Map(PLAYERS.map((p) => [p.name, p]))
const NAMES = PLAYERS.map((p) => p.name)
const TRIES = 3

export default function TripleChallenge() {
  const today = todayKey()
  const date = data.days[today] ? today : today < DATES[0] ? DATES[0] : DATES.at(-1)
  const number = DATES.indexOf(date) + 1
  const rounds = data.days[date]
  const storeKey = `topbin:triple:${date}`
  const [tries, setTries] = useState(() => loadSaved(storeKey)?.tries ?? [[], [], []])
  const [shown, setShown] = useState(() => loadSaved(storeKey)?.shown ?? 0)

  useEffect(() => {
    save(storeKey, { tries, shown })
  }, [storeKey, tries, shown])

  const solvedAt = (r) => tries[r].findIndex((n) => byName.has(n) && fits(byName.get(n), rounds[r]))
  const isOver = (r) => solvedAt(r) >= 0 || tries[r].length >= TRIES
  const points = (r) => (solvedAt(r) >= 0 ? TRIES - solvedAt(r) : 0)
  const score = rounds.reduce((s, _, r) => s + points(r), 0)
  const finished = shown >= rounds.length

  function guess(name) {
    if (finished || isOver(shown)) return
    setTries((t) => t.map((x, i) => (i === shown ? [...x, name] : x)))
  }

  function giveUp() {
    setTries((t) => t.map((x, i) => (i === shown ? [...x, ...Array(TRIES - x.length).fill('Skipped')] : x)))
  }

  const squares = rounds.map((_, r) => ['🟥', '🟧', '🟨', '🟩'][points(r)]).join('')
  const left = finished ? 0 : TRIES - tries[shown].length

  return (
    <div className="mx-auto max-w-xl">
      <GameIntroModal title="Triple Challenge">
        <p>Name one player who meets all three requirements. Three rounds, three tries each: 3 points on the first try, then 2, then 1. Can you score 9?</p>
      </GameIntroModal>

      <div className="mb-4 text-center">
        <p className="text-xs font-semibold uppercase tracking-wide text-orange-glow">Today · #{number}</p>
        <h2 className="font-display text-3xl font-bold text-white">Triple Challenge</h2>
        <div className="mt-2 flex justify-center gap-2">
          {rounds.map((_, r) => (
            <span key={r} className={`h-2 w-10 rounded-full ${isOver(r) ? (solvedAt(r) >= 0 ? 'bg-emerald-400' : 'bg-red-500') : r === shown ? 'bg-orange-glow' : 'bg-white/15'}`} />
          ))}
        </div>
      </div>

      {finished ? (
        <div className="text-center">
          {score >= 7 && <Confetti />}
          <p className="font-display text-7xl font-extrabold text-orange-glow">
            {score}
            <span className="text-3xl text-white/40">/9</span>
          </p>
          <p className="mt-1 text-white/70">{score === 9 ? 'Perfect. Unbelievable ball knowledge.' : score >= 6 ? 'Serious ball knowledge.' : score >= 3 ? 'Not bad at all.' : 'Tough one today.'}</p>
          <div className="mt-5 space-y-3">
            {rounds.map((req, r) => (
              <div key={r} className="glass-card rounded-2xl p-3">
                <Requirements req={req} small />
                <Solutions req={req} />
              </div>
            ))}
          </div>
          <div className="mt-5 flex justify-center">
            <ShareResult gameName={`Triple Challenge #${number}`} lines={[`${squares} ${score}/9`]} url={`${window.location.origin}/game/triple-challenge`} />
          </div>
          <p className="mt-3 text-sm text-white/40">Three new rounds tomorrow.</p>
        </div>
      ) : (
        <motion.div key={shown} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }}>
          <Requirements req={rounds[shown]} />

          <ul className="mt-4 space-y-2">
            {tries[shown].map((n, i) => {
              const p = byName.get(n)
              const ok = p && fits(p, rounds[shown])
              return (
                <li key={`${n}-${i}`} className={`rounded-xl border px-3 py-2 ${ok ? 'border-emerald-500/60 bg-emerald-500/15' : 'border-red-500/40 bg-red-500/10'}`}>
                  <p className="text-sm font-semibold text-white">{n}</p>
                  {p && (
                    <div className="mt-1 flex flex-wrap gap-x-3 text-xs">
                      {kindsOf(rounds[shown]).map((k) => {
                        const yes = meets(p, k, rounds[shown][k])
                        return (
                          <span key={k} className={`inline-flex items-center gap-1 ${yes ? 'text-emerald-400' : 'text-red-400'}`}>
                            {yes ? <Check weight="bold" /> : <X weight="bold" />}
                            {LABEL[k]}
                          </span>
                        )
                      })}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>

          {!isOver(shown) ? (
            <div className="mt-4">
              <p className="mb-2 text-center text-xs text-white/50">
                Round {shown + 1} of 3 · {left} {left === 1 ? 'try' : 'tries'} left · worth {left} {left === 1 ? 'point' : 'points'}
              </p>
              <NameInput key={shown} names={NAMES} onPick={guess} />
              <button onClick={giveUp} className="mt-2 w-full text-center text-sm text-white/50 hover:text-white">
                I don't know, show the answers
              </button>
            </div>
          ) : (
            <div className="mt-4 text-center">
              <p className="font-display text-2xl font-bold text-white">{points(shown) ? `+${points(shown)} ${points(shown) === 1 ? 'point' : 'points'}` : 'No points this round'}</p>
              <Solutions req={rounds[shown]} />
              <button onClick={() => setShown(shown + 1)} className="mt-4 rounded-xl bg-orange-glow px-6 py-2.5 text-sm font-bold text-ink-950 transition hover:brightness-110">
                {shown === rounds.length - 1 ? 'See your score' : 'Next round →'}
              </button>
            </div>
          )}
        </motion.div>
      )}
    </div>
  )
}

function Solutions({ req }) {
  const all = PLAYERS.filter((p) => fits(p, req))
  return (
    <p className="mt-2 text-center text-sm text-white/70">
      {all.slice(0, 5).map((p) => p.name).join(' · ')}
      {all.length > 5 && <span className="text-white/40"> +{all.length - 5} more</span>}
    </p>
  )
}
