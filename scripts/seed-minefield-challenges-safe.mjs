// Automated-cron variant of seed-minefield-challenges.mjs - see
// seed-daily-challenges-safe.mjs for the full rationale (insert-only,
// never overwrites an already-seeded date). The committed minefield_daily.json
// is the schedule: this script does NOT recompute dates (doing so put
// unscheduled categories on future days and blocked the real questions).
//
// Usage:
//   SUPABASE_URL="https://[ref].supabase.co" \
//   SUPABASE_SERVICE_ROLE_KEY="..." \
//     node scripts/seed-minefield-challenges-safe.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const supabaseUrl = process.env.SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !serviceRoleKey) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.')
  process.exit(1)
}

const days = JSON.parse(readFileSync(path.join(__dirname, '../src/data/minefield_daily.json'), 'utf8'))
const supabase = createClient(supabaseUrl, serviceRoleKey)

const rows = days.map((d) => ({
  date: d.date,
  title: d.title,
  criteria_description: d.criteria_description,
  tiles: d.tiles,
  source: d.source,
  verified_date: d.verified_date,
}))

// Repair (2026-12): future days that got one of these two unscheduled questions get the scheduled one instead.
const STRAY = ['Players with 150+ LaLiga goals', 'Players with 50+ international goals']
const today = new Date().toISOString().slice(0, 10)
const stray = await supabase.from('minefield_challenges').select('date, title').gt('date', today).in('title', STRAY)
if (stray.error) {
  console.error('Reading the table failed:', stray.error.message)
  process.exit(1)
}
const wrong = rows.filter((r) => stray.data.some((d) => d.date === r.date && d.title !== r.title))
if (wrong.length) {
  const fixed = await supabase.from('minefield_challenges').upsert(wrong, { onConflict: 'date' }).select('date')
  if (fixed.error) {
    console.error('Repair failed:', fixed.error.message)
    process.exit(1)
  }
}
console.log(`Stray rows found: ${stray.data.map((d) => d.date).join(', ') || '(none)'}; replaced: ${wrong.map((r) => r.date).join(', ') || '(none)'}`)

const { data, error } = await supabase
  .from('minefield_challenges')
  .upsert(rows, { onConflict: 'date', ignoreDuplicates: true })
  .select('date')

if (error) {
  console.error('Seed failed:', error.message)
  process.exit(1)
}

console.log(`Inserted ${data.length} new minefield_challenges row(s): ${data.map((r) => r.date).join(', ') || '(none - all dates already existed)'}`)
