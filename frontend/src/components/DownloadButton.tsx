import Icon from './icons'
import type { Language } from '../types'
import { languageToExtension } from '../lib/utils'

interface DownloadButtonProps {
  text: string
  language: Language
  filename?: string
  className?: string
  iconOnly?: boolean
}

export default function DownloadButton({
  text,
  language,
  filename = 'generated-code',
  className = '',
  iconOnly = false,
}: DownloadButtonProps) {
  function handleDownload() {
    if (!text) return
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${filename}.${languageToExtension(language)}`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const extension = languageToExtension(language)

  if (iconOnly) {
    return (
      <button
        type="button"
        onClick={handleDownload}
        title={`Download ${filename}.${extension}`}
        aria-label={`Download ${filename}.${extension}`}
        className={`icon-btn ${className}`}
      >
        <Icon name="download" size={15} />
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={handleDownload}
      className={`inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-strong)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] transition hover:bg-[var(--surface-hover)] hover:text-[var(--text)] ${className}`}
    >
      <Icon name="download" size={14} />
      Download
    </button>
  )
}
