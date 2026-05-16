import { cn } from '@/lib/utils'

/**
 * Tiny presentational primitive used by all skeleton screens.
 *
 * It's intentionally just a `<div>` with a shimmer animation — pages compose
 * many of these into page-shaped skeletons. Always set a width via Tailwind
 * (e.g. `w-32`, `w-full`) and a height (e.g. `h-4`) on the parent's classes.
 */
export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden
      className={cn(
        'animate-pulse rounded-md bg-slate-200/70',
        className
      )}
      {...props}
    />
  )
}
