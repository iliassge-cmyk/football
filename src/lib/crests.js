// Small club crests (public/assets/crests, built by marketing/build-site-data.mjs). A club without a crest returns null.
import crests from '../data/crests.json'
import { canonicalClub } from './clubAlias'

const key = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

export function crestUrl(club) {
  if (!club) return null
  const clean = String(club).replace(/\s*\(retired\)$/i, '')
  const file = crests[key(clean)] ?? crests[key(canonicalClub(clean))]
  return file ? `/assets/crests/${file}.png` : null
}
