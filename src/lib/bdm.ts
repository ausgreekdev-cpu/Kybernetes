import { supabase } from './supabase'
import type { EntryKind } from './types'

export class BdmNotConfigured extends Error {}

type Action =
  | { action: 'status' }
  | { action: 'file'; entry_id: string }
  | { action: 'brief' }
  | { action: 'weekly' }
  | { action: 'resume'; stream_id: string }
  | { action: 'ask'; question: string; history?: { role: 'user' | 'assistant'; content: string }[] }

export interface FileSuggestion {
  stream_id: string | null
  stream_name: string | null
  kind: EntryKind
  person_id: string | null
}

export interface WeeklyItem {
  stream_id: string
  stream_name: string
  moved: string
  stalled: string
  proposed_next_action: string
}

async function call<T>(body: Action): Promise<T> {
  const { data, error } = await supabase.functions.invoke('bdm', { body })
  if (error) {
    // supabase-js wraps non-2xx; read the function's own message when present
    const ctx = (error as { context?: Response }).context
    let msg = error.message
    if (ctx && typeof ctx.json === 'function') {
      try {
        const j = await ctx.json()
        msg = j.error ?? msg
      } catch {
        /* body was not JSON; keep the original message */
      }
    }
    if (msg.includes('no key configured')) throw new BdmNotConfigured(msg)
    throw new Error(msg)
  }
  return data as T
}

export const bdm = {
  file: (entry_id: string) => call<FileSuggestion>({ action: 'file', entry_id }),
  brief: () => call<{ content: string }>({ action: 'brief' }),
  weekly: () => call<{ content: string; items: WeeklyItem[] }>({ action: 'weekly' }),
  resume: (stream_id: string) => call<{ content: string }>({ action: 'resume', stream_id }),
  ask: (question: string, history: { role: 'user' | 'assistant'; content: string }[]) =>
    call<{ content: string }>({ action: 'ask', question, history }),
  status: () => call<{ configured: boolean }>({ action: 'status' }),
}
