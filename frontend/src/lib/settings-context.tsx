import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Language } from '../types'

export type Theme = 'dark' | 'light'
export type PreferredProvider = 'auto' | 'groq' | 'gemini'

export interface Settings {
  theme: Theme
  animations: boolean
  editorFontSize: number
  tabSize: number
  wordWrap: boolean
  autosave: boolean
  preferredLanguage: Language
  preferredProvider: PreferredProvider
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'dark',
  animations: true,
  editorFontSize: 13.5,
  tabSize: 4,
  wordWrap: true,
  autosave: false,
  preferredLanguage: 'python',
  preferredProvider: 'auto',
}

const STORAGE_KEY = 'codeforge.settings.v1'

interface SettingsContextValue {
  settings: Settings
  update: <K extends keyof Settings>(key: K, value: Settings[K]) => void
  reset: () => void
}

const SettingsContext = createContext<SettingsContextValue | null>(null)

function loadSettings(): Settings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_SETTINGS
    const parsed = JSON.parse(raw) as Partial<Settings>
    return { ...DEFAULT_SETTINGS, ...parsed }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(loadSettings)

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme
    document.documentElement.dataset.animations = settings.animations
      ? 'on'
      : 'off'
  }, [settings.theme, settings.animations])

  const update = useCallback(
    <K extends keyof Settings>(key: K, value: Settings[K]) => {
      setSettings((current) => {
        const next = { ...current, [key]: value }
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
        } catch {
          /* storage unavailable */
        }
        return next
      })
    },
    [],
  )

  const reset = useCallback(() => {
    setSettings(DEFAULT_SETTINGS)
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      /* storage unavailable */
    }
  }, [])

  const value = useMemo(
    () => ({ settings, update, reset }),
    [settings, update, reset],
  )

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  )
}

export function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext)
  if (!context) {
    throw new Error('useSettings must be used within a SettingsProvider')
  }
  return context
}
