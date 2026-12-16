const DAY = 86_400_000

export function daysSince(iso: string | null | undefined): number {
  if (!iso) return 0
  return Math.floor((Date.now() - new Date(iso).getTime()) / DAY)
}

export function daysUntil(date: string | null | undefined): number | null {
  if (!date) return null
  const d = new Date(date + 'T00:00:00')
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.round((d.getTime() - today.getTime()) / DAY)
}

export function money(cents: number | null | undefined): string {
  return ((cents ?? 0) / 100).toLocaleString('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 })
}

export function toCents(input: string): number | null {
  const n = Number(input.replace(/[^0-9.]/g, ''))
  return input.trim() === '' || Number.isNaN(n) ? null : Math.round(n * 100)
}

export function quietLevel(iso: string): 'ok' | 'amber' | 'red' {
  const d = daysSince(iso)
  if (d >= 14) return 'red'
  if (d >= 7) return 'amber'
  return 'ok'
}

export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })
}
