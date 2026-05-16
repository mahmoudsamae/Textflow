import Link from 'next/link'
import { PenTool, ArrowLeft } from 'lucide-react'

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="relative flex min-h-screen flex-col bg-white">
      {/* Decorative gradient blobs (match landing hero) */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute inset-0 bg-gradient-to-b from-blue-50/80 via-white to-white" />
        <div className="absolute -top-32 left-1/2 h-[600px] w-[900px] -translate-x-1/2 rounded-full bg-blue-200/40 blur-3xl" />
        <div className="absolute right-0 top-40 h-[400px] w-[400px] rounded-full bg-indigo-200/40 blur-3xl" />
        <div className="absolute -bottom-24 left-0 h-[400px] w-[400px] rounded-full bg-violet-200/30 blur-3xl" />
      </div>

      {/* Top bar with back-to-home */}
      <header className="px-4 pt-6 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Zurück zur Startseite
        </Link>
      </header>

      {/* Centered content */}
      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex flex-col items-center text-center">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-lg shadow-blue-600/20">
                <PenTool className="h-5 w-5 text-white" />
              </div>
              <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-2xl font-bold text-transparent">
                TextFlow.de
              </span>
            </Link>
            <p className="mt-3 text-sm text-slate-600">
              KI-Texte für deutsche Kleinunternehmen
            </p>
          </div>

          {children}
        </div>
      </main>

      {/* Footer */}
      <footer className="px-4 py-6 text-center text-xs text-slate-500 sm:px-6 lg:px-8">
        © 2025 TextFlow.de ·{' '}
        <Link
          href="/datenschutz"
          className="transition-colors hover:text-slate-700"
        >
          Datenschutz
        </Link>{' '}
        ·{' '}
        <Link
          href="/impressum"
          className="transition-colors hover:text-slate-700"
        >
          Impressum
        </Link>
      </footer>
    </div>
  )
}
