import { useEffect, useLayoutEffect, useRef, useState } from 'react'

const isTouch = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches

function headerHeight() {
  return document.querySelector('header')?.offsetHeight ?? 0
}

/**
 * Jump back to the top when a game switches screens (setup -> game, next player ...).
 * Without it the new screen keeps the old scroll position, and on phones its top
 * (the part you need) sits above the fold.
 */
export function useScrollTopOnChange(key) {
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (window.scrollY > 0) window.scrollTo(0, 0)
  }, [key])
}

/**
 * Phones: once the keyboard is up, scroll so `el` sits right under the sticky header.
 * Used where the results list sits below the search field, so it stays above the keyboard.
 */
export function scrollToTopOnFocus(el) {
  if (!el || !isTouch()) return
  setTimeout(() => {
    const top = el.getBoundingClientRect().top + window.scrollY - headerHeight() - 8
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
  }, 300)
}

/**
 * Should a suggestion list open upwards? True when there is too little room
 * between the field and the bottom of the visible screen (on phones: the keyboard)
 * and more room above it.
 */
export function useDropUp(ref, open, needed = 240) {
  const [up, setUp] = useState(false)
  useLayoutEffect(() => {
    if (!open || !ref.current) return
    const measure = () => {
      const r = ref.current?.getBoundingClientRect()
      if (!r) return
      const vv = window.visualViewport
      const visTop = vv ? vv.offsetTop : 0
      const visBottom = vv ? vv.offsetTop + vv.height : window.innerHeight
      const below = visBottom - r.bottom
      const above = r.top - visTop - headerHeight()
      setUp(below < needed && above > below)
    }
    measure()
    const vv = window.visualViewport
    vv?.addEventListener('resize', measure)
    vv?.addEventListener('scroll', measure)
    window.addEventListener('scroll', measure, { passive: true })
    return () => {
      vv?.removeEventListener('resize', measure)
      vv?.removeEventListener('scroll', measure)
      window.removeEventListener('scroll', measure)
    }
  }, [open, ref, needed])
  return up
}
