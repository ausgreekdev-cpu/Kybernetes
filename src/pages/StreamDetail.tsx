import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { getStream, listEntriesFor, updateStream, completeStep, listJobs } from '../lib/api'
import { bdm, BdmNotConfigured } from '../lib/bdm'
import { useAsync } from '../lib/useAsync'
import { daysSince, shortDate, money } from '../lib/format'
import { CaptureBar } from '../components/CaptureBar'
import { ErrorNote, Section, Sheet, QuietBadge, Prose } from '../components/ui'
import { STREAM_TYPES, type Energy, type Stream, type StreamStatus, type StreamType } from '../lib/types'

const kindColour: Record<string, string> = {
  touch: 'text-sky-300',
  win: 'text-emerald-300',
  blocker: 'text-red-300',
  idea: 'text-violet-300',
  note: 'text-slate-400',
}

export default function StreamDetail() {
  const { id = '' } = useParams()
  const q = useAsync(async () => {
    const [stream, entries, jobs] = await Promise.all([getStream(id), listEntriesFor('stream_id', id), listJobs()])
    return { stream, entries, jobs: jobs.filter((j) => j.stream_id === id) }
  }, [id])
  const [doneOpen, setDoneOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [resume, setResume] = useState<string | null>(null)
  const [resumeBusy, setResumeBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  if (!q.data) return <ErrorNote error={q.error} />
  const { stream: s, entries, jobs } = q.data

  async function doResume() {
    setResumeBusy(true)
    setErr(null)
    try {
      setResume((await bdm.resume(s.id)).content)
    } catch (e) {
      setErr(e instanceof BdmNotConfigured ? 'BDM assistant is not set up yet (no API key).' : e instanceof Error ? e.message : String(e))
    } finally {
      setResumeBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link to="/streams" className="text-xs text-slate-500">
            ← Streams
          </Link>
          <h1 className="text-xl font-bold">{s.name}</h1>
        </div>
        <div className="flex items-center gap-2">
          <QuietBadge days={daysSince(s.last_touched_at)} />
          <button className="btn-ghost text-sm" onClick={() => setEditOpen(true)}>
            Edit
          </button>
        </div>
      </div>

      <div className="card space-y-3">
        <div>
          <div className="label">Left off</div>
          <div className="text-lg">{s.left_off || <span className="text-slate-500">Nothing yet</span>}</div>
        </div>
        <div>
          <div className="label">Next action {s.next_energy !== 'any' && `· ${s.next_energy} energy`}</div>
          <div className="text-lg font-semibold text-sky-200">{s.next_action || <span className="text-amber-300">Set the next move</span>}</div>
          {s.next_due && <div className="text-xs text-slate-400">Due {shortDate(s.next_due)}</div>}
        </div>
        <div className="flex gap-2">
          <button className="btn flex-1" onClick={() => setDoneOpen(true)}>
            Done, what's next?
          </button>
          <button className="btn-ghost" onClick={doResume} disabled={resumeBusy}>
            {resumeBusy ? '…' : 'Resume me'}
          </button>
        </div>
      </div>
      {resume && (
        <div className="card">
          <Prose text={resume} />
        </div>
      )}
      <ErrorNote error={err ?? q.error} />

      <CaptureBar streamId={s.id} onSaved={q.reload} placeholder={`Note on ${s.name}…`} />

      {jobs.length > 0 && (
        <Section title="Jobs">
          {jobs.map((j) => (
            <Link key={j.id} to="/jobs" className="card flex justify-between text-sm">
              <span>{j.title}</span>
              <span className="text-slate-400">
                {j.status} · {money(j.quoted_cents)}
              </span>
            </Link>
          ))}
        </Section>
      )}

      <Section title="Log">
        <div className="space-y-2">
          {entries.length === 0 && <p className="text-sm text-slate-500">No entries yet.</p>}
          {entries.map((e) => (
            <div key={e.id} className="border-l-2 border-slate-800 pl-3">
              <div className="text-xs text-slate-500">
                {shortDate(e.created_at)} · <span className={kindColour[e.kind]}>{e.kind}</span>
              </div>
              <div className="text-sm whitespace-pre-wrap">{e.body}</div>
            </div>
          ))}
        </div>
      </Section>

      <DoneSheet open={doneOpen} stream={s} onClose={() => setDoneOpen(false)} onSaved={q.reload} />
      {editOpen && <EditSheet open stream={s} onClose={() => setEditOpen(false)} onSaved={q.reload} />}
    </div>
  )
}

function DoneSheet({ open, stream, onClose, onSaved }: { open: boolean; stream: Stream; onClose: () => void; onSaved: () => void }) {
  const [did, setDid] = useState('')
  const [next, setNext] = useState('')
  const [energy, setEnergy] = useState<Energy>('any')
  const [due, setDue] = useState('')
  const [err, setErr] = useState<string | null>(null)

  async function save() {
    setErr(null)
    try {
      await completeStep(stream, did, next, energy, due || null)
      setDid('')
      setNext('')
      setDue('')
      onClose()
      onSaved()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={stream.name}>
      <label className="label">What did you do?</label>
      <input className="input" value={did} onChange={(e) => setDid(e.target.value)} placeholder={stream.next_action ?? ''} autoFocus />
      <label className="label">What's next?</label>
      <input className="input" value={next} onChange={(e) => setNext(e.target.value)} placeholder="The next single move" />
      <div className="flex gap-2">
        {(['high', 'low', 'any'] as Energy[]).map((en) => (
          <button key={en} onClick={() => setEnergy(en)} className={`flex-1 rounded-lg py-1.5 text-sm capitalize ${energy === en ? 'bg-slate-700' : 'border border-slate-700 text-slate-400'}`}>
            {en}
          </button>
        ))}
      </div>
      <input className="input" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
      <button className="btn w-full" onClick={save}>
        Save
      </button>
      <ErrorNote error={err} />
    </Sheet>
  )
}

function EditSheet({ open, stream, onClose, onSaved }: { open: boolean; stream: Stream; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState(stream)
  const [err, setErr] = useState<string | null>(null)

  async function save() {
    setErr(null)
    try {
      await updateStream(stream.id, {
        name: f.name,
        type: f.type,
        status: f.status,
        left_off: f.left_off,
        next_action: f.next_action,
        next_energy: f.next_energy,
        next_due: f.next_due || null,
        pinned: f.pinned,
      })
      onClose()
      onSaved()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Edit stream">
      <input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <div className="flex gap-2">
        <select className="input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as StreamType })}>
          {STREAM_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
        <select className="input" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as StreamStatus })}>
          <option value="active">Active</option>
          <option value="parked">Parked</option>
          <option value="done">Done</option>
        </select>
      </div>
      <textarea className="input" value={f.left_off ?? ''} onChange={(e) => setF({ ...f, left_off: e.target.value })} placeholder="Left off" />
      <input className="input" value={f.next_action ?? ''} onChange={(e) => setF({ ...f, next_action: e.target.value })} placeholder="Next action" />
      <div className="flex gap-2">
        <select className="input" value={f.next_energy} onChange={(e) => setF({ ...f, next_energy: e.target.value as Energy })}>
          <option value="any">Any energy</option>
          <option value="high">High focus</option>
          <option value="low">Low energy</option>
        </select>
        <input className="input" type="date" value={f.next_due ?? ''} onChange={(e) => setF({ ...f, next_due: e.target.value })} />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={f.pinned} onChange={(e) => setF({ ...f, pinned: e.target.checked })} /> Pin to top of Tonight
      </label>
      <button className="btn w-full" onClick={save}>
        Save
      </button>
      <ErrorNote error={err} />
    </Sheet>
  )
}
