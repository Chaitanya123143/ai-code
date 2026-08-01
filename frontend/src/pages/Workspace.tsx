import { useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import type { editor } from 'monaco-editor'
import CodeEditor from '../components/CodeEditor'
import LanguageSelector from '../components/LanguageSelector'
import PromptInput from '../components/PromptInput'
import ResultPanel from '../components/ResultPanel'
import TaskSelector from '../components/TaskSelector'
import { Stat, Skeleton } from '../components/ui'
import Icon from '../components/icons'
import { useToast } from '../hooks/useToast'
import { useSettings } from '../lib/settings-context'
import { analyzeCode, generateCode, getTaskTypes } from '../services/code'
import { getStats } from '../services/stats'
import { extractErrorMessage } from '../services/api'
import { consumeReRun } from '../lib/workspace-store'
import { taskInfo } from '../lib/tasks'
import type {
  AnalyzeResponse,
  GenerateResponse,
  Language,
  StatsResponse,
  TaskTypeGroup,
} from '../types'

const DRAFT_KEY = 'codeforge.draft'

export default function Workspace() {
  const { push } = useToast()
  const { settings } = useSettings()

  const [language, setLanguage] = useState<Language>('python')
  const [taskType, setTaskType] = useState('')
  const [prompt, setPrompt] = useState('')
  const [code, setCode] = useState('')
  const [includeSecurity, setIncludeSecurity] = useState(false)
  const [taskTypes, setTaskTypes] = useState<TaskTypeGroup | null>(null)
  const [stats, setStats] = useState<StatsResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [generateResult, setGenerateResult] =
    useState<GenerateResponse | null>(null)
  const [analyzeResult, setAnalyzeResult] = useState<AnalyzeResponse | null>(
    null,
  )

  const promptRef = useRef<HTMLTextAreaElement | null>(null)
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null)

  const refreshStats = useCallback(() => {
    getStats()
      .then(setStats)
      .catch(() => {
        /* stats are non-critical */
      })
  }, [])

  useEffect(() => {
    getTaskTypes()
      .then(setTaskTypes)
      .catch(() => {
        /* fall back to built-in groups */
      })
    refreshStats()

    const rerun = consumeReRun()
    if (rerun) {
      setLanguage(rerun.language as Language)
      setTaskType(rerun.task_type)
      if (rerun.mode === 'generate') {
        if (rerun.prompt) setPrompt(rerun.prompt)
        if (rerun.code) setCode(rerun.code)
      } else {
        if (rerun.code) setCode(rerun.code)
        if (rerun.include_security) setIncludeSecurity(true)
      }
    } else if (settings.autosave) {
      try {
        const draft = window.localStorage.getItem(DRAFT_KEY)
        if (draft) setCode(draft)
      } catch {
        /* storage unavailable */
      }
    }
  }, [settings.autosave, refreshStats])

  useEffect(() => {
    if (!settings.autosave) return
    try {
      window.localStorage.setItem(DRAFT_KEY, code)
    } catch {
      /* storage unavailable */
    }
  }, [code, settings.autosave])

  const handleGenerate = useCallback(async () => {
    if (!prompt.trim()) {
      push('error', 'Please enter a prompt first.')
      return
    }
    if (!taskType) {
      push('error', 'Please select a task type.')
      return
    }

    setLoading(true)
    try {
      const result = await generateCode({
        prompt: prompt.trim(),
        language,
        task_type: taskType,
      })
      setGenerateResult(result)
      setAnalyzeResult(null)
      setCode(result.code)
      push('success', `Code generated with ${result.routed_model}.`)
      refreshStats()
    } catch (error) {
      push('error', extractErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }, [prompt, taskType, language, push, refreshStats])

  const handleAnalyze = useCallback(async () => {
    if (!code.trim()) {
      push('error', 'Editor is empty — add some code to analyse.')
      return
    }

    setLoading(true)
    try {
      const result = await analyzeCode({
        code,
        language,
        include_security: includeSecurity,
      })
      setAnalyzeResult(result)
      setGenerateResult(null)
      const tool = result.static_analysis[0]?.tool ?? 'tools'
      if (result.ai_review_available) {
        push('success', `Analysis complete (${tool} · ${result.routed_model}).`)
      } else {
        push('info', 'Analysis complete — AI review unavailable, static results shown.')
      }
      refreshStats()
    } catch (error) {
      push('error', extractErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }, [code, language, includeSecurity, push, refreshStats])

  const handlersRef = useRef({ handleGenerate, handleAnalyze })
  handlersRef.current = { handleGenerate, handleAnalyze }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey)) return
      const key = event.key.toLowerCase()
      if (key === 'enter' && !event.shiftKey) {
        event.preventDefault()
        void handlersRef.current.handleGenerate()
      } else if (key === 'enter' && event.shiftKey) {
        event.preventDefault()
        void handlersRef.current.handleAnalyze()
      } else if (key === 'p') {
        event.preventDefault()
        promptRef.current?.focus()
      } else if (key === 'e') {
        event.preventDefault()
        editorRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const info = taskInfo(taskType, taskTypes)

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6 lg:p-8">
      <motion.header
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
      >
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text)] md:text-3xl">
            Code Generation <span className="text-gradient">&amp; Analysis</span>
          </h1>
          <span className="badge badge-violet ml-auto">
            <Icon name="sparkles" size={11} />
            Groq + Gemini routing
          </span>
        </div>
        <p className="muted mt-1.5 max-w-2xl text-sm">
          Describe what you need — the platform routes simple tasks to Groq and
          complex ones to Gemini, then stores every request.
        </p>
      </motion.header>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Dashboard statistics">
        {stats ? (
          <>
            <Stat icon="activity" label="Total requests" value={stats.total_history} />
            <Stat icon="play" label="Generations" value={stats.total_generations} accent="text-[var(--success)]" />
            <Stat icon="search" label="Analyses" value={stats.total_analyses} accent="text-[var(--info)]" />
            <Stat
              icon="language"
              label="Languages"
              value={stats.languages.length}
              accent="text-[var(--warning)]"
              hint={stats.languages.slice(0, 2).map((l) => l.key).join(' · ')}
            />
          </>
        ) : (
          Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-[74px]" />
          ))
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <motion.section
          initial={{ opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4, delay: 0.05 }}
          className="glass-card h-fit space-y-5 p-5"
          aria-label="Request configuration"
        >
          <LanguageSelector value={language} onChange={setLanguage} />
          <TaskSelector
            value={taskType}
            onChange={setTaskType}
            taskTypes={taskTypes}
          />
          <div className="divider" />
          <PromptInput
            value={prompt}
            onChange={setPrompt}
            onSubmit={() => void handleGenerate()}
            onAnalyze={() => void handleAnalyze()}
          />

          <button
            type="button"
            onClick={() => setIncludeSecurity((value) => !value)}
            role="switch"
            aria-checked={includeSecurity}
            className="focus-ring flex w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3 text-left transition hover:bg-[var(--surface-hover)]"
          >
            <span className="flex items-center gap-2.5">
              <Icon
                name="shield"
                size={17}
                className={includeSecurity ? 'text-[var(--accent)]' : 'faint'}
              />
              <span>
                <span className="block text-sm font-medium text-[var(--text)]">
                  Security review pass
                </span>
                <span className="faint block text-[11px]">
                  Extra LLM pass focused on vulnerabilities
                </span>
              </span>
            </span>
            <span
              className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
                includeSecurity
                  ? 'bg-[var(--accent)]'
                  : 'bg-[var(--border-strong)]'
              }`}
            >
              <span
                className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
                  includeSecurity ? 'left-[18px]' : 'left-0.5'
                }`}
              />
            </span>
          </button>

          {info && (
            <div className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs">
              <span className="muted capitalize">{info.name.replace(/-/g, ' ')}</span>
              <span
                className={`badge ${info.provider === 'groq' ? 'badge-emerald' : 'badge-violet'}`}
              >
                <Icon name={info.provider === 'groq' ? 'zap' : 'sparkles'} size={11} />
                routed to {info.provider === 'groq' ? 'Groq' : 'Gemini'}
              </span>
            </div>
          )}

          <div className="grid gap-2.5">
            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={loading}
              className="btn btn-primary"
            >
              {loading ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Working…
                </>
              ) : (
                <>
                  <Icon name="play" size={15} />
                  Generate Code
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => void handleAnalyze()}
              disabled={loading}
              className="btn btn-outline"
            >
              <Icon name="search" size={15} />
              Analyse Editor Code
            </button>
          </div>
        </motion.section>

        <motion.section
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="space-y-4"
        >
          <CodeEditor
            code={code}
            language={language}
            onChange={setCode}
            readOnly={loading}
            onEditorReady={(monacoEditor) => {
              editorRef.current = monacoEditor
            }}
          />
          <ResultPanel
            generateResult={generateResult}
            analyzeResult={analyzeResult}
            language={language}
            loading={loading}
          />
        </motion.section>
      </div>
    </div>
  )
}
