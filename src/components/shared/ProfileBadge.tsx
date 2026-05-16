'use client'

import Link from 'next/link'
import { Settings as SettingsIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Small grey badge that signals "this value was pre-filled from the user's
 * saved Geschäftsprofil". Show it next to a field's label as long as the
 * field still holds the profile value; remove it as soon as the user edits.
 */
export function ProfileBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-500',
        className
      )}
      title="Aus Ihrem Geschäftsprofil übernommen"
    >
      Aus Profil
    </span>
  )
}

/**
 * Tiny "Profil bearbeiten →" link to the Einstellungen page. Designed to sit
 * in the header strip above a generator form, so users always have a one-click
 * path back to update their defaults.
 */
export function ProfileEditLink({ className }: { className?: string }) {
  return (
    <Link
      href="/settings"
      className={cn(
        'inline-flex items-center gap-1 text-xs font-medium text-blue-600 transition-colors hover:text-blue-700',
        className
      )}
    >
      <SettingsIcon className="h-3 w-3" />
      <span>Profil bearbeiten →</span>
    </Link>
  )
}
