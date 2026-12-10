import { CaretDown, Info } from '@phosphor-icons/react'

/** One line above the game: "How to play", opens on tap. (Used to be a popup that covered the game.) */
export default function GameIntroModal({ title, children }) {
  return (
    <details className="group mb-4 rounded-xl border border-white/10 bg-white/[0.03] text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-white/60 hover:text-white [&::-webkit-details-marker]:hidden">
        <Info weight="fill" className="shrink-0 text-orange-glow" />
        <span>How to play {title}</span>
        <CaretDown className="ml-auto shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-2 px-3 pb-3 leading-relaxed text-white/70">{children}</div>
    </details>
  )
}
