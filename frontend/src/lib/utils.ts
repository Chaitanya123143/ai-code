import type { Language } from '../types'

export function languageToMonaco(language: Language): string {
  return language === 'python' ? 'python' : 'javascript'
}

export function languageToExtension(language: Language): string {
  return language === 'python' ? 'py' : 'js'
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
