// Monthly research (GitHub Action .github/workflows/monthly-research.yml): Claude (with web search) thinks of NEW Minefield question types that cannot be
// computed from our player table, writes them with sources, and a second, independent Claude run with web search checks every single tile.
// Only a question where all 16 tiles are confirmed is added; names must exist in the app's search list (players.json / extra_search_names.json).
// The days are appended after the last existing Minefield day, so they go live automatically; a summary goes to the log (and to a GitHub issue in CI).
//
// Environment: CLAUDE_CODE_OAUTH_TOKEN (from `claude setup-token`, runs on the Claude Pro/Max subscription through the Claude Code CLI) or else ANTHROPIC_API_KEY
//              (paid API); without both nothing happens. CLAUDE_MODEL overrides the model, CLAUDE_SEARCH_TOOL the search tool of the API path.
// Usage: node scripts/research-challenges.mjs [--count 10] [--dry]
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const COUNT = Number(args.includes('--count') ? args[args.indexOf('--count') + 1] : 10)
const DRY = args.includes('--dry')
const KEY = process.env.ANTHROPIC_API_KEY
const OAUTH = process.env.CLAUDE_CODE_OAUTH_TOKEN
const MODEL = process.env.CLAUDE_MODEL || (OAUTH ? 'sonnet' : 'claude-opus-5-5')
const SEARCH = process.env.CLAUDE_SEARCH_TOOL || 'web_search_20250305'
if (!KEY && !OAUTH && !DRY) {
  console.log('::notice::Neither CLAUDE_CODE_OAUTH_TOKEN nor ANTHROPIC_API_KEY is set: the monthly research is skipped.')
  process.exit(0)
}

const dataDir = path.join(here, '../src/data')
const readJson = (f) => JSON.parse(readFileSync(path.join(dataDir, f), 'utf8'))
const players = readJson('players.json')
const categories = readJson('minefield_categories.json')
const daily = readJson('minefield_daily.json')
let extra = []
try { extra = readJson('extra_search_names.json').players ?? [] } catch { /* optional */ }
const fold = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')
const pool = new Map([...players.map((p) => p.name), ...extra].map((n) => [fold(n), n]))
const usedTitles = new Set(categories.map((c) => c.title.toLowerCase()))
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(new Date())

/** Subscription path: the Claude Code CLI in print mode. It may only search and read the web (nothing in the repository, no shell). */
function claudeCli(prompt) {
  const r = spawnSync('claude', ['-p', '--model', MODEL, '--allowedTools', 'WebSearch,WebFetch', '--disallowedTools', 'Bash,Edit,Write,Read,NotebookEdit,Glob,Grep,Task'], { input: prompt, encoding: 'utf8', timeout: 900_000, maxBuffer: 20e6 })
  if (r.status !== 0) throw new Error(`claude CLI failed: ${String(r.error?.message || r.stderr || r.stdout).slice(0, 300)}`)
  return r.stdout
}
async function claude(prompt, { search = true, maxTokens = 12000 } = {}) {
  if (OAUTH) return claudeCli(prompt)
  const body = { model: MODEL, max_tokens: maxTokens, messages: [{ role: 'user', content: prompt }], ...(search ? { tools: [{ type: SEARCH, name: 'web_search', max_uses: 12 }] } : {}) }
  for (let attempt = 1; attempt <= 3; attempt++) {
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(600_000) })
    const j = await r.json().catch(() => ({}))
    if (r.ok) return (j.content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join('\n')
    if (r.status === 429 || r.status >= 500) { await new Promise((res) => setTimeout(res, 20_000 * attempt)); continue }
    throw new Error(`Claude API ${r.status}: ${JSON.stringify(j).slice(0, 300)}`)
  }
  throw new Error('Claude API: too many retries')
}
const parseJson = (text) => {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(text)
  const raw = fenced ? fenced[1] : text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)
  return JSON.parse(raw)
}

const nameList = [...pool.values()].join('; ')
const ideasPrompt = `You create questions for a football trivia game called Minefield. A question is a category title ("Players who ...", "Managers who ...", "Players with ...") and 16 tiles (footballers): exactly 10 that meet the category and 6 that do NOT but look plausible (famous players that a fan could confuse).

Think of ${COUNT} NEW categories that are interesting for football fans and that cannot be answered from simple stats like goals, assists, market value or birth year (those are generated elsewhere). Examples of the kind we want: won a specific trophy/award/final, scored in a World Cup or Euro final, played under a specific manager, played for specific club pairs, famous transfers, specific records, nationality + achievement, captained a specific team, played in a specific tournament. Do NOT repeat these existing titles: ${[...usedTitles].slice(-60).join(' | ')}.

HARD RULES
- Use ONLY players from this list (exact spelling): ${nameList}
- Every fact must be true and checkable with web search. Prefer categories with a clear, undisputed answer. If unsure about a player, leave him out.
- A "mine" must clearly NOT meet the category (not a borderline case).
- For every tile give a short "actual_value" text with the deciding fact (e.g. a year, a club, a number), max 40 characters.
- Today is ${today}; facts must be correct as of today.

Use web search to verify. Reply with ONLY JSON: {"categories":[{"title":"...","tiles":[{"name":"...","meets_criteria":true,"actual_value":"..."}, ... 16 tiles ...],"sources":["url", ...]}]}`

const verifyPrompt = (c) => `You are a strict fact checker for a football trivia game. Category: "${c.title}". For each footballer below decide whether he meets the category (as of ${today}). Use web search for every doubtful one. Reply with ONLY JSON: {"results":[{"name":"...","meets":true|false|null,"evidence":"short"}]} - use null if you cannot find a reliable source.
Players: ${c.tiles.map((t) => t.name).join('; ')}`

const rejected = []
const accepted = []
console.log(`model ${MODEL}, asking for ${COUNT} new categories${DRY ? ' (dry run: no API call)' : ''}`)
if (DRY) process.exit(0)

let ideas
try {
  ideas = parseJson(await claude(ideasPrompt, { maxTokens: 16000 })).categories ?? []
} catch (e) {
  console.error(`::error::The research request failed: ${e.message}`)
  process.exit(1)
}
console.log(`${ideas.length} idea(s) received`)

for (const c of ideas) {
  const title = String(c.title ?? '').trim()
  const why = []
  if (!title || usedTitles.has(title.toLowerCase())) why.push('title missing or already used')
  const tiles = Array.isArray(c.tiles) ? c.tiles : []
  if (tiles.length !== 16) why.push(`${tiles.length} tiles instead of 16`)
  if (tiles.filter((t) => t.meets_criteria === true).length !== 10) why.push('not 10 safe tiles')
  const unknown = tiles.filter((t) => !pool.has(fold(t.name))).map((t) => t.name)
  if (unknown.length) why.push(`names not in the search list: ${unknown.slice(0, 4).join(', ')}`)
  if (new Set(tiles.map((t) => fold(t.name))).size !== tiles.length) why.push('duplicate names')
  if (why.length) { rejected.push(`${title || '(no title)'}: ${why.join('; ')}`); continue }
  const fixed = tiles.map((t) => ({ name: pool.get(fold(t.name)), meets_criteria: t.meets_criteria === true, actual_value: String(t.actual_value ?? '').slice(0, 60) }))
  try {
    const res = parseJson(await claude(verifyPrompt({ title, tiles: fixed }), { maxTokens: 6000 })).results ?? []
    const byName = new Map(res.map((r) => [fold(r.name), r]))
    const bad = fixed.filter((t) => byName.get(fold(t.name))?.meets !== t.meets_criteria)
    if (bad.length) { rejected.push(`${title}: fact check disagrees or is unsure on ${bad.slice(0, 4).map((t) => t.name).join(', ')}`); continue }
  } catch (e) {
    rejected.push(`${title}: fact check failed (${e.message.slice(0, 100)})`)
    continue
  }
  usedTitles.add(title.toLowerCase())
  accepted.push({ title, tiles: [...fixed.filter((t) => t.meets_criteria), ...fixed.filter((t) => !t.meets_criteria)], source: (c.sources ?? []).slice(0, 3).join(' ') || 'Claude research with web search, double-checked', verified_date: today })
}

const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10)
let next = addDays(daily.length ? daily.map((d) => d.date).sort().at(-1) : today, 1)
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const newCats = []
const newDays = []
for (const a of accepted) {
  newCats.push({ id: slug(a.title), title: a.title, criteria_description: null, tiles: a.tiles, source: a.source, verified_date: a.verified_date })
  newDays.push({ date: next, title: a.title, criteria_description: null, tiles: a.tiles, source: a.source, verified_date: a.verified_date })
  next = addDays(next, 1)
}
if (newDays.length) {
  writeFileSync(path.join(dataDir, 'minefield_categories.json'), JSON.stringify([...categories, ...newCats], null, 1) + '\n')
  writeFileSync(path.join(dataDir, 'minefield_daily.json'), JSON.stringify([...daily, ...newDays], null, 1) + '\n')
}
const summary = [`Monthly Minefield research (${today}, ${MODEL})`, '', `Added ${accepted.length} of ${ideas.length} categories:`, ...newDays.map((d) => `- ${d.date}: ${d.title}`), '', `Rejected ${rejected.length}:`, ...rejected.map((r) => `- ${r}`)].join('\n')
console.log(summary)
writeFileSync(path.join(here, '../research-summary.md'), summary + '\n')
