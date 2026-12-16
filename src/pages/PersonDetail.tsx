import { useParams, Link } from 'react-router-dom'
import { getPerson, listEntriesFor, listJobs } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { money, shortDate } from '../lib/format'
import { CaptureBar } from '../components/CaptureBar'
import { ErrorNote, Section } from '../components/ui'

export default function PersonDetail() {
  const { id = '' } = useParams()
  const q = useAsync(async () => {
    const [person, entries, jobs] = await Promise.all([getPerson(id), listEntriesFor('person_id', id), listJobs()])
    return { person, entries, jobs: jobs.filter((j) => j.person_id === id) }
  }, [id])
  if (!q.data) return <ErrorNote error={q.error} />
  const { person: p, entries, jobs } = q.data

  return (
    <div className="space-y-6">
      <div>
        <Link to="/people" className="text-xs text-slate-500">
          ← People
        </Link>
        <h1 className="text-xl font-bold">{p.name}</h1>
        <div className="flex gap-4 text-sm text-sky-300">
          {p.phone && <a href={`tel:${p.phone}`}>{p.phone}</a>}
          {p.email && <a href={`mailto:${p.email}`}>{p.email}</a>}
        </div>
        {p.notes && <p className="mt-2 text-sm text-slate-300 whitespace-pre-wrap">{p.notes}</p>}
      </div>
      <CaptureBar personId={p.id} onSaved={q.reload} placeholder={`Log contact with ${p.name}…`} />
      <Section title="Jobs">
        {jobs.length === 0 && <p className="text-sm text-slate-500">None yet.</p>}
        {jobs.map((j) => (
          <Link key={j.id} to="/jobs" className="card flex justify-between text-sm">
            <span>{j.title}</span>
            <span className="text-slate-400">
              {j.status} · {money(j.quoted_cents)}
            </span>
          </Link>
        ))}
      </Section>
      <Section title="History">
        {entries.map((e) => (
          <div key={e.id} className="border-l-2 border-slate-800 pl-3">
            <div className="text-xs text-slate-500">{shortDate(e.created_at)}</div>
            <div className="text-sm">{e.body}</div>
          </div>
        ))}
      </Section>
    </div>
  )
}
