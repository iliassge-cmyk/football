// Scroll-driven card art (2026-12-20): while a game card scrolls into view its picture "builds up", scrolling back up plays it
// backwards. ArtFrame measures the card, the pieces of a picture read the progress with <Rise> or useReveal().
import { createContext, useContext, useMemo, useRef } from 'react'
import { motion, motionValue, useReducedMotion, useScroll, useTransform } from 'framer-motion'

const DONE = motionValue(1) // outside a card, or with reduced motion: the finished picture
const CENTER = motionValue(0.5)
const ArtScroll = createContext({ reveal: DONE, pass: CENTER })

/** 0 → 1 while the card moves from the bottom edge of the screen to a bit below the middle. */
export function useReveal(from = 0, to = 1, out = [0, 1]) {
  return useTransform(useContext(ArtScroll).reveal, [from, to], out, { clamp: true })
}

/** Wraps the picture of a card. */
export function ArtFrame({ children, className = '' }) {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const { scrollYProgress: reveal } = useScroll({ target: ref, offset: ['start end', 'center 0.62'] })
  const { scrollYProgress: pass } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const y = useTransform(pass, [0, 1], [10, -10])
  const scale = useTransform(reveal, [0, 1], [1.12, 1])
  const shine = useTransform(reveal, [0.35, 1], ['-120%', '220%'])
  const value = useMemo(() => (reduce ? { reveal: DONE, pass: CENTER } : { reveal, pass }), [reduce, reveal, pass])
  return (
    <div ref={ref} className={`relative overflow-hidden ${className}`}>
      <ArtScroll.Provider value={value}>
        <motion.div className="h-full w-full" style={reduce ? undefined : { y, scale }}>
          {children}
        </motion.div>
      </ArtScroll.Provider>
      {!reduce && (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/10 to-transparent"
          style={{ left: shine }}
        />
      )}
    </div>
  )
}

/**
 * One piece of a picture that moves into place between `from` and `to` (parts of the reveal, 0..1).
 * x / y: start offset in px, s: start scale, r: start rotation (deg), r1: end rotation, fade: start invisible.
 */
export function Rise({ from = 0, to = 1, x = 0, y = 0, s = 1, r = 0, r1 = 0, fade = true, origin, className, children, as = 'div' }) {
  const p = useReveal(from, to)
  const tx = useTransform(p, [0, 1], [x, 0])
  const ty = useTransform(p, [0, 1], [y, 0])
  const sc = useTransform(p, [0, 1], [s, 1])
  const rot = useTransform(p, [0, 1], [r, r1])
  const op = useTransform(p, [0, 0.6], [fade ? 0 : 1, 1])
  const M = motion[as]
  return (
    <M className={className} style={{ x: tx, y: ty, scale: sc, rotate: rot, opacity: op, transformOrigin: origin }}>
      {children}
    </M>
  )
}
