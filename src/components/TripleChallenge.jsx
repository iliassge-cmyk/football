import { useAuth, useAutoAccount } from '../lib/AuthContext'
import { loadOwnedRound, ownedKey, roundOwner } from '../lib/roundStore'
import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Check, X } from '@phosphor-icons/react'
import data from '../data/triple.json'
import { save, todayKey } from '../lib/dailySeries'
import { LABEL, fits, kindsOf, meets } from '../lib/triple'
import { eloTriple } from '../lib/elo'
import { useDailyResult } from '../lib/useDailyResult'
import Requirements from './Requirements'
import NameInput from './NameInput'
import ShareResult from './ShareResult'
import EloResult from './EloResult'
import Celebration, { CountUp, ScrollToTop } from './Celebration'
import { buzz, thud } from '../lib/celebrate'

const DATES = Object.keys(data.days)
// the first-name letter is also derived from the name itself, so a gap in the data can never cost a point again (2026-12-15: Ballack scored 2 of 3)
const firstLetter = (name) => (/\s/.test(name.trim()) ? name.trim().normalize('NFD').replace(/[̀-ͯ]/g, '')[0].toUpperCase() : '')
const PLAYERS = data.players.map(([name, nat, pos, first, last, clubs]) => ({ name, nat, pos, first: first || firstLetter(name), last, clubs: clubs.map((i) => data.clubs[i]) }))
const byName = new Map(PLAYERS.map((p) => [p.name, p]))
const NAMES = PLAYERS.map((p) => p.name)
const SKIPPED = ''

/** One point for every requirement the named player meets. */
function pointsFor(name, req) {
  const p = byName.get(name)
  return p ? kindsOf(req).filter((k) => meets(p, k, req[k])).length : 0
}

export default function TripleChallenge() {
  useAutoAccount() // ranked every day: an account in the background, so the result counts
  const { user, loading, isAnonymous } = useAuth()
  if (loading) return null // which account's round to show is only known once the session is read
  const owner = roundOwner(user)
  // key: a new account (log-out, other log-in) starts from its own saved round, nothing of the previous one stays
  return <TripleRound key={owner} owner={owner} isAnonymous={isAnonymous} />
}

function TripleRound({ owner, isAnonymous }) {
  const today = todayKey()
  const date = data.days[today] ? today : today < DATES[0] ? DATES[0] : DATES.at(-1)
  const number = DATES.indexOf(date) + 1
  const rounds = data.days[date]
  const baseKey = `topbin:triple:v2:${date}`
  const storeKey = ownedKey(baseKey, owner)
  const [initial] = useState(() => loadOwnedRound(baseKey, owner, isAnonymous))
  const [answers, setAnswers] = useState(() => initial?.answers ?? [])
  const [shown, setShown] = useState(() => initial?.shown ?? 0)
  const [startedHere] = useState(() => (initial?.shown ?? 0) < 3) // finished during this visit: celebrate
  const roundRef = useRef(null)

  useEffect(() => {
    save(storeKey, { answers, shown })
  }, [storeKey, answers, shown])

  const answered = (r) => answers[r] != null
  const points = (r) => (answered(r) ? pointsFor(answers[r], rounds[r]) : 0)
  const score = rounds.reduce((s, _, r) => s + points(r), 0)
  const allAnswered = answers.length >= rounds.length
  const finished = shown >= rounds.length

  const { earlier } = useDailyResult('triple_challenge', date, allAnswered, score)
  const playedElsewhere = earlier !== null && answers.length === 0

  // one try per round: the first name counts
  function answer(name) {
    setAnswers((a) => (a.length > shown ? a : [...a, name]))
  }

  const squares = rounds.map((_, r) => ['🟥', '🟧', '🟨', '🟩'][points(r)]).join('')

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-4 text-center">
        <p className="text-xs font-semibold uppercase tracking-wide text-orange-glow">Today · #{number} · ranked</p>
        <h2 className="font-display text-3xl font-bold text-white">Triple Challenge</h2>
        <div className="mt-2 flex justify-center gap-2">
          {rounds.map((_, r) => (
            <span key={r} className={`h-2 w-10 rounded-full ${answered(r) ? ['bg-red-500', 'bg-orange-500', 'bg-yellow-400', 'bg-emerald-400'][points(r)] : r === shown ? 'bg-orange-glow' : 'bg-white/15'}`} />
          ))}
        </div>
      </div>

      {playedElsewhere ? (
        <div className="text-center">
          <Score score={earlier} />
          <p className="mt-1 text-white/70">You already played today's challenge.</p>
          <EloResult delta={eloTriple(earlier)} live={false} />
          <p className="mt-3 text-sm text-white/40">Three new rounds tomorrow.</p>
        </div>
      ) : finished ? (
        <div className="text-center">
          {startedHere && <ScrollToTop />}
          {startedHere ? <Slam points={rounds.map((_, r) => points(r))} score={score} /> : <Score score={score} />}
          <p className="mt-1 text-white/70">{score === 9 ? 'Perfect. Unbelievable ball knowledge.' : score >= 6 ? 'Serious ball knowledge.' : score >= 3 ? 'Not bad at all.' : 'Tough one today.'}</p>
          <EloResult delta={eloTriple(score)} live={startedHere} />
          <div className="mt-5 space-y-3">
            {rounds.map((req, r) => (
              <div key={r} className="glass-card rounded-2xl p-3">
                <Requirements req={req} small />
                <p className="mt-2 text-sm font-semibold text-white">
                  {answers[r] || 'No answer'} · {points(r)}/3
                </p>
                <Solutions req={req} />
              </div>
            ))}
          </div>
          <div className="mt-5 flex justify-center">
            <ShareResult gameName={`Triple Challenge #${number}`} lines={[`${squares} ${score}/9`]} card={{ title: 'Three rounds, one try each', score, max: 9, label: 'points' }} url={`${window.location.origin}/game/triple-challenge`} />
          </div>
          <p className="mt-3 text-sm text-white/40">Three new rounds tomorrow.</p>
        </div>
      ) : (
        <motion.div ref={roundRef} key={shown} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }}>
          <Requirements req={rounds[shown]} />

          {!answered(shown) ? (
            <div className="mt-4">
              <p className="mb-2 text-center text-xs text-white/50">Round {shown + 1} of 3 · one try · 1 point for every box your player fits</p>
              <NameInput key={shown} names={NAMES} onPick={answer} pinRef={roundRef} />
              <button onClick={() => answer(SKIPPED)} className="mt-2 w-full text-center text-sm text-white/50 hover:text-white">
                I don't know (0 points)
              </button>
            </div>
          ) : (
            <div className="mt-4 text-center">
              <motion.p initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="font-display text-4xl font-extrabold text-white">
                +{points(shown)} {points(shown) === 1 ? 'point' : 'points'}
              </motion.p>
              {answers[shown] !== SKIPPED && (
                <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
                  <p className="text-sm font-semibold text-white">{answers[shown]}</p>
                  <div className="mt-1 flex flex-wrap justify-center gap-x-3 text-xs">
                    {kindsOf(rounds[shown]).map((k) => {
                      const p = byName.get(answers[shown])
                      const yes = p && meets(p, k, rounds[shown][k])
                      return (
                        <span key={k} className={`inline-flex items-center gap-1 ${yes ? 'text-emerald-400' : 'text-red-400'}`}>
                          {yes ? <Check weight="bold" /> : <X weight="bold" />}
                          {LABEL[k]}
                        </span>
                      )
                    })}
                  </div>
                </div>
              )}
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

const ROUND_COLOR = ['bg-red-500', 'bg-orange-500', 'bg-yellow-400', 'bg-emerald-400']
const SLAM_AT = 0.95 // seconds until the three cards crash together

/** Finale: the three rounds fly in from three sides, crash together and become the score. */
function Slam({ points, score }) {
  const [hit, setHit] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => {
      thud()
      buzz(50)
      setHit(true)
    }, SLAM_AT * 1000)
    return () => clearTimeout(t)
  }, [])
  const from = [
    { x: -170, y: 0, r: -25 },
    { x: 0, y: -120, r: 10 },
    { x: 170, y: 0, r: 25 },
  ]
  const level = score === 9 ? 'perfect' : score >= 6 ? 'good' : score >= 3 ? 'small' : null
  return (
    <div className="relative flex h-24 items-center justify-center">
      {points.map((p, i) => (
        <motion.span
          key={i}
          className={`absolute grid size-14 place-items-center rounded-xl font-display text-xl font-extrabold text-ink-950 shadow-lg ${ROUND_COLOR[p]}`}
          initial={{ x: from[i].x, y: from[i].y, rotate: from[i].r, opacity: 0 }}
          animate={{ x: [from[i].x, 0, 0], y: [from[i].y, 0, 0], rotate: [from[i].r, 0, 0], opacity: [0, 1, 0], scale: [1, 1, 0.3] }}
          transition={{ duration: SLAM_AT + 0.15, times: [0, 0.82, 1], delay: 0, ease: 'easeIn' }}
        >
          {p}/3
        </motion.span>
      ))}
      {hit && (
        <>
          <motion.span
            className="absolute size-24 rounded-full border-4 border-amber-glow"
            initial={{ scale: 0.3, opacity: 1 }}
            animate={{ scale: 2.6, opacity: 0 }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
          />
          <motion.div initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 14 }}>
            <Score score={<CountUp to={score} duration={0.5} />} />
          </motion.div>
          <Celebration level={level} />
        </>
      )}
    </div>
  )
}

function Score({ score }) {
  return (
    <p className="font-display text-7xl font-extrabold text-orange-glow">
      {score}
      <span className="text-3xl text-white/40">/9</span>
    </p>
  )
}

function Solutions({ req }) {
  const all = PLAYERS.filter((p) => fits(p, req))
  return (
    <p className="mt-2 text-center text-sm text-white/70">
      <span className="text-white/40">All three: </span>
      {all.slice(0, 5).map((p) => p.name).join(' · ')}
      {all.length > 5 && <span className="text-white/40"> +{all.length - 5} more</span>}
    </p>
  )
}
