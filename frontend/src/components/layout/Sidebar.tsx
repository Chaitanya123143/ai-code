import { NavLink } from 'react-router-dom'
import { motion } from 'framer-motion'
import Icon, { type IconName } from '../icons'

const navItems: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: '/', label: 'Workspace', icon: 'code', end: true },
  { to: '/history', label: 'History', icon: 'history' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
]

export default function Sidebar() {
  return (
    <motion.aside
      initial={{ x: -280, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[var(--border)] bg-[var(--bg-elevated)]/85 backdrop-blur-lg lg:flex"
    >
      <div className="flex h-16 items-center gap-2.5 border-b border-[var(--border)] px-5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--accent)] to-[var(--accent-2)] text-sm font-black text-white shadow-lg shadow-[color-mix(in_srgb,var(--accent)_40%,transparent)]">
          {'</>'}
        </span>
        <div className="leading-tight">
          <p className="text-sm font-bold text-[var(--text)]">CodeForge</p>
          <p className="text-[10px] font-medium tracking-[0.14em] text-[var(--text-faint)] uppercase">
            AI Code Platform
          </p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 p-3" aria-label="Main navigation">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `focus-ring group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] text-[var(--accent)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  name={item.icon}
                  size={19}
                  className={isActive ? '' : 'transition group-hover:scale-110'}
                />
                {item.label}
                {isActive && (
                  <motion.span
                    layoutId="sidebar-active"
                    className="ml-auto h-1.5 w-1.5 rounded-full bg-[var(--accent)]"
                  />
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="space-y-3 border-t border-[var(--border)] p-4 text-xs">
        <div className="flex flex-wrap gap-1.5">
          <span className="badge badge-emerald">
            <span className="status-dot bg-[var(--success)]" />
            Groq
          </span>
          <span className="badge badge-violet">
            <span className="status-dot bg-[var(--accent)]" />
            Gemini
          </span>
        </div>
        <div className="faint flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5">
            <Icon name="github" size={13} />
            Clean Architecture
          </span>
          <span>v1.1.0</span>
        </div>
      </div>
    </motion.aside>
  )
}
