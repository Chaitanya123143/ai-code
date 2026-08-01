import { Fragment, type ReactNode } from 'react'

/** Split a block's inline text into styled spans for **bold** and `code`. */
function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
  return parts.map((part, index) => {
    const key = `${keyPrefix}-${index}`
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={key} className="font-semibold text-[var(--text)]">
          {part.slice(2, -2)}
        </strong>
      )
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 1) {
      return (
        <code
          key={key}
          className="rounded-md border border-[var(--border)] bg-[var(--surface-strong)] px-1.5 py-0.5 font-mono text-[0.85em] text-[var(--accent)]"
        >
          {part.slice(1, -1)}
        </code>
      )
    }
    return <Fragment key={key}>{part}</Fragment>
  })
}

interface MarkdownProps {
  content: string
  className?: string
}

/**
 * A tiny, dependency-free markdown renderer covering the subset the LLM
 * feedback uses: headings, code fences, bullet/numbered lists and bold /
 * inline-code emphasis.
 */
export default function Markdown({ content, className = '' }: MarkdownProps) {
  const lines = content.split('\n')
  const blocks: ReactNode[] = []
  let inFence = false
  let fenceLines: string[] = []
  let paragraph: string[] = []
  let list: { ordered: boolean; items: ReactNode[] } | null = null
  let key = 0

  const flushParagraph = () => {
    if (paragraph.length === 0) return
    blocks.push(
      <p key={key++} className="text-sm leading-6 text-[var(--text-muted)]">
        {renderInline(paragraph.join(' '), `p${key}`)}
      </p>,
    )
    paragraph = []
  }

  const flushList = () => {
    if (!list) return
    const Tag = list.ordered ? 'ol' : 'ul'
    blocks.push(
      <Tag
        key={key++}
        className="space-y-1.5 text-sm leading-6 text-[var(--text-muted)]"
      >
        {list.items.map((item, index) => (
          <li key={index} className="flex gap-2">
            <span className="mt-[0.35em] text-[var(--accent)]">
              {list?.ordered ? `${index + 1}.` : '•'}
            </span>
            <span>{item}</span>
          </li>
        ))}
      </Tag>,
    )
    list = null
  }

  const flushFence = () => {
    blocks.push(
      <pre
        key={key++}
        className="overflow-x-auto rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-3 font-mono text-[12px] leading-5 text-[var(--text)]"
      >
        {fenceLines.join('\n')}
      </pre>,
    )
    fenceLines = []
    inFence = false
  }

  for (const rawLine of lines) {
    const line = rawLine.trimEnd()

    if (inFence) {
      if (line.trimStart().startsWith('```')) {
        flushFence()
        continue
      }
      fenceLines.push(line)
      continue
    }

    if (line.trimStart().startsWith('```')) {
      flushParagraph()
      flushList()
      inFence = true
      continue
    }

    if (line.trim() === '') {
      flushParagraph()
      flushList()
      continue
    }

    if (/^#{1,3}\s/.test(line)) {
      flushParagraph()
      flushList()
      const level = line.match(/^#+/)?.[0].length ?? 1
      const text = line.replace(/^#{1,3}\s*/, '')
      const HeadingTag = (['h1', 'h2', 'h3'] as const)[Math.min(level, 3) - 1]
      blocks.push(
        <HeadingTag
          key={key++}
          className={
            level <= 1
              ? 'mt-1 text-base font-bold text-[var(--text)]'
              : 'mt-1 text-sm font-semibold text-[var(--text)]'
          }
        >
          {renderInline(text, `h${key}`)}
        </HeadingTag>,
      )
      continue
    }

    const bullet = line.match(/^[-*•]\s+(.*)$/)
    if (bullet) {
      flushParagraph()
      if (!list || list.ordered) list = { ordered: false, items: [] }
      list.items.push(renderInline(bullet[1], `li${key}-${list.items.length}`))
      continue
    }

    const numbered = line.match(/^\d+[.)]\s+(.*)$/)
    if (numbered) {
      flushParagraph()
      if (!list || !list.ordered) list = { ordered: true, items: [] }
      list.items.push(renderInline(numbered[1], `li${key}-${list.items.length}`))
      continue
    }

    flushList()
    paragraph.push(line)
  }

  flushParagraph()
  flushList()
  if (inFence) flushFence()

  return (
    <div className={`space-y-3 ${className}`}>
      {blocks.length > 0 ? blocks : <p className="faint text-sm">—</p>}
    </div>
  )
}
