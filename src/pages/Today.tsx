import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { listStreams, listJobs, listPeople, listInbox, latestBrief, isOwed, isOpen } from '../lib/api'
import { bdm, BdmNotConfigured } from '../lib/bdm'
import { useAsync } from '../lib/useAsync'
import { daysSince, daysUntil, money } from '../lib/format'
import { CaptureBar } from '../components/CaptureBar'
import { InboxItem } from '../components/InboxItem'
import { ErrorNote, Section, QuietBadge, EnergyBadge, Prose } from '../components/ui'
import type { Stream } from '../lib/types'

type Mode = 'fried' | 'fresh'

export default function Today() {
  const [mode, setMode] = useState<Mode>(() => (localStorage.getItem('bdm.mode') as Mode) ?? 'fresh')
  const all = useAsync(async () => {
    const [streams, jobs, people, inbox, brief] = await Promise.all([
      listStreams(),
      listJobs(),
      listPeople(),
      listInbox(),
      latestBrief('daily'),
    ])
    return { streams, jobs, people, inbox, brief }
  })
  const [briefBusy, setBriefBusy] = useState(false)
  const [briefErr, setBriefErr] = useState<string | null>(null)
  const [bdmOff, setBdmOff] = useState(false)

  function pick(m: Mode) {
    setMode(m)
    localStorage.setItem('bdm.mode', m)
  }

  const d = all.data
  const active = useMemo(() => (d?.streams ?? []).filter((s) => s.status === 'active'), [d])

  const tonight = useMemo(() => {
    const ok = mode === 'fried' ? ['low', 'any'] : ['high', 'any']
    return active
      .filter((s) => s.next_action && ok.includes(s.next_energy))
      .sort((a, b) => {
        const da = daysUntil(a.next_due) ?? 999
        const db = daysUntil(b.next_due) ?? 999
        if (da <= 3 || db <= 3) return da - db // due soon goes first
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
        return new Date(a.last_touched_at).getTime() - new Date(b.last_touched_at).getTime()
      })
  }, [active, mode])

  const quiet = active.filter((s) => daysSince(s.last_touched_at) >= 7).sort((a, b) => a.last_touched_at.localeCompare(b.last_touched_at))
  const noNext = active.filter((s) => !s.next_action)
  const jobs = d?.jobs ?? []
  const quoted = jobs.filter((j) => isOpen(j) && !isOwed(j)).reduce((t, j) => t + (j.quoted_cents ?? 0), 0)
  const owedJobs = jobs.filter(isOwed)
  const owed = owedJobs.reduce((t, j) => t + (j.quoted_cents ?? 0) - (j.paid_cents ?? 0), 0)
  const dueJobs = jobs.filter((j) => isOpen(j) && (daysUntil(j.due) ?? 99) <= 3)

  // Follow up: person with an open quote and no contact for 5+ days
  const followUps = (d?.people ?? []).filter((p) => {
    const openQuote = jobs.some((j) => j.person_id === p.id && (j.status === 'quoted' || j.status === 'lead'))
    return openQuote && daysSince(p.last_contact_at ?? p.created_at) >= 5
  })

  async function refreshBrief() {
    setBriefBusy(true)
    setBriefErr(null)
    try {
      await bdm.brief()
      await all.reload()
    } catch (e) {
      if (e instanceof BdmNotConfigured) setBdmOff(true)
      else setBriefErr(e instanceof Error ? e.message : String(e))
    } finally {
      setBriefBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">
          {new Date().toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' })}
        </h1>
        <div className="flex rounded-lg border border-slate-700 text-sm">
          {(['fried', 'fresh'] as Mode[]).map((m) => (
            <button
              key={m}
              onClick={() => pick(m)}
              className={`px-3 py-1.5 capitalize ${mode === m ? 'bg-slate-700 text-white' : 'text-slate-400'}`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <CaptureBar onSaved={() => all.reload()} />
      <ErrorNote error={all.error} />

      {(d?.inbox.length ?? 0) > 0 && (
        <Section title={`Inbox (${d!.inbox.length})`} right={d!.inbox.length >= 10 ? <span className="text-xs text-amber-300">piling up</span> : null}>
          <div className="space-y-2">
            {d!.inbox.slice(0, 5).map((e) => (
              <InboxItem key={e.id} entry={e} streams={active} people={d!.people} bdmOff={bdmOff} onDone={all.reload} onBdmOff={() => setBdmOff(true)} />
            ))}
          </div>
        </Section>
      )}

      {!bdmOff && (
        <Section
          title="BDM brief"
          right={
            <button className="text-xs text-sky-400" onClick={refreshBrief} disabled={briefBusy}>
              {briefBusy ? 'Thinking…' : 'Refresh'}
            </button>
          }
        >
          <div className="card">
            {d?.brief ? <Prose text={d.brief.content} /> : <p className="text-sm text-slate-400">No brief yet. Tap Refresh.</p>}
          </div>
          <ErrorNote error={briefErr} />
        </Section>
      )}

      <Section title={`Tonight (${mode === 'fried' ? 'low energy' : 'high focus'})`}>
        {tonight.length === 0 && <p className="text-sm text-slate-400">Nothing matches. Flip the toggle or set some next actions.</p>}
        <div className="space-y-1.5">
          {tonight.slice(0, 8).map((s) => (
            <TonightRow key={s.id} s={s} />
          ))}
        </div>
      </Section>

      {dueJobs.length > 0 && (
        <Section title="Jobs due soon">
          {dueJobs.map((j) => (
            <Link key={j.id} to="/jobs" className="card flex justify-between text-sm">
              <span>{j.title}</span>
              <span className="text-amber-300">{daysUntil(j.due)! < 0 ? 'overdue' : `in ${daysUntil(j.due)}d`}</span>
            </Link>
          ))}
        </Section>
      )}

      <Link to="/jobs" className="card flex justify-between text-sm">
        <span>
          <span className="label mr-2">Money</span>
          {money(quoted)} quoted
        </span>
        <span className={owed > 0 ? 'text-amber-300 font-semibold' : 'text-slate-400'}>{money(owed)} owed</span>
      </Link>

      {followUps.length > 0 && (
        <Section title="Follow up">
          {followUps.map((p) => (
            <Link key={p.id} to={`/people/${p.id}`} className="card block text-sm">
              Follow up with <b>{p.name}</b> about their quote
              <span className="text-slate-400"> · {daysSince(p.last_contact_at ?? p.created_at)}d since contact</span>
            </Link>
          ))}
        </Section>
      )}

      {quiet.length > 0 && (
        <Section title="Going quiet">
          <div className="space-y-1.5">
            {quiet.map((s) => (
              <Link key={s.id} to={`/streams/${s.id}`} className="card flex items-center justify-between text-sm">
                <span>{s.name}</span>
                <QuietBadge days={daysSince(s.last_touched_at)} />
              </Link>
            ))}
          </div>
        </Section>
      )}

      {noNext.length > 0 && (
        <Section title="Needs a next move">
          <div className="flex flex-wrap gap-2">
            {noNext.map((s) => (
              <Link key={s.id} to={`/streams/${s.id}`} className="rounded-full border border-slate-700 px-3 py-1 text-sm text-slate-300">
                {s.name}
              </Link>
            ))}
          </div>
        </Section>
      )}

      {!bdmOff && (
        <Link to="/weekly" className="block text-center text-sm text-sky-400">
          Weekly review →
        </Link>
      )}
    </div>
  )
}

function TonightRow({ s }: { s: Stream }) {
  const due = daysUntil(s.next_due)
  return (
    <Link to={`/streams/${s.id}`} className="card flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <div className="text-xs text-slate-400">{s.name}</div>
        <div className="truncate">{s.next_action}</div>
      </div>
      {due != null && due <= 3 && <span className="text-xs text-amber-300">{due < 0 ? 'overdue' : due === 0 ? 'today' : `${due}d`}</span>}
      <EnergyBadge energy={s.next_energy} />
    </Link>
  )
}
