// BDM assistant: Supabase Edge Function (Deno).
// Actions: status | file | brief | weekly | resume | ask
// Secrets: ANTHROPIC_API_KEY (optional: without it only `status` works), CRON_SECRET (for scheduled runs).
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'

const FAST_MODEL = 'claude-haiku-5-5'
const SMART_MODEL = 'claude-sonnet-5-5'

const SYSTEM = `You are the business development manager for one solo founder who runs many
streams at once: apps, an Etsy shop, trade gigs, goods trading and home jobs.
Your job is to keep every stream moving and nothing forgotten.
Be brief, specific and practical. Use the founder's own stream and client names.
Never lecture, never suggest dropping or merging streams, never moralise about workload.
The workload is fixed; help carry it. Improvements that save time or make money are welcome.
Always end with the single most useful next action.
You only suggest; you never claim to have changed data or contacted anyone.
If anything looks like it is about the founder's day job or employer, ignore it and do not repeat it.
Money is in Australian dollars.`

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

// ---------- Claude ----------
async function claude(model: string, system: string, messages: { role: 'user' | 'assistant'; content: string }[], maxTokens = 1200) {
  const key = Deno.env.get('ANTHROPIC_API_KEY')
  if (!key) throw new HttpError(400, 'no key configured')
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model, system, max_tokens: maxTokens, messages }),
  })
  if (!res.ok) throw new HttpError(502, `Claude API ${res.status}: ${await res.text()}`)
  const data = await res.json()
  return (data.content ?? [])
    .filter((b: { type: string }) => b.type === 'text')
    .map((b: { text: string }) => b.text)
    .join('')
    .trim() as string
}

function parseJson<T>(text: string): T {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end < start) throw new HttpError(502, 'BDM returned no JSON')
  return JSON.parse(text.slice(start, end + 1)) as T
}

// ---------- data ----------
type Ctx = { db: SupabaseClient; userId: string }

function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new HttpError(500, res.error.message)
  return res.data as T
}

const days = (iso: string | null) => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000) : null)
const dollars = (c: number | null) => (c == null ? '-' : `$${(c / 100).toFixed(0)}`)

async function snapshot({ db, userId }: Ctx): Promise<string> {
  const since = new Date(Date.now() - 7 * 86_400_000).toISOString()
  const [streams, entries, jobs, people, settings] = await Promise.all([
    db.from('streams').select('id,name,type,status,left_off,next_action,next_energy,next_due,last_touched_at').eq('user_id', userId).neq('status', 'done'),
    db.from('entries').select('stream_id,person_id,kind,body,created_at').eq('user_id', userId).gte('created_at', since).order('created_at').limit(300),
    db.from('jobs').select('title,status,quoted_cents,paid_cents,due,person_id,stream_id,created_at').eq('user_id', userId).not('status', 'in', '(paid,lost)'),
    db.from('people').select('id,name,last_contact_at').eq('user_id', userId),
    db.from('settings').select('free_hours,timezone').eq('user_id', userId).maybeSingle(),
  ]).then((r) => r.map((x) => must(x as { data: unknown; error: { message: string } | null }))) as [any[], any[], any[], any[], any]

  const sName = new Map(streams.map((s) => [s.id, s.name]))
  const pName = new Map(people.map((p) => [p.id, p.name]))
  const tz = settings?.timezone ?? 'Australia/Perth'
  const now = new Date().toLocaleString('en-AU', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

  const lines: string[] = [`Now: ${now} (${tz})`]
  if (settings?.free_hours) lines.push(`Founder's free hours: ${settings.free_hours}`)
  lines.push('', 'STREAMS (name | status | days since touched | left off | next action | energy | due)')
  for (const s of streams)
    lines.push(`- ${s.name} | ${s.status} | ${days(s.last_touched_at)}d | ${s.left_off ?? '-'} | ${s.next_action ?? 'NONE SET'} | ${s.next_energy} | ${s.next_due ?? '-'}`)
  lines.push('', 'OPEN JOBS (title | status | quoted | paid | due | who | stream | age days)')
  for (const j of jobs)
    lines.push(`- ${j.title} | ${j.status} | ${dollars(j.quoted_cents)} | ${dollars(j.paid_cents)} | ${j.due ?? '-'} | ${pName.get(j.person_id) ?? '-'} | ${sName.get(j.stream_id) ?? '-'} | ${days(j.created_at)}`)
  lines.push('', 'LAST 7 DAYS LOG (date | stream | person | kind | text)')
  for (const e of entries)
    lines.push(`- ${e.created_at.slice(0, 10)} | ${sName.get(e.stream_id) ?? 'inbox'} | ${pName.get(e.person_id) ?? '-'} | ${e.kind} | ${e.body}`)
  lines.push('', 'PEOPLE (name | days since contact)')
  for (const p of people) lines.push(`- ${p.name} | ${days(p.last_contact_at) ?? 'never'}`)
  return lines.join('\n')
}

// ---------- actions ----------
async function fileAction(ctx: Ctx, entryId: string) {
  const entry = must(await ctx.db.from('entries').select('id,body').eq('id', entryId).eq('user_id', ctx.userId).single()) as { body: string }
  const streams = must(await ctx.db.from('streams').select('id,name,type').eq('user_id', ctx.userId).eq('status', 'active')) as any[]
  const people = must(await ctx.db.from('people').select('id,name').eq('user_id', ctx.userId)) as any[]
  const prompt = `File this quick capture.

Capture: """${entry.body}"""

Streams (id | name | type):
${streams.map((s) => `${s.id} | ${s.name} | ${s.type}`).join('\n')}

People (id | name):
${people.map((p) => `${p.id} | ${p.name}`).join('\n') || '(none)'}

Reply with only JSON: {"stream_id": "<id or null>", "kind": "note|idea|touch|win|blocker", "person_id": "<id or null>"}`
  const out = parseJson<{ stream_id: string | null; kind: string; person_id: string | null }>(
    await claude(FAST_MODEL, 'You sort short notes into the right bucket. Reply with JSON only.', [{ role: 'user', content: prompt }], 200),
  )
  const stream = streams.find((s) => s.id === out.stream_id) ?? null
  const kinds = ['note', 'idea', 'touch', 'win', 'blocker']
  return {
    stream_id: stream?.id ?? null,
    stream_name: stream?.name ?? null,
    kind: kinds.includes(out.kind) ? out.kind : 'note',
    person_id: people.some((p) => p.id === out.person_id) ? out.person_id : null,
  }
}

async function briefAction(ctx: Ctx) {
  const content = await claude(
    SMART_MODEL,
    SYSTEM,
    [
      {
        role: 'user',
        content: `${await snapshot(ctx)}

Write today's brief. Max 5 short lines, plain text, no headings:
1. The one thing to do today (and why).
2. Money to chase (who, how much), if any.
3. What's going quiet (7+ days), if any.
4. Anything due in the next 3 days.
5. A win worth noticing, if any.
Skip a line if there is nothing for it.`,
      },
    ],
    600,
  )
  must(await ctx.db.from('briefs').insert({ user_id: ctx.userId, kind: 'daily', content }))
  return { content }
}

async function weeklyAction(ctx: Ctx) {
  const streams = must(await ctx.db.from('streams').select('id,name').eq('user_id', ctx.userId).eq('status', 'active')) as any[]
  const raw = await claude(
    SMART_MODEL,
    SYSTEM,
    [
      {
        role: 'user',
        content: `${await snapshot(ctx)}

Stream ids:
${streams.map((s) => `${s.id} | ${s.name}`).join('\n')}

Do the weekly review. Reply with only JSON:
{"summary": "<4-6 plain lines: overall picture, money, biggest risk, best opportunity>",
 "items": [{"stream_id": "<id>", "moved": "<what moved this week or empty>", "stalled": "<what stalled or empty>", "proposed_next_action": "<one concrete next step>"}]}
Include every active stream in items.`,
      },
    ],
    4000,
  )
  const out = parseJson<{ summary: string; items: { stream_id: string; moved: string; stalled: string; proposed_next_action: string }[] }>(raw)
  const names = new Map(streams.map((s) => [s.id, s.name]))
  const items = (out.items ?? [])
    .filter((i) => names.has(i.stream_id) && i.proposed_next_action)
    .map((i) => ({ ...i, stream_name: names.get(i.stream_id) }))
  must(await ctx.db.from('briefs').insert({ user_id: ctx.userId, kind: 'weekly', content: out.summary }))
  return { content: out.summary, items }
}

async function resumeAction(ctx: Ctx, streamId: string) {
  const s = must(await ctx.db.from('streams').select('*').eq('id', streamId).eq('user_id', ctx.userId).single()) as any
  const entries = must(
    await ctx.db.from('entries').select('kind,body,created_at').eq('stream_id', streamId).eq('user_id', ctx.userId).order('created_at', { ascending: false }).limit(150),
  ) as any[]
  const log = entries.reverse().map((e) => `${e.created_at.slice(0, 10)} [${e.kind}] ${e.body}`).join('\n')
  const content = await claude(
    SMART_MODEL,
    SYSTEM,
    [
      {
        role: 'user',
        content: `Stream: ${s.name} (${s.type}), last touched ${days(s.last_touched_at)} days ago.
Left off: ${s.left_off ?? '-'}
Next action: ${s.next_action ?? 'none set'}

Full log, oldest first:
${log || '(empty)'}

Get me back into this in under a minute: where I was, what's open or blocked, and exactly what to do next. Max 6 short lines.`,
      },
    ],
    600,
  )
  return { content }
}

async function askAction(ctx: Ctx, question: string, history: { role: 'user' | 'assistant'; content: string }[]) {
  const clean = (history ?? [])
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-10)
  // Messages must start with a user turn
  while (clean.length && clean[0].role !== 'user') clean.shift()
  const content = await claude(
    SMART_MODEL,
    `${SYSTEM}\n\nCurrent state of the founder's world:\n${await snapshot(ctx)}`,
    [...clean, { role: 'user', content: question }],
    1500,
  )
  return { content }
}

// ---------- entry ----------
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const body = await req.json().catch(() => ({}))
    const action = String(body.action ?? '')
    const url = Deno.env.get('SUPABASE_URL')!

    if (action === 'status') return json({ configured: Boolean(Deno.env.get('ANTHROPIC_API_KEY')) })

    // Scheduled runs from pg_cron: authenticated by shared secret, run for every user with streams.
    const cronSecret = Deno.env.get('CRON_SECRET')
    if (req.headers.get('x-cron-secret')) {
      if (!cronSecret || req.headers.get('x-cron-secret') !== cronSecret) throw new HttpError(401, 'bad cron secret')
      if (action !== 'brief' && action !== 'weekly') throw new HttpError(400, 'cron supports brief and weekly only')
      const db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
      const users = [...new Set((must(await db.from('streams').select('user_id')) as { user_id: string }[]).map((r) => r.user_id))]
      const results = []
      for (const userId of users) {
        try {
          await (action === 'brief' ? briefAction({ db, userId }) : weeklyAction({ db, userId }))
          results.push({ userId, ok: true })
        } catch (e) {
          console.error('cron run failed', userId, e)
          results.push({ userId, ok: false, error: (e as Error).message })
        }
      }
      return json({ results }, results.every((r) => r.ok) ? 200 : 500)
    }

    // Normal calls from the app: act as the signed-in user so row-level security applies.
    const auth = req.headers.get('Authorization')
    if (!auth) throw new HttpError(401, 'not signed in')
    const db = createClient(url, (Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY'))!, { global: { headers: { Authorization: auth } } })
    const { data, error } = await db.auth.getUser(auth.replace(/^Bearer\s+/i, ''))
    if (error || !data.user) throw new HttpError(401, 'not signed in')
    const ctx: Ctx = { db, userId: data.user.id }

    switch (action) {
      case 'file':
        return json(await fileAction(ctx, String(body.entry_id)))
      case 'brief':
        return json(await briefAction(ctx))
      case 'weekly':
        return json(await weeklyAction(ctx))
      case 'resume':
        return json(await resumeAction(ctx, String(body.stream_id)))
      case 'ask':
        if (!body.question) throw new HttpError(400, 'question required')
        return json(await askAction(ctx, String(body.question), body.history))
      default:
        throw new HttpError(400, `unknown action "${action}"`)
    }
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500
    if (status >= 500) console.error(e)
    return json({ error: (e as Error).message }, status)
  }
})
