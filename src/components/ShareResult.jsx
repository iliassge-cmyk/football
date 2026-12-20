import { useEffect, useState } from 'react'
import { ShareFat } from '@phosphor-icons/react'
import { shareUrl, slug, trackPlay, trackShare } from '../lib/track'

/**
 * Share a result: a result card (PNG, drawn here in the browser) plus the Wordle-style text with a link back to the game.
 * Phones: the share sheet gets card + text (WhatsApp, Instagram story, ...). Elsewhere the text is copied.
 * One button only (the extra "Card" download button was removed 2026-12-20).
 * The link carries utm_source=share&utm_medium=<game>, so visits from shared results can be counted (src/lib/track.js).
 */
export default function ShareResult({ gameName, lines, url, card }) {
  const [state, setState] = useState(null) // 'copied'
  const link = shareUrl(url ?? (typeof window !== 'undefined' ? window.location.origin + window.location.pathname : ''), gameName)
  const text = [`TopBin - ${gameName}`, ...lines, 'Can you beat me?', link].join('\n')

  const [cardPng, setCardPng] = useState(null)
  const key = JSON.stringify([gameName, lines, card])
  useEffect(() => { trackPlay(slug(gameName)) }, [gameName]) // the share button only shows on a result screen
  // drawn ahead: iOS only opens the share sheet right after the tap, not after an await
  useEffect(() => {
    let live = true
    drawCard(gameName, lines, card).then((b) => live && setCardPng(b), () => {})
    return () => { live = false }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  async function handleShare() {
    trackShare(slug(gameName))
    try {
      const file = cardPng && new File([cardPng], `topbin-${slug(gameName)}.png`, { type: 'image/png' })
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
    </span>
  )
}

const TILE = { '🟩': '#22c55e', '⭐': '#f5b942', '🟨': '#facc15', '🟧': '#fb7a24', '🟥': '#ef4444', '⬛': '#3a2a20', '⬜': '#e5e5e5' }
const tilesOf = (line) => [...line.replace(/\uFE0F/g, '')].filter((ch) => TILE[ch])
const isTileRow = (line) => tilesOf(line).length > 0 && line.replace(/\uFE0F/g, '').replace(/\s*\d+\/\d+$/, '').split('').every((ch) => TILE[ch] || /\s/.test(ch) || /[\uD800-\uDFFF]/.test(ch))

/**
 * What the card shows. Games may pass `card` = { title, score, max, label }; otherwise it is read from the text lines:
 * the first "7/10" becomes the big score, rows of 🟩🟨🟥 become coloured tiles, other text becomes the title.
 */
function cardModel(gameName, lines, card = {}) {
  const tileRows = lines.filter(isTileRow).map(tilesOf)
  const textLines = lines.filter((l) => !isTileRow(l))
  const scoreLine = lines.find((l) => /\d+\/\d+/.test(l))
  const m = scoreLine?.match(/(\d+)\/(\d+)/)
  return {
    game: gameName,
    title: card.title ?? textLines.find((l) => !/\d+\/\d+/.test(l)) ?? '',
    score: card.score ?? (m ? Number(m[1]) : null),
    max: card.max ?? (m ? Number(m[2]) : null),
    label: card.label ?? (scoreLine && !isTileRow(scoreLine) ? scoreLine.replace(/\d+\/\d+/, '').replace(/\s+/g, ' ').trim() : ''),
    extra: card.title || card.score != null ? [] : textLines.filter((l) => l !== scoreLine && !/\d+\/\d+/.test(l)).slice(1),
    tileRows,
  }
}

/**
 * The result card, 1080 x 1350 (4:5, fits a feed post, a story and a chat), as a PNG blob.
 * Redesign 2026-12-20: mowed-pitch background, brand + date on top, one huge score, coloured tiles, a strong footer.
 * No club crests or photos (rights), only text and shapes.
 */
async function drawCard(gameName, lines, card) {
  const W = 1080, H = 1350, PAD = 84
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')
  const DISPLAY = '"Barlow Condensed", "Oswald", sans-serif', BODY = 'Inter, system-ui, sans-serif'
  await Promise.all([`800 120px ${DISPLAY}`, `700 72px ${DISPLAY}`, `600 52px ${BODY}`].map((f) => document.fonts?.load(f).catch(() => null)))
  const d = cardModel(gameName, lines, card)

  // background: dark pitch with mowing stripes, a floodlight glow and faint pitch lines
  g.fillStyle = '#0f0805'
  g.fillRect(0, 0, W, H)
  for (let i = 0; i < 12; i += 2) {
    g.fillStyle = 'rgba(255,255,255,0.022)'
    g.fillRect(0, (H / 12) * i, W, H / 12)
  }
  const glow = g.createRadialGradient(W * 0.85, 60, 20, W * 0.85, 60, 900)
  glow.addColorStop(0, 'rgba(251,122,36,0.55)')
  glow.addColorStop(0.45, 'rgba(251,122,36,0.12)')
  glow.addColorStop(1, 'rgba(251,122,36,0)')
  g.fillStyle = glow
  g.fillRect(0, 0, W, H)
  g.strokeStyle = 'rgba(255,255,255,0.07)'
  g.lineWidth = 4
  g.beginPath()
  g.arc(W / 2, H - 150, 230, Math.PI, 2 * Math.PI)
  g.moveTo(0, H - 150)
  g.lineTo(W, H - 150)
  g.stroke()
  g.strokeRect(PAD / 2, PAD / 2, W - PAD, H - PAD)

  // top: brand left, date right
  g.textBaseline = 'alphabetic'
  g.textAlign = 'left'
  g.font = `800 76px ${DISPLAY}`
  g.fillStyle = '#ffffff'
  g.fillText('Top', PAD, 150)
  g.fillStyle = '#fb7a24'
  g.fillText('Bin', PAD + g.measureText('Top').width, 150)
  const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase()
  g.font = `700 34px ${BODY}`
  const dw = g.measureText(date).width + 48
  g.fillStyle = 'rgba(255,255,255,0.08)'
  roundRect(g, W - PAD - dw, 100, dw, 62, 31)
  g.fill()
  g.fillStyle = 'rgba(255,255,255,0.8)'
  g.textAlign = 'center'
  g.fillText(date, W - PAD - dw / 2, 143)

  // game name + category title
  g.textAlign = 'left'
  let y = 290
  g.fillStyle = '#fb7a24'
  g.font = `800 46px ${DISPLAY}`
  g.fillText(spaced(d.game.toUpperCase()), PAD, y)
  y += 26
  if (d.title) {
    g.fillStyle = '#ffffff'
    g.font = `800 74px ${DISPLAY}`
    const lines3 = lineBreak(g, d.title, W - PAD * 2).slice(0, 3)
    lines3.forEach((l) => {
      y += 82
      g.fillText(l, PAD, y)
    })
  }

  // the big score
  const scoreTop = Math.max(y + 60, 520)
  if (d.score != null) {
    g.textAlign = 'left'
    g.font = `800 330px ${DISPLAY}`
    const sw = g.measureText(String(d.score)).width
    const grad = g.createLinearGradient(0, scoreTop, 0, scoreTop + 280)
    grad.addColorStop(0, '#ffd27a')
    grad.addColorStop(1, '#fb7a24')
    g.fillStyle = grad
    g.fillText(String(d.score), PAD - 8, scoreTop + 270)
    if (d.max != null) {
      g.fillStyle = 'rgba(255,255,255,0.4)'
      g.font = `800 130px ${DISPLAY}`
      g.fillText(`/${d.max}`, PAD + sw + 6, scoreTop + 270)
    }
    if (d.label) {
      g.fillStyle = 'rgba(255,255,255,0.85)'
      g.font = `600 44px ${BODY}`
      lineBreak(g, d.label, W - PAD * 2).slice(0, 2).forEach((l, i) => g.fillText(l, PAD, scoreTop + 340 + i * 56))
    }
  }

  // coloured tiles (one row per round / grid row)
  let ty = d.score != null ? scoreTop + (d.label ? 420 : 340) : scoreTop
  // no tiles from the game (Top 10, Minefield): one bar per possible point, filled up to the score
  if (!d.tileRows.length && d.score != null && d.max && d.max <= 12) {
    const n = d.max, gap2 = 14, bw = (W - PAD * 2 - gap2 * (n - 1)) / n
    for (let i = 0; i < n; i++) {
      g.fillStyle = i < d.score ? '#fb7a24' : 'rgba(255,255,255,0.1)'
      roundRect(g, PAD + i * (bw + gap2), ty, bw, 64, 14)
      g.fill()
    }
    ty += 64 + 18
  }
  const rows = d.tileRows.slice(0, 3)
  const size = rows.length > 1 ? 92 : 120, gap = 18
  rows.forEach((row) => {
    row.forEach((ch, i) => {
      g.fillStyle = TILE[ch]
      roundRect(g, PAD + i * (size + gap), ty, size, size, 22)
      g.fill()
      if (ch === '⭐') {
        g.fillStyle = '#0f0805'
        g.font = `800 ${size * 0.55}px ${DISPLAY}`
        g.textAlign = 'center'
        g.fillText('★', PAD + i * (size + gap) + size / 2, ty + size * 0.7)
        g.textAlign = 'left'
      }
    })
    ty += size + gap
  })
  if (d.score == null && d.extra.length === 0 && rows.length === 0) d.extra = lines
  g.fillStyle = 'rgba(255,255,255,0.85)'
  g.font = `600 48px ${BODY}`
  d.extra.forEach((l) => {
    ty += 60
    g.fillText(l, PAD, ty)
  })

  // footer: strong call to action
  const fy = H - 230
  g.fillStyle = '#fb7a24'
  roundRect(g, PAD, fy, W - PAD * 2, 140, 28)
  g.fill()
  g.fillStyle = '#0f0805'
  g.textAlign = 'left'
  g.font = `800 66px ${DISPLAY}`
  g.fillText('CAN YOU BEAT ME?', PAD + 44, fy + 92)
  g.textAlign = 'right'
  g.font = `700 36px ${BODY}`
  g.fillText('topbingames.com', W - PAD - 44, fy + 86)

  return new Promise((resolve) => c.toBlob(resolve, 'image/png'))
}

const spaced = (t) => t.split('').join('\u200A')

function lineBreak(g, text, max) {
  const out = []
  let line = ''
  for (const w of String(text).split(' ')) {
    const test = line ? `${line} ${w}` : w
    if (g.measureText(test).width > max && line) {
      out.push(line)
      line = w
    } else line = test
  }
  if (line) out.push(line)
  return out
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
