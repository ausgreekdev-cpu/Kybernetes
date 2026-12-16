import { useState } from 'react'
import { Link } from 'react-router-dom'
import { listStreams, createStream } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { daysSince } from '../lib/format'
import { STREAM_TYPES, type StreamType, type StreamStatus } from '../lib/types'
import { ErrorNote, Section, QuietBadge, Sheet } from '../components/ui'

export default function Streams() {
  const { data, error, reload } = useAsync(listStreams)
  const [show, setShow] = useState<StreamStatus>('active')
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [type, setType] = useState<StreamType>('app')
  const [err, setErr] = useState<string | null>(null)

  async function add() {
    setErr(null)
    try {
      await createStream(name.trim(), type)
      setName('')
      setAdding(false)
      await reload()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    }
  }

  const streams = (data ?? []).filter((s) => s.status === show)

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        {(['active', 'parked', 'done'] as StreamStatus[]).map((s) => (
          <button key={s} onClick={() => setShow(s)} className={`rounded-full px-3 py-1 text-sm capitalize ${show === s ? 'bg-slate-700' : 'text-slate-400'}`}>
            {s} ({(data ?? []).filter((x) => x.status === s).length})
          </button>
        ))}
        <button className="btn ml-auto text-sm" onClick={() => setAdding(true)}>
          + Stream
        </button>
      </div>
      <ErrorNote error={error} />

      {STREAM_TYPES.map(({ value, label }) => {
        const group = streams.filter((s) => s.type === value)
        if (!group.length) return null
        return (
          <Section key={value} title={label}>
            <div className="space-y-1.5">
              {group.map((s) => (
                <Link key={s.id} to={`/streams/${s.id}`} className="card block space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{s.name}</span>
                    <QuietBadge days={daysSince(s.last_touched_at)} />
                  </div>
                  {s.left_off && <div className="truncate text-xs text-slate-400">Left off: {s.left_off}</div>}
                  <div className={`truncate text-sm ${s.next_action ? 'text-slate-200' : 'text-amber-300'}`}>
                    {s.next_action ? `Next: ${s.next_action}` : 'No next action set'}
                  </div>
                </Link>
              ))}
            </div>
          </Section>
        )
      })}

      <Sheet open={adding} onClose={() => setAdding(false)} title="New stream">
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" autoFocus />
        <select className="input" value={type} onChange={(e) => setType(e.target.value as StreamType)}>
          {STREAM_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
        <button className="btn w-full" disabled={!name.trim()} onClick={add}>
          Add
        </button>
        <ErrorNote error={err} />
      </Sheet>
    </div>
  )
}
