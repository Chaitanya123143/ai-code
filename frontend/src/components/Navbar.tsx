import { Link, NavLink } from 'react-router-dom'

export default function Navbar() {
  return (
    <header className="fixed inset-x-0 top-0 z-20 h-16 border-b border-slate-800 bg-slate-950/90 backdrop-blur md:left-60">
      <div className="flex h-full items-center gap-4 px-6">
        <Link to="/" className="text-sm font-bold text-slate-100 md:hidden">
          CodeForge
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `rounded-md px-3 py-1.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`
            }
          >
            Workspace
          </NavLink>
          <NavLink
            to="/history"
            className={({ isActive }) =>
              `rounded-md px-3 py-1.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`
            }
          >
            History
          </NavLink>
        </div>

        <div className="ml-auto flex items-center gap-3">
          <span className="hidden items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300 sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Groq · Llama3
          </span>
          <span className="hidden items-center gap-1.5 rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-300 sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-violet-400" />
            Gemini
          </span>
        </div>
      </div>
    </header>
  )
}
