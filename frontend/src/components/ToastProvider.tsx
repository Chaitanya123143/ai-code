import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import Icon, { type IconName } from './icons'
import { ToastContext, type Toast, type ToastType } from '../lib/toast-context'

let nextId = 0

const toastConfig: Record<
  ToastType,
  { icon: IconName; className: string; ring: string }
> = {
  success: {
    icon: 'check',
    className: 'text-[var(--success)]',
    ring: 'bg-[color-mix(in_srgb,var(--success)_10%,transparent)]',
  },
  error: {
    icon: 'alert',
    className: 'text-[var(--danger)]',
    ring: 'bg-[color-mix(in_srgb,var(--danger)_10%,transparent)]',
  },
  info: {
    icon: 'info',
    className: 'text-[var(--info)]',
    ring: 'bg-[color-mix(in_srgb,var(--info)_10%,transparent)]',
  },
}

export default function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const push = useCallback(
    (type: ToastType, message: string) => {
      const id = ++nextId
      setToasts((current) => [...current, { id, type, message }])
      window.setTimeout(() => dismiss(id), 4500)
    },
    [dismiss],
  )

  const value = useMemo(() => ({ push }), [push])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed top-16 right-4 z-[60] flex w-[min(20rem,calc(100vw-2rem))] flex-col gap-2"
        aria-live="polite"
      >
        <AnimatePresence>
          {toasts.map((toast) => {
            const config = toastConfig[toast.type]
            return (
              <motion.div
                key={toast.id}
                role="status"
                layout
                initial={{ opacity: 0, x: 60, scale: 0.95 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 60, scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                className={`pointer-events-auto flex items-start gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)]/95 px-3.5 py-3 shadow-xl backdrop-blur ${config.ring}`}
              >
                <span
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${config.ring}`}
                >
                  <Icon name={config.icon} size={14} className={config.className} />
                </span>
                <span className="flex-1 break-words text-sm text-[var(--text)]">
                  {toast.message}
                </span>
                <button
                  type="button"
                  aria-label="Dismiss notification"
                  onClick={() => dismiss(toast.id)}
                  className="icon-btn !h-6 !w-6 !border-0"
                >
                  <Icon name="x" size={14} />
                </button>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}
