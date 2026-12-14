import { useEffect, useState } from 'react'
import { DownloadSimple, ShareFat } from '@phosphor-icons/react'
import { shareUrl, slug, trackPlay, trackShare } from '../lib/track'

/**
 * Share a result: a result card (PNG, drawn here in the browser) plus the Wordle-style text with a link back to the game.
 * Phones: the share sheet gets card + text (WhatsApp, Instagram story, ...). Elsewhere the text is copied and the card can be saved.
 * The link carries utm_source=share&utm_medium=<game>, so visits from shared results can be counted (src/lib/track.js).
 */
export default function ShareResult({ gameName, lines, url }) {
  const [state, setState] = useState(null) // 'copied' | 'saved'
  const link = shareUrl(url ?? (typeof window !== 'undefined' ? window.location.origin + window.location.pathname : ''), gameName)
  const text = [`TopBin - ${gameName}`, ...lines, 'Can you beat me?', link].join('\n')

  const [card, setCard] = useState(null)
  const key = JSON.stringify([gameName, lines])
  useEffect(() => { trackPlay(slug(gameName)) }, [gameName]) // the share button only shows on a result screen
  // drawn ahead: iOS only opens the share sheet right after the tap, not after an await
  useEffect(() => {
    let live = true
    drawCard(gameName, lines).then((b) => live && setCard(b), () => {})
    return () => { live = false }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  async function handleShare() {
    trackShare(slug(gameName))
    try {
      const file = card && new File([card], `topbin-${slug(gameName)}.png`, { type: 'image/png' })
      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text })
        return
      }
    } catch (e) {
      if (e?.name === 'AbortError') return // share sheet closed
    }
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ text }); return } catch (e) { if (e?.name === 'AbortError') return }
    }
    try {
      await navigator.clipboard.writeText(text)
      flash('copied')
    } catch {
      // clipboard unavailable - nothing more we can do silently
    }
  }

  async function handleSave() {
    trackShare(slug(gameName))
    const a = document.createElement('a')
    a.href = URL.createObjectURL(card ?? (await drawCard(gameName, lines)))
    a.download = `topbin-${slug(gameName)}.png`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
    flash('saved')
  }

  function flash(s) {
    setState(s)
    setTimeout(() => setState(null), 2000)
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        onClick={handleShare}
        className="inline-flex items-center gap-2 rounded-xl bg-amber-glow px-4 py-2.5 text-sm font-semibold text-ink-950 transition hover:brightness-110"
      >
        {state === 'copied' ? 'Copied!' : <><ShareFat weight="fill" /> Share Result</>}
      </button>
      <button
        onClick={handleSave}
        title="Save the result card as an image"
        aria-label="Save result card"
        className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
      >
        {state === 'saved' ? 'Saved!' : <><DownloadSimple weight="bold" /> Card</>}
      </button>
    </span>
  )
}

/** The result card, 1080 x 1350 (4:5, fits a feed post and a chat), as a PNG blob. */
async function drawCard(gameName, lines) {
  const W = 1080, H = 1350
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')
  const DISPLAY = '"Barlow Condensed", "Oswald", sans-serif', BODY = 'Inter, system-ui, sans-serif'
  await Promise.all([`800 120px ${DISPLAY}`, `700 72px ${DISPLAY}`, `600 52px ${BODY}`].map((f) => document.fonts?.load(f).catch(() => null)))

  const bg = g.createRadialGradient(W / 2, 0, 50, W / 2, H * 0.35, H)
  bg.addColorStop(0, '#3a2112')
  bg.addColorStop(0.6, '#120a06')
  g.fillStyle = bg
  g.fillRect(0, 0, W, H)
  g.textAlign = 'center'
  g.textBaseline = 'alphabetic'

  // brand
  g.font = `800 120px ${DISPLAY}`
  const wTop = g.measureText('Top').width, wBin = g.measureText('Bin').width
  g.textAlign = 'left'
  g.fillStyle = '#ffffff'
  g.fillText('Top', W / 2 - (wTop + wBin) / 2, 200)
  g.fillStyle = '#fb7a24'
  g.fillText('Bin', W / 2 - (wTop + wBin) / 2 + wTop, 200)
  g.textAlign = 'center'

  // game
  g.fillStyle = '#f5b942'
  g.font = `700 72px ${DISPLAY}`
  wrap(g, gameName.toUpperCase(), W / 2, 330, 920, 80)

  // result lines, centred between title and button: an emoji row and the first line big, the rest smaller
  const styles = lines.map((line, i) => {
    const emojiRow = /^[\p{Extended_Pictographic}\u2B1B\u2B1C\uFE0F\u200D\s]+$/u.test(line.replace(/\s*\d+\/\d+$/, ''))
    return emojiRow ? { font: `600 96px ${BODY}`, lh: 112, gap: 36 } : i === 0 ? { font: `800 88px ${DISPLAY}`, lh: 96, gap: 34 } : { font: `600 54px ${BODY}`, lh: 68, gap: 26 }
  })
  const block = (draw) => {
    let yy = 0
    lines.forEach((line, i) => { g.font = styles[i].font; yy = wrap(g, line, W / 2, yy, 940, styles[i].lh, draw) + styles[i].gap })
    return yy
  }
  const height = block(false)
  g.save()
  g.translate(0, 470 + Math.max(0, (560 - height) / 2) + 60)
  g.fillStyle = '#ffffff'
  block(true)
  g.restore()
  const y = 470 + Math.max(560, height) + 60

  // call to action
  const py = Math.max(y, 1040)
  g.fillStyle = '#fb7a24'
  roundRect(g, W / 2 - 330, py, 660, 120, 60)
  g.fill()
  g.fillStyle = '#120a06'
  g.font = `800 64px ${DISPLAY}`
  g.fillText('CAN YOU BEAT ME?', W / 2, py + 82)
  g.fillStyle = 'rgba(255,255,255,0.75)'
  g.font = `600 44px ${BODY}`
  g.fillText('topbingames.com', W / 2, Math.min(py + 210, H - 50))

  return new Promise((resolve) => c.toBlob(resolve, 'image/png'))
}

function wrap(g, text, x, y, max, lh, draw = true) {
  const words = String(text).split(' ')
  let line = ''
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (g.measureText(test).width > max && line) {
      if (draw) g.fillText(line, x, y)
      line = w
      y += lh
    } else line = test
  }
  if (line && draw) g.fillText(line, x, y)
  return y + lh
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath()
  g.moveTo(x + r, y)
  g.arcTo(x + w, y, x + w, y + h, r)
  g.arcTo(x + w, y + h, x, y + h, r)
  g.arcTo(x, y + h, x, y, r)
  g.arcTo(x, y, x + w, y, r)
  g.closePath()
}
