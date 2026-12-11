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
const createPost = async (e, dueAt, withCover = true) => {
  const meta = e.service === 'instagram' ? `metadata: { instagram: { type: ${e.kind === 'video' ? 'reel' : 'post'}, shouldShareToFeed: true } }, ` : ''
  const cover = withCover && Number.isFinite(e.thumbnailOffset)
  const assets = e.kind === 'video' ? `{ video: { url: ${gql(e.url)}${cover ? `, metadata: { thumbnailOffset: ${Math.round(e.thumbnailOffset)} }` : ''} } }` : e.urls.map((u) => `{ image: { url: ${gql(u)} } }`).join(', ')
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
