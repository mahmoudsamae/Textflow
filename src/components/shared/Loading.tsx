import { cn } from '@/lib/utils'

/**
 * Indeterminate progress bar — a single coloured segment slides back and
 * forth across the track. Use at the top of a card while waiting for a
 * long-running async action whose duration is unknown.
 */
export function IndeterminateBar({
  className,
  tone = 'blue',
}: {
  className?: string
  tone?: 'blue' | 'indigo' | 'violet' | 'emerald'
}) {
  const toneClass: Record<string, string> = {
    blue: 'from-blue-500 to-indigo-500',
    indigo: 'from-indigo-500 to-violet-500',
    violet: 'from-violet-500 to-pink-500',
    emerald: 'from-emerald-500 to-teal-500',
  }
  return (
    <div
      role="progressbar"
      aria-busy="true"
      aria-label="Wird geladen"
      className={cn(
        'relative h-1 w-full overflow-hidden bg-slate-200/60',
        className
      )}
    >
      <span
        className={cn(
          'absolute inset-y-0 left-0 w-1/3 rounded-full bg-gradient-to-r animate-progress-indeterminate',
          toneClass[tone]
        )}
      />
    </div>
  )
}

/**
 * Three pulsing dots — used inline alongside a "Wird generiert" label.
 * Each dot uses the same keyframe with staggered delay for the typical
 * "typing" feel.
 */
export function LoadingDots({
  className,
  dotClass,
}: {
  className?: string
  dotClass?: string
}) {
  return (
    <span
      aria-hidden
      className={cn('inline-flex items-end gap-1', className)}
    >
      <span
        className={cn(
          'block h-1.5 w-1.5 rounded-full bg-current animate-loading-dot',
          dotClass
        )}
      />
      <span
        className={cn(
          'block h-1.5 w-1.5 rounded-full bg-current animate-loading-dot [animation-delay:160ms]',
          dotClass
        )}
      />
      <span
        className={cn(
          'block h-1.5 w-1.5 rounded-full bg-current animate-loading-dot [animation-delay:320ms]',
          dotClass
        )}
      />
    </span>
  )
}
