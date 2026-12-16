import type { ReactNode } from 'react'

export function ErrorNote({ error }: { error: string | null }) {
  if (!error) return null
  return <div className="rounded-lg border border-red-800 bg-red-950 px-3 py-2 text-sm text-red-200">{error}</div>
}

export function Section({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="label">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  )
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/60" onClick={onClose}>
      <div
        className="w-full max-w-xl mx-auto rounded-t-2xl bg-slate-900 border-t border-slate-700 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">{title}</h3>
          <button className="text-slate-400" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function QuietBadge({ days }: { days: number }) {
  const cls = days >= 14 ? 'bg-red-900 text-red-200' : days >= 7 ? 'bg-amber-900 text-amber-200' : 'bg-slate-800 text-slate-400'
  return <span className={`rounded px-1.5 py-0.5 text-xs ${cls}`}>{days === 0 ? 'today' : `${days}d`}</span>
}

export function EnergyBadge({ energy }: { energy: string }) {
  if (energy === 'any') return null
  const cls = energy === 'high' ? 'text-sky-300' : 'text-emerald-300'
  return <span className={`text-xs font-semibold uppercase ${cls}`}>{energy}</span>
}

export function Prose({ text }: { text: string }) {
  return <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">{text}</div>
}
