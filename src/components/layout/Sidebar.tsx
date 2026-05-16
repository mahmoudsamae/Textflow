'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { UserButton, useUser } from '@clerk/nextjs'
import {
  LayoutDashboard,
  Star,
  FileText,
  Share2,
  Mic,
  Mail,
  History,
  Settings,
  MoreHorizontal,
  X,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import type { Plan } from '@/types'

interface NavItem {
  label: string
  shortLabel: string
  href: string
  icon: LucideIcon
}

// Full nav set — used for the desktop sidebar.
const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', shortLabel: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Review Antworten', shortLabel: 'Reviews', href: '/reviews', icon: Star },
  { label: 'Angebote', shortLabel: 'Angebote', href: '/angebote', icon: FileText },
  { label: 'Social Media', shortLabel: 'Social', href: '/social', icon: Share2 },
  { label: 'Sprach-Notiz', shortLabel: 'Sprach-Notiz', href: '/voice', icon: Mic },
  { label: 'E-Mails', shortLabel: 'E-Mails', href: '/emails', icon: Mail },
  { label: 'Verlauf', shortLabel: 'Verlauf', href: '/history', icon: History },
  { label: 'Einstellungen', shortLabel: 'Einstellungen', href: '/settings', icon: Settings },
]

// Bottom-nav and drawer use href lookups instead of raw indices so reorders
// of NAV_ITEMS don't silently shuffle the mobile UI.
const byHref = (href: string): NavItem => {
  const item = NAV_ITEMS.find((n) => n.href === href)
  if (!item) {
    throw new Error(`Sidebar: no NAV_ITEMS entry for href "${href}"`)
  }
  return item
}

// Mobile bottom-nav: 4 frequently-used destinations + a "Mehr" button that
// opens the drawer holding the rest.
const MOBILE_BOTTOM_NAV: NavItem[] = [
  byHref('/dashboard'),
  byHref('/reviews'),
  byHref('/social'),
  byHref('/voice'),
]

// Items revealed inside the "Mehr" drawer on mobile.
const MOBILE_DRAWER_NAV: NavItem[] = [
  byHref('/angebote'),
  byHref('/emails'),
  byHref('/history'),
  byHref('/settings'),
]

const PLAN_LABEL: Record<Plan, string> = {
  free: 'Free',
  basic: 'Basic',
  pro: 'Pro',
}

const PLAN_BADGE_CLASS: Record<Plan, string> = {
  free: 'bg-slate-700 text-slate-100 hover:bg-slate-700 border-transparent',
  basic: 'bg-blue-600 text-white hover:bg-blue-600 border-transparent',
  pro: 'bg-gradient-to-r from-purple-600 to-pink-600 text-white hover:opacity-90 border-transparent',
}

export interface SidebarProps {
  plan?: Plan
  generationsUsed?: number
  generationsLimit?: number
}

export function Sidebar({
  plan = 'free',
  generationsUsed = 0,
  generationsLimit = 5,
}: SidebarProps) {
  const pathname = usePathname() ?? ''
  const [drawerOpen, setDrawerOpen] = useState(false)
  const { user } = useUser()

  const closeDrawer = () => setDrawerOpen(false)
  const openDrawer = () => setDrawerOpen(true)

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`)

  // The "Mehr" button shows as active when the current route is one of the
  // drawer items — so the user always sees which group of pages they're on.
  const isDrawerSectionActive = MOBILE_DRAWER_NAV.some((item) =>
    isActive(item.href)
  )

  // Lock body scroll while the mobile drawer is open.
  useEffect(() => {
    if (drawerOpen) {
      const original = document.body.style.overflow
      document.body.style.overflow = 'hidden'
      return () => {
        document.body.style.overflow = original
      }
    }
  }, [drawerOpen])

  // Auto-close the drawer when the user navigates.
  useEffect(() => {
    setDrawerOpen(false)
  }, [pathname])

  const usagePercent =
    generationsLimit > 0
      ? Math.min(100, Math.round((generationsUsed / generationsLimit) * 100))
      : 0

  const displayName =
    user?.firstName ??
    user?.username ??
    user?.primaryEmailAddress?.emailAddress ??
    'Mein Konto'

  return (
    <>
      {/* ----- Desktop sidebar (≥ md) ----------------------------------- */}
      <DesktopSidebar
        plan={plan}
        generationsUsed={generationsUsed}
        generationsLimit={generationsLimit}
        usagePercent={usagePercent}
        displayName={displayName}
        isActive={isActive}
      />

      {/* ----- Mobile top header (< md) --------------------------------- */}
      <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur md:hidden">
        <Link href="/dashboard" className="flex items-center gap-2">
          <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-lg font-bold tracking-tight text-transparent">
            TextFlow.de
          </span>
        </Link>
        <Badge
          className={cn(
            'text-[10px] uppercase tracking-wide',
            PLAN_BADGE_CLASS[plan]
          )}
        >
          {PLAN_LABEL[plan]}
        </Badge>
      </header>

      {/* ----- Mobile drawer (< md) ------------------------------------- */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm md:hidden"
          onClick={closeDrawer}
          aria-hidden="true"
        />
      )}
      <aside
        className={cn(
          'fixed inset-y-0 right-0 z-50 flex w-[300px] max-w-[85vw] flex-col border-l border-slate-800 bg-slate-900 text-slate-200 shadow-2xl transition-transform duration-200 ease-out md:hidden',
          drawerOpen ? 'translate-x-0' : 'translate-x-full'
        )}
        aria-label="Weitere Optionen"
        aria-hidden={!drawerOpen}
      >
        <div className="flex h-14 items-center justify-between border-b border-slate-800 px-5">
          <span className="text-sm font-semibold uppercase tracking-wider text-slate-400">
            Mehr
          </span>
          <button
            type="button"
            onClick={closeDrawer}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Menü schließen"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {MOBILE_DRAWER_NAV.map(({ label, href, icon: Icon }) => {
            const active = isActive(href)
            return (
              <Link
                key={href}
                href={href}
                onClick={closeDrawer}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'group flex min-h-[44px] items-center gap-3 rounded-md border-l-2 px-3 py-2.5 text-sm font-medium transition-colors',
                  active
                    ? 'border-blue-500 bg-blue-500/10 text-white'
                    : 'border-transparent text-slate-300 hover:bg-slate-800 hover:text-white'
                )}
              >
                <Icon
                  className={cn(
                    'h-5 w-5 shrink-0',
                    active
                      ? 'text-blue-400'
                      : 'text-slate-400 group-hover:text-slate-200'
                  )}
                />
                <span className="truncate">{label}</span>
              </Link>
            )
          })}
        </nav>

        <DrawerFooter
          plan={plan}
          generationsUsed={generationsUsed}
          generationsLimit={generationsLimit}
          usagePercent={usagePercent}
          displayName={displayName}
          onLinkClick={closeDrawer}
        />
      </aside>

      {/* ----- Mobile bottom navigation (< md) -------------------------- */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white/95 pb-[max(0.25rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden"
        aria-label="Mobile Hauptnavigation"
      >
        {MOBILE_BOTTOM_NAV.map(({ shortLabel, href, icon: Icon }) => {
          const active = isActive(href)
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                // 44 px minimum touch target on the y axis (pt-2.5 + content + pb-1.5).
                'flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 pt-2 pb-1.5 text-[10px] font-medium transition-colors',
                active
                  ? 'text-blue-600'
                  : 'text-slate-500 hover:text-slate-900'
              )}
            >
              <Icon
                className={cn(
                  'h-5 w-5 transition-transform',
                  active && 'scale-110 stroke-[2.4]'
                )}
              />
              <span className="truncate leading-none">{shortLabel}</span>
            </Link>
          )
        })}
        <button
          type="button"
          onClick={openDrawer}
          aria-label="Weitere Optionen öffnen"
          aria-expanded={drawerOpen}
          className={cn(
            'flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 pt-2 pb-1.5 text-[10px] font-medium transition-colors',
            drawerOpen || isDrawerSectionActive
              ? 'text-blue-600'
              : 'text-slate-500 hover:text-slate-900'
          )}
        >
          <MoreHorizontal
            className={cn(
              'h-5 w-5 transition-transform',
              (drawerOpen || isDrawerSectionActive) && 'scale-110 stroke-[2.4]'
            )}
          />
          <span className="truncate leading-none">Mehr</span>
        </button>
      </nav>
    </>
  )
}

// ---------------------------------------------------------------------------
// Desktop sidebar
// ---------------------------------------------------------------------------

interface DesktopSidebarProps {
  plan: Plan
  generationsUsed: number
  generationsLimit: number
  usagePercent: number
  displayName: string
  isActive: (href: string) => boolean
}

function DesktopSidebar({
  plan,
  generationsUsed,
  generationsLimit,
  usagePercent,
  displayName,
  isActive,
}: DesktopSidebarProps) {
  return (
    <aside
      className="fixed inset-y-0 left-0 z-30 hidden w-[260px] flex-col border-r border-slate-800 bg-slate-900 text-slate-200 shadow-2xl md:flex"
      aria-label="Hauptnavigation"
    >
      <div className="flex h-16 items-center border-b border-slate-800 px-6">
        <Link href="/dashboard" className="block">
          <span className="bg-gradient-to-r from-blue-400 via-blue-500 to-indigo-500 bg-clip-text text-2xl font-extrabold tracking-tight text-transparent">
            TextFlow.de
          </span>
        </Link>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map(({ label, href, icon: Icon }) => {
          const active = isActive(href)
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'group flex items-center gap-3 rounded-md border-l-2 px-3 py-2 text-sm font-medium transition-colors',
                active
                  ? 'border-blue-500 bg-blue-500/10 text-white'
                  : 'border-transparent text-slate-300 hover:bg-slate-800 hover:text-white'
              )}
            >
              <Icon
                className={cn(
                  'h-5 w-5 shrink-0',
                  active
                    ? 'text-blue-400'
                    : 'text-slate-400 group-hover:text-slate-200'
                )}
              />
              <span className="truncate">{label}</span>
            </Link>
          )
        })}
      </nav>

      <DrawerFooter
        plan={plan}
        generationsUsed={generationsUsed}
        generationsLimit={generationsLimit}
        usagePercent={usagePercent}
        displayName={displayName}
      />
    </aside>
  )
}

// ---------------------------------------------------------------------------
// Footer (shared by desktop sidebar + mobile drawer)
// ---------------------------------------------------------------------------

interface DrawerFooterProps {
  plan: Plan
  generationsUsed: number
  generationsLimit: number
  usagePercent: number
  displayName: string
  onLinkClick?: () => void
}

function DrawerFooter({
  plan,
  generationsUsed,
  generationsLimit,
  usagePercent,
  displayName,
  onLinkClick,
}: DrawerFooterProps) {
  return (
    <div className="space-y-3 border-t border-slate-800 p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
          Aktueller Plan
        </span>
        <Badge
          className={cn(
            'text-[10px] uppercase tracking-wide',
            PLAN_BADGE_CLASS[plan]
          )}
        >
          {PLAN_LABEL[plan]}
        </Badge>
      </div>

      {plan === 'free' && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Generierungen</span>
            <span className="font-medium text-slate-200 tabular-nums">
              {generationsUsed}/{generationsLimit}
            </span>
          </div>
          <div
            className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={generationsLimit}
            aria-valuenow={generationsUsed}
          >
            <div
              className={cn(
                'h-full rounded-full transition-all duration-300',
                usagePercent >= 100
                  ? 'bg-gradient-to-r from-red-500 to-rose-500'
                  : usagePercent >= 80
                    ? 'bg-gradient-to-r from-amber-500 to-orange-500'
                    : 'bg-gradient-to-r from-blue-500 to-indigo-500'
              )}
              style={{ width: `${usagePercent}%` }}
            />
          </div>
          {usagePercent >= 100 && (
            <Link
              href="/settings"
              onClick={onLinkClick}
              className="block text-center text-xs font-medium text-blue-400 hover:text-blue-300"
            >
              Limit erreicht – Upgrade ansehen
            </Link>
          )}
        </div>
      )}

      <div className="flex items-center gap-3 rounded-lg bg-slate-800/60 p-2">
        <UserButton
          appearance={{
            elements: {
              userButtonAvatarBox: 'h-9 w-9',
            },
          }}
        />
        <span className="min-w-0 truncate text-sm font-medium text-slate-200">
          {displayName}
        </span>
      </div>
    </div>
  )
}
