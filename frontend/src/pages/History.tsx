import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import Icon, { type IconName } from '../components/icons'
import { Card, SkeletonRows, Badge } from '../components/ui'
import CopyButton from '../components/CopyButton'
import { useToast } from '../hooks/useToast'
import { useNavigate } from 'react-router-dom'
import { extractErrorMessage } from '../services/api'
import { deleteHistoryItem, getHistory } from '../services/history'
import { setReRun } from '../lib/workspace-store'
import { formatDate } from '../lib/utils'
import { displayTask } from '../lib/tasks'
import type { HistoryItem, HistoryQuery } from '../types'

const PAGE_SIZE = 10
const FAVORITES_KEY = 'codeforge.favorites'

function loadFavorites(): Set<string> {
  try {
    const raw = window.localStorage.getItem(FAVORITES_KEY)
    return new Set(raw ? (JSON.parse(raw) as string[]) : [])
  } catch {
    return new Set()
  }
}

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}

function endpointMeta(endpoint: string): { icon: IconName; tone: 'violet' | 'emerald' | 'sky' } {
  if (endpoint.includes('generate')) return { icon: 'play', tone: 'emerald' }
  if (endpoint.includes('analyze')) return { icon: 'search', tone: 'violet' }
  return { icon: 'activity', tone: 'sky' }
}

export default function History() {
  const { push } = useToast()
  const navigate = useNavigate()

  const [items, setItems] = useState<HistoryItem[]>([])
  const [total, setTotal] = useState(0)
  const [offset, setOffset] = useState(0)
  const [loading, setLoading] = useState(true)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [languageFilter, setLanguageFilter] = useState('')
  const [modelFilter, setModelFilter] = useState('')
  const [taskFilter, setTaskFilter] = useState('')
  const [favorites, setFavorites] = useState<Set<string>>(loadFavorites)
  const [optionPool, setOptionPool] = useState<HistoryItem[]>([])
  const searchTimer = useRef<number | null>(null)

  const query = useMemo<HistoryQuery>(
    () => ({
      limit: PAGE_SIZE,
      offset,
      q: search || undefined,
      language: languageFilter || undefined,
      model: modelFilter || undefined,
      task_type: taskFilter || undefined,
    }),
    [offset, search, languageFilter, modelFilter, taskFilter],
  )

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getHistory(query)
      setItems(data.items)
      setTotal(data.total)
    } catch (error) {
      push('error', extractErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }, [query, push])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    getHistory({ limit: 200 })
      .then((data) => setOptionPool(data.items))
      .catch(() => {
        /* options are optional */
      })
  }, [])

  useEffect(() => {
    if (searchTimer.current !== null) window.clearTimeout(searchTimer.current)
    searchTimer.current = window.setTimeout(() => {
      setOffset(0)
    }, 350)
    return () => {
      if (searchTimer.current !== null) window.clearTimeout(searchTimer.current)
    }
  }, [search])

  useEffect(() => {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify([...favorites]))
  }, [favorites])

  async function handleDelete(id: string) {
    try {
      await deleteHistoryItem(id)
      setFavorites((current) => {
        const next = new Set(current)
        next.delete(id)
        return next
      })
      push('success', 'History record deleted.')
      if (items.length === 1 && offset > 0) setOffset(Math.max(0, offset - PAGE_SIZE))
      else void load()
    } catch (error) {
      push('error', extractErrorMessage(error))
    }
  }

  function toggleFavorite(id: string) {
    setFavorites((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function handleReRun(item: HistoryItem) {
    const isGenerate = item.endpoint_used.includes('generate')
    setReRun({
      mode: isGenerate ? 'generate' : 'analyze',
      language: item.language,
      task_type: item.task_type,
      prompt: isGenerate ? item.user_input : undefined,
      code: isGenerate
        ? String(item.response_payload.code ?? '')
        : item.user_input,
      include_security: isGenerate
        ? undefined
        : String(item.response_payload.llm_feedback ?? '').includes(
            'Security Review',
          ),
    })
    navigate('/')
  }

  function handleExport() {
    const rows = [['created_at', 'endpoint', 'language', 'task_type', 'model', 'input']]
    for (const item of items) {
      rows.push([
        item.created_at,
        item.endpoint_used,
        item.language,
        item.task_type,
        item.model_routed_to,
        item.user_input,
      ])
    }
    const csv = rows.map((row) => row.map(csvEscape).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'codeforge-history.csv'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const languages = useMemo(
    () => [...new Set(optionPool.map((item) => item.language))].sort(),
    [optionPool],
  )
  const models = useMemo(
    () => [...new Set(optionPool.map((item) => item.model_routed_to))].sort(),
    [optionPool],
  )
  const tasks = useMemo(
    () => [...new Set(optionPool.map((item) => item.task_type))].sort(),
    [optionPool],
  )

  const hasFilters = Boolean(search || languageFilter || modelFilter || taskFilter)
  const page = Math.floor(offset / PAGE_SIZE)
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  function clearFilters() {
    setSearch('')
    setLanguageFilter('')
    setModelFilter('')
    setTaskFilter('')
    setOffset(0)
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-6 lg:p-8">
      <motion.header
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text)] md:text-3xl">
            Request <span className="text-gradient">History</span>
          </h1>
          <p className="muted mt-1 text-sm">
            Every request stored in PostgreSQL · newest first.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="badge badge-slate !text-xs">
            <Icon name="database" size={12} />
            {total} record{total === 1 ? '' : 's'}
          </span>
          <button
            type="button"
            onClick={handleExport}
            disabled={items.length === 0}
            className="btn btn-outline"
          >
            <Icon name="export" size={14} />
            Export CSV
          </button>
        </div>
      </motion.header>

      <Card className="p-3">
        <div className="flex flex-col gap-2.5 lg:flex-row">
          <div className="relative flex-1">
            <Icon
              name="search"
              size={16}
              className="absolute top-1/2 left-3 -translate-y-1/2 text-[var(--text-faint)]"
            />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search prompts and code…"
              aria-label="Search history"
              className="input !pl-9"
            />
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <select
              value={languageFilter}
              onChange={(event) => {
                setLanguageFilter(event.target.value)
                setOffset(0)
              }}
              aria-label="Filter by language"
              className="select"
            >
              <option value="">Language</option>
              {languages.map((language) => (
                <option key={language} value={language}>
                  {language}
                </option>
              ))}
            </select>
            <select
              value={modelFilter}
              onChange={(event) => {
                setModelFilter(event.target.value)
                setOffset(0)
              }}
              aria-label="Filter by model"
              className="select"
            >
              <option value="">Model</option>
              {models.map((model) => (
                <option key={model} value={model}>
                  {model}
                </option>
              ))}
            </select>
            <select
              value={taskFilter}
              onChange={(event) => {
                setTaskFilter(event.target.value)
                setOffset(0)
              }}
              aria-label="Filter by task type"
              className="select"
            >
              <option value="">Task</option>
              {tasks.map((task) => (
                <option key={task} value={task}>
                  {displayTask(task)}
                </option>
              ))}
            </select>
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="btn btn-ghost !px-3"
            >
              <Icon name="filter" size={14} />
              Clear
            </button>
          )}
        </div>
      </Card>

      {loading && <SkeletonRows count={3} />}

      {!loading && items.length === 0 && (
        <div className="glass-card border-dashed px-6 py-16 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface-strong)]">
            <Icon name="history" size={22} className="faint" />
          </div>
          <p className="text-sm font-medium text-[var(--text)]">
            {hasFilters ? 'No records match your filters' : 'No requests yet'}
          </p>
          <p className="muted mt-1 text-xs">
            {hasFilters
              ? 'Try clearing the search or filters.'
              : 'Generate or analyse some code and it will show up here.'}
          </p>
        </div>
      )}

      {!loading && items.length > 0 && (
        <div className="space-y-3">
          <AnimatePresence initial={false}>
            {items.map((item, index) => {
              const meta = endpointMeta(item.endpoint_used)
              const isExpanded = expandedId === item.id
              const isFavorite = favorites.has(item.id)
              const isGenerate = item.endpoint_used.includes('generate')
              const payloadCode = isGenerate
                ? String(item.response_payload.code ?? '')
                : ''
              const payloadFeedback = !isGenerate
                ? String(item.response_payload.llm_feedback ?? '')
                : ''
              const aiUnavailable = !isGenerate
                ? item.response_payload.ai_review_available === false
                : false

              return (
                <motion.article
                  key={item.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.25, delay: index * 0.03 }}
                  className="glass-card overflow-hidden"
                >
                  <div className="flex flex-wrap items-center gap-2.5 px-4 py-3">
                    <Badge tone={meta.tone}>
                      <Icon name={meta.icon} size={11} />
                      {item.endpoint_used.replace('/api/v1/', '')}
                    </Badge>
                    <Badge tone={item.language === 'python' ? 'sky' : 'amber'}>
                      {item.language}
                    </Badge>
                    <Badge tone="slate" className="capitalize">
                      {displayTask(item.task_type)}
                    </Badge>
                    <Badge tone={item.model_routed_to.includes('llama') ? 'emerald' : 'violet'}>
                      {item.model_routed_to}
                    </Badge>
                    <time className="faint ml-auto flex items-center gap-1 text-[11px]">
                      <Icon name="clock" size={12} />
                      {formatDate(item.created_at)}
                    </time>
                  </div>

                  <p className="line-clamp-2 border-t border-[var(--border)] px-4 py-2.5 text-sm text-[var(--text-muted)]">
                    {isGenerate ? item.user_input : 'Analysed editor code'}
                  </p>

                  <div className="flex items-center gap-1 border-t border-[var(--border)] px-2 py-1.5">
                    <button
                      type="button"
                      onClick={() => toggleFavorite(item.id)}
                      aria-pressed={isFavorite}
                      aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                      className={`icon-btn ${isFavorite ? 'text-[var(--warning)]' : ''}`}
                    >
                      <Icon name="star" size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : item.id)}
                      aria-expanded={isExpanded}
                      className="btn btn-ghost !px-2.5 !py-1.5"
                    >
                      <Icon name={isExpanded ? 'chevron-down' : 'chevron-right'} size={15} />
                      {isExpanded ? 'Hide' : 'Details'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReRun(item)}
                      className="btn btn-ghost !px-2.5 !py-1.5"
                    >
                      <Icon name="refresh" size={15} />
                      Re-run
                    </button>
                    <div className="ml-auto">
                      <button
                        type="button"
                        onClick={() => void handleDelete(item.id)}
                        aria-label="Delete record"
                        className="btn btn-danger !px-2.5 !py-1.5"
                      >
                        <Icon name="trash" size={14} />
                        Delete
                      </button>
                    </div>
                  </div>

                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.div
                        key="detail"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22 }}
                        className="overflow-hidden border-t border-[var(--border)] bg-[var(--bg-elevated)]/50"
                      >
                        <div className="space-y-3 px-4 py-4">
                          {isGenerate && payloadCode && (
                            <div>
                              <div className="mb-1.5 flex items-center justify-between">
                                <span className="label">Generated code</span>
                                <CopyButton text={payloadCode} label="Copy code" />
                              </div>
                              <pre className="max-h-60 overflow-auto rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-xs leading-5 text-[var(--text)]">
                                {payloadCode}
                              </pre>
                            </div>
                          )}

                          {!isGenerate && (
                            <div>
                              <div className="mb-1.5 flex items-center justify-between">
                                <span className="label">Editor code</span>
                                <CopyButton text={item.user_input} label="Copy code" />
                              </div>
                              <pre className="max-h-40 overflow-auto rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-xs leading-5 text-[var(--text)]">
                                {item.user_input}
                              </pre>
                            </div>
                          )}

                          {payloadFeedback && (
                            <div>
                              <div className="mb-1.5 flex items-center justify-between">
                                <span className="label flex items-center gap-1.5">
                                  <Icon name="sparkles" size={12} />
                                  AI feedback
                                </span>
                                {aiUnavailable && (
                                  <Badge tone="rose">
                                    <Icon name="alert" size={11} />
                                    Review unavailable
                                  </Badge>
                                )}
                                <CopyButton text={payloadFeedback} label="Copy feedback" />
                              </div>
                              <pre className="max-h-60 overflow-auto whitespace-pre-wrap rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-xs leading-5 text-[var(--text-muted)]">
                                {payloadFeedback}
                              </pre>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.article>
              )
            })}
          </AnimatePresence>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
              className="btn btn-outline"
            >
              <Icon name="chevron-left" size={15} />
              Previous
            </button>
            <div className="flex items-center gap-2">
              {Array.from({ length: Math.min(pages, 7) }).map((_, index) => {
                const pageNumber = index + 1
                const isCurrent = pageNumber === page + 1
                return (
                  <button
                    key={pageNumber}
                    type="button"
                    onClick={() => setOffset((pageNumber - 1) * PAGE_SIZE)}
                    aria-current={isCurrent ? 'page' : undefined}
                    className={`h-8 w-8 rounded-lg text-xs font-semibold transition ${
                      isCurrent
                        ? 'bg-[var(--accent)] text-white'
                        : 'btn-ghost text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                    }`}
                  >
                    {pageNumber}
                  </button>
                )
              })}
            </div>
            <button
              type="button"
              disabled={offset + PAGE_SIZE >= total}
              onClick={() => setOffset(offset + PAGE_SIZE)}
              className="btn btn-outline"
            >
              Next
              <Icon name="chevron-right" size={15} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
