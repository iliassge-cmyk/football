import { useEffect, useMemo, useState } from 'react'
import { LayoutGroup, motion } from 'framer-motion'
import { ArrowDown, ArrowUp } from '@phosphor-icons/react'
import { CountUp } from './Celebration'
import { step } from '../lib/celebrate'

/**
 * The table around the player after a ranked game (2026-12-23): first the order before the game, then the player's row
 * slides up (or down) past the others to the new place, the rank counting along. `table` = this month's ranking with
 * the result counted, `before` = the player's rating before the game.
 */
export default function RankClimb({ table, userId, before, live = true }) {
  const { rowsBefore, rowsAfter, rankBefore, rankAfter } = useMemo(() => build(table, userId, before), [table, userId, before])
  const [moved, setMoved] = useState(!live)

  useEffect(() => {
    if (!live || rankBefore === rankAfter) return undefined
    const t = setTimeout(() => {
      setMoved(true)
      step(rankAfter < rankBefore ? 3 : 0)
    }, 1100)
    return () => clearTimeout(t)
  }, [live, rankBefore, rankAfter])

  if (!rowsAfter) return null
  const rows = moved ? rowsAfter : rowsBefore
  const diff = rankBefore - rankAfter
  const up = diff > 0

  return (
    <div className="mt-3 border-t border-white/10 pt-3 text-left">
      <div className="mb-2 flex items-center justify-between px-1 text-[11px] font-semibold uppercase tracking-wide text-white/50">
        <span>This month · {table.length} players</span>
        {diff !== 0 && (
          <motion.span
            initial={live ? { opacity: 0, scale: 0.5 } : false}
            animate={moved ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.5 }}
            transition={{ type: 'spring', stiffness: 500, damping: 16 }}
            className={`flex items-center gap-0.5 rounded-full px-2 py-0.5 normal-case tracking-normal ${up ? 'bg-emerald-400 text-ink-950' : 'bg-red-500/80 text-white'}`}
          >
            {up ? <ArrowUp weight="bold" size={11} /> : <ArrowDown weight="bold" size={11} />}
            {Math.abs(diff)} {Math.abs(diff) === 1 ? 'place' : 'places'}
          </motion.span>
        )}
      </div>
      <LayoutGroup>
        <ol className="space-y-1">
          {rows.map((r) => {
            const me = r.userId === userId
            return (
              <motion.li
                key={r.userId}
                layout="position"
                transition={{ type: 'spring', stiffness: 120, damping: 18, mass: 1.1 }}
                className={`relative flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm ${me ? 'z-10 bg-amber-glow text-ink-950 shadow-lg shadow-amber-glow/30' : 'bg-white/[0.05] text-white/80'}`}
              >
                <span className={`w-9 shrink-0 tabular-nums ${me ? 'font-extrabold' : 'text-white/50'}`}>
                  #{me && live && moved && rankBefore !== rankAfter ? <CountUp from={rankBefore} to={rankAfter} duration={1.2} sound={false} /> : r.rank}
                </span>
                <span className={`min-w-0 flex-1 truncate ${me ? 'font-bold' : ''}`}>{me ? 'You' : r.username ?? 'Unknown'}</span>
                <span className={`tabular-nums ${me ? 'font-bold' : 'text-white/60'}`}>{r.rating}</span>
              </motion.li>
            )
          })}
        </ol>
      </LayoutGroup>
    </div>
  )
}

/** Ranks before and after, and the 5 rows to show: 2 others above and 2 below the new place (the old place if it was outside). */
function build(table, userId, before) {
  const me = table?.find((r) => r.userId === userId)
  if (!me) return {}
  const others = table.filter((r) => r.userId !== userId)
  const rankAfter = me.rank
  const rankBefore = 1 + others.filter((r) => r.rating > before || (r.rating === before && r.games >= me.games)).length

  // the others around the new place, with their ranks after the game
  const idx = rankAfter - 1 // index of the player in `table`
  const from = Math.max(0, Math.min(idx - 2, table.length - 5))
  const window = table.slice(from, from + 5).filter((r) => r.userId !== userId)
  const shown = window.slice(0, 4)
  const rowsAfter = [...shown, me].sort((a, b) => a.rank - b.rank)

  // before: same others, the player at the old rating; their ranks shift by one where the player was above them
  const meBefore = { ...me, rating: before, rank: rankBefore }
  const shiftedOthers = shown.map((r) => {
    const wasBelowMe = r.rank > rankAfter // after the game the player is above them
    let rank = r.rank
    if (rankBefore > rankAfter && wasBelowMe && r.rank <= rankBefore) rank = r.rank - 1 // the player passed them
    if (rankBefore < rankAfter && !wasBelowMe && r.rank >= rankBefore) rank = r.rank + 1 // they passed the player
    return { ...r, rank }
  })
  const rowsBefore = [...shiftedOthers, meBefore].sort((a, b) => a.rank - b.rank || (a.userId === userId ? -1 : 1))
  return { rowsBefore, rowsAfter, rankBefore, rankAfter }
}
