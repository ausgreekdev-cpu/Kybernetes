import { NavLink } from 'react-router-dom'

const items = [
  { to: '/', label: 'Today' },
  { to: '/streams', label: 'Streams' },
  { to: '/jobs', label: 'Jobs' },
  { to: '/people', label: 'People' },
  { to: '/ask', label: 'Ask BDM' },
]

export function Nav() {
  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 border-t border-slate-800 bg-[#0b0f14]/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-xl">
        {items.map((i) => (
          <NavLink
            key={i.to}
            to={i.to}
            end={i.to === '/'}
            className={({ isActive }) =>
              `flex-1 py-3 text-center text-sm ${isActive ? 'text-sky-400 font-semibold' : 'text-slate-400'}`
            }
          >
            {i.label}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
