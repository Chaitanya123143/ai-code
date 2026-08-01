import type { ReactNode } from 'react'

interface SpinnerProps {
  label?: string
}

export default function Spinner({ label = 'Working…' }: SpinnerProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-10">
      <div className="relative h-12 w-12">
        <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-violet-500 border-r-violet-500" />
        <div className="absolute inset-2 animate-spin rounded-full border-2 border-transparent border-b-fuchsia-400 [animation-direction:reverse]" />
        <div className="absolute inset-0 animate-pulse rounded-full bg-violet-500/10 blur-sm" />
      </div>
      <p className="animate-pulse text-sm font-medium tracking-wide text-slate-400">
        {label}
      </p>
    </div>
  )
}

export function LoadingOverlay({ children }: { children: ReactNode }) {
  return (
    <div className="relative">
      {children}
      <div className="absolute inset-0 z-10 flex items-center justify-center rounded-lg bg-slate-950/70 backdrop-blur-sm">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-slate-600 border-t-violet-400" />
      </div>
    </div>
  )
}
