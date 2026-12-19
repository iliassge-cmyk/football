// Pictures for the cards of the party games and the endless games on the home page (drawn with the flags and crests we have, no photos).
import { ArrowDown, ArrowUp, Check, CurrencyEur, Gavel, Skull, Target, User } from '@phosphor-icons/react'
import { motion, useTransform } from 'framer-motion'
import { Crest, Flag } from './Visuals'
import { Rise, useReveal } from './ScrollArt'

const Frame = ({ from, children }) => <div className={`relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br ${from} via-ink-900 to-black`}>{children}</div>

/** Five players, one of them is not who he says he is. */
export function ImposterArt() {
  return (
    <Frame from="from-rose-900/70">
      <div className="flex items-end gap-2">
        {[0, 1, 2, 3, 4].map((i) =>
          i === 2 ? (
            <Rise key={i} y={70} from={0.35} to={0.8} className="flex flex-col items-center">
              <Rise from={0.7} to={1} s={0.2} r={-40}>
                <Skull weight="fill" size={26} className="mb-1 animate-pulse text-red-400" />
              </Rise>
              <div className="flex h-20 w-14 items-center justify-center rounded-t-full border-2 border-red-500 bg-red-500/25 font-display text-4xl font-extrabold text-red-300">?</div>
            </Rise>
          ) : (
            <Rise key={i} y={60} from={i * 0.07} to={0.4 + i * 0.07} className="flex h-16 w-12 items-end justify-center overflow-hidden rounded-t-full bg-white/10">
              <User weight="fill" size={46} className="-mb-1 text-white/45" />
            </Rise>
          ),
        )}
      </div>
    </Frame>
  )
}

/** The hammer and the bids on the table. */
export function BiddingArt() {
  return (
    <Frame from="from-emerald-900/70">
      <div className="flex items-center gap-5">
        <div className="flex flex-col gap-2">
          {[
            ['€7', '-rotate-6 bg-white/10 text-white/60'],
            ['€12', 'rotate-3 bg-emerald-500 text-ink-950'],
          ].map(([bid, style]) => (
            <Rise key={bid} as="span" x={-70} from={bid === '€7' ? 0.05 : 0.3} to={bid === '€7' ? 0.45 : 0.7} className={`rounded-xl px-4 py-1 font-display text-2xl font-extrabold ${style}`}>
              {bid}
            </Rise>
          ))}
        </div>
        <Rise from={0.2} to={0.85} r={-55} r1={0} fade={false} origin="80% 80%">
          <Gavel weight="fill" size={78} className="-rotate-12 text-amber-glow drop-shadow-[0_0_18px_rgba(245,185,66,0.5)]" />
        </Rise>
        <Rise from={0.75} to={1} s={0.2} className="flex flex-col items-center gap-1">
          <CurrencyEur weight="bold" size={30} className="text-amber-glow" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-white/60">Sold!</span>
        </Rise>
      </div>
    </Frame>
  )
}

/** A target number and the players that add up to it. */
export function NumberArt() {
  const count = useReveal(0.1, 0.8, [0, 500])
  const shown = useTransform(count, (v) => Math.round(v))
  return (
    <Frame from="from-violet-900/70">
      <Rise r={-120} s={0.5} to={0.9} fade={false} className="absolute">
        <Target weight="thin" size={170} className="text-violet-400/30" />
      </Rise>
      <div className="relative text-center">
        <motion.p className="font-display text-6xl font-extrabold leading-none text-white drop-shadow-lg">{shown}</motion.p>
        <div className="mt-2 flex items-center gap-1.5 text-xs font-bold">
          {['212', '+ 143', '+ 98', '+ ?'].map((n, i) => (
            <Rise key={n} as="span" y={14} from={0.3 + i * 0.12} to={0.55 + i * 0.12} className={`rounded-full px-2 py-0.5 ${n === '+ ?' ? 'bg-violet-400 text-ink-950' : 'bg-white/15 text-white/80'}`}>
              {n}
            </Rise>
          ))}
        </div>
      </div>
    </Frame>
  )
}

/** The 3x3 grid: nations on top, clubs on the side. */
export function BingoArt() {
  const cell = 'flex h-8 w-11 items-center justify-center rounded-md'
  return (
    <Frame from="from-teal-900/70">
      <div className="grid grid-cols-4 gap-1">
        <span className={cell} />
        {['Brazil', 'France', 'Germany'].map((n) => (
          <span key={n} className={cell}>
            <Flag nation={n} className="h-5 w-8" />
          </span>
        ))}
        {['Real Madrid', 'FC Barcelona', 'Bayern Munich'].map((club, row) => (
          <div key={club} className="contents">
            <span className={cell}>
              <Crest club={club} className="h-7 w-7" />
            </span>
            {[0, 1, 2].map((col) => {
              const done = (row === 0 && col === 0) || (row === 1 && col === 1) || (row === 2 && col === 2)
              return (
                done ? (
                  <Rise key={col} as="span" s={0} r={-45} from={0.25 + row * 0.2} to={0.55 + row * 0.2} className={`${cell} bg-teal-400 text-ink-950`}>
                    <Check weight="bold" size={18} />
                  </Rise>
                ) : (
                  <span key={col} className={`${cell} border border-white/20 bg-white/5`} />
                )
              )
            })}
          </div>
        ))}
      </div>
    </Frame>
  )
}

/** Two cards and the question which one is bigger. */
export function HigherLowerArt() {
  const card = (club, value, style) => (
    <div className={`flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-xl border-2 ${style}`}>
      <Crest club={club} className="h-11 w-11" />
      <span className="font-display text-xl font-extrabold text-white">{value}</span>
    </div>
  )
  return (
    <Frame from="from-orange-900/70">
      <div className="flex items-center gap-3">
        <Rise x={-90} r={-12} to={0.7}>{card('Real Madrid', '€180m', 'border-white/20 bg-white/5')}</Rise>
        <Rise s={0} from={0.55} to={0.95} className="flex flex-col gap-1">
          <span className="rounded-full bg-emerald-500 p-1.5 text-ink-950">
            <ArrowUp weight="bold" size={18} />
          </span>
          <span className="rounded-full bg-red-500 p-1.5 text-white">
            <ArrowDown weight="bold" size={18} />
          </span>
        </Rise>
        <Rise x={90} r={12} from={0.15} to={0.85}>
          {card('Manchester City', '???', 'border-orange-glow bg-orange-glow/15')}
        </Rise>
      </div>
    </Frame>
  )
}

/** A scoreboard from an unknown year. */
export function YearArt() {
  return (
    <Frame from="from-indigo-900/70">
      <div className="text-center">
        <div className="mb-2 flex items-center justify-center gap-3">
          <Rise x={-60} to={0.6}>
            <Flag nation="Germany" className="h-7 w-10" />
          </Rise>
          <Rise as="span" s={0.3} from={0.3} to={0.75} className="rounded-lg bg-black/70 px-3 font-display text-2xl font-extrabold text-white">
            1 : 0
          </Rise>
          <Rise x={60} to={0.6}>
            <Flag nation="Argentina" className="h-7 w-10" />
          </Rise>
        </div>
        <Rise as="p" y={40} s={1.4} from={0.45} to={1} className="font-display text-5xl font-extrabold leading-none tracking-widest text-amber-glow">
          20??
        </Rise>
      </div>
    </Frame>
  )
}
