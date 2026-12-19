// Sounds and vibration for finished challenges (2026-12-20). Everything is made in the browser (Web Audio), no sound files.
// Browsers only allow sound after a tap, which every finished game has had.

let ctx = null

function audio() {
  if (typeof window === 'undefined') return null
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)()
    if (ctx.state === 'suspended') ctx.resume()
    return ctx
  } catch {
    return null
  }
}

function tone(freq, at, dur, { type = 'sine', gain = 0.07, to } = {}) {
  const a = audio()
  if (!a) return
  const t = a.currentTime + at
  const osc = a.createOscillator()
  const g = a.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(g).connect(a.destination)
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

/** A very short click, for numbers that count up. */
export const tick = () => tone(2200, 0, 0.03, { type: 'triangle', gain: 0.025 })

/** Two soft notes: a small success. */
export const softChime = () => {
  tone(784, 0, 0.18, { gain: 0.05 })
  tone(1175, 0.09, 0.28, { gain: 0.05 })
}

/** C-E-G: a good result. */
export const chime = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.08, 0.35, { type: 'triangle', gain: 0.06 }))

/** A short fanfare for perfect results. */
export const fanfare = () => {
  ;[523, 659, 784].forEach((f, i) => tone(f, i * 0.1, 0.2, { type: 'sawtooth', gain: 0.035 }))
  ;[1047, 1319, 1568].forEach((f) => tone(f, 0.32, 0.9, { type: 'triangle', gain: 0.045 }))
}

/** A low hit, for a stamp landing or cards crashing together. */
export const thud = () => tone(150, 0, 0.28, { gain: 0.16, to: 45 })

/** One note per step, rising (Matchday complete). */
export const step = (i) => tone([523, 659, 784, 1047][i % 4], 0, 0.3, { type: 'triangle', gain: 0.06 })

/** A stadium cheer: filtered noise that swells and fades. */
export function crowd(seconds = 2.4) {
  const a = audio()
  if (!a) return
  const len = Math.floor(a.sampleRate * seconds)
  const buf = a.createBuffer(1, len, a.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (0.6 + 0.4 * Math.sin(i / 900))
  const src = a.createBufferSource()
  src.buffer = buf
  const band = a.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = 1000
  band.Q.value = 0.6
  const g = a.createGain()
  const t = a.currentTime
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(0.09, t + 0.35)
  g.gain.setValueAtTime(0.09, t + seconds * 0.45)
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
  src.connect(band).connect(g).connect(a.destination)
  src.start(t)
}

/** Vibration on phones that support it (Android; iPhones ignore it). */
export const buzz = (pattern) => {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* not supported */
  }
}
