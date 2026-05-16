import Link from 'next/link'
import { CheckCircle2, AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Plan } from '@/types'

export interface UsageBarProps {
  used: number
  limit: number
  plan: Plan
  /** Optional extra classes for the wrapper. */
  className?: string
}

export function UsageBar({ used, limit, plan, className }: UsageBarProps) {
  if (plan === 'basic' || plan === 'pro') {
    return (
      <div
        className={cn(
          'inline-flex items-center gap-2 rounded-full bg-green-50 px-3 py-1.5 text-sm font-medium text-green-700',
          className
        )}
      >
        <CheckCircle2 className="h-4 w-4" />
        Unbegrenzt
      </div>
    )
  }

  const safeLimit = Math.max(1, limit)
  const safeUsed = Math.max(0, used)
  const percent = Math.min(100, Math.round((safeUsed / safeLimit) * 100))
  const atLimit = used >= limit

  return (
    <div className={cn('w-full space-y-2', className)}>
      <div className="flex items-center justify-between text-sm">
        <span
          className={cn(
            'font-medium tabular-nums',
            atLimit ? 'text-red-600' : 'text-slate-700'
          )}
        >
          {used} / {limit} Generierungen
        </span>
        {!atLimit && (
          <span className="text-xs text-slate-500">{percent}%</span>
        )}
      </div>

      <div
        className="h-2 w-full overflow-hidden rounded-full bg-slate-200"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={used}
        aria-label={`${used} von ${limit} Generierungen verbraucht`}
      >
        <div
          className={cn(
            'h-full rounded-full transition-all duration-300',
            atLimit
              ? 'bg-gradient-to-r from-red-500 to-rose-500'
              : percent >= 80
              ? 'bg-gradient-to-r from-amber-500 to-orange-500'
              : 'bg-gradient-to-r from-blue-500 to-blue-600'
          )}
          style={{ width: `${percent}%` }}
        />
      </div>

      {atLimit && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2">
          <div className="flex items-center gap-2 text-sm text-red-700">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Monatslimit erreicht</span>
          </div>
          <Link
            href="/settings"
            className="inline-flex items-center rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm transition-colors hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-300"
          >
            Upgrade
          </Link>
        </div>
      )}
    </div>
  )
}
