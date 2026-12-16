import { useEffect, useState } from 'react'
import { supabase, must } from '../lib/supabase'
import { getBlocklist, setBlocklist } from '../lib/blocklist'
import { getFreeHours, setFreeHours } from '../lib/settings'
import { ErrorNote, Section } from '../components/ui'

export default function Settings() {
  const [free, setFree] = useState('')
  const [blocked, setBlocked] = useState(getBlocklist().join('\n'))
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getFreeHours().then(setFree).catch((e) => setError(String(e.message ?? e)))
  }, [])

  async function save() {
    setError(null)
    try {
      await setFreeHours(free)
      setBlocklist(blocked.split('\n'))
      setMsg('Saved')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  async function seed() {
    setError(null)
    try {
      const n = must(await supabase.rpc('seed_my_streams'))
      setMsg(`Added ${n} streams`)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <div className="space-y-6">
      <Section title="Free hours">
        <p className="text-sm text-slate-400">When you're available for this work. The BDM plans around it.</p>
        <input className="input" value={free} onChange={(e) => setFree(e.target.value)} placeholder="Weekdays 6-10pm, weekends all day" />
      </Section>
      <Section title="Blocked words (this device only)">
        <p className="text-sm text-slate-400">
          One per line. Anything containing these is refused before it's saved. This list stays in this browser and is never uploaded.
        </p>
        <textarea className="input h-32" value={blocked} onChange={(e) => setBlocked(e.target.value)} />
      </Section>
      <div className="flex gap-2">
        <button className="btn" onClick={save}>
          Save
        </button>
        <button className="btn-ghost" onClick={seed}>
          Add my starting streams
        </button>
        <button className="btn-ghost ml-auto" onClick={() => supabase.auth.signOut()}>
          Sign out
        </button>
      </div>
      {msg && <p className="text-sm text-emerald-300">{msg}</p>}
      <ErrorNote error={error} />
    </div>
  )
}
