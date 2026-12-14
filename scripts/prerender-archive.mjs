// Answer archive for Google: one static page per Daily Top 10 that has already been played (/top-10/<slug>) plus an index (/top-10).
// Why: people search for the lists themselves ("most premier league titles", "france starting xi 2022 final"); every page shows the
// question, the answers behind a "Show answers" switch and links to play that exact day in the app (/game/daily-top10/<date>).
// Only days BEFORE today (Berlin) are written, so today's answers never leak. The pages do not load the app (fast, plain HTML).
// Called by scripts/prerender-seo.mjs; a daily deploy (.github/workflows/daily-deploy.yml) adds yesterday's page.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const SITE = 'https://topbingames.com'
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const slugify = (s) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80)
const berlinToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(new Date())
const niceDate = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const play = (p) => `${p}${p.includes('?') ? '&' : '?'}utm_source=archive`

const CSS = `*{box-sizing:border-box}body{margin:0;background:#1a0f0a;color:#f5ede6;font:16px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
a{color:#fb7a24}main{max-width:680px;margin:0 auto;padding:20px 16px 48px}header{display:flex;justify-content:space-between;align-items:center;padding:6px 0 18px}
.logo{font-weight:800;font-size:26px;text-decoration:none;color:#fff;letter-spacing:-.5px}.logo b{color:#fb7a24}.crumb{font-size:14px;color:#c9b8ab}
h1{font-size:28px;line-height:1.2;margin:8px 0 6px}.meta{color:#c9b8ab;font-size:14px;margin:0 0 18px}
.cta{display:flex;gap:10px;flex-wrap:wrap;margin:18px 0}.btn{display:inline-block;padding:12px 18px;border-radius:999px;font-weight:700;text-decoration:none}
.btn.p{background:#fb7a24;color:#1a0f0a}.btn.s{border:1px solid #fb7a24;color:#fb7a24}
details{background:#2a1810;border-radius:14px;padding:6px 14px;margin:18px 0}summary{cursor:pointer;font-weight:700;padding:10px 0}
ol{margin:6px 0 12px;padding-left:0;list-style:none}li{display:flex;gap:12px;padding:8px 0;border-top:1px solid #3a2418}li:first-child{border-top:0}
.r{width:28px;color:#fb7a24;font-weight:800;text-align:right}.n{flex:1}.v{color:#c9b8ab}
.nav{display:flex;justify-content:space-between;gap:12px;margin-top:26px;font-size:14px}.list a{display:block;padding:10px 0;border-top:1px solid #3a2418;text-decoration:none}
.list small{color:#c9b8ab;display:block}footer{margin-top:40px;color:#8f7d70;font-size:13px}`

function page({ title, description, canonical, body, ld }) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title><meta name="description" content="${esc(description)}" /><link rel="canonical" href="${canonical}" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" /><meta name="theme-color" content="#1a0f0a" />
<meta property="og:type" content="website" /><meta property="og:site_name" content="TopBin" /><meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" /><meta property="og:url" content="${canonical}" /><meta property="og:image" content="${SITE}/og-image.jpg" />
<meta name="twitter:card" content="summary_large_image" />
<style>${CSS}</style>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head><body><main>
<header><a class="logo" href="/">Top<b>Bin</b></a><a class="crumb" href="/top-10">All Top 10 answers</a></header>
${body}
<footer>TopBin: free daily football trivia games. <a href="/">Play all games</a> · <a href="/game/daily-top10">Today's Top 10</a></footer>
</main></body></html>
`
}

export function buildArchive(dist) {
  const today = berlinToday()
  const days = JSON.parse(readFileSync(path.resolve('src/data/daily_top10.json'), 'utf8'))
    .filter((d) => d.date < today && d.entries?.length)
    .sort((a, b) => b.date.localeCompare(a.date))
  const used = new Set()
  for (const d of days) {
    let s = slugify(d.title) || d.date
    if (used.has(s)) s = `${s}-${d.date}`
    used.add(s)
    d.slug = s
  }
  const write = (p, html) => {
    mkdirSync(path.join(dist, p.slice(1)), { recursive: true })
    writeFileSync(path.join(dist, p.slice(1), 'index.html'), html)
    writeFileSync(path.join(dist, `${p.slice(1)}.html`), html)
  }
  const paths = []
  days.forEach((d, i) => {
    const p = `/top-10/${d.slug}`
    const url = SITE + p
    const newer = days[i - 1]
    const older = days[i + 1]
    const hasValue = d.entries.some((e) => e.value)
    const answers = d.entries.map((e) => `<li><span class="r">${e.rank}</span><span class="n">${esc(e.name)}</span>${hasValue ? `<span class="v">${esc(e.value ?? '')}</span>` : ''}</li>`).join('')
    const body = `<h1>${esc(d.title)}</h1>
<p class="meta">Daily Top 10 from ${niceDate(d.date)}${d.sort_hint ? ` · ${esc(d.sort_hint)}` : ''}</p>
<p>Can you name all ten? Try it first in the game, then check the full list below.</p>
<div class="cta"><a class="btn p" href="${play(`/game/daily-top10/${d.date}`)}">Play this Top 10</a><a class="btn s" href="${play('/game/daily-top10')}">Play today's Top 10</a></div>
<details><summary>Show the answers</summary><ol>${answers}</ol></details>
<div class="nav"><span>${older ? `<a href="/top-10/${older.slug}">← ${esc(older.title)}</a>` : ''}</span><span>${newer ? `<a href="/top-10/${newer.slug}">${esc(newer.title)} →</a>` : ''}</span></div>`
    const ld = [
      { '@context': 'https://schema.org', '@type': 'ItemList', name: d.title, numberOfItems: d.entries.length, itemListOrder: 'https://schema.org/ItemListOrderAscending', itemListElement: d.entries.map((e) => ({ '@type': 'ListItem', position: e.rank, name: e.name })) },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'TopBin', item: `${SITE}/` }, { '@type': 'ListItem', position: 2, name: 'Top 10 answers', item: `${SITE}/top-10` }, { '@type': 'ListItem', position: 3, name: d.title, item: url }] },
    ]
    const title = `${d.title}: Top 10 answers | TopBin`
    const description = `${d.title}: the full Top 10 list${d.sort_hint ? ` (${d.sort_hint.replace(/\.$/, '')})` : ''}. Can you name all ten? Play this football quiz free on TopBin.`
    write(p, page({ title, description, canonical: url, body, ld }))
    paths.push(p)
  })
  const index = `<h1>Football Top 10 answers</h1>
<p class="meta">Every Daily Top 10 played on TopBin, newest first. ${days.length} lists so far.</p>
<div class="cta"><a class="btn p" href="${play('/game/daily-top10')}">Play today's Top 10</a></div>
<div class="list">${days.map((d) => `<a href="/top-10/${d.slug}">${esc(d.title)}<small>${niceDate(d.date)}</small></a>`).join('')}</div>`
  write('/top-10', page({
    title: 'Football Top 10 quiz answers: every daily list | TopBin',
    description: `All ${days.length} Daily Top 10 football quizzes with their answers: records, title winners, line-ups and more. Play each one free on TopBin.`,
    canonical: `${SITE}/top-10`,
    body: index,
    ld: [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Football Top 10 answers', url: `${SITE}/top-10`, hasPart: days.slice(0, 50).map((d) => ({ '@type': 'WebPage', name: d.title, url: `${SITE}/top-10/${d.slug}` })) }],
  }))
  paths.push('/top-10')
  return paths
}
