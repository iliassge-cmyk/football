// Celebrations for finished challenges (2026-12-20). The bigger the result, the bigger the party:
// small = a spark burst and a soft chime, good = confetti and a chime, perfect = confetti cannons, gold flash, "PERFECT",
// fanfare, stadium cheer and vibration.
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { animate, motion } from 'framer-motion'
import Confetti from './Confetti'
import { buzz, chime, crowd, fanfare, softChime, thud, tick } from '../lib/celebrate'

export default function Celebration({ level }) {
  useEffect(() => {
    if (!level) return undefined
    const t = setTimeout(() => {
      if (level === 'perfect') {
        fanfare()
        crowd()
        buzz([70, 40, 70, 40, 160])
      } else if (level === 'good') {
        chime()
        buzz(60)
      } else {
        softChime()
        buzz(25)
      }
    }, 150)
    return () => clearTimeout(t)
  }, [level])

  if (!level) return null
  return createPortal(
    <>
      {level === 'small' && <Sparks />}
      {level === 'good' && <Confetti count={70} />}
      {level === 'perfect' && (
        <>
          <Confetti count={90} />
          <Cannons />
          <motion.div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-40"
            style={{ background: 'radial-gradient(circle at 50% 40%, rgba(245,185,66,0.45), transparent 65%)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 0] }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
          />
          <motion.p
            aria-hidden="true"
            className="pointer-events-none fixed inset-x-0 top-[28%] z-50 text-center font-display text-7xl font-extrabold tracking-wider text-amber-glow drop-shadow-[0_0_30px_rgba(245,185,66,0.8)] sm:text-8xl"
            initial={{ scale: 3, opacity: 0, rotate: -8 }}
            animate={{ scale: [3, 1, 1, 1.15], opacity: [0, 1, 1, 0], rotate: [-8, -4, -4, -4] }}
            transition={{ duration: 2.2, times: [0, 0.18, 0.75, 1], ease: 'easeOut' }}
          >
            PERFECT
          </motion.p>
        </>
      )}
    </>,
    document.body,
  )
}

/** A burst of small sparks in the middle of the screen. */
function Sparks() {
  const [sparks] = useState(() =>
    Array.from({ length: 22 }, (_, i) => ({ id: i, a: (i / 22) * Math.PI * 2, d: 70 + Math.random() * 90, s: 4 + Math.random() * 5, c: ['#fb7a24', '#f5b942', '#f7f0ea'][i % 3] })),
  )
  return (
    <div aria-hidden="true" className="pointer-events-none fixed left-1/2 top-[40%] z-50">
      {sparks.map((p) => (
        <motion.span
          key={p.id}
          className="absolute rounded-full"
          style={{ width: p.s, height: p.s, backgroundColor: p.c }}
          initial={{ x: 0, y: 0, opacity: 1 }}
          animate={{ x: Math.cos(p.a) * p.d, y: Math.sin(p.a) * p.d, opacity: 0, scale: 0.3 }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
        />
      ))}
    </div>
  )
}

/** Confetti shot up from both bottom corners. */
function Cannons() {
  const [pieces] = useState(() =>
    Array.from({ length: 70 }, (_, i) => {
      const left = i % 2 === 0
      return {
        id: i,
        left,
        x: (left ? 1 : -1) * (25 + Math.random() * 45),
        y: -(55 + Math.random() * 40),
        r: Math.random() * 720,
        delay: Math.random() * 0.25,
        c: ['#fb7a24', '#f5b942', '#f7f0ea', '#34d399'][i % 4],
        w: 6 + Math.random() * 6,
      }
    }),
  )
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          className="absolute bottom-0 rounded-sm"
          style={{ [p.left ? 'left' : 'right']: 0, width: p.w, height: p.w * 0.45, backgroundColor: p.c }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
          animate={{ x: `${p.x}vw`, y: [`0vh`, `${p.y}vh`, `${p.y + 30}vh`], opacity: [1, 1, 0], rotate: p.r }}
          transition={{ duration: 1.9, delay: p.delay, ease: 'easeOut', times: [0, 0.45, 1] }}
        />
      ))}
    </div>
  )
}

/** A rubber stamp that slams onto its parent (the parent needs `relative`). */
export function Stamp({ children, delay = 0, tone = 'gold' }) {
  useEffect(() => {
    const t = setTimeout(() => {
      thud()
      buzz(35)
    }, delay * 1000 + 180)
    return () => clearTimeout(t)
  }, [delay])
  const color = tone === 'gold' ? 'border-amber-glow text-amber-glow bg-ink-950/70' : 'border-white/60 text-white/80 bg-ink-950/70'
  return (
    <motion.div
      className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
      animate={{ opacity: [1, 1, 0.12] }}
      transition={{ duration: delay + 3, times: [0, (delay + 2.3) / (delay + 3), 1] }}
    >
      <motion.span
        className={`rounded-2xl border-4 px-5 py-1 font-display text-6xl font-extrabold tracking-wider shadow-2xl backdrop-blur-sm ${color}`}
        initial={{ scale: 3.2, opacity: 0, rotate: -28 }}
        animate={{ scale: 1, opacity: 1, rotate: -12 }}
        transition={{ delay, type: 'spring', stiffness: 420, damping: 18 }}
      >
        {children}
      </motion.span>
    </motion.div>
  )
}

/** Scrolls the page up once, so the finale of a game is seen from the start. */
export function ScrollToTop() {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])
  return null
}

/** A number that counts up with a little click per step. */
export function CountUp({ to, from = 0, duration = 1, delay = 0, sound = true, format = (n) => n }) {
  const [n, setN] = useState(from)
  useEffect(() => {
    let last = from
    const controls = animate(from, to, {
      duration,
      delay,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        const r = Math.round(v)
        if (r !== last) {
          last = r
          setN(r)
          if (sound) tick()
        }
      },
    })
    return () => controls.stop()
  }, [to, from, duration, delay, sound])
  return <>{format(n)}</>
}
