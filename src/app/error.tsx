'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { AlertTriangle, RefreshCw, Home } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface ErrorPageProps {
  error: Error & { digest?: string }
  reset: () => void
}

export default function RootError({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    console.error('[app/error] caught', error)
  }, [error])

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-white px-4">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <div className="absolute inset-0 bg-gradient-to-b from-red-50/40 via-white to-white" />
        <div className="absolute -top-32 left-1/2 h-[500px] w-[800px] -translate-x-1/2 rounded-full bg-rose-200/30 blur-3xl" />
      </div>

      <div className="w-full max-w-md text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100">
          <AlertTriangle className="h-8 w-8 text-red-600" />
        </div>

        <h1 className="mt-6 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Etwas ist schiefgelaufen
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          Es gab einen unerwarteten Fehler beim Laden dieser Seite. Bitte
          versuchen Sie es erneut — falls das Problem bestehen bleibt, kontaktieren
          Sie uns.
        </p>

        {error.digest && (
          <p className="mt-4 inline-block rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs text-slate-500">
            Fehler-ID: {error.digest}
          </p>
        )}

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button
            onClick={reset}
            size="lg"
            className="w-full gap-2 bg-blue-600 hover:bg-blue-700 sm:w-auto"
          >
            <RefreshCw className="h-4 w-4" />
            Erneut versuchen
          </Button>
          <Link href="/" className="w-full sm:w-auto">
            <Button
              variant="outline"
              size="lg"
              className="w-full gap-2 sm:w-auto"
            >
              <Home className="h-4 w-4" />
              Zur Startseite
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
