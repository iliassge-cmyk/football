// Home page opener. 2026-12-20: first a busy version (game icons, big button, moving glow); the user found it too much
// and doubled with the Today cards below. A big scoreboard clock was too big as well. Now calm: headline and one line
// with a small live countdown (seconds ticking) to the new games at midnight Berlin time.
import { useEffect, useState } from 'react'

function untilTomorrow() {
  const [h, m, s] = new Date()
    .toLocaleTimeString('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
    .split(':')
    .map(Number)
  const left = 24 * 3600 - (h * 3600 + m * 60 + s)
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(Math.floor(left / 3600))}:${pad(Math.floor((left % 3600) / 60))}:${pad(left % 60)}`
}

export default function HomeHero() {
  const [countdown, setCountdown] = useState(untilTomorrow)
  useEffect(() => {
    const t = setInterval(() => setCountdown(untilTomorrow()), 1000)
    return () => clearInterval(t)
  }, [])

  return (
    <section className="mb-6 text-center">
      <h1 className="font-display text-4xl font-extrabold text-white sm:text-5xl">
        How good is your <span className="text-orange-glow">ball knowledge?</span>
      </h1>
      <p className="mt-2 text-sm text-white/60">
        Free football games. New games in{' '}
        <span className="font-display text-base font-extrabold tabular-nums tracking-wide text-orange-glow">{countdown}</span>
      </p>
    </section>
  )
}
