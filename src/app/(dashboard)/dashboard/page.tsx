import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import {
  Sparkles,
  Heart,
  TrendingUp,
  Calendar,
  Star,
  FileText,
  Share2,
  Mic,
  Mail,
  ArrowRight,
  Rocket,
  Check,
  CalendarDays,
  type LucideIcon,
} from 'lucide-react'
import { auth, currentUser } from '@clerk/nextjs/server'
import {
  createServerSupabaseClient,
  ensureUserInDb,
} from '@/lib/supabase'
import { UsageBar } from '@/components/shared/UsageBar'
import { cn } from '@/lib/utils'
import { TYPE_LABEL } from '@/lib/generation-types'
import type { GenerationType, Plan } from '@/types'
import { RecentList, type RecentRow } from './RecentList'

export const metadata: Metadata = {
  title: 'Dashboard',
  description:
    'Übersicht Ihrer KI-Generierungen, Statistiken und Schnellzugriff auf alle Tools.',
}

// Disable Next.js cache so the dashboard always reflects the latest counts.
export const dynamic = 'force-dynamic'

const ONBOARDING_HIDE_THRESHOLD = 5

// ---------------------------------------------------------------------------
// Data fetching
// ---------------------------------------------------------------------------

interface DashboardData {
  totalCount: number
  monthlyCount: number
  weeklyCount: number
  favoriteCount: number
  mostUsedType: GenerationType | null
  typeCounts: Partial<Record<GenerationType, number>>
  recent: RecentRow[]
}

async function fetchDashboardData(userId: string): Promise<DashboardData> {
  const supabase = createServerSupabaseClient()

  const now = new Date()

  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
  startOfMonth.setHours(0, 0, 0, 0)

  // Start of the current week (Monday 00:00 in local server time).
  const startOfWeek = new Date(now)
  const dayOfWeek = startOfWeek.getDay() // 0 = Sunday, 1 = Monday, ...
  const daysFromMonday = (dayOfWeek + 6) % 7 // Monday → 0, Sunday → 6
  startOfWeek.setDate(startOfWeek.getDate() - daysFromMonday)
  startOfWeek.setHours(0, 0, 0, 0)

  const [total, monthly, weekly, favorites, allTypes, recent] =
    await Promise.all([
      supabase
        .from('generations')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId),
      supabase
        .from('generations')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId)
        .gte('created_at', startOfMonth.toISOString()),
      supabase
        .from('generations')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId)
        .gte('created_at', startOfWeek.toISOString()),
      supabase
        .from('generations')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('is_favorite', true),
      supabase
        .from('generations')
        .select('type')
        .eq('user_id', userId),
      supabase
        .from('generations')
        .select('id, type, output, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(5),
    ])

  const typeCounts: Partial<Record<GenerationType, number>> = {}
  for (const row of (allTypes.data ?? []) as Array<{ type: GenerationType }>) {
    typeCounts[row.type] = (typeCounts[row.type] ?? 0) + 1
  }
  const mostUsedType =
    (Object.entries(typeCounts).sort(
      ([, a], [, b]) => (b ?? 0) - (a ?? 0)
    )[0]?.[0] as GenerationType | undefined) ?? null

  return {
    totalCount: total.count ?? 0,
    monthlyCount: monthly.count ?? 0,
    weeklyCount: weekly.count ?? 0,
    favoriteCount: favorites.count ?? 0,
    mostUsedType,
    typeCounts,
    recent: (recent.data ?? []) as RecentRow[],
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function daysUntilEndOfMonth(): number {
  const now = new Date()
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0)
  endOfMonth.setHours(23, 59, 59, 999)
  return Math.max(
    0,
    Math.ceil((endOfMonth.getTime() - now.getTime()) / 86_400_000)
  )
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default async function DashboardPage() {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const [clerkUser, supabaseUser] = await Promise.all([
    currentUser(),
    ensureUserInDb(userId),
  ])

  const plan: Plan = supabaseUser?.plan ?? 'free'
  const generationsUsed = supabaseUser?.generations_used ?? 0
  const generationsLimit = supabaseUser?.generations_limit ?? 5
  const isPaid = plan === 'basic' || plan === 'pro'

  const data = supabaseUser
    ? await fetchDashboardData(supabaseUser.id)
    : {
        totalCount: 0,
        monthlyCount: 0,
        weeklyCount: 0,
        favoriteCount: 0,
        mostUsedType: null as GenerationType | null,
        typeCounts: {} as Partial<Record<GenerationType, number>>,
        recent: [] as RecentRow[],
      }

  const firstName = clerkUser?.firstName ?? clerkUser?.username ?? null
  const renewalDays = daysUntilEndOfMonth()

  // Onboarding state — drives the "Legen Sie los!" card.
  const hasBusinessProfile = Boolean(supabaseUser?.business_name)
  const hasReviewGen = (data.typeCounts.review ?? 0) > 0
  const hasSocialGen = (data.typeCounts.social ?? 0) > 0
  const showOnboarding = data.totalCount < ONBOARDING_HIDE_THRESHOLD

  return (
    <div className="space-y-8">
      {/* Welcome */}
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          {firstName
            ? `Willkommen zurück, ${firstName}! 👋`
            : 'Willkommen zurück! 👋'}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Hier ist Ihre Übersicht für diesen Monat.
        </p>
      </header>

      {/* Onboarding card — only while user has fewer than 5 generations */}
      {showOnboarding && (
        <OnboardingCard
          hasBusinessProfile={hasBusinessProfile}
          hasReviewGen={hasReviewGen}
          hasSocialGen={hasSocialGen}
        />
      )}

      {/* Stats row */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          icon={Sparkles}
          iconClass="bg-blue-100 text-blue-600"
          label="Generierungen diesen Monat"
          value={data.monthlyCount.toString()}
        />
        <StatCard
          icon={Heart}
          iconClass="bg-rose-100 text-rose-600"
          label="Favoriten"
          value={data.favoriteCount.toString()}
        />
        <StatCard
          icon={TrendingUp}
          iconClass="bg-emerald-100 text-emerald-600"
          label="Meistgenutzt"
          // Email gets a richer display label (with emoji + plural) ONLY on
          // this card — the global TYPE_LABEL stays plain so badges in the
          // recent list and history filters remain compact.
          value={
            data.mostUsedType
              ? data.mostUsedType === 'email'
                ? '📧 E-Mails'
                : TYPE_LABEL[data.mostUsedType]
              : '–'
          }
        />
        <StatCard
          icon={Calendar}
          iconClass="bg-amber-100 text-amber-600"
          label={isPaid ? 'Plan' : 'Reset in'}
          value={isPaid ? 'Unbegrenzt' : `${renewalDays} Tagen`}
        />
      </section>

      {/* Usage card */}
      {isPaid ? (
        <section className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4">
          <div>
            <p className="text-sm font-semibold text-emerald-900">
              Sie nutzen den {plan === 'pro' ? 'Pro' : 'Basic'}-Plan
            </p>
            <p className="text-xs text-emerald-700">
              Unbegrenzte Generierungen aktiv.
            </p>
          </div>
          <UsageBar
            plan={plan}
            used={generationsUsed}
            limit={generationsLimit}
          />
        </section>
      ) : (
        <section className="rounded-xl border border-slate-200 bg-gradient-to-br from-blue-50 via-white to-indigo-50 p-6 shadow-sm">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Ihr Free-Plan
              </h2>
              <p className="mt-0.5 text-sm text-slate-600">
                Sie haben {Math.max(0, generationsLimit - generationsUsed)}{' '}
                von {generationsLimit} Generierungen übrig.
              </p>
            </div>
            <Link
              href="/settings"
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-blue-700"
            >
              Upgrade
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <UsageBar
            plan={plan}
            used={generationsUsed}
            limit={generationsLimit}
          />
        </section>
      )}

      {/* Quick Actions */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">Schnellzugriff</h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-5">
          <QuickAction
            href="/reviews"
            icon={Star}
            iconClass="bg-amber-100 text-amber-600"
            label="Review beantworten"
            description="Google-Bewertungen"
          />
          <QuickAction
            href="/angebote"
            icon={FileText}
            iconClass="bg-blue-100 text-blue-600"
            label="Angebot erstellen"
            description="Strukturiertes Angebot"
          />
          <QuickAction
            href="/social"
            icon={Share2}
            iconClass="bg-pink-100 text-pink-600"
            label="Social Post"
            description="Instagram & Facebook"
          />
          <QuickAction
            href="/voice"
            icon={Mic}
            iconClass="bg-purple-100 text-purple-600"
            label="Sprach-Notiz"
            description="Diktat zu Text"
          />
          <QuickAction
            href="/emails"
            icon={Mail}
            iconClass="bg-indigo-100 text-indigo-600"
            label="E-Mail schreiben"
            description="Professionelle Geschäftsmails"
          />
        </div>
      </section>

      {/* Recent generations */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            Letzte Generierungen
          </h2>
          {data.recent.length > 0 && (
            <Link
              href="/history"
              className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700"
            >
              Alle ansehen
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>

        {data.recent.length === 0 ? (
          <EmptyRecent />
        ) : (
          <RecentList rows={data.recent} />
        )}
      </section>

      {/* Quick stats — small breakdown row below recent generations */}
      {data.totalCount > 0 && (
        <QuickStats
          weeklyCount={data.weeklyCount}
          typeCounts={data.typeCounts}
        />
      )}
    </div>
  )
}

// ===========================================================================
// Sub-components
// ===========================================================================

interface OnboardingCardProps {
  hasBusinessProfile: boolean
  hasReviewGen: boolean
  hasSocialGen: boolean
}

function OnboardingCard({
  hasBusinessProfile,
  hasReviewGen,
  hasSocialGen,
}: OnboardingCardProps) {
  const steps = [
    {
      index: 1,
      title: 'Geschäftsprofil ausfüllen',
      description: 'Geschäftsname, Branche, Logo – wird in allen Tools genutzt.',
      href: '/settings',
      done: hasBusinessProfile,
    },
    {
      index: 2,
      title: 'Erste Review beantworten',
      description: 'Generieren Sie eine professionelle Antwort in Sekunden.',
      href: '/reviews',
      done: hasReviewGen,
    },
    {
      index: 3,
      title: 'Ersten Post erstellen',
      description: 'Instagram- oder Facebook-Post mit Hashtags und Vorschau.',
      href: '/social',
      done: hasSocialGen,
    },
  ]

  const completedCount = steps.filter((s) => s.done).length

  return (
    <section className="overflow-hidden rounded-xl border border-blue-200 bg-gradient-to-br from-blue-50 via-white to-indigo-50 shadow-sm">
      <div className="flex items-start gap-4 px-6 py-5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
          <Rocket className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold text-slate-900">Legen Sie los!</h2>
          <p className="mt-0.5 text-sm text-slate-600">
            In 3 kurzen Schritten holen Sie das Beste aus TextFlow heraus.
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700 tabular-nums">
          {completedCount} / 3
        </span>
      </div>

      <ul className="grid grid-cols-1 gap-3 px-6 pb-6 md:grid-cols-3">
        {steps.map((step) => (
          <li key={step.index}>
            <Link
              href={step.href}
              className={cn(
                'group block h-full rounded-lg border-2 bg-white p-4 transition-all',
                step.done
                  ? 'border-emerald-200 hover:border-emerald-300'
                  : 'border-slate-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md'
              )}
            >
              <div className="flex items-start justify-between gap-2">
                {step.done ? (
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                    <Check className="h-4 w-4" />
                  </span>
                ) : (
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-700">
                    {step.index}
                  </span>
                )}
                <ArrowRight
                  className={cn(
                    'h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5',
                    step.done ? 'text-emerald-400' : 'text-slate-400'
                  )}
                />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-slate-900">
                {step.title}
              </h3>
              <p className="mt-1 text-xs text-slate-500">{step.description}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

interface StatCardProps {
  icon: LucideIcon
  iconClass: string
  label: string
  value: string
}

function StatCard({ icon: Icon, iconClass, label, value }: StatCardProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-medium uppercase leading-tight tracking-wide text-slate-500 sm:text-xs">
          {label}
        </span>
        <div
          className={cn(
            'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg sm:h-8 sm:w-8',
            iconClass
          )}
        >
          <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </div>
      </div>
      <p className="mt-2 truncate text-xl font-bold text-slate-900 sm:text-2xl">
        {value}
      </p>
    </div>
  )
}

interface QuickActionProps {
  href: string
  icon: LucideIcon
  iconClass: string
  label: string
  description: string
}

function QuickAction({
  href,
  icon: Icon,
  iconClass,
  label,
  description,
}: QuickActionProps) {
  return (
    <Link
      href={href}
      className="group flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md sm:p-5"
    >
      <div
        className={cn(
          'flex h-9 w-9 items-center justify-center rounded-lg transition-transform group-hover:scale-110 sm:h-10 sm:w-10',
          iconClass
        )}
      >
        <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
      </div>
      <div>
        <h3 className="text-sm font-semibold text-slate-900">{label}</h3>
        <p className="mt-0.5 text-xs text-slate-500">{description}</p>
      </div>
      <div className="mt-auto hidden items-center text-xs font-medium text-blue-600 opacity-0 transition-opacity group-hover:opacity-100 md:flex">
        Öffnen
        <ArrowRight className="ml-1 h-3 w-3" />
      </div>
    </Link>
  )
}

function EmptyRecent() {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
      <Sparkles className="mx-auto h-8 w-8 text-slate-300" />
      <h3 className="mt-3 text-sm font-semibold text-slate-900">
        Noch keine Generierungen
      </h3>
      <p className="mt-1 text-sm text-slate-500">
        Starten Sie mit einer der Schnellaktionen oben.
      </p>
    </div>
  )
}

// ---------------------------------------------------------------------------
// QuickStats row — weekly counter + per-type pills
// ---------------------------------------------------------------------------

interface QuickStatsProps {
  weeklyCount: number
  typeCounts: Partial<Record<GenerationType, number>>
}

function QuickStats({ weeklyCount, typeCounts }: QuickStatsProps) {
  const pills: Array<{
    type: GenerationType
    icon: LucideIcon
    label: string
    bg: string
    fg: string
  }> = [
    {
      type: 'review',
      icon: Star,
      label: 'Reviews',
      bg: 'bg-amber-50',
      fg: 'text-amber-700',
    },
    {
      type: 'angebot',
      icon: FileText,
      label: 'Angebote',
      bg: 'bg-blue-50',
      fg: 'text-blue-700',
    },
    {
      type: 'social',
      icon: Share2,
      label: 'Social',
      bg: 'bg-pink-50',
      fg: 'text-pink-700',
    },
    {
      type: 'voice',
      icon: Mic,
      label: 'Voice',
      bg: 'bg-purple-50',
      fg: 'text-purple-700',
    },
  ]

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Diese Woche
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-700">
          <CalendarDays className="h-3.5 w-3.5" />
          {weeklyCount} {weeklyCount === 1 ? 'Generierung' : 'Generierungen'}
        </span>

        <span className="hidden h-5 w-px bg-slate-200 sm:block" />

        {pills.map(({ type, icon: Icon, label, bg, fg }) => {
          const count = typeCounts[type] ?? 0
          return (
            <span
              key={type}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium tabular-nums',
                bg,
                fg
              )}
              title={`${count} ${label}`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}:</span>
              <span className="font-bold">{count}</span>
            </span>
          )
        })}
      </div>
    </section>
  )
}
