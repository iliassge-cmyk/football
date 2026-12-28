// Merge duplicate clubs in the master table: the second id disappears and becomes an alias of the first; players, transfers and matches follow.
//   node scripts/merge-clubs.mjs
// Also marks national teams (they are in matches.json) with type "national_team" so they are not mistaken for clubs.
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const J = (f) => JSON.parse(readFileSync(f, 'utf8'))
const W = (f, d) => writeFileSync(f, JSON.stringify(d, null, 2) + '\n')
// [keep, drop] - only ever the same real club. Similar names of different clubs (Paris FC, Granada 74, Atalanta ...) do not belong here.
const MERGE = [
  ['paris-saint-germain', 'psg'], ['psv-eindhoven', 'psv'],
  // 2026-12-28: the transfers used short names, the squads Transfermarkt's
  ['deportivo-alaves', 'alaves'], ['rsc-anderlecht', 'anderlecht'], ['ascoli-calcio', 'ascoli-picchio'], ['fc-girondins-bordeaux', 'bordeaux'],
  ['botafogo-de-futebol-e-regatas', 'botafogo'], ['brescia', 'brescia-calcio-2025'], ['cf-montreal', 'montreal-impact'], ['royal-charleroi-sc', 'charleroi'],
  ['club-brugge-kv', 'club-brugge'], ['sport-club-corinthians-paulista', 'corinthians'], ['coventry-city', 'coventry'], ['gnk-dinamo-zagreb', 'dinamo-zagreb'],
  ['ssc-bari', 'fc-bari-1908'], ['kaa-gent', 'gent'], ['guangzhou-fc', 'guangzhou-evergrande-taobao'], ['guangzhou-fc', 'guangzhou-fc-1954-2024'],
  ['krc-genk', 'rc-genk'], ['fc-nordsj-lland', 'nordsjaelland'], ['novara-fc', 'novara-calcio-1908'], ['sociedade-esportiva-palmeiras', 'palmeiras'],
  ['us-salernitana-1919', 'salernitana'], ['uc-sampdoria', 'sampdoria'], ['shanghai-shenhua', 'shanghai-greenland-shenhua'], ['spal', 'spal-2013'],
  ['swansea-city', 'swansea'], ['ca-velez-sarsfield', 'velez-sarsfield'], ['wigan-athletic', 'wigan'], ['borussia-monchengladbach', 'borussia-m-gladbach'],
  ['hertha-bsc', 'hertha-berlin'], ['olympique-lyon', 'olympique-lyonnais'], ['red-bull-new-york', 'new-york-red-bulls'], ['red-bull-new-york', 'new-york-new-jersey-metrostars'],
  ['al-hilal-sfc', 'al-hilal-riyadh'], ['al-qadsiah-fc', 'al-qadisiya'], ['union-saint-gilloise', 'ru-saint-gilles'],
]
// other spellings that are used in questions (id -> names)
const SPELLINGS = {
  'leeds-united': ['Leeds'], 'leicester-city': ['Leicester'], 'newcastle-united': ['Newcastle'], 'tottenham-hotspur': ['Tottenham'], 'west-ham-united': ['West Ham'],
  'montpellier-hsc': ['Montpellier'], 'fc-sochaux-montbeliard': ['Sochaux'], 'real-valladolid-cf': ['Real Valladolid'], 'al-ahli-jeddah': ['Al-Ahli SFC'],
}
const NATIONAL = ['Belgium', 'England', 'France', 'Germany', 'Italy', 'Netherlands', 'Portugal', 'Spain', 'West Germany', 'Czech Republic', 'Czechoslovakia', 'Iceland', 'Soviet Union', 'Wales', 'Yugoslavia', 'Soccer Aid World XI']

const clubs = J(`${R}/src/data/clubs.json`), players = J(`${R}/src/data/players.json`), transfers = J(`${R}/src/data/transfers.json`), matches = J(`${R}/src/data/matches.json`), deep = J(`${R}/src/data/players_deep.json`)
let moved = 0
for (const [keepId, dropId] of MERGE) {
  const keep = clubs.find((c) => c.id === keepId), drop = clubs.find((c) => c.id === dropId)
  if (!keep || !drop) { console.log('skip', keepId, dropId); continue }
  keep.aliases = [...new Set([...keep.aliases, drop.name, ...drop.aliases])].sort()
  keep.logo ??= drop.logo
  if (keep.lon == null && drop.lon != null) { keep.lon = drop.lon; keep.lat = drop.lat }
  clubs.splice(clubs.indexOf(drop), 1)
  for (const p of players) if (p.club_id === dropId) { p.club = keep.name; p.club_id = keepId; moved++ }
  for (const p of [...players, ...deep]) {
    if (p.clubs?.includes(dropId)) { p.clubs = [...new Set(p.clubs.map((c) => (c === dropId ? keepId : c)))]; moved++ }
    if (p.club === drop.name) p.club = keep.name
  }
  for (const t of transfers) for (const [f, i] of [['from_club', 'from_club_id'], ['to_club', 'to_club_id']]) if (t[i] === dropId) { t[f] = keep.name; t[i] = keepId; moved++ }
  for (const m of matches) for (const [f, i] of [['home_team', 'home_id'], ['away_team', 'away_id']]) if (m[i] === dropId) { m[f] = keep.name; m[i] = keepId; moved++ }
  console.log(`merged "${drop.name}" into "${keep.name}"`)
}
for (const [id, names] of Object.entries(SPELLINGS)) {
  const c = clubs.find((x) => x.id === id)
  if (c) c.aliases = [...new Set([...c.aliases, ...names])].sort()
  else console.log('no club', id)
}
// a player's club always in the master spelling ("FC Bayern Munich" -> "Bayern Munich")
const byName = new Map(clubs.flatMap((c) => [c.name, ...c.aliases].map((n) => [n, c])))
for (const p of [...players, ...deep]) {
  const c = byName.get(p.club)
  if (c && (p.club !== c.name || (p.club_id && p.club_id !== c.id))) { p.club = c.name; if (p.club_id) p.club_id = c.id; moved++ }
}
for (const c of clubs) if (NATIONAL.includes(c.name)) c.type = 'national_team'
console.log('references moved:', moved, '| clubs now:', clubs.length, '| national teams marked:', clubs.filter((c) => c.type === 'national_team').length)
W(`${R}/src/data/clubs.json`, clubs); W(`${R}/src/data/players.json`, players); W(`${R}/src/data/transfers.json`, transfers); W(`${R}/src/data/matches.json`, matches)
writeFileSync(`${R}/src/data/players_deep.json`, '[\n' + deep.map((p) => JSON.stringify(p)).join(',\n') + '\n]\n')
console.log('now run: node scripts/check-names.mjs --write')
