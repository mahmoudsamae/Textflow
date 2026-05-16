import { Skeleton } from '@/components/ui/skeleton'

/**
 * Voice generator has a centered single-column layout (mic + tabs + textarea),
 * so we mirror that rather than the two-column form.
 */
export default function VoiceLoading() {
  return (
    <div className="space-y-6">
      <div className="flex items-start gap-4">
        <Skeleton className="h-12 w-12 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
      </div>

      <div className="mx-auto max-w-2xl space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 lg:p-8">
          {/* Tab bar */}
          <div className="mb-6 flex gap-2">
            <Skeleton className="h-10 flex-1" />
            <Skeleton className="h-10 flex-1" />
          </div>

          {/* Mic placeholder */}
          <div className="flex flex-col items-center gap-4">
            <Skeleton className="h-32 w-32 rounded-full" />
            <Skeleton className="h-4 w-32" />
          </div>

          {/* Transcript */}
          <div className="mt-6 space-y-2">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-24 w-full" />
          </div>

          {/* Submit */}
          <Skeleton className="mt-6 h-11 w-full" />
        </div>
      </div>
    </div>
  )
}
