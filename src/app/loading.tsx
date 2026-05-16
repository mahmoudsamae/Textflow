import { PenTool, Loader2 } from 'lucide-react'

export default function RootLoading() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-white px-4">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <div className="absolute inset-0 bg-gradient-to-b from-blue-50/80 via-white to-white" />
        <div className="absolute -top-32 left-1/2 h-[500px] w-[800px] -translate-x-1/2 rounded-full bg-blue-200/40 blur-3xl" />
      </div>

      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-lg shadow-blue-600/20">
          <PenTool className="h-6 w-6 text-white" />
        </div>
        <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-2xl font-bold text-transparent">
          TextFlow.de
        </span>
      </div>

      <div
        role="status"
        aria-live="polite"
        className="mt-8 flex items-center gap-3 text-sm text-slate-600"
      >
        <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
        <span>Wird geladen…</span>
      </div>
    </div>
  )
}
