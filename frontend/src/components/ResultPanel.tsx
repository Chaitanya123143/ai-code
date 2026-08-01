import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import Icon, { type IconName } from './icons'
import { Card, CardHeader, Badge, type BadgeTone } from './ui'
import CodeBlock from './CodeBlock'
import Markdown from './Markdown'
import CopyButton from './CopyButton'
import DownloadButton from './DownloadButton'
import Spinner from './Spinner'
import type {
  AnalyzeResponse,
  GenerateResponse,
  Language,
  StaticAnalysis,
  StaticIssue,
} from '../types'

interface ResultPanelProps {
  generateResult: GenerateResponse | null
  analyzeResult: AnalyzeResponse | null
  language: Language
  loading: boolean
}

/* ------------------------------------------------------------------ */

function ModelBadge({ model }: { model: string }) {
  const isGroq = model.toLowerCase().includes('llama')
  return (
    <Badge tone={isGroq ? 'emerald' : 'violet'}>
      <Icon name={isGroq ? 'zap' : 'sparkles'} size={11} />
      {model}
    </Badge>
  )
}

function Collapse({
  open,
  onToggle,
  label,
}: {
  open: boolean
  onToggle: () => void
  label: string
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="icon-btn !h-7 !w-7"
      title={open ? `Collapse ${label}` : `Expand ${label}`}
      aria-label={open ? `Collapse ${label}` : `Expand ${label}`}
    >
      <motion.span
        animate={{ rotate: open ? 180 : 0 }}
        transition={{ duration: 0.2 }}
      >
        <Icon name="chevron-down" size={15} />
      </motion.span>
    </button>
  )
}

/* ------------------------------------------------------------------ */

const severityStyles: Record<string, BadgeTone> = {
  error: 'rose',
  fatal: 'rose',
  warning: 'amber',
  convention: 'sky',
  info: 'sky',
  refactor: 'violet',
}

function severityCounts(issues: StaticIssue[]): Record<string, number> {
  return issues.reduce<Record<string, number>>((acc, issue) => {
    acc[issue.severity] = (acc[issue.severity] ?? 0) + 1
    return acc
  }, {})
}

function StaticCard({ analysis }: { analysis: StaticAnalysis }) {
  const [open, setOpen] = useState(true)
  const counts = severityCounts(analysis.issues)
  const clean = analysis.issues.length === 0

  return (
    <Card>
      <CardHeader
        icon="search"
        iconClassName={clean ? 'text-[var(--success)]' : 'text-[var(--warning)]'}
        title={analysis.tool}
        subtitle={analysis.summary}
        actions={
          <>
            {!clean && (
              <div className="hidden items-center gap-1 sm:flex">
                {Object.entries(counts).map(([severity, count]) => (
                  <Badge key={severity} tone={severityStyles[severity] ?? 'slate'}>
                    {severity}: {count}
                  </Badge>
                ))}
              </div>
            )}
            <Collapse open={open} onToggle={() => setOpen(!open)} label="issues" />
          </>
        }
      />
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden"
          >
            {clean ? (
              <div className="flex items-center gap-2 px-4 py-4 text-sm text-[var(--success)]">
                <Icon name="check" size={16} />
                No issues detected by {analysis.tool}.
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border)]">
                {analysis.issues.map((issue, index) => (
                  <li key={index} className="flex gap-3 px-4 py-2.5 text-sm">
                    <span className="h-fit shrink-0">
                      <Badge tone={severityStyles[issue.severity] ?? 'slate'}>
                        {issue.severity}
                      </Badge>
                    </span>
                    <div className="min-w-0">
                      <p className="text-[var(--text)]">{issue.message}</p>
                      <p className="faint mt-0.5 font-mono text-[11px]">
                        line {issue.line ?? '–'}
                        {issue.column ? `:${issue.column}` : ''}
                        {issue.symbol ? ` · ${issue.symbol}` : ''}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  )
}

/* ------------------------------------------------------------------ */

function ReviewCard({
  available,
  error,
  content,
  title,
  icon,
  tone,
  fallbackTriggered = false,
  providerUsed = null,
  primaryProvider = null,
  llmError = null,
}: {
  available: boolean
  error: string | null
  content: string
  title: string
  icon: IconName
  tone: 'ok' | 'warn'
  fallbackTriggered?: boolean
  providerUsed?: string | null
  primaryProvider?: string | null
  llmError?: string | null
}) {
  const [open, setOpen] = useState(true)

  const providerLabel = providerUsed
    ? providerUsed.charAt(0).toUpperCase() + providerUsed.slice(1)
    : 'Fallback provider'
  const primaryLabel = primaryProvider
    ? primaryProvider.charAt(0).toUpperCase() + primaryProvider.slice(1)
    : 'Primary provider'

  return (
    <Card>
      <CardHeader
        icon={icon}
        iconClassName={
          available
            ? 'text-[var(--accent)]'
            : tone === 'warn'
              ? 'text-[var(--warning)]'
              : 'text-[var(--danger)]'
        }
        title={title}
        subtitle={
          available
            ? fallbackTriggered
              ? `Reviewed using ${providerLabel}`
              : 'AI review by Gemini Flash'
            : 'AI review currently unavailable'
        }
        actions={
          <>
            {available ? (
              fallbackTriggered ? (
                <Badge tone="amber">
                  <Icon name="refresh" size={11} />
                  Fallback
                </Badge>
              ) : (
                <Badge tone="violet">
                  <Icon name="sparkles" size={11} />
                  Available
                </Badge>
              )
            ) : (
              <Badge tone="rose">
                <Icon name="alert" size={11} />
                Unavailable
              </Badge>
            )}
            <Collapse open={open} onToggle={() => setOpen(!open)} label="review" />
          </>
        }
      />
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden"
          >
            {available ? (
              <div className="px-4 py-4">
                {fallbackTriggered && (
                  <div className="mb-3 flex items-start gap-3 rounded-lg border border-[color-mix(in_srgb,var(--warning)_30%,transparent)] bg-[color-mix(in_srgb,var(--warning)_8%,transparent)] px-3 py-2.5 text-sm">
                    <Icon
                      name="refresh"
                      size={16}
                      className="mt-0.5 shrink-0 text-[var(--warning)]"
                    />
                    <div>
                      <p className="font-semibold text-[var(--warning)]">
                        Reviewed using {providerLabel} ({primaryLabel} unavailable)
                      </p>
                      <p className="mt-0.5 break-words text-xs text-[var(--text-muted)]">
                        {llmError ||
                          'The primary provider failed; this review was served by the fallback provider.'}
                      </p>
                    </div>
                  </div>
                )}
                <Markdown content={content} />
              </div>
            ) : (
              <div className="space-y-3 px-4 py-4">
                <div className="flex items-start gap-3 rounded-lg border border-[color-mix(in_srgb,var(--warning)_30%,transparent)] bg-[color-mix(in_srgb,var(--warning)_8%,transparent)] px-3 py-2.5 text-sm text-[var(--warning)]">
                  <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
                  <div>
                    <p className="font-semibold">AI Review unavailable</p>
                    <p className="mt-0.5 break-words text-xs text-[var(--text-muted)]">
                      {error || 'No reason provided.'}
                    </p>
                  </div>
                </div>
                <p className="faint text-xs">
                  Static analysis above is still authoritative — results are
                  based on real linting tools.
                </p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  )
}

/* ------------------------------------------------------------------ */

function GenerateView({
  result,
  language,
}: {
  result: GenerateResponse
  language: Language
}) {
  const [showExplanation, setShowExplanation] = useState(true)

  return (
    <Card className="overflow-hidden">
      <CardHeader
        icon="code"
        title="Generated Code"
        subtitle="Routed to the best-fit model for the task"
        actions={
          <>
            <ModelBadge model={result.routed_model} />
            <CopyButton text={result.code} label="Copy code" className="h-8" />
            <DownloadButton
              text={result.code}
              language={language}
              className="h-8"
            />
          </>
        }
      />
      <CodeBlock code={result.code} language={language} maxHeight="420px" />

      {result.explanation && (
        <div className="border-t border-[var(--border)]">
          <div className="flex items-center justify-between px-4 py-2.5">
            <span className="label inline-flex items-center gap-1.5">
              <Icon name="info" size={13} />
              Explanation
            </span>
            <Collapse
              open={showExplanation}
              onToggle={() => setShowExplanation(!showExplanation)}
              label="explanation"
            />
          </div>
          <AnimatePresence initial={false}>
            {showExplanation && (
              <motion.div
                key="explanation"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.22 }}
                className="overflow-hidden"
              >
                <div className="px-4 pb-4">
                  <Markdown content={result.explanation} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </Card>
  )
}

/* ------------------------------------------------------------------ */

function AnalyzeView({
  result,
}: {
  result: AnalyzeResponse
}) {
  const { review, security } = splitFeedback(result.llm_feedback)

  return (
    <div className="space-y-4">
      {result.static_analysis.map((analysis) => (
        <StaticCard key={analysis.tool} analysis={analysis} />
      ))}

      <ReviewCard
        available={result.ai_review_available}
        error={result.ai_review_error}
        content={review}
        title="AI Review"
        icon="sparkles"
        tone="ok"
        fallbackTriggered={result.fallback_triggered}
        providerUsed={result.provider_used}
        primaryProvider={result.primary_provider}
        llmError={result.llm_error}
      />

      {security !== null && (
        <ReviewCard
          available={!security.startsWith('AI Security Review unavailable.')}
          error={result.ai_review_error}
          content={security}
          title="Security Review"
          icon="shield"
          tone="warn"
          fallbackTriggered={result.fallback_triggered}
          providerUsed={result.provider_used}
          primaryProvider={result.primary_provider}
          llmError={result.llm_error}
        />
      )}
    </div>
  )
}

function splitFeedback(feedback: string): {
  review: string
  security: string | null
} {
  const marker = '## Security Review'
  const index = feedback.indexOf(marker)
  if (index === -1) {
    return { review: feedback.trim(), security: null }
  }
  return {
    review: feedback.slice(0, index).trim(),
    security: feedback.slice(index + marker.length).trim(),
  }
}

/* ------------------------------------------------------------------ */

export default function ResultPanel({
  generateResult,
  analyzeResult,
  language,
  loading,
}: ResultPanelProps) {
  const hasGenerate = Boolean(generateResult)
  const hasAnalyze = Boolean(analyzeResult)

  if (loading) {
    return (
      <div className="glass-card">
        <Spinner
          label={hasGenerate ? 'Generating code…' : 'Running analysis…'}
        />
      </div>
    )
  }

  if (!hasGenerate && !hasAnalyze) {
    return (
      <div className="glass-card border-dashed px-6 py-14 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface-strong)]">
          <Icon name="sparkles" size={26} className="text-[var(--accent)]" />
        </div>
        <p className="text-sm font-medium text-[var(--text)]">
          Results will appear here
        </p>
        <p className="muted mx-auto mt-1 max-w-sm text-xs leading-5">
          Generate code from a prompt, or run a real static analysis (pylint /
          ESLint) plus an AI review on the editor content.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {generateResult && <GenerateView result={generateResult} language={language} />}
      {analyzeResult && <AnalyzeView result={analyzeResult} />}
    </div>
  )
}
