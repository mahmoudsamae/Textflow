import {
  FileText,
  Mail,
  MessageCircle,
  Mic,
  Share2,
  Star,
  type LucideIcon,
} from 'lucide-react'
import type { GenerationType } from '@/types'

// ---------------------------------------------------------------------------
// Shared metadata for every generation type — kept in ONE place so the
// dashboard, history and individual generators all render badges/icons
// consistently.
// ---------------------------------------------------------------------------

export const TYPE_LABEL: Record<GenerationType, string> = {
  review: 'Review-Antwort',
  angebot: 'Angebot',
  social: 'Social Post',
  voice: 'Sprach-Notiz',
  complaint: 'Beschwerde',
  email: 'E-Mail',
  whatsapp: 'WhatsApp',
}

export const TYPE_ICON: Record<GenerationType, LucideIcon> = {
  review: Star,
  angebot: FileText,
  social: Share2,
  voice: Mic,
  complaint: MessageCircle,
  email: Mail,
  whatsapp: MessageCircle,
}

export interface TypeTheme {
  /** Background colour for the rounded icon container. */
  iconBg: string
  /** Foreground colour for the icon glyph + label. */
  iconFg: string
  /** Background for the small pill/badge variant. */
  pillBg: string
  /** Text colour for the small pill/badge variant. */
  pillFg: string
}

export const TYPE_THEME: Record<GenerationType, TypeTheme> = {
  review: {
    iconBg: 'bg-amber-100',
    iconFg: 'text-amber-700',
    pillBg: 'bg-amber-50',
    pillFg: 'text-amber-700',
  },
  angebot: {
    iconBg: 'bg-blue-100',
    iconFg: 'text-blue-700',
    pillBg: 'bg-blue-50',
    pillFg: 'text-blue-700',
  },
  social: {
    iconBg: 'bg-pink-100',
    iconFg: 'text-pink-700',
    pillBg: 'bg-pink-50',
    pillFg: 'text-pink-700',
  },
  voice: {
    iconBg: 'bg-purple-100',
    iconFg: 'text-purple-700',
    pillBg: 'bg-purple-50',
    pillFg: 'text-purple-700',
  },
  complaint: {
    iconBg: 'bg-orange-100',
    iconFg: 'text-orange-700',
    pillBg: 'bg-orange-50',
    pillFg: 'text-orange-700',
  },
  email: {
    iconBg: 'bg-indigo-100',
    iconFg: 'text-indigo-700',
    pillBg: 'bg-indigo-50',
    pillFg: 'text-indigo-700',
  },
  whatsapp: {
    iconBg: 'bg-green-100',
    iconFg: 'text-green-700',
    pillBg: 'bg-green-50',
    pillFg: 'text-green-700',
  },
}

// ---------------------------------------------------------------------------
// Relative time formatter — shared so the dashboard, history and any future
// activity feed all phrase timestamps identically ("vor 5 Minuten", "Gestern").
// ---------------------------------------------------------------------------

const RELATIVE_FORMATTER = new Intl.RelativeTimeFormat('de-DE', {
  numeric: 'auto',
})
const DATE_FORMATTER = new Intl.DateTimeFormat('de-DE', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

/**
 * Format an ISO timestamp as a German relative time, with sensible fallbacks:
 *   - <1 min  → "gerade eben"
 *   - <1 h    → "vor X Minuten"
 *   - <24 h   → "vor X Stunden" (or "Gestern" via Intl when applicable)
 *   - <30 d   → "vor X Tagen"
 *   - else    → absolute date "DD.MM.YYYY"
 */
export function formatRelativeTime(iso: string): string {
  const date = new Date(iso)
  const diffMs = Date.now() - date.getTime()
  const mins = Math.floor(diffMs / 60_000)
  const hours = Math.floor(diffMs / 3_600_000)
  const days = Math.floor(diffMs / 86_400_000)

  if (mins < 1) return 'gerade eben'
  if (mins < 60) return RELATIVE_FORMATTER.format(-mins, 'minute')
  if (hours < 24) return RELATIVE_FORMATTER.format(-hours, 'hour')
  if (days < 30) return RELATIVE_FORMATTER.format(-days, 'day')
  return DATE_FORMATTER.format(date)
}
