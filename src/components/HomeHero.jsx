// Home page opener. 2026-12-20: first a busy version (game icons, big button, moving glow); the user found it too much
// and doubled with the Today cards below. Now calm: headline and one line with the countdown to new games (scoreboard clock).
import { useEffect, useState } from 'react'

function untilTomorrow() {
  const [h, m] = new Date().toLocaleTimeString('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).split(':').map(Number)
  const left = 24 * 60 - (h * 60 + m)
  return { h: Math.floor(left / 60), m: String(left % 60).padStart(2, '0') }
}

export default function HomeHero() {
  const [countdown, setCountdown] = useState(untilTomorrow)
  useEffect(() => {
    const t = setInterval(() => setCountdown(untilTomorrow()), 30000)
    return () => clearInterval(t)
  }, [])

  return (
    <section className="mb-6 text-center">
      <h1 className="font-display text-4xl font-extrabold text-white sm:text-5xl">
        How good is your <span className="text-orange-glow">ball knowledge?</span>
      </h1>
      <p className="mt-2 text-sm text-white/60">Free football games. New games in</p>
      {/* the countdown as a small scoreboard clock: big digits, the colon blinks */}
      <div className="mt-2 inline-flex items-baseline gap-1 rounded-xl border border-orange-glow/40 bg-black/40 px-4 py-1.5 font-display font-extrabold tabular-nums text-white shadow-[0_0_24px_rgba(251,122,36,0.25)]">
        <span className="text-3xl">{countdown.h}</span>
        <span className="text-sm text-orange-glow">h</span>
        <span className="mx-0.5 animate-pulse text-2xl text-orange-glow">:</span>
        <span className="text-3xl">{countdown.m}</span>
        <span className="text-sm text-orange-glow">m</span>
      </div>
    </section>
  )
}
