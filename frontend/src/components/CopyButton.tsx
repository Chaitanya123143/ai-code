import { useState } from 'react'
import Icon from './icons'

interface CopyButtonProps {
  text: string
  label?: string
  className?: string
  iconOnly?: boolean
}

export default function CopyButton({
  text,
  label = 'Copy',
  className = '',
  iconOnly = false,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      /* clipboard unavailable */
    }
  }

  if (iconOnly) {
    return (
      <button
        type="button"
        onClick={handleCopy}
        title={label}
        aria-label={label}
        className={`icon-btn ${copied ? 'text-emerald-400' : ''} ${className}`}
      >
        <Icon name={copied ? 'check' : 'copy'} size={15} />
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
        copied
          ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300'
          : 'border-[var(--border-strong)] bg-[var(--surface-strong)] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
      } ${className}`}
    >
      <Icon name={copied ? 'check' : 'copy'} size={14} />
      {copied ? 'Copied' : label}
    </button>
  )
}
