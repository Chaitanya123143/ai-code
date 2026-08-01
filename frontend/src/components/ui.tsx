import type { HTMLAttributes, ReactNode } from 'react'
import Icon, { type IconName } from './icons'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
}

export function Card({ children, className = '', ...props }: CardProps) {
  return (
    <div className={`glass-card ${className}`} {...props}>
      {children}
    </div>
  )
}

interface CardHeaderProps {
  icon?: IconName
  iconClassName?: string
  title: string
  subtitle?: string
  actions?: ReactNode
}

export function CardHeader({
  icon,
  iconClassName = 'text-[var(--accent)]',
  title,
  subtitle,
  actions,
}: CardHeaderProps) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-[var(--border)] px-4 py-3">
      {icon && (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-strong)]">
          <Icon name={icon} size={16} className={iconClassName} />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <h3 className="text-sm font-semibold text-[var(--text)]">{title}</h3>
        {subtitle && <p className="faint mt-0.5 truncate text-xs">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}

type BadgeTone =
  | 'violet'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'sky'
  | 'slate'

export type { BadgeTone }

interface BadgeProps {
  tone?: BadgeTone
  children: ReactNode
  className?: string
}

export function Badge({ tone = 'slate', children, className = '' }: BadgeProps) {
  return <span className={`badge badge-${tone} ${className}`}>{children}</span>
}

interface StatProps {
  icon: IconName
  label: string
  value: string | number
  accent?: string
  hint?: string
}

export function Stat({ icon, label, value, accent = 'text-[var(--accent)]', hint }: StatProps) {
  return (
    <div className="glass-panel surface-hover flex items-center gap-3 px-4 py-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-strong)]">
        <Icon name={icon} size={18} className={accent} />
      </span>
      <div className="min-w-0">
        <p className="text-xl font-bold leading-none text-[var(--text)]">
          {value}
        </p>
        <p className="faint mt-1 truncate text-[11px] font-medium uppercase tracking-wide">
          {label}
        </p>
        {hint && <p className="muted mt-0.5 truncate text-[11px]">{hint}</p>}
      </div>
    </div>
  )
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />
}

export function SkeletonRows({ count = 3, className = '' }: { count?: number; className?: string }) {
  return (
    <div className={`space-y-3 ${className}`}>
      {Array.from({ length: count }).map((_, index) => (
        <Skeleton key={index} className="h-16 w-full" />
      ))}
    </div>
  )
}
