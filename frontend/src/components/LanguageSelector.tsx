import { motion } from 'framer-motion'
import Icon from './icons'
import type { Language } from '../types'

interface LanguageSelectorProps {
  value: Language
  onChange: (language: Language) => void
}

const options: { value: Language; label: string; icon: 'braces' | 'file' }[] = [
  { value: 'python', label: 'Python', icon: 'file' },
  { value: 'javascript', label: 'JavaScript', icon: 'braces' },
]

export default function LanguageSelector({
  value,
  onChange,
}: LanguageSelectorProps) {
  return (
    <div>
      <span className="label mb-1.5 flex items-center gap-1.5">
        <Icon name="language" size={13} />
        Language
      </span>
      <div className="flex rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-1">
        {options.map((option) => {
          const active = value === option.value
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onChange(option.value)}
              aria-pressed={active}
              className={`focus-ring relative flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
                active ? 'text-[var(--text)]' : 'muted hover:text-[var(--text)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="language-pill"
                  className="absolute inset-0 rounded-lg bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] ring-1 ring-[color-mix(in_srgb,var(--accent)_35%,transparent)]"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                />
              )}
              <span className="relative flex items-center gap-2">
                <Icon
                  name={option.icon}
                  size={15}
                  className={
                    option.value === 'python' ? 'text-sky-400' : 'text-amber-400'
                  }
                />
                {option.label}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
