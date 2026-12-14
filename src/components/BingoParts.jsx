import { useState } from 'react'
import { Heart, X } from '@phosphor-icons/react'
import { Crest, Flag } from './Visuals'
import { CategoryIcon, Silhouette } from './BingoIcons'
import { BINGO_PLAYERS, TYPE_NAME, bingoPlayer, solutionsOf } from '../lib/bingo'
import { isOver, scores } from '../lib/bingoGame'
import { PLAYER_COLORS } from '../lib/playerColors'
import { normalizeSearch } from '../lib/textNormalize'

const Head = ({ cat }) => (
  <span className="flex min-h-[4.75rem] min-w-0 flex-col items-center justify-center gap-1 rounded-xl bg-white/[0.07] px-1 py-1.5 text-center">
    <CategoryIcon cat={cat} />
    <span className="w-full hyphens-auto break-words text-[10px] font-semibold leading-tight text-white sm:text-xs" lang="en">{cat.label}</span>
    {cat.type === 'coach' && <span className="text-[9px] uppercase leading-none tracking-wider text-white/40">{TYPE_NAME[cat.type]}</span>}
  </span>
)

/** The 3x3 grid. `onCell(i)` is set while a field may be tapped; taken fields show the footballer in the color of the player who took him. */
export function BingoBoard({ grid, state, names, onCell, lastCell = -1 }) {
  const over = isOver(state)
  return (
    <div className="grid grid-cols-[minmax(0,1.25fr)_repeat(3,minmax(0,1.3fr))] gap-1.5">
      <span />
      {grid.cols.map((c) => <Head key={`${c.type}:${c.key}`} cat={c} />)}
      {grid.rows.map((r, ri) => (
        <div key={`${r.type}:${r.key}`} className="contents">
          <Head cat={r} />
          {[0, 1, 2].map((ci) => {
            const i = ri * 3 + ci
            const c = state.cells[i]
            const p = c ? bingoPlayer(c.id) : null
            return (
              <button
                key={i}
                disabled={!!c || !onCell}
                onClick={() => onCell(i)}
                title={c ? `${names[c.seat]}: ${p?.name}` : undefined}
                className={`flex aspect-square flex-col items-center justify-center rounded-xl border p-1 text-center text-xs font-semibold leading-tight transition ${
                  c ? 'border-transparent text-ink-950' : onCell ? 'border-dashed border-white/25 bg-white/[0.04] text-white/40 hover:bg-white/10' : 'border-dashed border-white/10 bg-white/[0.02] text-white/25'
                } ${i === lastCell ? 'ring-2 ring-white/70' : ''}`}
                style={c ? { background: PLAYER_COLORS[c.seat] } : undefined}
              >
                {c ? (
                  <>
                    <Silhouette className="h-7 w-7 opacity-70 sm:h-10 sm:w-10" />
                    <span className="my-0.5 flex items-center gap-1">
                      <Flag nation={p?.nationality} className="h-3 w-[18px]" />
                      <Crest club={p?.club} retired={p?.status === 'retired'} className="h-4 w-4" fallback />
                    </span>
                    <span className="line-clamp-2 w-full break-words text-[11px] leading-tight">{p?.name}</span>
                  </>
                ) : over ? (
                  `${solutionsOf(r, grid.cols[ci]).length} fit`
                ) : (
                  <span className="relative flex items-center justify-center">
                    <Silhouette className="h-10 w-10 text-white/10" />
                    {onCell && <span className="absolute text-xl text-white/60">+</span>}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}

/** Whose turn it is and how many lives everybody has left. */
export function TurnBar({ state, names }) {
  const over = isOver(state)
  return (
    <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
      {state.lives.map((l, s) => {
        const on = !over && state.seat === s
        return (
          <span key={s} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold transition ${on ? 'border-white/60 text-ink-950' : 'border-white/10 bg-white/[0.04] text-white/70'} ${l <= 0 ? 'opacity-40' : ''}`} style={on ? { background: PLAYER_COLORS[s] } : undefined}>
            {!on && <span className="h-2 w-2 rounded-full" style={{ background: PLAYER_COLORS[s] }} />}
            <span className="max-w-[7rem] truncate">{names[s]}</span>
            <span className="inline-flex items-center gap-0.5"><Heart weight="fill" size={13} />{l}</span>
          </span>
        )
      })}
    </div>
  )
}

/** The pop-up to name a footballer for the chosen field. */
export function GuessSheet({ grid, cell, used, onGuess, onClose }) {
  const [query, setQuery] = useState('')
  const row = grid.rows[Math.floor(cell / 3)], col = grid.cols[cell % 3]
  const q = normalizeSearch(query)
  const usedSet = new Set(used)
  const matches = q.length < 2 ? [] : BINGO_PLAYERS
    .filter((p) => !usedSet.has(p.id) && normalizeSearch(p.name).includes(q))
    .sort((a, b) => Number(normalizeSearch(b.name).startsWith(q)) - Number(normalizeSearch(a.name).startsWith(q)) || a.name.localeCompare(b.name))
    .slice(0, 7)
  return (
    // phones: the sheet sits at the top, so the keyboard never covers the field or the results
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-3 pt-16 backdrop-blur-sm sm:items-center sm:pt-3" onClick={onClose}>
      <div className="glass-card relative w-full max-w-sm rounded-2xl p-4" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} aria-label="Close" className="absolute right-3 top-3 text-white/50 transition-colors hover:text-white"><X size={20} weight="bold" /></button>
        <p className="pr-6 text-xs font-semibold uppercase tracking-wider text-white/45">Who fits both?</p>
        <div className="mb-3 flex items-center gap-3">
          <CategoryIcon cat={row} />
          <span className="text-white/40">+</span>
          <CategoryIcon cat={col} />
        </div>
        <p className="mb-3 font-display text-lg font-bold text-white">{row.label} <span className="text-white/40">+</span> {col.label}</p>
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search a footballer ..."
          autoComplete="off"
          enterKeyHint="done"
          className="mb-2 w-full rounded-xl border border-white/15 bg-white/[0.05] px-4 py-3 text-white placeholder:text-white/30 focus:border-orange-glow focus:outline-none"
        />
        <ul className="max-h-[min(13rem,30vh)] space-y-1.5 overflow-y-auto overscroll-contain sm:max-h-none">
          {matches.map((p) => (
            <li key={p.id}>
              <button onClick={() => onGuess(p)} className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2.5 text-left transition hover:bg-white/10">
                <span className="flex shrink-0 flex-col items-center gap-1">
                  <Flag nation={p.nationality} className="h-3.5 w-[21px]" />
                  <Crest club={p.club} retired={p.status === 'retired'} className="h-5 w-5" fallback />
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-white">{p.name}</span>
                  <span className="block truncate text-xs text-white/45">{p.club}{p.status === 'retired' && !/\(retired\)$/i.test(p.club ?? '') ? ' (retired)' : ''} · {p.nationality}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {q.length >= 2 && matches.length === 0 && <p className="px-1 text-sm text-white/40">Nobody found - or already used.</p>}
      </div>
    </div>
  )
}

/** The verdict under the board once the game is over. */
export function Verdict({ state, names }) {
  const { rows, winners } = scores(state)
  if (state.count === 1) {
    const f = rows[0].fields
    return <p className="mb-3 font-display text-2xl font-bold text-white">{f === 9 ? 'Perfect grid!' : `${f} of 9`}</p>
  }
  return (
    <div className="mb-3 text-center">
      <p className="font-display text-2xl font-bold text-white">{winners.length > 1 ? 'A tie!' : `${names[winners[0]]} wins!`}</p>
      <p className="mt-1 text-sm text-white/55">{rows.map((r) => `${names[r.seat]} ${r.fields}`).join(' · ')}</p>
    </div>
  )
}
