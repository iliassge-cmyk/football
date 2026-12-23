import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { CaretDown, Crown, Crosshair, UsersThree } from '@phosphor-icons/react'

const MEDAL = [
  { ring: 'border-amber-glow', bg: 'from-amber-glow/30', text: 'text-amber-glow', h: 'h-24' },
  { ring: 'border-slate-300/70', bg: 'from-slate-300/20', text: 'text-slate-200', h: 'h-16' },
  { ring: 'border-orange-700/80', bg: 'from-orange-700/25', text: 'text-orange-400', h: 'h-12' },
]
const TOP = 10 // rows always shown
const AROUND = 2 // rows above and below the player

/**
 * The ELO table (2026-12-23): how many play, the top 3 on a podium, the top 10, then the rows around the player (the middle
 * folded away), and a bar at the bottom with the player's place that jumps to their row.
 */
export default function EloRanking({ rows, userId, scope, friendsOnly }) {
  const [open, setOpen] = useState(false)
  const [flash, setFlash] = useState(0)
  const meRef = useRef(null)
  const [meVisible, setMeVisible] = useState(false)
  useEffect(() => setOpen(false), [scope, friendsOnly])

  const me = userId ? rows.find((r) => r.userId === userId) : null

  useEffect(() => {
    const el = meRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return undefined
    const io = new IntersectionObserver(([e]) => setMeVisible(e.isIntersecting), { threshold: 0.6 })
    io.observe(el)
    return () => io.disconnect()
  }, [me, open, rows])

  if (!rows.length) return <p className="py-6 text-center text-sm text-white/60">Nobody has played yet this month. Be the first.</p>

  const total = rows.length
  const pct = me ? Math.max(1, Math.ceil((me.rank / total) * 100)) : null

  // which rows show: top 10, the player's neighbourhood, everything when open
  const show = new Set()
  rows.forEach((r, i) => {
    if (open || i < TOP || (me && Math.abs(r.rank - me.rank) <= AROUND) || i === total - 1) show.add(i)
  })
  const items = []
  rows.forEach((r, i) => {
    if (i < 3 && !friendsOnly) return // on the podium
    if (show.has(i)) items.push({ row: r })
    else if (!items.length || !items[items.length - 1].gap) items.push({ gap: true, n: 1 })
    else items[items.length - 1].n++
  })

  function jump() {
    if (!me) return
    if (!meRef.current) setOpen(true)
    requestAnimationFrame(() => {
      meRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      setFlash((f) => f + 1)
    })
  }

  return (
    <>
      <div className="mb-4 grid grid-cols-3 gap-2 text-center">
        <Stat value={total.toLocaleString('en-GB')} label={friendsOnly ? 'friends ranked' : 'players ranked'} icon={<UsersThree weight="fill" />} />
        <Stat value={me ? `#${me.rank}` : '–'} label={me ? 'your place' : 'play to enter'} accent />
        <Stat value={me ? `Top ${pct}%` : '–'} label={me ? `of ${total}` : 'your share'} />
      </div>

      {!friendsOnly && <Podium rows={rows.slice(0, 3)} userId={userId} />}

      <ol className="glass-card overflow-hidden rounded-2xl text-sm">
        <li className="flex items-center gap-3 border-b border-white/10 px-4 py-2 text-xs text-white/40" aria-hidden>
          <span className="w-10">#</span>
          <span className="flex-1">Player</span>
          <span className="hidden w-16 sm:block" />
          <span className="w-12 text-right">Played</span>
          <span className="w-12 text-right">ELO</span>
        </li>
        {items.map((it, k) =>
          it.gap ? (
            <li key={`gap${k}`}>
              <button
                onClick={() => setOpen(true)}
                className="flex w-full items-center justify-center gap-1.5 border-b border-white/5 py-2 text-xs font-semibold text-white/50 hover:bg-white/5 hover:text-white"
              >
                <CaretDown weight="bold" size={12} /> {it.n} more {it.n === 1 ? 'player' : 'players'}
              </button>
            </li>
          ) : (
            <Row key={it.row.userId === userId ? `me${flash}` : it.row.userId} row={it.row} me={it.row.userId === userId} total={total} innerRef={it.row.userId === userId ? meRef : null} flash={flash} />
          ),
        )}
      </ol>

      {me && !meVisible && (
        <motion.button
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          onClick={jump}
          className="sticky bottom-4 z-20 mx-auto mt-3 flex w-full max-w-sm items-center gap-3 rounded-2xl border border-amber-glow/60 bg-ink-900/95 px-4 py-3 text-left shadow-2xl shadow-black/50 backdrop-blur"
        >
          <span className="font-display text-2xl font-extrabold tabular-nums text-amber-glow">#{me.rank}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold text-white">{me.username} · {me.rating} ELO</span>
            <span className="block text-xs text-white/50">of {total} · top {pct}%</span>
          </span>
          <span className="flex items-center gap-1 rounded-xl bg-amber-glow px-3 py-1.5 text-xs font-bold text-ink-950">
            <Crosshair weight="bold" size={14} /> Find me
          </span>
        </motion.button>
      )}
    </>
  )
}

function Stat({ value, label, icon, accent }) {
  return (
    <div className={`rounded-2xl border px-2 py-3 ${accent ? 'border-amber-glow/50 bg-amber-glow/10' : 'border-white/10 bg-white/[0.04]'}`}>
      <p className={`flex items-center justify-center gap-1.5 font-display text-2xl font-extrabold tabular-nums leading-none ${accent ? 'text-amber-glow' : 'text-white'}`}>
        {icon && <span className="text-lg text-orange-glow">{icon}</span>}
        {value}
      </p>
      <p className="mt-1 text-[11px] text-white/50">{label}</p>
    </div>
  )
}

function Podium({ rows, userId }) {
  const order = [1, 0, 2].filter((i) => rows[i]) // silver, gold, bronze
  return (
    <div className="mb-4 grid grid-cols-3 items-end gap-2">
      {order.map((i) => {
        const r = rows[i]
        const m = MEDAL[i]
        const me = r.userId === userId
        return (
          <motion.div key={r.userId} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 * (2 - i) }} className="flex flex-col items-center">
            {i === 0 && <Crown weight="fill" size={22} className="mb-1 text-amber-glow" />}
            <span className={`max-w-full truncate px-1 text-sm font-bold ${me ? 'text-amber-glow' : 'text-white'}`}>{me ? 'You' : r.username ?? 'Unknown'}</span>
            <span className="text-xs tabular-nums text-white/60">{r.rating} ELO</span>
            <div className={`mt-1.5 flex w-full items-start justify-center rounded-t-xl border-t-2 bg-gradient-to-b to-transparent pt-1.5 ${m.ring} ${m.bg} ${m.h}`}>
              <span className={`font-display text-2xl font-extrabold ${m.text}`}>{i + 1}</span>
            </div>
          </motion.div>
        )
      })}
    </div>
  )
}

function Row({ row, me, total, innerRef, flash }) {
  const share = 1 - (row.rank - 1) / Math.max(1, total - 1) // 1 = first, 0 = last
  return (
    <motion.li
      ref={innerRef}
      initial={me && flash ? { backgroundColor: 'rgba(245,185,66,0.45)' } : false}
      animate={me ? { backgroundColor: 'rgba(245,185,66,0.12)' } : undefined}
      transition={{ duration: 1.4 }}
      className={`relative flex items-center gap-3 border-b border-white/5 px-4 py-2.5 last:border-0 ${me ? 'outline outline-1 -outline-offset-1 outline-amber-glow/60' : ''}`}
    >
      <span className={`w-10 shrink-0 tabular-nums ${me ? 'font-bold text-amber-glow' : 'text-white/50'}`}>{row.rank}</span>
      <span className={`min-w-0 flex-1 truncate font-medium ${me ? 'text-amber-glow' : 'text-white'}`}>
        {row.username ?? 'Unknown'}
        {me && <span className="ml-1.5 rounded bg-amber-glow px-1.5 py-px text-[10px] font-bold text-ink-950">YOU</span>}
      </span>
      {/* a thin bar: how far up the table this row is */}
      <span className="hidden h-1 w-16 overflow-hidden rounded-full bg-white/10 sm:block" aria-hidden>
        <span className="block h-full rounded-full bg-orange-glow/70" style={{ width: `${Math.max(4, share * 100)}%` }} />
      </span>
      <span className="w-12 text-right text-xs tabular-nums text-white/50">{row.games}</span>
      <span className="w-12 text-right font-bold tabular-nums text-amber-glow">{row.rating}</span>
    </motion.li>
  )
}
