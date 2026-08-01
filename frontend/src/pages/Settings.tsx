import { useCallback, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import Icon, { type IconName } from '../components/icons'
import { Card, CardHeader, Badge } from '../components/ui'
import { useSettings, type Settings } from '../lib/settings-context'
import { apiClient } from '../services/api'

interface ToggleProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
}

function Toggle({ checked, onChange, label }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`focus-ring relative h-6 w-11 shrink-0 rounded-full transition-colors ${
        checked ? 'bg-[var(--accent)]' : 'bg-[var(--border-strong)]'
      }`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
          checked ? 'left-[22px]' : 'left-0.5'
        }`}
      />
    </button>
  )
}

interface SegmentedProps<T extends string | number> {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  label: string
}

function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
}: SegmentedProps<T>) {
  return (
    <div>
      <span className="label mb-1.5 block">{label}</span>
      <div className="flex rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-1">
        {options.map((option) => {
          const active = value === option.value
          return (
            <button
              key={String(option.value)}
              type="button"
              onClick={() => onChange(option.value)}
              aria-pressed={active}
              className={`focus-ring flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-[var(--accent)]'
                  : 'muted hover:text-[var(--text)]'
              }`}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Section({
  icon,
  title,
  children,
}: {
  icon: IconName
  title: string
  children: React.ReactNode
}) {
  return (
    <Card className="overflow-hidden">
      <CardHeader icon={icon} title={title} />
      <div className="space-y-5 p-5">{children}</div>
    </Card>
  )
}

function Row({
  label,
  hint,
  control,
}: {
  label: string
  hint?: string
  control: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm font-medium text-[var(--text)]">{label}</p>
        {hint && <p className="faint mt-0.5 text-xs">{hint}</p>}
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  )
}

export default function SettingsPage() {
  const { settings, update, reset } = useSettings()
  const [health, setHealth] = useState<
    { status: string; database: string } | 'unknown' | null
  >(null)
  const [checking, setChecking] = useState(false)

  const set = useCallback(
    <K extends keyof Settings>(key: K) => (value: Settings[K]) => update(key, value),
    [update],
  )

  const checkHealth = useCallback(async () => {
    setChecking(true)
    setHealth(null)
    try {
      const { data } = await apiClient.get<{ status: string; database: string }>(
        '/health/',
      )
      setHealth(data)
    } catch {
      setHealth('unknown')
    } finally {
      setChecking(false)
    }
  }, [])

  useEffect(() => {
    void checkHealth()
  }, [checkHealth])

  return (
    <div className="mx-auto max-w-3xl space-y-5 p-4 md:p-6 lg:p-8">
      <motion.header
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
      >
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text)] md:text-3xl">
          Settings
        </h1>
        <p className="muted mt-1 text-sm">
          Preferences are stored locally in your browser.
        </p>
      </motion.header>

      <Section icon="sun" title="Appearance">
        <Segmented
          label="Theme"
          value={settings.theme}
          options={[
            { value: 'dark' as const, label: 'Dark' },
            { value: 'light' as const, label: 'Light' },
          ]}
          onChange={set('theme')}
        />
        <Row
          label="Animations"
          hint="Smooth transitions and motion effects"
          control={
            <Toggle
              checked={settings.animations}
              onChange={set('animations')}
              label="Toggle animations"
            />
          }
        />
      </Section>

      <Section icon="code" title="Editor">
        <Row
          label="Font size"
          hint={`${settings.editorFontSize}px — readable and compact`}
          control={
            <div className="flex w-48 items-center gap-3">
              <span className="faint font-mono text-xs">
                {settings.editorFontSize.toFixed(1)}
              </span>
              <input
                type="range"
                min={11}
                max={22}
                step={0.5}
                value={settings.editorFontSize}
                onChange={(event) => set('editorFontSize')(Number(event.target.value))}
                aria-label="Editor font size"
                className="flex-1 accent-[var(--accent)]"
              />
            </div>
          }
        />
        <Segmented
          label="Tab size"
          value={settings.tabSize}
          options={[
            { value: 2, label: '2' },
            { value: 4, label: '4' },
            { value: 8, label: '8' },
          ]}
          onChange={set('tabSize')}
        />
        <Row
          label="Word wrap"
          hint="Wrap long lines in the editor"
          control={
            <Toggle
              checked={settings.wordWrap}
              onChange={set('wordWrap')}
              label="Toggle word wrap"
            />
          }
        />
        <Row
          label="Autosave draft"
          hint="Keep a local draft of the editor between sessions"
          control={
            <Toggle
              checked={settings.autosave}
              onChange={set('autosave')}
              label="Toggle autosave draft"
            />
          }
        />
      </Section>

      <Section icon="sparkles" title="Preferences">
        <Segmented
          label="Preferred language"
          value={settings.preferredLanguage}
          options={[
            { value: 'python' as const, label: 'Python' },
            { value: 'javascript' as const, label: 'JavaScript' },
          ]}
          onChange={set('preferredLanguage')}
        />
        <Row
          label="Provider routing"
          hint="Auto picks Groq for simple tasks, Gemini for complex ones"
          control={<Badge tone="violet">Auto</Badge>}
        />
      </Section>

      <Section icon="activity" title="Connection">
        <Row
          label="Backend health"
          hint="Check that the API and database are reachable"
          control={
            <button
              type="button"
              onClick={() => void checkHealth()}
              disabled={checking}
              className="btn btn-outline"
            >
              {checking ? (
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[var(--border-strong)] border-t-[var(--accent)]" />
              ) : (
                <Icon name="refresh" size={14} />
              )}
              Check
            </button>
          }
        />
        <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
          <span className="status-dot bg-[var(--text-faint)]" />
          <span className="text-sm text-[var(--text-muted)]">
            {health === null
              ? 'Checking…'
              : health === 'unknown'
                ? 'Backend unreachable'
                : health.status === 'healthy'
                  ? `Healthy · database ${health.database}`
                  : `Status: ${health.status}`}
          </span>
        </div>
      </Section>

      <div className="flex justify-end pt-1">
        <button
          type="button"
          onClick={() => {
            reset()
            window.localStorage.removeItem('codeforge.draft')
          }}
          className="btn btn-danger"
        >
          <Icon name="refresh" size={14} />
          Reset all preferences
        </button>
      </div>
    </div>
  )
}
