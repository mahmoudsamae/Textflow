import { Skeleton } from '@/components/ui/skeleton'

/**
 * Generic two-column generator skeleton. Used by the loading.tsx files for
 * the Review / Angebot / Social / Voice pages. Mirrors the real generator
 * layout (form left, result right on desktop; stacked on mobile) so the
 * route transition feels seamless.
 */
export function GeneratorSkeleton() {
  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-start gap-4">
        <Skeleton className="h-12 w-12 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Form column */}
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <Skeleton className="ml-auto h-4 w-32" />

          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-10 w-full" />
            </div>
          ))}

          <Skeleton className="h-11 w-full" />
        </div>

        {/* Result column */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-6 sm:py-4">
            <div className="space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-16" />
            </div>
          </div>
          <div className="space-y-3 p-4 sm:p-6">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-[92%]" />
            <Skeleton className="h-3 w-[85%]" />
            <Skeleton className="h-3 w-[78%]" />
            <Skeleton className="h-3 w-[60%]" />
          </div>
        </div>
      </div>
    </div>
  )
}
