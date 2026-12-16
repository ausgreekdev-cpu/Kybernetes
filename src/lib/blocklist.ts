// Words that must never be saved (day-job names, sites, codenames).
// Stored ONLY in this browser's localStorage. Never sent to Supabase or Claude.
const KEY = 'bdm.blocklist'

export function getBlocklist(): string[] {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as string[]) : []
  } catch {
    return []
  }
}

export function setBlocklist(words: string[]): void {
  localStorage.setItem(KEY, JSON.stringify(words.map((w) => w.trim()).filter(Boolean)))
}

/** Returns the first blocked word found in text, or null. Case-insensitive. */
export function findBlocked(text: string): string | null {
  const lower = text.toLowerCase()
  return getBlocklist().find((w) => lower.includes(w.toLowerCase())) ?? null
}

export class BlockedWordError extends Error {
  constructor(word: string) {
    super(`Not saved: contains a blocked word ("${word}")`)
  }
}

/** Call before saving any free text. Throws BlockedWordError if a blocked word is present. */
export function guardText(...texts: (string | null | undefined)[]): void {
  for (const t of texts) {
    if (!t) continue
    const hit = findBlocked(t)
    if (hit) throw new BlockedWordError(hit)
  }
}
