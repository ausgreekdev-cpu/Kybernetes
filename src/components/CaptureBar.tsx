import { useState } from 'react'
import { addEntry } from '../lib/api'

/** Always-on capture: type, hit enter, it's in the inbox. Optional fixed stream/person for detail pages. */
export function CaptureBar({
  onSaved,
  streamId,
  personId,
  placeholder = 'Dump anything…',
}: {
  onSaved?: (id: string) => void
  streamId?: string
  personId?: string
  placeholder?: string
}) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  async function save() {
    if (!text.trim() || busy) return
    setBusy(true)
    setMsg(null)
    try {
      const e = await addEntry({ body: text, stream_id: streamId ?? null, person_id: personId ?? null })
      setText('')
      onSaved?.(e.id)
    } catch (err) {
      setMsg(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-1">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <input
          className="input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
          enterKeyHint="send"
        />
        <button className="btn" disabled={busy || !text.trim()}>
          +
        </button>
      </form>
      {msg && <p className="text-xs text-red-300">{msg}</p>}
    </div>
  )
}
