// Cloud poster (GitHub Action .github/workflows/cloud-post.yml, every 30 minutes): hands the queued posts over to Buffer, no laptop needed.
//
// The queue lives in the R2 bucket: marketing/buffer-lib.mjs (cloud.queue = true in buffer.config.json) writes one JSON file per post to
// queue/pending/ instead of calling Buffer. Every run:
//   - posts that are due within the next 30 hours are created in Buffer (Buffer keeps max 10 scheduled posts per channel, so later ones wait)
//   - posts whose time has passed meanwhile are moved to "now + 12 min" (the next one 25 minutes later), but never later than 22:30 Berlin time;
//     posts that are more than 10 hours late are dropped (queue/expired/)
//   - posted ones move to queue/done/, hopeless ones (6 failed tries) to queue/failed/ and you get a Telegram message
//   - a Telegram warning when the queue holds less than 3 days of posts (the laptop that fills it has been off for too long)
// Without the secrets it does nothing (so a half-configured repository never fails).
//
// Environment: BUFFER_API_KEY, BUFFER_API_KEY_SISTER, R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET,
//              TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID (optional, for messages)
// Usage: node scripts/cloud-post.mjs [--dry-run]
import { createHash } from 'node:crypto'
import { DeleteObjectCommand, GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'

const DRY = process.argv.includes('--dry-run')
const env = process.env
if (!env.R2_ENDPOINT || !env.R2_ACCESS_KEY_ID || !env.R2_SECRET_ACCESS_KEY || !env.R2_BUCKET || !env.BUFFER_API_KEY) {
  console.log('::notice::Secrets are not set yet (BUFFER_API_KEY, R2_*): nothing to do.')
  process.exit(0)
}
const s3 = new S3Client({ region: 'auto', endpoint: env.R2_ENDPOINT, credentials: { accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY } })
const Bucket = env.R2_BUCKET

const gql = (s) => JSON.stringify(s)
const HORIZON_MS = 30 * 3600_000
const LATE_GIVE_UP_MS = 10 * 3600_000
const MAX_TRIES = 6

const blocked = new Set() // keys / channels that refused for this run
async function buffer(keyEnv, query) {
  const key = env[keyEnv]
  if (!key) throw Object.assign(new Error(`${keyEnv} is not set`), { fatal: true })
  const resp = await fetch('https://api.buffer.com', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }, body: JSON.stringify({ query }), signal: AbortSignal.timeout(30_000) })
  const body = await resp.json().catch(() => ({}))
  if (!resp.ok || body.errors) {
    const e = new Error(`Buffer API: ${resp.status} ${JSON.stringify(body.errors ?? body).slice(0, 400)}`)
    e.status = resp.status
    throw e
  }
  return body.data
}
const META = {
  instagram: (e) => `instagram: { type: ${e.kind === 'video' ? 'reel' : 'post'}, shouldShareToFeed: true }`,
  youtube: (e) => `youtube: { title: ${gql(e.title ?? 'Football quiz')}, privacy: public, categoryId: "17", madeForKids: false, notifySubscribers: true, type: short }`,
  facebook: (e) => `facebook: { type: ${e.kind === 'video' ? 'reel' : 'post'} }`,
}
const createPost = async (e, dueAt, withCover = true) => {
  const meta = META[e.service] ? `metadata: { ${META[e.service](e)} }, ` : ''
  const cover = withCover && Number.isFinite(e.thumbnailOffset)
  const assets = e.kind === 'video' ? `{ video: { url: ${gql(e.url)}${cover ? `, metadata: { thumbnailOffset: ${Math.round(e.thumbnailOffset)} }` : ''} } }` : (e.urls ?? []).map((u) => `{ image: { url: ${gql(u)} } }`).join(', ')
  const data = await buffer(e.keyEnv, `mutation { createPost(input: { text: ${gql(e.text)}, channelId: ${gql(e.channelId)}, schedulingType: automatic, mode: customScheduled, dueAt: ${gql(dueAt)}, ${meta}assets: [${assets}] }) { ... on PostActionSuccess { post { id dueAt } } ... on MutationError { message } } }`)
  if (data.createPost.message) {
    if (cover && !/limit/i.test(data.createPost.message)) return createPost(e, dueAt, false) // a channel that does not take a cover gets the video without
    throw new Error(data.createPost.message)
  }
  return data.createPost.post
}

// ---- R2 helpers ------------------------------------------------------------------------------------------------------------------
async function list(prefix) {
  const out = []
  let token
  do {
    const r = await s3.send(new ListObjectsV2Command({ Bucket, Prefix: prefix, ContinuationToken: token }))
    out.push(...(r.Contents ?? []).map((o) => o.Key))
    token = r.NextContinuationToken
  } while (token)
  return out
}
const getJson = async (Key) => JSON.parse(await (await s3.send(new GetObjectCommand({ Bucket, Key }))).Body.transformToString())
const putJson = (Key, o) => s3.send(new PutObjectCommand({ Bucket, Key, Body: JSON.stringify(o), ContentType: 'application/json' }))
const del = (Key) => s3.send(new DeleteObjectCommand({ Bucket, Key }))
const move = async (Key, folder, o) => {
  await putJson(`queue/${folder}/${Key.split('/').pop()}`, o)
  await del(Key)
}

async function telegram(text) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return
  await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text, disable_web_page_preview: true }) }).catch(() => {})
}

const berlinHm = (ms) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(ms))
const berlinDay = (ms = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(new Date(ms))

// ---- run -------------------------------------------------------------------------------------------------------------------------
const keys = (await list('queue/pending/')).filter((k) => k.endsWith('.json')).sort()
const now = Date.now()
const entries = []
for (const Key of keys) entries.push({ Key, e: await getJson(Key) })
entries.sort((a, b) => Date.parse(a.e.dueAt) - Date.parse(b.e.dueAt))
console.log(`${entries.length} post(s) in the queue`)

// ---- mirror to further networks ---------------------------------------------------------------------------------------------------
// Every Instagram video and every TikTok quiz carousel is copied once to the YouTube / Facebook / Threads / Bluesky channels that are
// connected in any Buffer account whose key is set (BUFFER_API_KEY, BUFFER_API_KEY_SISTER, BUFFER_API_KEY_3 ...). Nothing is configured
// by hand: connect a channel in Buffer and the next run finds it. The channel list is cached in R2 for 6 hours (one request per key).
const MIRROR_TO = { video: ['youtube', 'facebook', 'threads', 'bluesky'], carousel: ['facebook', 'threads', 'bluesky'], text: ['threads', 'bluesky'] }
const MIRROR_FROM = { video: 'instagram', carousel: 'tiktok', text: 'twitter' }
async function mirrorChannels() {
  const Key = 'queue/channels.json'
  try {
    const c = await getJson(Key)
    if (now - Date.parse(c.at) < 6 * 3600_000) return c.channels
  } catch {}
  const channels = {}
  for (const keyEnv of Object.keys(env).filter((k) => /^BUFFER_API_KEY/.test(k) && env[k]).sort()) {
    try {
      const { account } = await buffer(keyEnv, '{ account { organizations { id } } }')
      for (const o of account.organizations) {
        const d = await buffer(keyEnv, `{ channels(input: { organizationId: "${o.id}" }) { id service isQueuePaused } }`)
        for (const ch of d.channels) if (!ch.isQueuePaused && !channels[ch.service]) channels[ch.service] = { keyEnv, channelId: ch.id }
      }
    } catch (err) { console.log(`channel list failed for ${keyEnv}: ${String(err.message).slice(0, 120)}`) }
  }
  if (!DRY) await putJson(Key, { at: new Date().toISOString(), channels })
  return channels
}
const BRAND = /topbingames\.com(?![/\w?])/g
function adapt(e, service) {
  const link = `topbingames.com/?utm_source=${service}`
  let text = service === 'youtube' ? e.text : e.text.replace(BRAND, link)
  const first = e.text.split('\n')[0].replace(/#\w+/g, '').trim()
  if (service === 'bluesky' && e.kind === 'text') text = text.length <= 300 ? text : `${text.slice(0, 296)}...`
  else if (service === 'bluesky') {
    // 300 characters: first line, the link and two tags
    text = `${first.slice(0, 220)}\n\nPlay free: ${link}\n\n#football #footballquiz`
  }
  const out = { ...e, service, text, mirrorOf: e.channelId, tries: 0, lastError: undefined }
  if (service === 'youtube') out.title = `${first.slice(0, 90)} #shorts`
  if (e.kind === 'carousel') out.urls = e.urls.slice(0, service === 'bluesky' ? 4 : 10)
  return out
}
const mirrorChannelsFor = async () => {
  const sources = entries.filter(({ e }) => !e.mirrorOf && MIRROR_FROM[e.kind] === e.service && Date.parse(e.dueAt) <= now + HORIZON_MS)
  if (!sources.length) return
  const channels = await mirrorChannels()
  const wanted = new Set(Object.values(MIRROR_TO).flat())
  if (!Object.keys(channels).some((s) => wanted.has(s))) return
  const known = new Set([...(await list('queue/pending/')), ...(await list('queue/done/')), ...(await list('queue/failed/')), ...(await list('queue/expired/'))].map((k) => k.split('/').pop()))
  for (const { e } of sources) {
    const media = e.url ?? e.urls?.[0] ?? e.text
    for (const service of MIRROR_TO[e.kind]) {
      const ch = channels[service]
      if (!ch) continue
      const name = `mirror-${service}-${createHash('sha1').update(media).digest('hex').slice(0, 12)}.json`
      if (known.has(name)) continue // same video already mirrored (Instagram and TikTok share it)
      known.add(name)
      const m = { ...adapt(e, service), keyEnv: ch.keyEnv, channelId: ch.channelId, label: `${service} ${e.kind} (mirror)` }
      if (DRY) { console.log(`[dry] would mirror ${e.kind} to ${service} for ${e.dueAt}`); continue }
      await putJson(`queue/pending/${name}`, m)
      entries.push({ Key: `queue/pending/${name}`, e: m })
      console.log(`mirrored ${e.kind} to ${service} for ${e.dueAt}`)
    }
  }
  entries.sort((a, b) => Date.parse(a.e.dueAt) - Date.parse(b.e.dueAt))
}
await mirrorChannelsFor()

const lateSlot = new Map() // channel -> number of late posts moved this run
const problems = []
let scheduled = 0
for (const { Key, e } of entries) {
  const due = Date.parse(e.dueAt)
  const channelKey = `${e.keyEnv}:${e.channelId}`
  if (due > now + HORIZON_MS) continue
  if (blocked.has(e.keyEnv) || blocked.has(channelKey)) continue
  let dueAt = e.dueAt
  if (due < now + 10 * 60_000) {
    // late: the planned time has passed (or is too close for Buffer)
    const slot = lateSlot.get(channelKey) ?? 0
    const when = now + (12 + 25 * slot) * 60_000
    if (now - due > LATE_GIVE_UP_MS || berlinDay(when) !== berlinDay(now) || berlinHm(when) > '22:30') {
      problems.push(`⌛ dropped (too late): ${e.label ?? e.service} ${e.dueAt}`)
      if (!DRY) await move(Key, 'expired', { ...e, expiredAt: new Date().toISOString() })
      continue
    }
    lateSlot.set(channelKey, slot + 1)
    dueAt = new Date(when).toISOString()
  }
  if (DRY) {
    console.log(`[dry] would schedule ${e.service} ${e.label ?? ''} at ${dueAt}`)
    continue
  }
  try {
    const post = await createPost(e, dueAt)
    await move(Key, 'done', { ...e, postId: post.id, scheduledFor: post.dueAt ?? dueAt, doneAt: new Date().toISOString() })
    scheduled++
    console.log(`scheduled ${e.service} ${e.label ?? ''} for ${dueAt} (post ${post.id})`)
  } catch (err) {
    const msg = String(err.message)
    if (err.status === 429 || /rate limit/i.test(msg)) { blocked.add(e.keyEnv); console.log(`rate limited (${e.keyEnv}), try again next run`); continue }
    if (/limit/i.test(msg) && /scheduled/i.test(msg)) { blocked.add(channelKey); console.log(`channel full (${e.service} ${e.channelId}), waits`); continue }
    const tries = (e.tries ?? 0) + 1
    console.error(`FAILED ${e.service} ${e.label ?? ''}: ${msg.slice(0, 200)} (try ${tries})`)
    if (tries >= MAX_TRIES) {
      problems.push(`❌ gave up after ${MAX_TRIES} tries: ${e.label ?? e.service} ${e.dueAt}: ${msg.slice(0, 160)}`)
      await move(Key, 'failed', { ...e, tries, lastError: msg.slice(0, 400) })
    } else await putJson(Key, { ...e, tries, lastError: msg.slice(0, 400) })
  }
}

// runway warning, at most once a day
if (!DRY) {
  const remaining = entries.map(({ e }) => Date.parse(e.dueAt)).filter((t) => t > now)
  const lastDue = remaining.length ? Math.max(...remaining) : now
  const days = (lastDue - now) / 86400_000
  if (days < 3) {
    const flag = `queue/alerts/runway-${berlinDay()}.json`
    const seen = await list(flag)
    if (!seen.length) {
      await putJson(flag, { days })
      problems.push(`⚠ The post queue only reaches ${days < 0.1 ? 'today' : `${days.toFixed(1)} more day(s)`}. The laptop that fills it (review bot) has to run, or content is missing.`)
    }
  }
}
// ---- keep R2 inside the free tier (10 GB) ----------------------------------------------------------------------------------
// Once a day: the copies uploaded for posting are deleted after 30 days (Buffer has published them long before) and a warning goes
// out above 8 GB. Only files uploaded after the rule was introduced are touched; everything older stays.
const KEEP_DAYS = 30
const RULE_SINCE = Date.parse('2026-12-09T00:00:00Z')
const TEMPORARY = new RegExp('^(gp|mine|quiz|six|value|triple|queue/done|queue/expired|queue/alerts)/')
const cleanupFlag = `queue/alerts/cleanup-${berlinDay()}.json`
if (!DRY && !(await list(cleanupFlag)).length) {
  const objects = []
  let token
  do {
    const r = await s3.send(new ListObjectsV2Command({ Bucket, ContinuationToken: token }))
    objects.push(...(r.Contents ?? []))
    token = r.NextContinuationToken
  } while (token)
  const waiting = JSON.stringify(await Promise.all((await list('queue/pending/')).map(getJson))) // never delete what still has to be posted
  const old = objects.filter((o) => TEMPORARY.test(o.Key) && o.LastModified.getTime() >= RULE_SINCE && now - o.LastModified.getTime() > KEEP_DAYS * 864e5 && !waiting.includes(o.Key))
  for (const o of old) await del(o.Key)
  const gb = (objects.reduce((a, o) => a + o.Size, 0) - old.reduce((a, o) => a + o.Size, 0)) / 1e9
  console.log(`storage: ${gb.toFixed(2)} GB of 10 GB free, ${old.length} old file(s) removed`)
  if (gb > 8) problems.push(`⚠ R2 storage is at ${gb.toFixed(1)} GB; the free tier ends at 10 GB.`)
  await putJson(cleanupFlag, { gb, removed: old.length })
}

if (problems.length) await telegram(`☁ Cloud poster:\n${problems.join('\n')}`)
console.log(`done: ${scheduled} scheduled, ${problems.length} problem(s)`)
