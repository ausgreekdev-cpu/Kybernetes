import { supabase, must } from './supabase'

// Free hours: when you're available for this work, e.g. "Weekdays 6-10pm, weekends all day".
// The BDM plans around it. It never records why other hours are taken.
export async function getFreeHours(): Promise<string> {
  const row = must(await supabase.from('settings').select('free_hours').maybeSingle())
  return (row as { free_hours: string | null } | null)?.free_hours ?? ''
}

export async function setFreeHours(v: string): Promise<void> {
  const { data } = await supabase.auth.getUser()
  if (!data.user) throw new Error('Not signed in')
  must(await supabase.from('settings').upsert({ user_id: data.user.id, free_hours: v }))
}
