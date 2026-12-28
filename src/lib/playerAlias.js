// The same footballer under two names in questions, answers and the search list -> the name of his record in players.json.
// Only names that mean exactly one person here (no "Leonardo", "Willian" or "Pepe"). scripts/check-names.mjs looks for new ones.
import { normalizeSearch } from './textNormalize.js'

const ALIAS = {
  alisson: 'Alisson Becker',
  bremer: 'Gleison Bremer',
  'bum-kun cha': 'Cha Bum-kun',
  'heung-min son': 'Son Heung-min',
  'kang-in lee': 'Lee Kang-in',
  'min-jae kim': 'Kim Min-jae',
  raul: 'Raúl González',
  ronaldo: 'Ronaldo Nazário',
  xavi: 'Xavi Hernández',
}

export function canonicalPlayer(name) {
  return ALIAS[normalizeSearch(name)] ?? name
}
