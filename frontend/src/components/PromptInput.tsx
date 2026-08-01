import { useId, useRef, useState } from 'react'
import Icon from './icons'

interface PromptInputProps {
  value: string
  onChange: (value: string) => void
  onSubmit?: () => void
  onAnalyze?: () => void
}

const MAX_LENGTH = 5000

const suggestions: { icon: 'sparkles' | 'shield' | 'zap'; text: string }[] = [
  {
    icon: 'sparkles',
    text: 'Write a function that sorts a list of dicts by a given key',
  },
  {
    icon: 'shield',
    text: 'Add input validation and error handling to this API endpoint',
  },
  {
    icon: 'zap',
    text: 'Optimize this loop for large datasets',
  },
]

export default function PromptInput({
  value,
  onChange,
  onSubmit,
  onAnalyze,
}: PromptInputProps) {
  const id = useId()
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const count = value.length
  const ratio = count / MAX_LENGTH
  const nearLimit = ratio > 0.9

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault()
      onSubmit?.()
    }
    if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key === 'Enter') {
      event.preventDefault()
      onAnalyze?.()
    }
  }

  function autoGrow() {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label
          htmlFor={id}
          className="label inline-flex items-center gap-1.5"
        >
          <Icon name="keyboard" size={13} />
          Prompt
        </label>
        <span
          className={`font-mono text-[10px] tabular-nums ${
            nearLimit ? 'text-[var(--danger)]' : 'faint'
          }`}
        >
          {count.toLocaleString()} / {MAX_LENGTH.toLocaleString()}
        </span>
      </div>

      <textarea
        id={id}
        ref={textareaRef}
        value={value}
        maxLength={MAX_LENGTH}
        onChange={(event) => {
          onChange(event.target.value)
          autoGrow()
        }}
        onKeyDown={handleKeyDown}
        onFocus={() => setShowSuggestions(true)}
        onBlur={() => window.setTimeout(() => setShowSuggestions(false), 150)}
        placeholder="Describe what you want to build…"
        rows={4}
        className="input resize-none leading-6 transition-[height]"
      />

      {showSuggestions && count === 0 && (
        <div className="space-y-1.5">
          <p className="label">Try an example</p>
          {suggestions.map((suggestion, index) => (
            <button
              key={index}
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onChange(suggestion.text)}
              className="focus-ring group flex w-full items-start gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-left text-xs text-[var(--text-muted)] transition hover:border-[var(--accent)] hover:text-[var(--text)]"
            >
              <Icon
                name={suggestion.icon}
                size={14}
                className="mt-0.5 shrink-0 text-[var(--accent)] transition group-hover:scale-110"
              />
              {suggestion.text}
            </button>
          ))}
        </div>
      )}

      <p className="faint flex items-center gap-1.5 text-[10px]">
        <Icon name="keyboard" size={12} />
        Ctrl/⌘ + Enter to generate · Ctrl/⌘ + Shift + Enter to analyse
      </p>
    </div>
  )
}
