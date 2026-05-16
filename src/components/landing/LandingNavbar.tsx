'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Menu, X, PenTool, LayoutDashboard } from 'lucide-react'
import { useAuth, UserButton } from '@clerk/nextjs'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const NAV_LINKS = [
  { href: '#features', label: 'Features' },
  { href: '#pricing', label: 'Preise' },
  { href: '#about', label: 'Über uns' },
] as const

export function LandingNavbar() {
  const [open, setOpen] = useState(false)
  const { isLoaded, isSignedIn } = useAuth()

  // Close menu when window resizes to desktop, lock body scroll while open.
  useEffect(() => {
    if (!open) return
    const handleResize = () => {
      if (window.innerWidth >= 768) setOpen(false)
    }
    window.addEventListener('resize', handleResize)
    const original = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('resize', handleResize)
      document.body.style.overflow = original
    }
  }, [open])

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/60 bg-white/70 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-2"
          onClick={() => setOpen(false)}
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 shadow-sm">
            <PenTool className="h-4 w-4 text-white" />
          </div>
          <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-lg font-bold text-transparent">
            TextFlow.de
          </span>
        </Link>

        {/* Desktop nav links */}
        <nav className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Right-side actions: auth-aware. Signed-in users see Dashboard +
            UserButton; signed-out users see the standard CTAs. While Clerk is
            loading we render nothing (avoids a flash of the wrong state). */}
        <div className="flex items-center gap-2 sm:gap-3">
          {isLoaded && isSignedIn && (
            <>
              <Link href="/dashboard">
                <Button
                  size="sm"
                  className="gap-2 bg-blue-600 shadow-sm hover:bg-blue-700"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  <span className="hidden sm:inline">Zum Dashboard</span>
                  <span className="sm:hidden">Dashboard</span>
                </Button>
              </Link>
              <UserButton />
            </>
          )}

          {isLoaded && !isSignedIn && (
            <>
              <Link href="/sign-in" className="hidden sm:block">
                <Button variant="ghost" size="sm" className="text-slate-700">
                  Anmelden
                </Button>
              </Link>
              <Link href="/sign-up" className="hidden sm:block">
                <Button
                  size="sm"
                  className="bg-blue-600 shadow-sm hover:bg-blue-700"
                >
                  Kostenlos starten
                </Button>
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-label={open ? 'Menü schließen' : 'Menü öffnen'}
            aria-expanded={open}
            aria-controls="landing-mobile-menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100 md:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile menu panel */}
      <div
        id="landing-mobile-menu"
        className={cn(
          'overflow-hidden border-t border-slate-200/60 bg-white/95 backdrop-blur-lg transition-[max-height,opacity] duration-200 ease-out md:hidden',
          open ? 'max-h-96 opacity-100' : 'pointer-events-none max-h-0 opacity-0'
        )}
      >
        <nav className="space-y-1 px-4 py-3">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="block rounded-md px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
            >
              {link.label}
            </a>
          ))}
          {isLoaded && !isSignedIn && (
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-200 pt-3 sm:hidden">
              <Link href="/sign-in" onClick={() => setOpen(false)}>
                <Button
                  variant="outline"
                  className="w-full border-slate-300"
                  size="sm"
                >
                  Anmelden
                </Button>
              </Link>
              <Link href="/sign-up" onClick={() => setOpen(false)}>
                <Button
                  size="sm"
                  className="w-full bg-blue-600 hover:bg-blue-700"
                >
                  Kostenlos starten
                </Button>
              </Link>
            </div>
          )}
          {isLoaded && isSignedIn && (
            <div className="mt-2 border-t border-slate-200 pt-3 sm:hidden">
              <Link href="/dashboard" onClick={() => setOpen(false)}>
                <Button
                  size="sm"
                  className="w-full gap-2 bg-blue-600 hover:bg-blue-700"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Zum Dashboard
                </Button>
              </Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  )
}
