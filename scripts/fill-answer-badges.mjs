// Gives every Daily Top 10 answer a flag and a club crest: players that are in neither players.json nor answer_extra.json
// are looked up on Wikipedia (national team -> flag, current or most-played club -> crest) and added to src/data/answer_extra.json.
//   node scripts/fill-answer-badges.mjs                      check all challenges (Supabase incl. future days, when the secrets are set)
//   node scripts/fill-answer-badges.mjs --test "A|B"         only show what would be found for these names
// An entry in answer_extra.json is never overwritten, so a wrong one can simply be corrected by hand.
import { readFileSync, writeFileSync } from 'node:fs'
import { flagMarkup } from '../src/lib/flags.js'
import { normalizeSearch } from '../src/lib/textNormalize.js'

const read = (f) => JSON.parse(readFileSync(new URL(`../src/data/${f}`, import.meta.url), 'utf8'))
const EXTRA_FILE = new URL('../src/data/answer_extra.json', import.meta.url)
const players = read('players.json')
const extra = read('answer_extra.json')
const crests = read('crests.json')

// ---- which names are missing
async function allAnswerNames() {
  const days = read('daily_top10.json')
  const lists = (Array.isArray(days) ? days : Object.values(days)).filter((d) => (d?.question_type ?? d?.questionType ?? 'player') === 'player')
  const { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env
  if (url && key) {
    const res = await fetch(`${url}/rest/v1/daily_challenges?select=entries&question_type=eq.player&order=date.desc&limit=1000`, { headers: { apikey: key, Authorization: `Bearer ${key}` } })
    if (!res.ok) throw new Error(`Supabase: HTTP ${res.status}`)
    lists.push(...(await res.json()))
  } else console.log('no Supabase secrets: only checking src/data/daily_top10.json')
  return [...new Set(lists.flatMap((d) => d.entries ?? []).map((e) => e?.name).filter(Boolean))]
}

// ---- club name -> a name the website has a crest for
const key = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const FILLER = new Set('fc f c cf ac sc ssc as cd rcd ud afc sk fk ss us uc sv vfl vfb tsg rc ca cr club calcio de 1'.split(' '))
const loose = (s) => key(s).split(' ').filter((w) => !FILLER.has(w) && !/^\d{2,4}$/.test(w)).join(' ')
const looseCrests = new Map()
for (const k of Object.keys(crests)) if (!looseCrests.has(loose(k))) looseCrests.set(loose(k), k)
// other spellings, taken from the website's own alias list, plus a few Wikipedia ones
const aliasSource = readFileSync(new URL('../src/lib/clubAlias.js', import.meta.url), 'utf8')
const ALIAS = Object.fromEntries([...aliasSource.matchAll(/"([^"]+)": "([^"]+)"/g)].map((m) => [m[1], m[2]]))
Object.assign(ALIAS, { 'olympique lyonnais': 'Olympique Lyon', 'brighton hove albion': 'Brighton & Hove Albion' })
const spellings = (n) => [n, ALIAS[key(n)], ALIAS[loose(n)]].filter(Boolean)
function crestName(names) {
  const all = names.flatMap(spellings)
  const exact = all.find((n) => crests[key(n)])
  if (exact) return exact
  return all.map((n) => looseCrests.get(loose(n))).find(Boolean) ?? null
}

// ---- Wikipedia
async function wiki(params) {
  const url = 'https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ format: 'json', formatversion: '2', ...params })
  for (let attempt = 1; ; attempt++) {
    await new Promise((r) => setTimeout(r, 1200)) // Wikipedia refuses fast request series
    const res = await fetch(url, { headers: { 'User-Agent': 'football-data-script/1.0' } })
    if (res.ok) return res.json()
    if (attempt === 5) throw new Error(`Wikipedia: HTTP ${res.status}`)
    await new Promise((r) => setTimeout(r, Math.max(Number(res.headers.get('retry-after')) || 0, attempt * 10) * 1000))
  }
}
async function footballerPage(title) {
  const j = await wiki({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', titles: title })
  const text = j.query?.pages?.[0]?.revisions?.[0]?.slots?.main?.content ?? ''
  return /\{\{\s*Infobox football biography/i.test(text) ? text : null
}
async function findPage(name) {
  const direct = await footballerPage(name)
  if (direct) return direct
  const j = await wiki({ action: 'query', list: 'search', srsearch: `${name} footballer`, srlimit: '8' })
  const words = key(name).split(' ')
  for (const hit of j.query?.search ?? []) {
    const title = key(hit.title.replace(/\s*\(.*\)$/, '')).split(' ')
    if (!words.every((w) => title.includes(w))) continue
    const text = await footballerPage(hit.title)
    if (text) return text
  }
  return null
}

const field = (text, name) => text.match(new RegExp(`\\|[ \\t]*${name}[ \\t]*=[ \\t]*([^\\n]*)`, 'i'))?.[1]?.replace(/<!--.*?-->/g, '').trim() ?? ''
/** "→ [[AS Monaco FC|Monaco]] (loan)" -> ['AS Monaco FC', 'Monaco'] */
function linkNames(value) {
  const m = value.match(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/)
  return m ? [m[1], m[2]].filter(Boolean).map((s) => s.replace(/\s*\(.*\)$/, '').trim()) : []
}

const NATION_FIX = { 'Republic of Ireland': 'Ireland', 'Korea Republic': 'South Korea', 'Czechoslovakia': 'Czech Republic', 'West Germany': 'Germany', 'Soviet Union': 'Russia', 'USA': 'United States' }
function nationOf(text) {
  const teams = []
  for (let i = 1; i <= 8; i++) {
    const label = linkNames(field(text, `national_?team${i}`)).at(-1)
    if (label) teams.push(label)
  }
  const senior = teams.filter((t) => !/U-?\d\d|under|youth|olympic| B$/i.test(t))
  const born = field(text, 'birth_place').replace(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/g, '$1').replace(/\{\{.*?\}\}/g, '').split(',').pop() ?? ''
  for (const raw of [...senior.reverse(), ...teams, born]) {
    const n = raw.replace(/\s*(national.*|U-?\d\d|Olympic| B)$/i, '').trim()
    const nation = NATION_FIX[n] ?? n
    if (flagMarkup(nation)) return nation
  }
  return null
}

function clubOf(text) {
  const current = linkNames(field(text, 'current_?club'))
  const career = []
  for (let i = 1; i <= 25; i++) {
    const names = linkNames(field(text, `clubs${i}`))
    if (names.length) career.push({ names, caps: Number(field(text, `caps${i}`).match(/\d+/)?.[0] ?? 0) })
  }
  // the current club, if it is one the player plays for (for retired players that field can name a job); else the one with the most games
  const now = crestName(current)
  if (now && career.some((c) => crestName(c.names) === now)) return now
  for (const c of career.sort((a, b) => b.caps - a.caps)) {
    const hit = crestName(c.names)
    if (hit) return hit
  }
  return now
}

async function lookUp(name) {
  const text = await findPage(name)
  if (!text) return null
  const found = [nationOf(text), clubOf(text)]
  return found.some(Boolean) ? found : null
}

// ---- run
const test = process.argv.indexOf('--test')
let names
if (test > -1) names = process.argv[test + 1].split('|')
else {
  const known = new Set([...players.map((p) => p.name), ...Object.keys(extra)].map(normalizeSearch))
  names = (await allAnswerNames()).filter((n) => !known.has(normalizeSearch(n)))
  console.log(`${names.length} answer(s) without flag/club`)
}

let added = 0
for (const name of names) {
  try {
    const found = await lookUp(name)
    console.log(`${name}: ${found ? found.map((x) => x ?? '-').join(' / ') : 'not found'}`)
    if (found && test === -1) {
      extra[name] = found
      added++
    }
  } catch (err) {
    console.log(`${name}: ${err.message}`)
  }
}
if (added) writeFileSync(EXTRA_FILE, JSON.stringify(extra).replace(/\],/g, '],\n') + '\n')
console.log(`${added} added`)
