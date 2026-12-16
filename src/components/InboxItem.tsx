import { useEffect, useRef, useState } from 'react'
import { fileEntry, deleteEntry } from '../lib/api'
import { bdm, BdmNotConfigured, type FileSuggestion } from '../lib/bdm'
import type { Entry, Person, Stream } from '../lib/types'

const cacheKey = (id: string) => `bdm.sugg.${id}`

/** An unfiled capture. Shows the BDM's filing suggestion as a one-tap chip, plus a manual stream picker. */
export function InboxItem({
  entry,
  streams,
  people,
  bdmOff,
  onDone,
  onBdmOff,
}: {
  entry: Entry
  streams: Stream[]
  people: Person[]
  bdmOff: boolean
  onDone: () => void
  onBdmOff: () => void
}) {
  const [sugg, setSugg] = useState<FileSuggestion | null>(() => {
    const raw = sessionStorage.getItem(cacheKey(entry.id))
    return raw ? (JSON.parse(raw) as FileSuggestion) : null
  })
  const [err, setErr] = useState<string | null>(null)
  const offRef = useRef(onBdmOff)
  useEffect(() => {
    offRef.current = onBdmOff
  }, [onBdmOff])

  useEffect(() => {
    if (sugg || bdmOff) return
    let cancelled = false
    bdm
      .file(entry.id)
      .then((s) => {
        if (cancelled) return
        sessionStorage.setItem(cacheKey(entry.id), JSON.stringify(s))
        setSugg(s)
      })
      .catch((e) => {
        if (e instanceof BdmNotConfigured) offRef.current()
        else if (!cancelled) setErr(e.message)
      })
    return () => {
      cancelled = true
    }
  }, [entry.id, sugg, bdmOff])

  async function file(stream_id: string | null, extra: Partial<FileSuggestion> = {}) {
    try {
      await fileEntry(entry.id, { stream_id, kind: extra.kind ?? entry.kind, person_id: extra.person_id ?? null })
      sessionStorage.removeItem(cacheKey(entry.id))
      onDone()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    }
  }

  const person = sugg?.person_id ? people.find((p) => p.id === sugg.person_id) : null

  return (
    <div className="card space-y-2">
      <div className="text-sm">{entry.body}</div>
      <div className="flex flex-wrap items-center gap-2">
        {sugg?.stream_id && (
          <button className="rounded-full bg-sky-900 px-3 py-1 text-xs text-sky-100" onClick={() => file(sugg.stream_id, sugg)}>
            → {sugg.stream_name} · {sugg.kind}
            {person ? ` · ${person.name}` : ''}
          </button>
        )}
        <select
          className="rounded-full border border-slate-700 bg-slate-950 px-2 py-1 text-xs"
          value=""
          onChange={(e) => e.target.value && file(e.target.value)}
        >
          <option value="">File to…</option>
          {streams.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <button
          className="ml-auto text-xs text-slate-500"
          onClick={async () => {
            await deleteEntry(entry.id)
            onDone()
          }}
        >
          Delete
        </button>
      </div>
      {err && <p className="text-xs text-red-300">{err}</p>}
    </div>
  )
}
