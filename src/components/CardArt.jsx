// Pictures for the cards of the party games and the endless games on the home page (drawn with the flags and crests we have, no photos).
import { ArrowDown, ArrowUp, Check, CurrencyEur, Gavel, Skull, Target, User } from '@phosphor-icons/react'
import { Crest, Flag } from './Visuals'

const Frame = ({ from, children }) => <div className={`relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br ${from} via-ink-900 to-black`}>{children}</div>

/** Five players, one of them is not who he says he is. */
export function ImposterArt() {
  return (
    <Frame from="from-rose-900/70">
      <div className="flex items-end gap-2">
        {[0, 1, 2, 3, 4].map((i) =>
          i === 2 ? (
            <div key={i} className="flex flex-col items-center">
              <Skull weight="fill" size={26} className="mb-1 animate-pulse text-red-400" />
              <div className="flex h-20 w-14 items-center justify-center rounded-t-full border-2 border-red-500 bg-red-500/25 font-display text-4xl font-extrabold text-red-300">?</div>
            </div>
          ) : (
            <div key={i} className="flex h-16 w-12 items-end justify-center overflow-hidden rounded-t-full bg-white/10">
              <User weight="fill" size={46} className="-mb-1 text-white/45" />
            </div>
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
            <span key={bid} className={`rounded-xl px-4 py-1 font-display text-2xl font-extrabold ${style}`}>
              {bid}
            </span>
          ))}
        </div>
        <Gavel weight="fill" size={78} className="-rotate-12 text-amber-glow drop-shadow-[0_0_18px_rgba(245,185,66,0.5)]" />
        <div className="flex flex-col items-center gap-1">
          <CurrencyEur weight="bold" size={30} className="text-amber-glow" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-white/60">Sold!</span>
        </div>
      </div>
    </Frame>
  )
}

/** A ranking with one name placed and the rest still open. */
export function BlindArt() {
  return (
    <Frame from="from-sky-900/70">
      <div className="w-48 space-y-1.5">
        {[
          ['1', null],
          ['2', 'Argentina'],
          ['3', null],
          ['4', 'Portugal'],
        ].map(([rank, nation]) => (
          <div key={rank} className={`flex h-6 items-center gap-2 rounded-lg border px-2 ${nation ? 'border-sky-400 bg-sky-400/20' : 'border-dashed border-white/25'}`}>
            <span className="font-display text-sm font-extrabold text-white">{rank}</span>
            {nation ? (
              <>
                <Flag nation={nation} />
                <span className="h-2 flex-1 rounded-full bg-white/50" />
              </>
            ) : (
              <span className="flex-1 text-center text-xs font-bold text-white/40">?</span>
            )}
          </div>
        ))}
      </div>
    </Frame>
  )
}

/** A target number and the players that add up to it. */
export function NumberArt() {
  return (
    <Frame from="from-violet-900/70">
      <Target weight="thin" size={170} className="absolute text-violet-400/30" />
      <div className="relative text-center">
        <p className="font-display text-6xl font-extrabold leading-none text-white drop-shadow-lg">500</p>
        <div className="mt-2 flex items-center gap-1.5 text-xs font-bold">
          {['212', '+ 143', '+ 98', '+ ?'].map((n) => (
            <span key={n} className={`rounded-full px-2 py-0.5 ${n === '+ ?' ? 'bg-violet-400 text-ink-950' : 'bg-white/15 text-white/80'}`}>
              {n}
            </span>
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
                <span key={col} className={`${cell} ${done ? 'bg-teal-400 text-ink-950' : 'border border-white/20 bg-white/5'}`}>
                  {done && <Check weight="bold" size={18} />}
                </span>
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
        {card('Real Madrid', '€180m', 'border-white/20 bg-white/5')}
        <div className="flex flex-col gap-1">
          <span className="rounded-full bg-emerald-500 p-1.5 text-ink-950">
            <ArrowUp weight="bold" size={18} />
          </span>
          <span className="rounded-full bg-red-500 p-1.5 text-white">
            <ArrowDown weight="bold" size={18} />
          </span>
        </div>
        {card('Manchester City', '???', 'border-orange-glow bg-orange-glow/15')}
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
          <Flag nation="Germany" className="h-7 w-10" />
          <span className="rounded-lg bg-black/70 px-3 font-display text-2xl font-extrabold text-white">1 : 0</span>
          <Flag nation="Argentina" className="h-7 w-10" />
        </div>
        <p className="font-display text-5xl font-extrabold leading-none tracking-widest text-amber-glow">20??</p>
      </div>
    </Frame>
  )
}
