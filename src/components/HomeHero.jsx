// Home page opener. 2026-12-20: first a busy version (game icons, big button, moving glow); the user found it too much
// and doubled with the Today cards below. Now calm: headline and one line with the countdown to new puzzles.
import { useEffect, useState } from 'react'

function untilTomorrow() {
  const [h, m] = new Date().toLocaleTimeString('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).split(':').map(Number)
  const left = 24 * 60 - (h * 60 + m)
  return `${Math.floor(left / 60)}h ${String(left % 60).padStart(2, '0')}m`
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
      <p className="mt-2 text-sm text-white/60">
        Free football games. New puzzles in <span className="font-semibold tabular-nums text-white/80">{countdown}</span>
      </p>
    </section>
  )
}
