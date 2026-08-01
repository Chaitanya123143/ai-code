import { Fragment } from 'react'
import type { Language } from '../types'

type TokenType =
  | 'keyword'
  | 'string'
  | 'comment'
  | 'number'
  | 'decorator'
  | 'operator'
  | 'plain'

interface Token {
  type: TokenType
  text: string
}

const PY_KEYWORDS =
  'def|class|import|from|return|if|elif|else|for|while|in|not|and|or|None|True|False|with|as|try|except|finally|raise|lambda|yield|global|nonlocal|pass|break|continue|assert|del|is|async|await|match|case|self'

const JS_KEYWORDS =
  'const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|new|class|extends|super|import|export|from|default|async|await|try|catch|finally|throw|typeof|instanceof|in|of|this|undefined|null|true|false|yield|static|get|set'

const PY_PATTERN = new RegExp(
  `(?<comment>#[^\\n]*)|(?<string>'(?:''|[^'\\\\])*'?|"(?:""|[^"\\\\])*"?)|(?<number>\\b\\d+(?:\\.\\d+)?\\b)|(?<keyword>\\b(?:${PY_KEYWORDS})\\b)|(?<decorator>@\\w+)`,
  'g',
)

const JS_PATTERN = new RegExp(
  `(?<comment>\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/)|(?<string>\\\`(?:[^\\\`\\\\]|\\\\.)*\\\`|'(?:[^'\\\\]|\\\\.)*'|"(?:[^"\\\\]|\\\\.)*")|(?<number>\\b\\d+(?:\\.\\d+)?\\b)|(?<keyword>\\b(?:${JS_KEYWORDS})\\b)|(?<operator>[+\\-*/%<>=!&|^~?:]+)`,
  'g',
)

function tokenizeLine(line: string, language: Language): Token[] {
  const pattern = language === 'python' ? PY_PATTERN : JS_PATTERN
  pattern.lastIndex = 0
  const tokens: Token[] = []
  let cursor = 0
  let match: RegExpExecArray | null

  while ((match = pattern.exec(line)) !== null) {
    if (match.index > cursor) {
      tokens.push({ type: 'plain', text: line.slice(cursor, match.index) })
    }
    const type = (match.groups
      ? (Object.entries(match.groups).find(
          ([, value]) => value !== undefined,
        )?.[0] as TokenType)
      : 'plain') || 'plain'
    tokens.push({ type, text: match[0] })
    cursor = match.index + match[0].length
  }
  if (cursor < line.length) {
    tokens.push({ type: 'plain', text: line.slice(cursor) })
  }
  return tokens
}

const tokenClass: Record<TokenType, string> = {
  keyword: 'text-[#c792ea]',
  string: 'text-[#a5e844]',
  comment: 'text-[#64748b] italic',
  number: 'text-[#f78c6c]',
  decorator: 'text-[#82aaff]',
  operator: 'text-[#89ddff]',
  plain: 'text-[var(--text)]',
}

interface CodeBlockProps {
  code: string
  language: Language
  maxHeight?: string
}

export default function CodeBlock({
  code,
  language,
  maxHeight = '380px',
}: CodeBlockProps) {
  const lines = code.replace(/\n$/, '').split('\n')

  return (
    <pre
      className="overflow-auto p-4 font-mono text-[13px] leading-6"
      style={{ maxHeight }}
    >
      <code>
        {lines.map((line, index) => (
          <div key={index} className="flex">
            <span className="w-9 shrink-0 select-none pr-3 text-right text-[var(--text-faint)]">
              {index + 1}
            </span>
            <span className="flex-1 whitespace-pre">
              {line.length === 0
                ? '\u00A0'
                : tokenizeLine(line, language).map((token, tokenIndex) => (
                    <Fragment key={tokenIndex}>
                      <span className={tokenClass[token.type]}>
                        {token.text}
                      </span>
                    </Fragment>
                  ))}
            </span>
          </div>
        ))}
      </code>
    </pre>
  )
}
