// Keeps the "computed" Daily Top 10 days (highest market values / most career goals+assists of
// still-active players) fresh. Those lists used to be built weeks ahead and then drifted away from the data.
// This script rebuilds them from src/data/players.json shortly before the day they are shown:
//   - every row whose source_primary starts with COMPUTED_SOURCE and whose date lies in (today, today+AHEAD]
//   - the title decides what is computed (see parseSpec)
// It rewrites src/data/daily_top10.json and, when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set,
// updates the matching future rows in Supabase (never today or the past).
//
// Usage: node scripts/refresh-computed-top10.mjs [--ahead 2] [--dry] [--assign 2027-02-11="Most career assists among active players"]
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const here = path.dirname(fileURLToPath(import.meta.url))
const FILE = path.join(here, '../src/data/daily_top10.json')
const COMPUTED_SOURCE = 'Computed from players.json (Transfermarkt data), refreshed before the day'
const args = process.argv.slice(2)
const dry = args.includes('--dry')
const aheadI = args.indexOf('--ahead')
const AHEAD = aheadI >= 0 ? parseInt(args[aheadI + 1], 10) : 2
const assigns = args.map((a, i) => (args[i - 1] === '--assign' ? a : null)).filter(Boolean)

const berlinToday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(new Date())
const addDays = (s, n) => {
  const d = new Date(s + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

const players = JSON.parse(readFileSync(path.join(here, '../src/data/players.json'), 'utf8'))
const active = players.filter((p) => p.status !== 'retired')

function parseSpec(title) {
  let m = /^Most career (goals|assists) among active players$/.exec(title)
  if (m) return { key: m[1] === 'goals' ? 'career_goals' : 'career_assists', filter: () => true, hint: `Sorted by career ${m[1]}, highest to lowest` }
  m = /^(.+?)'s? highest market values \(still active\)$/.exec(title)
  if (m) return { key: 'market_value_eur', filter: (p) => p.nationality === m[1], hint: 'Sorted by market value, highest to lowest' }
  return null
}

function build(spec) {
  const pool = active.filter(spec.filter).filter((p) => Number.isFinite(p[spec.key]) && p[spec.key] > 0)
  const sorted = [...pool].sort((a, b) => b[spec.key] - a[spec.key])
  if (sorted.length < 11) return { error: 'pool too small' }
  // A tie across the 10th/11th place would make the list ambiguous.
  if (sorted[9][spec.key] === sorted[10][spec.key]) return { error: 'tie at place 10/11' }
  return { entries: sorted.slice(0, 10).map((p, i) => ({ rank: i + 1, name: p.name })) }
}

const days = JSON.parse(readFileSync(FILE, 'utf8'))
const changed = []

for (const a of assigns) {
  const [date, ...rest] = a.split('=')
  const title = rest.join('=').replace(/^"|"$/g, '')
  const row = days.find((d) => d.date === date)
  if (!row) throw new Error('no row for ' + date)
  if (date <= berlinToday) throw new Error('refusing to touch today or the past: ' + date)
  const spec = parseSpec(title)
  if (!spec) throw new Error('unknown title: ' + title)
  row.title = title
  row.sort_hint = spec.hint
  row.source_primary = COMPUTED_SOURCE
  row.source_secondary = null
  row.question_type = row.question_type
  if (!row.question_type) delete row.question_type
  row.also_ran = row.also_ran
  if (row.also_ran === undefined) delete row.also_ran
}

for (const row of days) {
  if (row.date <= berlinToday || row.date > addDays(berlinToday, Math.max(AHEAD, assigns.length ? 400 : 0))) continue
  if (row.source_primary !== COMPUTED_SOURCE) continue
  const spec = parseSpec(row.title)
  if (!spec) continue
  const r = build(spec)
  if (r.error) {
    console.log(`SKIP ${row.date} ${row.title}: ${r.error}`)
    continue
  }
  const same = JSON.stringify(row.entries.map((e) => e.name)) === JSON.stringify(r.entries.map((e) => e.name))
  if (!same || row.verified_date !== berlinToday || assigns.length) {
    row.entries = r.entries
    row.verified_date = berlinToday
    row.sort_hint = spec.hint
    changed.push(row)
    console.log(`${same ? 'verified' : 'UPDATED '} ${row.date} ${row.title}`)
  }
}

if (!changed.length) {
  console.log('nothing to refresh')
  process.exit(0)
}
if (dry) process.exit(0)
writeFileSync(FILE, JSON.stringify(days, null, 1))

const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (url && key) {
  const { createClient } = await import('@supabase/supabase-js')
  const supabase = createClient(url, key)
  for (const row of changed) {
    const { error } = await supabase
      .from('daily_challenges')
      .update({
        title: row.title,
        entries: row.entries,
        sort_hint: row.sort_hint,
        source_primary: row.source_primary,
        source_secondary: null,
        verified_date: row.verified_date,
      })
      .eq('date', row.date)
      .gt('date', berlinToday)
    if (error) {
      console.error('DB update failed for', row.date, error.message)
      process.exitCode = 1
    }
  }
  console.log(`DB: ${changed.length} future row(s) updated`)
}
