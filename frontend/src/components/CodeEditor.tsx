import { useCallback, useRef, useState } from 'react'
import Editor, { type OnMount } from '@monaco-editor/react'
import { motion } from 'framer-motion'
import type { editor } from 'monaco-editor'
import Icon from './icons'
import CopyButton from './CopyButton'
import DownloadButton from './DownloadButton'
import { languageToMonaco } from '../lib/utils'
import { languageFile } from '../lib/tasks'
import { useSettings } from '../lib/settings-context'
import type { Language } from '../types'

interface CodeEditorProps {
  code: string
  language: Language
  onChange: (value: string) => void
  readOnly?: boolean
  onEditorReady?: (editor: editor.IStandaloneCodeEditor) => void
}

const MIN_HEIGHT = 240
const MAX_HEIGHT = 860

export default function CodeEditor({
  code,
  language,
  onChange,
  readOnly = false,
  onEditorReady,
}: CodeEditorProps) {
  const { settings } = useSettings()
  const [height, setHeight] = useState(460)
  const [fullscreen, setFullscreen] = useState(false)
  const [wordWrap, setWordWrap] = useState(settings.wordWrap)
  const [lineCount, setLineCount] = useState(1)
  const [charCount, setCharCount] = useState(0)
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null)
  const wrapperRef = useRef<HTMLDivElement | null>(null)
  const dragging = useRef(false)

  const handleMount: OnMount = (monacoEditor) => {
    editorRef.current = monacoEditor
    monacoEditor.updateOptions({ padding: { top: 12, bottom: 12 } })
    setLineCount(monacoEditor.getModel()?.getLineCount() ?? 1)
    setCharCount(monacoEditor.getValue().length)
    monacoEditor.onDidChangeModelContent(() => {
      setLineCount(monacoEditor.getModel()?.getLineCount() ?? 1)
      setCharCount(monacoEditor.getValue().length)
    })
    onEditorReady?.(monacoEditor)
  }

  const handleFormat = useCallback(() => {
    void editorRef.current?.getAction('editor.action.formatDocument')?.run()
  }, [])

  const handleClear = useCallback(() => {
    onChange('')
    editorRef.current?.focus()
  }, [onChange])

  const startResize = useCallback((event: React.PointerEvent) => {
    event.preventDefault()
    dragging.current = true
    const handleMove = (moveEvent: PointerEvent) => {
      if (!wrapperRef.current || !dragging.current) return
      const top = wrapperRef.current.getBoundingClientRect().top
      const next = moveEvent.clientY - top
      setHeight(Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, next)))
    }
    const handleUp = () => {
      dragging.current = false
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleUp)
    }
    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleUp)
  }, [])

  const monacoTheme = settings.theme === 'dark' ? 'vs-dark' : 'light'
  const filename = languageFile(language)

  const toolbar = (
    <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-2">
      <div className="flex items-center gap-2">
        <span className="flex gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
        </span>
        <span className="ml-1 inline-flex items-center gap-1.5 font-mono text-[11px] text-[var(--text-muted)]">
          <Icon
            name="file"
            size={13}
            className={language === 'python' ? 'text-sky-400' : 'text-amber-400'}
          />
          {filename}
        </span>
      </div>

      <div className="ml-auto flex items-center gap-1">
        <span className="faint mr-1 hidden font-mono text-[10px] sm:inline">
          {lineCount} ln · {charCount} ch
        </span>
        <button
          type="button"
          title="Toggle word wrap"
          aria-label="Toggle word wrap"
          aria-pressed={wordWrap}
          onClick={() => {
            setWordWrap((value) => {
              const next = !value
              editorRef.current?.updateOptions({ wordWrap: next ? 'on' : 'off' })
              return next
            })
          }}
          className={`icon-btn ${wordWrap ? 'text-[var(--accent)]' : ''}`}
        >
          <Icon name="activity" size={16} />
        </button>
        <button
          type="button"
          title="Format document"
          aria-label="Format document"
          onClick={handleFormat}
          className="icon-btn"
        >
          <Icon name="format" size={16} />
        </button>
        <button
          type="button"
          title="Clear editor"
          aria-label="Clear editor"
          onClick={handleClear}
          disabled={!code}
          className="icon-btn"
        >
          <Icon name="clear" size={16} />
        </button>
        <CopyButton text={code} label="Copy code" className="h-8 px-2.5" iconOnly />
        <DownloadButton
          text={code}
          language={language}
          filename={filename.replace(/\.[^.]+$/, '')}
          className="h-8 px-2.5"
          iconOnly
        />
        <button
          type="button"
          title={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          onClick={() => setFullscreen((value) => !value)}
          className="icon-btn"
        >
          <Icon name={fullscreen ? 'minimize' : 'maximize'} size={16} />
        </button>
      </div>
    </div>
  )

  const editorNode = (
    <Editor
      height="100%"
      language={languageToMonaco(language)}
      value={code}
      onChange={(value) => onChange(value ?? '')}
      onMount={handleMount}
      theme={monacoTheme}
      loading={
        <div className="flex h-full items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--border-strong)] border-t-[var(--accent)]" />
        </div>
      }
      options={{
        minimap: { enabled: false },
        fontSize: settings.editorFontSize,
        tabSize: settings.tabSize,
        wordWrap: wordWrap ? 'on' : 'off',
        fontFamily:
          "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
        scrollBeyondLastLine: false,
        renderLineHighlight: 'all',
        smoothScrolling: true,
        cursorBlinking: 'smooth',
        automaticLayout: true,
        readOnly,
        fixedOverflowWidgets: true,
      }}
    />
  )

  if (fullscreen) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        className="fixed inset-0 z-50 flex flex-col border border-[var(--border)] bg-[var(--bg)]"
        role="dialog"
        aria-label="Code editor fullscreen"
      >
        {toolbar}
        <div className="min-h-0 flex-1">{editorNode}</div>
      </motion.div>
    )
  }

  return (
    <div
      ref={wrapperRef}
      className="glass-card overflow-hidden"
      style={{ height }}
    >
      {toolbar}
      <div className="h-[calc(100%-41px)] min-h-0">{editorNode}</div>
      <button
        type="button"
        aria-label="Resize editor"
        onPointerDown={startResize}
        className="group block h-2 w-full cursor-row-resize border-t border-[var(--border)] bg-transparent transition hover:bg-[color-mix(in_srgb,var(--accent)_12%,transparent)]"
      >
        <span className="mx-auto block h-0.5 w-10 rounded-full bg-[var(--border-strong)] opacity-0 transition group-hover:opacity-100" />
      </button>
    </div>
  )
}
