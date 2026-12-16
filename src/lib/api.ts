import { supabase, must } from './supabase'
import { guardText } from './blocklist'
import type { Entry, EntryKind, Job, JobStatus, Person, Stream, StreamType, Energy, Brief } from './types'

// ---------- streams ----------
export async function listStreams(): Promise<Stream[]> {
  return must(await supabase.from('streams').select('*').order('name')) as Stream[]
}

export async function getStream(id: string): Promise<Stream> {
  return must(await supabase.from('streams').select('*').eq('id', id).single()) as Stream
}

export async function createStream(name: string, type: StreamType): Promise<Stream> {
  guardText(name)
  return must(await supabase.from('streams').insert({ name, type }).select().single()) as Stream
}

export async function updateStream(id: string, patch: Partial<Stream>): Promise<void> {
  guardText(patch.name, patch.left_off, patch.next_action)
  must(await supabase.from('streams').update(patch).eq('id', id))
}

/** "Done, what's next?": logs what you did, moves next action into left off, sets the new next action. */
export async function completeStep(
  stream: Stream,
  did: string,
  next: string,
  energy: Energy,
  due: string | null,
): Promise<void> {
  guardText(did, next)
  const body = did.trim() || stream.next_action || 'Worked on it'
  must(await supabase.from('entries').insert({ stream_id: stream.id, kind: 'touch', body }))
  must(
    await supabase
      .from('streams')
      .update({
        left_off: body,
        next_action: next.trim() || null,
        next_energy: energy,
        next_due: due,
        last_touched_at: new Date().toISOString(),
      })
      .eq('id', stream.id),
  )
}

// ---------- entries ----------
export async function addEntry(input: {
  body: string
  stream_id?: string | null
  person_id?: string | null
  kind?: EntryKind
}): Promise<Entry> {
  guardText(input.body)
  return must(
    await supabase
      .from('entries')
      .insert({ body: input.body.trim(), stream_id: input.stream_id ?? null, person_id: input.person_id ?? null, kind: input.kind ?? 'note' })
      .select()
      .single(),
  ) as Entry
}

export async function fileEntry(id: string, patch: { stream_id?: string | null; kind?: EntryKind; person_id?: string | null }) {
  must(await supabase.from('entries').update(patch).eq('id', id))
}

export async function deleteEntry(id: string) {
  must(await supabase.from('entries').delete().eq('id', id))
}

export async function listInbox(): Promise<Entry[]> {
  return must(
    await supabase.from('entries').select('*').is('stream_id', null).is('person_id', null).order('created_at', { ascending: false }),
  ) as Entry[]
}

export async function listEntriesFor(col: 'stream_id' | 'person_id', id: string): Promise<Entry[]> {
  return must(await supabase.from('entries').select('*').eq(col, id).order('created_at', { ascending: false }).limit(200)) as Entry[]
}

// ---------- jobs ----------
export async function listJobs(): Promise<Job[]> {
  return must(await supabase.from('jobs').select('*').order('created_at', { ascending: false })) as Job[]
}

export async function createJob(input: Partial<Job> & { title: string }): Promise<Job> {
  guardText(input.title)
  return must(await supabase.from('jobs').insert(input).select().single()) as Job
}

export async function updateJob(id: string, patch: Partial<Job>): Promise<void> {
  guardText(patch.title)
  if (patch.status === 'paid' && !patch.paid_at) patch.paid_at = new Date().toISOString()
  must(await supabase.from('jobs').update(patch).eq('id', id))
}

export async function setJobStatus(job: Job, status: JobStatus) {
  const patch: Partial<Job> = { status }
  if (status === 'paid' && job.paid_cents == null) patch.paid_cents = job.quoted_cents
  await updateJob(job.id, patch)
}

export async function deleteJob(id: string) {
  must(await supabase.from('jobs').delete().eq('id', id))
}

/** Money owed = invoiced, or done with nothing paid yet. */
export function isOwed(j: Job): boolean {
  return j.status === 'invoiced' || (j.status === 'done' && !j.paid_cents)
}

export function isOpen(j: Job): boolean {
  return !['paid', 'lost'].includes(j.status)
}

// ---------- people ----------
export async function listPeople(): Promise<Person[]> {
  return must(await supabase.from('people').select('*').order('name')) as Person[]
}

export async function getPerson(id: string): Promise<Person> {
  return must(await supabase.from('people').select('*').eq('id', id).single()) as Person
}

export async function createPerson(input: Partial<Person> & { name: string }): Promise<Person> {
  guardText(input.name, input.notes)
  return must(await supabase.from('people').insert(input).select().single()) as Person
}

export async function updatePerson(id: string, patch: Partial<Person>) {
  guardText(patch.name, patch.notes)
  must(await supabase.from('people').update(patch).eq('id', id))
}

// ---------- briefs ----------
export async function latestBrief(kind: 'daily' | 'weekly'): Promise<Brief | null> {
  return must(
    await supabase.from('briefs').select('*').eq('kind', kind).order('created_at', { ascending: false }).limit(1).maybeSingle(),
  ) as Brief | null
}
