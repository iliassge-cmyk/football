// Keeps the Minefield stocked with fresh days, built only from the app's own player data (src/data/players.json, updated weekly) - runs in
// GitHub Actions (.github/workflows/auto-challenges.yml), no laptop and no approval needed.
//
// Every question is a fact that is stored for each single player (career goals / assists, market value, birth year, position, retired or not).
// A mine is a player whose own number clearly misses the line (margin on both sides), so it never depends on who is NOT in the database
// and small data errors cannot flip an answer. Only well-known players are used (retired, or market value of 12M and more).
//
// Usage: node scripts/generate-minefield-from-data.mjs [--ahead 45] [--dry]
//   --ahead N   every day from today until today+N gets a challenge (days that already have one are left alone)
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const AHEAD = Number(args.includes('--ahead') ? args[args.indexOf('--ahead') + 1] : 45)
const DRY = args.includes('--dry')
const dataDir = path.join(here, '../src/data')
const readJson = (f) => JSON.parse(readFileSync(path.join(dataDir, f), 'utf8'))
const players = readJson('players.json')
const categories = readJson('minefield_categories.json')
const daily = readJson('minefield_daily.json')

const berlin = (offset = 0) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(new Date(Date.now() + offset * 864e5))
const today = berlin(0)
const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10)

// seeded random: the same day gives the same result, a new day a new one
let seed = Number(today.replace(/-/g, '')) % 2147483647
const rnd = () => ((seed = (Math.imul(seed ^ (seed >>> 15), 2246822507) + 0x9e3779b9) >>> 0) / 4294967296)
const shuffle = (a) => {
  const x = [...a]
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[x[i], x[j]] = [x[j], x[i]]
  }
  return x
}

// ---- the pool: well-known players with complete numbers -----------------------------------------------------------------------
const retired = (p) => p.status === 'retired'
const mv = (p) => (Number.isFinite(p.market_value_eur) ? p.market_value_eur : 0)
const posClass = (s) => {
  const t = String(s ?? '').toLowerCase()
  if (/keeper|^gk$/.test(t)) return 'GK'
  if (/back|defend|^df$/.test(t)) return 'DF'
  if (/midfield|^mf$/.test(t)) return 'MF'
  if (/forward|striker|winger|^fw$/.test(t)) return 'FW'
  return null
}
const known = players.filter((p) => (retired(p) || mv(p) >= 12e6) && Number.isFinite(p.career_goals) && Number.isFinite(p.career_assists) && posClass(p.position))
const birthYear = (p) => Number(String(p.born ?? '').slice(0, 4)) || null
const fame = (p) => mv(p) / 1e6 + p.career_goals / 8 + p.career_assists / 8

// ---- question templates ------------------------------------------------------------------------------------------------------------
// each returns { title, safe: [{p, v}], mines: [{p, v}] } or null
const fmtEur = (n) => `€${Math.round(n / 1e6)}M`
const scopeWord = { all: '', active: 'Active ', retired: 'Retired ' }
const scopeOk = (scope) => (p) => scope === 'all' || (scope === 'active' ? !retired(p) : retired(p))
const posWord = { DF: 'Defenders', MF: 'Midfielders', FW: 'Forwards' }

function statQuestion(field, unit, T, scope, pos) {
  const ok = scopeOk(scope)
  const inScope = known.filter((p) => ok(p) && posClass(p.position) !== 'GK' && (!pos || posClass(p.position) === pos))
  const subject = (pos ? `${scopeWord[scope]}${posWord[pos].toLowerCase()}` : `${scopeWord[scope]}players`).replace(/^./, (c) => c.toUpperCase())
  return {
    title: `${subject} with ${T}+ career ${unit}`,
    safe: inScope.filter((p) => p[field] >= Math.ceil(T * 1.12)).map((p) => ({ p, v: `${p[field]} ${unit}` })),
    mines: inScope.filter((p) => p[field] <= Math.floor(T * 0.82) && p[field] >= T * 0.45).map((p) => ({ p, v: `${p[field]} ${unit}` })),
  }
}
function valueQuestion(M, pos) {
  const act = known.filter((p) => !retired(p) && mv(p) > 0 && (!pos || posClass(p.position) === pos))
  return {
    title: `${pos ? posWord[pos] : 'Players'} worth €${M}M or more`,
    safe: act.filter((p) => mv(p) >= M * 1.12e6).map((p) => ({ p, v: fmtEur(mv(p)) })),
    mines: act.filter((p) => mv(p) <= M * 0.86e6 && mv(p) >= M * 0.5e6).map((p) => ({ p, v: fmtEur(mv(p)) })),
  }
}
function bornQuestion(decade) {
  const withYear = known.filter((p) => birthYear(p))
  const inDecade = (y) => y >= decade && y <= decade + 9
  return {
    title: `Players born in the ${decade}s`,
    safe: withYear.filter((p) => inDecade(birthYear(p))).map((p) => ({ p, v: String(birthYear(p)) })),
    mines: withYear.filter((p) => { const y = birthYear(p); return (y >= decade - 7 && y < decade) || (y > decade + 9 && y <= decade + 16) }).map((p) => ({ p, v: String(birthYear(p)) })),
  }
}
function activeBornBefore(year) {
  const act = known.filter((p) => !retired(p) && birthYear(p))
  return {
    title: `Active players born before ${year}`,
    safe: act.filter((p) => birthYear(p) < year - 1).map((p) => ({ p, v: String(birthYear(p)) })),
    mines: act.filter((p) => birthYear(p) >= year + 1 && birthYear(p) <= year + 7).map((p) => ({ p, v: String(birthYear(p)) })),
  }
}
function moreAssistsThanGoals(scope) {
  const ok = scopeOk(scope)
  const pool = known.filter((p) => ok(p) && posClass(p.position) !== 'GK')
  return {
    title: `${scopeWord[scope]}${scope === 'all' ? 'Players' : 'players'} with more career assists than goals`,
    safe: pool.filter((p) => p.career_assists >= 80 && p.career_assists - p.career_goals >= 20).map((p) => ({ p, v: `${p.career_assists} assists, ${p.career_goals} goals` })),
    mines: pool.filter((p) => p.career_goals >= 80 && p.career_goals - p.career_assists >= 20).map((p) => ({ p, v: `${p.career_assists} assists, ${p.career_goals} goals` })),
  }
}

const families = {
  goals: [],
  assists: [],
  value: [],
  born: [],
  mixed: [],
}
for (const scope of ['all', 'active', 'retired']) {
  for (const T of [75, 100, 125, 150, 175, 200, 225, 250, 275, 300, 350, 400, 450, 500, 600]) families.goals.push(() => statQuestion('career_goals', 'goals', T, scope, null))
  for (const T of [40, 50, 60, 75, 90, 100, 125, 150, 175, 200, 250]) families.assists.push(() => statQuestion('career_assists', 'assists', T, scope, null))
}
// Only forwards get their own position questions: the position label of defenders and midfielders is too loose in the data (a player listed as defender may be a midfielder)
for (const [pos, list] of [['FW', [150, 200, 300]]]) {
  for (const T of list) families.goals.push(() => statQuestion('career_goals', 'goals', T, 'all', pos))
}
for (const [pos, list] of [['FW', [75, 100, 150]]]) {
  for (const T of list) families.assists.push(() => statQuestion('career_assists', 'assists', T, 'all', pos))
}
for (const M of [40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 150]) families.value.push(() => valueQuestion(M, null))
for (const [pos, list] of [['FW', [60, 80, 100]]]) for (const M of list) families.value.push(() => valueQuestion(M, pos))
for (const d of [1970, 1980, 1990, 2000]) families.born.push(() => bornQuestion(d))
for (const y of [1986, 1988, 1990, 1992, 1994]) families.born.push(() => activeBornBefore(y))
for (const scope of ['all', 'active', 'retired']) families.mixed.push(() => moreAssistsThanGoals(scope))

// ---- pick days ---------------------------------------------------------------------------------------------------------------------
const usedTitles = new Set(categories.map((c) => c.title))
const wantDates = []
const haveDates = new Set(daily.map((d) => d.date))
for (let i = 0; i <= AHEAD; i++) {
  const d = addDays(today, i)
  if (!haveDates.has(d)) wantDates.push(d)
}
if (!wantDates.length) {
  console.log(`Minefield already has a challenge for every day until ${addDays(today, AHEAD)} - nothing to do.`)
  process.exit(0)
}

const pickTiles = (list, n, topShare) => {
  const sorted = [...list].sort((a, b) => fame(b.p) - fame(a.p))
  const pool = sorted.slice(0, Math.max(n + 4, Math.ceil(sorted.length * topShare)))
  return shuffle(pool).slice(0, n)
}

const order = shuffle(Object.keys(families))
const made = []
let familyIdx = 0
let prevFamily = null
for (const date of wantDates) {
  let done = false
  for (let tries = 0; tries < order.length && !done; tries++) {
    const fam = order[(familyIdx + tries) % order.length]
    if (fam === prevFamily) continue
    for (const make of shuffle(families[fam])) {
      const q = make()
      if (usedTitles.has(q.title) || q.safe.length < 14 || q.mines.length < 9) continue
      const safe = pickTiles(q.safe, 10, 0.8)
      const safeNames = new Set(safe.map((s) => s.p.name))
      const mines = pickTiles(q.mines.filter((m) => !safeNames.has(m.p.name)), 6, 0.9)
      if (safe.length < 10 || mines.length < 6) continue
      const tiles = [...safe.map((s) => ({ name: s.p.name, meets_criteria: true, actual_value: s.v })), ...mines.map((m) => ({ name: m.p.name, meets_criteria: false, actual_value: m.v }))]
      if (new Set(tiles.map((t) => t.name)).size !== 16) continue
      usedTitles.add(q.title)
      made.push({ date, title: q.title, criteria_description: null, tiles, source: 'TopBin player database (players.json)', verified_date: today })
      prevFamily = fam
      familyIdx = (familyIdx + tries + 1) % order.length
      done = true
      break
    }
  }
  if (!done) console.warn(`::warning::No new question left for ${date} (the template pool is used up) - add templates or run the monthly research.`)
}

for (const m of made) console.log(`${m.date}  ${m.title}  (safe e.g. ${m.tiles[0].name} ${m.tiles[0].actual_value}; mine e.g. ${m.tiles[10].name} ${m.tiles[10].actual_value})`)
console.log(`${made.length} of ${wantDates.length} missing day(s) filled${DRY ? ' (dry run, nothing written)' : ''}`)
if (!DRY && made.length) {
  writeFileSync(path.join(dataDir, 'minefield_categories.json'), JSON.stringify([...categories, ...made.map(({ date, ...c }) => c)], null, 1) + '\n')
  writeFileSync(path.join(dataDir, 'minefield_daily.json'), JSON.stringify([...daily, ...made], null, 1) + '\n')
}
