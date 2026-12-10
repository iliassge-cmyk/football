// Small pieces the games with friends have in common.

/** One big tappable row of the start menu (same look as in Bidding War). */
export function ModeButton({ icon, title, subtitle, onClick, primary = false }) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-4 rounded-2xl border px-4 py-4 text-left transition active:scale-[0.99] ${
        primary ? 'border-orange-glow/60 bg-orange-glow/10 hover:bg-orange-glow/15' : 'border-white/10 bg-white/[0.04] hover:bg-white/[0.08]'
      }`}
    >
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${primary ? 'bg-orange-glow text-ink-950' : 'bg-white/10 text-white'}`}>{icon}</span>
      <span className="min-w-0">
        <span className="block font-display text-lg font-bold text-white">{title}</span>
        <span className="block text-sm text-white/55">{subtitle}</span>
      </span>
    </button>
  )
}

export function Dots() {
  return (
    <span className="mr-1 inline-flex gap-1 align-middle" aria-hidden="true">
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-orange-glow" />
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-orange-glow [animation-delay:150ms]" />
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-orange-glow [animation-delay:300ms]" />
    </span>
  )
}

export function Notice({ title, text, onLeave }) {
  return (
    <div className="mx-auto max-w-sm pt-10 text-center">
      <h2 className="mb-2 font-display text-2xl font-bold text-white">{title}</h2>
      <p className="mb-6 text-sm text-white/55">{text}</p>
      <button onClick={onLeave} className="w-full rounded-xl bg-white/10 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/20">Back</button>
    </div>
  )
}
