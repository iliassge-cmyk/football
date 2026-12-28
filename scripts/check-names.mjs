// One club (or footballer) must be one answer: finds names that stand in the data twice under two spellings.
//   node scripts/check-names.mjs            report, exit code 1 when something was found
//   node scripts/check-names.mjs --write    first copies every spelling of src/data/clubs.json into the ALIAS table of src/lib/clubAlias.js
// A new pair: same club -> scripts/merge-clubs.mjs (two records) or an alias in clubs.json (one record); two different clubs -> DIFFERENT below.
import { readFileSync, writeFileSync } from 'node:fs'
import { normalizeSearch } from '../src/lib/textNormalize.js'

const file = (f) => new URL(`../src/${f}`, import.meta.url)
const J = (f) => JSON.parse(readFileSync(file(`data/${f}.json`), 'utf8'))
const clubs = J('clubs')

if (process.argv.includes('--write')) {
  const { clubKey } = await import('../src/lib/clubAlias.js')
  const src = readFileSync(file('lib/clubAlias.js'), 'utf8')
  const re = /const ALIAS = (\{[\s\S]*?\n\})/
  const alias = JSON.parse(re.exec(src)[1])
  const own = new Map(clubs.map((c) => [clubKey(c.name), c.name]))
  for (const k of Object.keys(alias)) { // follows merged clubs, drops names that are a club of their own
    const c = clubs.find((x) => x.aliases.includes(alias[k]))
    if (c) alias[k] = c.name
  }
  for (const c of clubs) for (const a of c.aliases) if (own.get(clubKey(a)) !== c.name) {
    if (own.has(clubKey(a))) { console.log(`"${a}" is an alias of ${c.name} and a club of its own`); continue }
    alias[clubKey(a)] = c.name
  }
  const out = Object.fromEntries(Object.entries(alias).sort(([a], [b]) => (a < b ? -1 : 1)))
  writeFileSync(file('lib/clubAlias.js'), src.replace(re, () => `const ALIAS = ${JSON.stringify(out, null, 2)}`))
}

const { canonicalClub, clubKey } = await import('../src/lib/clubAlias.js?fresh')
const { canonicalPlayer } = await import('../src/lib/playerAlias.js')
const players = J('players'), deep = J('players_deep'), extra = J('extra_search_names'), days = J('daily_top10')
const answers = (type) => days.filter((d) => (d.question_type ?? 'player') === type).flatMap((d) => [...d.entries, ...(d.also_ran ?? [])].map((e) => e.name))
const problems = []

// ---- clubs: names that differ only in "FC", a year or a missing word
const DIFFERENT = [
  ['AC Milan', 'Inter Milan'], ['AC Milan', 'Milan Futuro'], ['Granada', 'Granada 74 CF'], ['Independiente', 'Independiente del Valle'], ['Los Angeles FC', 'Los Angeles Galaxy'],
  ['Las Palmas Atlético', 'UD Las Palmas'], ['Paris Saint-Germain', 'Paris Saint-Germain Espoirs'], ['Paris Saint-Germain', 'Paris FC'], ['Paris Saint-Germain Espoirs', 'Paris FC'],
  ['Queens Park Rangers', 'Rangers FC'], ['Racing Club', 'Racing Santander'], ['SC Freiburg', 'SC Freiburg II'], ['Sevilla Atlético', 'Sevilla FC'], ['GNK Dinamo Zagreb', 'NK Zagreb'],
  ['FC Barcelona', 'RCD Espanyol Barcelona'], ['FC Porto', 'Grêmio Foot-Ball Porto Alegrense'], ['Yokohama F. Marinos', 'Yokohama FC'], ['Al Ahli Jeddah', 'Al-Ahli SC'], ['Al Arabi Doha', 'Al-Arabi SC'],
  ['Club América', 'América Football Club (RJ)'],
].map((p) => p.sort().join('|'))
const FILLER = new Set('fc cf ac as sc sv afc ssc ss cd ud rc rcd ogc losc club de futebol football calcio sk jk sd us uc vfl vfb tsg cr ca fk nk bk if gnk kaa krc rsc ssv kv hsc ev f diss the'.split(' '))
const words = (s) => clubKey(s).split(' ').filter((w) => w && !FILLER.has(w) && !/^\d+$/.test(w))
const names = [...new Set([...clubs.filter((c) => c.type !== 'national_team').map((c) => c.name), ...players.map((p) => p.club).filter(Boolean).map((c) => c.replace(/\s*\(retired\)\s*$/i, '')), ...extra.clubs, ...answers('club')].map(canonicalClub))]
for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
  const [a, b] = [words(names[i]), words(names[j])].sort((x, y) => x.length - y.length)
  if (a.length && a.every((w) => b.includes(w)) && !DIFFERENT.includes([names[i], names[j]].sort().join('|'))) problems.push(`club twice?    ${names[i]}  |  ${names[j]}`)
}

// ---- footballers: the same name reordered, or a short name next to the long one
const people = [...players, ...deep]
const sorted = new Map()
for (const p of people) {
  const k = normalizeSearch(canonicalPlayer(p.name)).split(/[^a-z0-9]+/).sort().join(' ')
  const q = sorted.get(k)
  if (q && q.born?.slice(0, 7) === p.born?.slice(0, 7)) problems.push(`player twice?  ${q.name} (${q.id})  |  ${p.name} (${p.id})`)
  sorted.set(k, p)
}
const known = new Set(people.map((p) => normalizeSearch(p.name)))
for (const n of new Set([...answers('player'), ...extra.players])) {
  if (known.has(normalizeSearch(canonicalPlayer(n)))) continue
  const w = normalizeSearch(n).split(/[^a-z0-9]+/)
  const hit = players.find((p) => { const v = normalizeSearch(p.name).split(/[^a-z0-9]+/); return w.length === v.length ? [...w].sort().join() === [...v].sort().join() : w.length === 1 && v.length === 2 && v[0] === w[0] })
  if (hit) problems.push(`answer spelled differently?  ${n}  |  ${hit.name}`)
}

console.log(problems.length ? problems.join('\n') : `names ok (${clubs.length} clubs, ${people.length} footballers)`)
if (problems.length) process.exitCode = 1
