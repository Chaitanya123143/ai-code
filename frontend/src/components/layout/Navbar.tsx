import { NavLink } from 'react-router-dom'
import { motion } from 'framer-motion'
import Icon, { type IconName } from '../icons'
import { useSettings } from '../../lib/settings-context'

interface NavbarProps {
  onOpenMenu: () => void
}

const navItems: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: '/', label: 'Workspace', icon: 'code', end: true },
  { to: '/history', label: 'History', icon: 'history' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
]

export default function Navbar({ onOpenMenu }: NavbarProps) {
  const { settings, update } = useSettings()
  const isDark = settings.theme === 'dark'

  return (
    <header className="fixed inset-x-0 top-0 z-30 h-16 border-b border-[var(--border)] bg-[var(--bg-elevated)]/80 backdrop-blur-xl lg:left-64">
      <div className="flex h-full items-center gap-3 px-4 md:px-6">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
          className="icon-btn lg:hidden"
        >
          <Icon name="menu" size={20} />
        </button>

        <div className="flex items-center gap-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `focus-ring hidden items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition sm:inline-flex ${
                  isActive
                    ? 'bg-[var(--surface-hover)] text-[var(--text)]'
                    : 'muted hover:text-[var(--text)]'
                }`
              }
            >
              <Icon name={item.icon} size={16} />
              {item.label}
            </NavLink>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-2">
          <span className="badge badge-emerald hidden md:inline-flex">
            <span className="status-dot bg-[var(--success)]" />
            Groq · Llama 3.3
          </span>
          <span className="badge badge-violet hidden md:inline-flex">
            <span className="status-dot bg-[var(--accent)]" />
            Gemini Flash
          </span>

          <button
            type="button"
            onClick={() => update('theme', isDark ? 'light' : 'dark')}
            aria-label={
              isDark ? 'Switch to light theme' : 'Switch to dark theme'
            }
            className="icon-btn"
          >
            {isDark ? <Icon name="sun" size={17} /> : <Icon name="moon" size={17} />}
          </button>

          <NavLink
            to="/settings"
            aria-label="Settings"
            className="icon-btn lg:hidden"
          >
            <Icon name="settings" size={18} />
          </NavLink>
        </div>
      </div>

      <motion.div
        layoutId="navbar-title"
        className="hidden"
        aria-hidden="true"
      />
    </header>
  )
}
