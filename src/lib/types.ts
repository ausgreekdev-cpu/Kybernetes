export type StreamType = 'app' | 'shop' | 'service' | 'trading' | 'home' | 'other'
export type StreamStatus = 'active' | 'parked' | 'done'
export type Energy = 'high' | 'low' | 'any'
export type EntryKind = 'note' | 'idea' | 'touch' | 'win' | 'blocker'
export type JobStatus = 'lead' | 'quoted' | 'booked' | 'done' | 'invoiced' | 'paid' | 'lost'

export interface Stream {
  id: string
  name: string
  type: StreamType
  status: StreamStatus
  left_off: string | null
  next_action: string | null
  next_energy: Energy
  next_due: string | null
  pinned: boolean
  last_touched_at: string
  created_at: string
}

export interface Entry {
  id: string
  stream_id: string | null
  person_id: string | null
  kind: EntryKind
  body: string
  created_at: string
}

export interface Job {
  id: string
  stream_id: string | null
  person_id: string | null
  title: string
  status: JobStatus
  quoted_cents: number | null
  paid_cents: number | null
  due: string | null
  paid_at: string | null
  created_at: string
}

export interface Person {
  id: string
  name: string
  phone: string | null
  email: string | null
  notes: string | null
  last_contact_at: string | null
  created_at: string
}

export interface Brief {
  id: string
  kind: 'daily' | 'weekly'
  content: string
  created_at: string
}

export const STREAM_TYPES: { value: StreamType; label: string }[] = [
  { value: 'app', label: 'Apps' },
  { value: 'shop', label: 'Shop' },
  { value: 'service', label: 'Trade & gigs' },
  { value: 'trading', label: 'Trading' },
  { value: 'home', label: 'Home' },
  { value: 'other', label: 'Other' },
]

export const JOB_STATUSES: JobStatus[] = ['lead', 'quoted', 'booked', 'done', 'invoiced', 'paid', 'lost']
export const ENTRY_KINDS: EntryKind[] = ['note', 'idea', 'touch', 'win', 'blocker']
