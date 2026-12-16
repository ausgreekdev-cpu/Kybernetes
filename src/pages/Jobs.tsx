import { useState } from 'react'
import { listJobs, listStreams, listPeople, createJob, updateJob, setJobStatus, deleteJob, isOwed, isOpen } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { money, toCents, daysUntil, shortDate } from '../lib/format'
import { JOB_STATUSES, type Job, type JobStatus } from '../lib/types'
import { ErrorNote, Section, Sheet } from '../components/ui'

export default function Jobs() {
  const q = useAsync(async () => {
    const [jobs, streams, people] = await Promise.all([listJobs(), listStreams(), listPeople()])
    return { jobs, streams, people }
  })
  const [editing, setEditing] = useState<Partial<Job> | null>(null)
  const [showClosed, setShowClosed] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const jobs = q.data?.jobs ?? []
  const quoted = jobs.filter((j) => isOpen(j) && !isOwed(j)).reduce((t, j) => t + (j.quoted_cents ?? 0), 0)
  const owed = jobs.filter(isOwed).reduce((t, j) => t + (j.quoted_cents ?? 0) - (j.paid_cents ?? 0), 0)
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString()
  const paidMonth = jobs.filter((j) => j.status === 'paid' && (j.paid_at ?? '') >= monthStart).reduce((t, j) => t + (j.paid_cents ?? 0), 0)

  const statuses = showClosed ? JOB_STATUSES : JOB_STATUSES.filter((s) => s !== 'paid' && s !== 'lost')
  const nameOf = (id: string | null, list: { id: string; name: string }[]) => list.find((x) => x.id === id)?.name

  async function move(j: Job, status: JobStatus) {
    setErr(null)
    try {
      await setJobStatus(j, status)
      await q.reload()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat label="Quoted" value={money(quoted)} />
        <Stat label="Owed" value={money(owed)} warn={owed > 0} />
        <Stat label="Paid this month" value={money(paidMonth)} />
      </div>
      <div className="flex items-center">
        <label className="flex items-center gap-2 text-sm text-slate-400">
          <input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} /> Show paid and lost
        </label>
        <button className="btn ml-auto text-sm" onClick={() => setEditing({ status: 'lead' })}>
          + Job
        </button>
      </div>
      <ErrorNote error={q.error ?? err} />

      {statuses.map((status) => {
        const group = jobs.filter((j) => j.status === status)
        if (!group.length) return null
        return (
          <Section key={status} title={`${status} (${group.length})`}>
            <div className="space-y-1.5">
              {group.map((j) => {
                const due = daysUntil(j.due)
                const nextStatus = JOB_STATUSES[JOB_STATUSES.indexOf(j.status) + 1]
                return (
                  <div key={j.id} className="card space-y-1">
                    <button className="flex w-full justify-between text-left" onClick={() => setEditing(j)}>
                      <span className="font-medium">{j.title}</span>
                      <span className={isOwed(j) ? 'text-amber-300' : 'text-slate-300'}>{money(j.quoted_cents)}</span>
                    </button>
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      {nameOf(j.person_id, q.data!.people) && <span>{nameOf(j.person_id, q.data!.people)}</span>}
                      {nameOf(j.stream_id, q.data!.streams) && <span>· {nameOf(j.stream_id, q.data!.streams)}</span>}
                      {j.due && <span className={due != null && due <= 3 ? 'text-amber-300' : ''}>· due {shortDate(j.due)}</span>}
                      {nextStatus && nextStatus !== 'lost' && (
                        <button className="ml-auto rounded bg-slate-800 px-2 py-0.5 text-slate-200" onClick={() => move(j, nextStatus)}>
                          → {nextStatus}
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </Section>
        )
      })}

      {editing && q.data && (
        <JobSheet job={editing} streams={q.data.streams} people={q.data.people} onClose={() => setEditing(null)} onSaved={q.reload} />
      )}
    </div>
  )
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="card">
      <div className="label">{label}</div>
      <div className={`text-lg font-semibold ${warn ? 'text-amber-300' : ''}`}>{value}</div>
    </div>
  )
}

function JobSheet({
  job,
  streams,
  people,
  onClose,
  onSaved,
}: {
  job: Partial<Job>
  streams: { id: string; name: string }[]
  people: { id: string; name: string }[]
  onClose: () => void
  onSaved: () => void
}) {
  const [f, setF] = useState({
    title: job.title ?? '',
    status: (job.status ?? 'lead') as JobStatus,
    quoted: job.quoted_cents != null ? String(job.quoted_cents / 100) : '',
    paid: job.paid_cents != null ? String(job.paid_cents / 100) : '',
    due: job.due ?? '',
    stream_id: job.stream_id ?? '',
    person_id: job.person_id ?? '',
  })
  const [err, setErr] = useState<string | null>(null)

  async function save() {
    setErr(null)
    const patch: Partial<Job> = {
      title: f.title.trim(),
      status: f.status,
      quoted_cents: toCents(f.quoted),
      paid_cents: toCents(f.paid),
      due: f.due || null,
      stream_id: f.stream_id || null,
      person_id: f.person_id || null,
    }
    try {
      if (job.id) await updateJob(job.id, patch)
      else await createJob({ ...patch, title: patch.title! })
      onClose()
      onSaved()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <Sheet open onClose={onClose} title={job.id ? 'Edit job' : 'New job'}>
      <input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="What's the job?" autoFocus />
      <div className="flex gap-2">
        <select className="input" value={f.person_id} onChange={(e) => setF({ ...f, person_id: e.target.value })}>
          <option value="">Who?</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <select className="input" value={f.stream_id} onChange={(e) => setF({ ...f, stream_id: e.target.value })}>
          <option value="">Stream</option>
          {streams.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex gap-2">
        <input className="input" inputMode="decimal" value={f.quoted} onChange={(e) => setF({ ...f, quoted: e.target.value })} placeholder="Quoted $" />
        <input className="input" inputMode="decimal" value={f.paid} onChange={(e) => setF({ ...f, paid: e.target.value })} placeholder="Paid $" />
      </div>
      <div className="flex gap-2">
        <select className="input" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as JobStatus })}>
          {JOB_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <input className="input" type="date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} />
      </div>
      <div className="flex gap-2">
        <button className="btn flex-1" disabled={!f.title.trim()} onClick={save}>
          Save
        </button>
        {job.id && (
          <button
            className="btn-ghost text-red-300"
            onClick={async () => {
              await deleteJob(job.id!)
              onClose()
              onSaved()
            }}
          >
            Delete
          </button>
        )}
      </div>
      <ErrorNote error={err} />
    </Sheet>
  )
}
