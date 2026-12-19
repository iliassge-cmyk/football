// The pictures on the big "Today" cards of the home page. The game data is loaded after the page is shown, so the home page stays fast.
import { useEffect, useState } from 'react'
import { Bomb, Check, User } from '@phosphor-icons/react'
import { guessPlayersFor, todayKey } from '../lib/dailySeries'
import { getTodayChallenge } from '../lib/dailyChallenge'
import { getTodayMinefield } from '../lib/minefieldChallenge'
import { motion } from 'framer-motion'
import { Flag } from './Visuals'
import { Rise, useReveal } from './ScrollArt'

/** Today's market value curve in front of a mystery player. */
export function GuessArt() {
  const [path, setPath] = useState(null)
  useEffect(() => {
    import('../data/guess_player.json').then(({ default: data }) => {
      const name = guessPlayersFor(data)[0]
      const curve = data.players.find((p) => p.name === name).curve
      const t0 = curve[0][0], t1 = curve.at(-1)[0], max = Math.max(...curve.map((c) => c[1]))
      setPath(curve.map(([d, v], i) => `${i ? 'L' : 'M'}${(((d - t0) / (t1 - t0)) * 320).toFixed(1)},${(128 - Math.sqrt(v / max) * 100).toFixed(1)}`).join(' '))
    })
  }, [])
  const draw = useReveal(0.05, 0.8)
  const area = useReveal(0.5, 1, [0, 0.18])
  return (
    <div className="relative h-full w-full bg-gradient-to-br from-amber-900/60 via-ink-900 to-black">
      <Rise y={50} from={0} to={0.7} className="absolute -bottom-5 left-1/2 -translate-x-1/2">
        <User weight="fill" className="h-36 w-36 text-white/10" />
      </Rise>
      <svg viewBox="0 0 320 144" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
        {path && (
          <>
            <motion.path d={`${path} L320,144 L0,144 Z`} fill="#f59e0b" style={{ opacity: area }} />
            <motion.path d={path} fill="none" stroke="#f59e0b" strokeWidth="3.5" strokeLinejoin="round" style={{ pathLength: draw }} />
          </>
        )}
      </svg>
      <Rise from={0.45} to={1} s={0.3} r={-25} className="relative flex h-full items-center justify-center font-display text-7xl font-extrabold text-white drop-shadow-lg">
        ?
      </Rise>
    </div>
  )
}

/** Today's first round as three cards. */
export function TripleArt() {
  const [art, setArt] = useState(null)
  useEffect(() => {
    Promise.all([import('../data/triple.json'), import('./Requirements')]).then(([{ default: data }, { default: Requirements }]) => {
      const rounds = data.days[todayKey()] ?? Object.values(data.days)[0]
      setArt(<Requirements req={rounds[0]} small />)
    })
  }, [])
  return (
    <div className="flex h-full w-full items-center bg-gradient-to-br from-violet-900/50 via-ink-900 to-emerald-900/40 px-4 pt-7">
      {art && (
        <Rise y={40} s={0.85} to={0.85} className="w-full">
          {art}
        </Rise>
      )}
    </div>
  )
}

function useTitle(load) {
  const [title, setTitle] = useState(null)
  useEffect(() => {
    let alive = true
    load().then((c) => alive && setTitle(c?.title ?? null)).catch(() => {})
    return () => {
      alive = false
    }
  }, [load])
  return title
}

/** A podium and today's question. */
export function TopTenArt() {
  const title = useTitle(getTodayChallenge)
  const nations = ['Brazil', 'Germany', 'Argentina']
  return (
    <div className="flex h-full w-full flex-col items-center justify-end gap-1 bg-gradient-to-br from-yellow-800/40 via-ink-900 to-black px-4">
      <Rise as="p" y={-18} from={0.1} to={0.6} className="line-clamp-2 text-center font-display text-base font-bold leading-tight text-white">
        {title ?? 'Can you name all 10?'}
      </Rise>
      <div className="flex items-end gap-1.5">
        {[
          [2, 'h-6', 'bg-slate-300'],
          [1, 'h-8', 'bg-amber-glow'],
          [3, 'h-4', 'bg-orange-700'],
        ].map(([rank, height, color], i) => (
          <Rise key={rank} y={44} from={0.25 + [0.15, 0.3, 0][i]} to={0.65 + [0.15, 0.3, 0][i]} className="flex flex-col items-center gap-1">
            <Flag nation={nations[i]} className="h-4 w-6" />
            <div className={`flex w-14 items-start justify-center rounded-t-md font-display text-sm font-extrabold leading-none text-ink-950 ${height} ${color}`}>{rank}</div>
          </Rise>
        ))}
      </div>
    </div>
  )
}

/** A little minefield and today's category. */
export function MinefieldArt() {
  const title = useTitle(getTodayMinefield)
  return (
    <div className="flex h-full w-full flex-col items-center justify-end gap-2 bg-gradient-to-br from-red-900/50 via-ink-900 to-black px-4 pb-2">
      <div className="grid grid-cols-6 gap-1">
        {'sbssbssssbss'.split('').map((t, i) => (
          <Rise
            key={i}
            as="span"
            from={0.05 + i * 0.045}
            to={0.35 + i * 0.045}
            s={t === 'b' ? 1.8 : 0.2}
            r={t === 'b' ? 30 : -90}
            className={`flex h-6 w-6 items-center justify-center rounded-md ${t === 'b' ? 'bg-red-500/80 text-white' : 'bg-emerald-500/25 text-emerald-300'}`}
          >
            {t === 'b' ? <Bomb weight="fill" size={14} /> : <Check weight="bold" size={14} />}
          </Rise>
        ))}
      </div>
      <Rise as="p" y={16} from={0.4} to={0.9} className="line-clamp-2 text-center font-display text-base font-bold leading-tight text-white">
        {title ?? 'Avoid the mines'}
      </Rise>
    </div>
  )
}
