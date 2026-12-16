import { useState } from 'react'
import { bdm, BdmNotConfigured } from '../lib/bdm'
import { guardText } from '../lib/blocklist'
import { ErrorNote, Prose } from '../components/ui'

type Msg = { role: 'user' | 'assistant'; content: string }

const starters = ['Where was I on RigDynamics?', 'Who owes me money?', 'What should I do tonight with 2 hours?', 'Draft a follow-up for my oldest open quote']

export default function AskBdm() {
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function send(q: string) {
    if (!q.trim() || busy) return
    setErr(null)
    try {
      guardText(q)
    } catch (e) {
      setErr((e as Error).message)
      return
    }
    const history = msgs.slice(-10)
    setMsgs([...msgs, { role: 'user', content: q }])
    setText('')
    setBusy(true)
    try {
      const r = await bdm.ask(q, history)
      setMsgs((m) => [...m, { role: 'assistant', content: r.content }])
    } catch (e) {
      setErr(e instanceof BdmNotConfigured ? 'BDM assistant is not set up yet. Add ANTHROPIC_API_KEY as a Supabase secret (see README).' : (e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      {msgs.length === 0 && (
        <div className="flex flex-wrap gap-2">
          {starters.map((s) => (
            <button key={s} className="rounded-full border border-slate-700 px-3 py-1 text-sm text-slate-300" onClick={() => send(s)}>
              {s}
            </button>
          ))}
        </div>
      )}
      <div className="space-y-3">
        {msgs.map((m, i) => (
          <div key={i} className={m.role === 'user' ? 'ml-8 rounded-xl bg-sky-900/60 p-3 text-sm' : 'card'}>
            {m.role === 'user' ? m.content : <Prose text={m.content} />}
          </div>
        ))}
        {busy && <div className="text-sm text-slate-400">Thinking…</div>}
      </div>
      <ErrorNote error={err} />
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          void send(text)
        }}
      >
        <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask your BDM…" />
        <button className="btn" disabled={busy || !text.trim()}>
          Ask
        </button>
      </form>
    </div>
  )
}
