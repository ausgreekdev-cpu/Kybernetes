import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { ErrorNote } from '../components/ui'

export default function Login() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function send(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin },
    })
    if (error) setError(error.message)
    else setSent(true)
  }

  return (
    <div className="mx-auto max-w-sm p-6 pt-24 space-y-4">
      <h1 className="text-2xl font-bold">Kybernetes</h1>
      {sent ? (
        <p className="text-slate-300">Check your email for the sign-in link.</p>
      ) : (
        <form onSubmit={send} className="space-y-3">
          <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          <button className="btn w-full">Email me a sign-in link</button>
        </form>
      )}
      <ErrorNote error={error} />
    </div>
  )
}
