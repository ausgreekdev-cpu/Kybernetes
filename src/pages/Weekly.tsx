import { useState } from 'react'
import { Link } from 'react-router-dom'
import { bdm, BdmNotConfigured, type WeeklyItem } from '../lib/bdm'
import { latestBrief, updateStream } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { shortDate } from '../lib/format'
import { ErrorNote, Prose, Section } from '../components/ui'

export default function Weekly() {
  const saved = useAsync(() => latestBrief('weekly'))
  const [items, setItems] = useState<WeeklyItem[] | null>(null)
  const [summary, setSummary] = useState<string | null>(null)
  const [accepted, setAccepted] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function run() {
    setBusy(true)
    setErr(null)
    try {
      const r = await bdm.weekly()
      setSummary(r.content)
      setItems(r.items)
      setAccepted(new Set())
    } catch (e) {
      setErr(e instanceof BdmNotConfigured ? 'BDM assistant is not set up yet (no API key).' : (e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function accept(it: WeeklyItem) {
    try {
      await updateStream(it.stream_id, { next_action: it.proposed_next_action })
      setAccepted((s) => new Set(s).add(it.stream_id))
    } catch (e) {
      setErr((e as Error).message)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Weekly review</h1>
        <button className="btn text-sm" onClick={run} disabled={busy}>
          {busy ? 'Reviewing…' : 'Run review now'}
        </button>
      </div>
      <ErrorNote error={err ?? saved.error} />

      {!summary && saved.data && (
        <Section title={`Last review · ${shortDate(saved.data.created_at)}`}>
          <div className="card">
            <Prose text={saved.data.content} />
          </div>
          <p className="text-xs text-slate-500">Run a review to get one-tap next actions.</p>
        </Section>
      )}

      {summary && (
        <div className="card">
          <Prose text={summary} />
        </div>
      )}

      {items && (
        <Section title="Proposed next actions">
          <div className="space-y-2">
            {items.map((it) => (
              <div key={it.stream_id} className="card space-y-1">
                <Link to={`/streams/${it.stream_id}`} className="font-medium">
                  {it.stream_name}
                </Link>
                {it.moved && <div className="text-xs text-emerald-300">Moved: {it.moved}</div>}
                {it.stalled && <div className="text-xs text-amber-300">Stalled: {it.stalled}</div>}
                <div className="flex items-center gap-2">
                  <div className="flex-1 text-sm">Next: {it.proposed_next_action}</div>
                  {accepted.has(it.stream_id) ? (
                    <span className="text-xs text-emerald-300">Accepted</span>
                  ) : (
                    <button className="btn text-xs" onClick={() => accept(it)}>
                      Accept
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}
    </div>
  )
}
