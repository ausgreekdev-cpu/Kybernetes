import { useEffect, useState } from 'react'
import { Route, Routes, Link } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { supabase, supabaseConfigured } from './lib/supabase'
import { Nav } from './components/Nav'
import Login from './pages/Login'
import Today from './pages/Today'
import Streams from './pages/Streams'
import StreamDetail from './pages/StreamDetail'
import Jobs from './pages/Jobs'
import People from './pages/People'
import PersonDetail from './pages/PersonDetail'
import AskBdm from './pages/AskBdm'
import Weekly from './pages/Weekly'
import Settings from './pages/Settings'

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setReady(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (!supabaseConfigured) {
    return (
      <div className="p-6 max-w-xl mx-auto space-y-2">
        <h1 className="text-xl font-bold">Kybernetes</h1>
        <p className="text-slate-300">
          Supabase isn't configured. Copy <code>.env.example</code> to <code>.env</code> and fill in your project URL and anon key.
        </p>
      </div>
    )
  }
  if (!ready) return null
  if (!session) return <Login />

  return (
    <div className="mx-auto max-w-xl px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-24">
      <header className="mb-4 flex items-center justify-between">
        <Link to="/" className="font-bold tracking-tight">
          Kybernetes
        </Link>
        <Link to="/settings" className="text-sm text-slate-400">
          Settings
        </Link>
      </header>
      <Routes>
        <Route path="/" element={<Today />} />
        <Route path="/streams" element={<Streams />} />
        <Route path="/streams/:id" element={<StreamDetail />} />
        <Route path="/jobs" element={<Jobs />} />
        <Route path="/people" element={<People />} />
        <Route path="/people/:id" element={<PersonDetail />} />
        <Route path="/ask" element={<AskBdm />} />
        <Route path="/weekly" element={<Weekly />} />
        <Route path="/settings" element={<Settings />} />
      </Routes>
      <Nav />
    </div>
  )
}
