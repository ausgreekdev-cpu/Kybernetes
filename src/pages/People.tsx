import { useState } from 'react'
import { Link } from 'react-router-dom'
import { listPeople, createPerson } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { daysSince } from '../lib/format'
import { ErrorNote, Sheet } from '../components/ui'

export default function People() {
  const { data, error, reload } = useAsync(listPeople)
  const [adding, setAdding] = useState(false)
  const [f, setF] = useState({ name: '', phone: '', email: '', notes: '' })
  const [err, setErr] = useState<string | null>(null)
  const [filter, setFilter] = useState('')

  async function add() {
    setErr(null)
    try {
      await createPerson({ name: f.name.trim(), phone: f.phone || null, email: f.email || null, notes: f.notes || null })
      setF({ name: '', phone: '', email: '', notes: '' })
      setAdding(false)
      await reload()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    }
  }

  const list = (data ?? []).filter((p) => p.name.toLowerCase().includes(filter.toLowerCase()))

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <input className="input" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search people" />
        <button className="btn" onClick={() => setAdding(true)}>
          +
        </button>
      </div>
      <ErrorNote error={error} />
      <div className="space-y-1.5">
        {list.map((p) => (
          <Link key={p.id} to={`/people/${p.id}`} className="card flex justify-between">
            <span>{p.name}</span>
            <span className="text-xs text-slate-400">{p.last_contact_at ? `${daysSince(p.last_contact_at)}d since contact` : 'no contact logged'}</span>
          </Link>
        ))}
      </div>
      <Sheet open={adding} onClose={() => setAdding(false)} title="New person">
        <input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Name" autoFocus />
        <input className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="Phone" inputMode="tel" />
        <input className="input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="Email" inputMode="email" />
        <textarea className="input" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Notes" />
        <button className="btn w-full" disabled={!f.name.trim()} onClick={add}>
          Add
        </button>
        <ErrorNote error={err} />
      </Sheet>
    </div>
  )
}
