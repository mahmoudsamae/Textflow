import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { History } from 'lucide-react'
import { auth } from '@clerk/nextjs/server'
import {
  createServerSupabaseClient,
  ensureUserInDb,
} from '@/lib/supabase'
import { HistoryClient, type HistoryItem } from './HistoryClient'
import type { GenerationType } from '@/types'

export const metadata: Metadata = {
  title: 'Verlauf',
  description: 'Alle Ihre KI-Generierungen an einem Ort.',
}

export const dynamic = 'force-dynamic'

const PAGE_SIZE = 20
const VALID_TYPES: ReadonlyArray<GenerationType | 'all'> = [
  'all',
  'review',
  'angebot',
  'social',
  'voice',
  'complaint',
  'email',
  'whatsapp',
]
const VALID_SORTS = ['newest', 'oldest', 'type'] as const
type SortOption = (typeof VALID_SORTS)[number]

const VALID_RANGES = ['all', 'today', 'week', 'month'] as const
export type DateRange = (typeof VALID_RANGES)[number]

interface PageSearchParams {
  type?: string
  q?: string
  sort?: string
  page?: string
  range?: string
}

function clamp<T extends string>(
  value: string | undefined,
  allowed: ReadonlyArray<T>,
  fallback: T
): T {
  return allowed.includes(value as T) ? (value as T) : fallback
}

/**
 * Returns the ISO timestamp for the start of the requested range, or `null`
 * for `all` (no filter). Calculated in the server's local timezone, which
 * matches Supabase's stored `timestamptz` values.
 */
function rangeStart(range: DateRange): string | null {
  if (range === 'all') return null
  const now = new Date()

  if (range === 'today') {
    const start = new Date(now)
    start.setHours(0, 0, 0, 0)
    return start.toISOString()
  }

  if (range === 'week') {
    // Monday 00:00:00 of the current week.
    const start = new Date(now)
    const dayOfWeek = start.getDay() // 0=Sun
    const daysFromMonday = (dayOfWeek + 6) % 7
    start.setDate(start.getDate() - daysFromMonday)
    start.setHours(0, 0, 0, 0)
    return start.toISOString()
  }

  // month
  const start = new Date(now.getFullYear(), now.getMonth(), 1)
  start.setHours(0, 0, 0, 0)
  return start.toISOString()
}

export default async function HistoryPage({
  searchParams,
}: {
  searchParams?: PageSearchParams
}) {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const supabaseUser = await ensureUserInDb(userId)

  const typeFilter = clamp(searchParams?.type, VALID_TYPES, 'all')
  const sort: SortOption = clamp(searchParams?.sort, VALID_SORTS, 'newest')
  const range: DateRange = clamp(searchParams?.range, VALID_RANGES, 'all')
  const query = (searchParams?.q ?? '').trim()
  const requestedPage = parseInt(searchParams?.page ?? '1', 10)
  const page =
    Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1

  let items: HistoryItem[] = []
  let totalCount = 0
  let unfilteredTotal = 0

  if (supabaseUser) {
    const supabase = createServerSupabaseClient()
    const offset = (page - 1) * PAGE_SIZE

    // Filtered query — the visible list.
    let q = supabase
      .from('generations')
      .select('id, type, output, is_favorite, created_at, tone', {
        count: 'exact',
      })
      .eq('user_id', supabaseUser.id)

    if (typeFilter !== 'all') q = q.eq('type', typeFilter)
    if (query) q = q.ilike('output', `%${query}%`)

    const startIso = rangeStart(range)
    if (startIso) q = q.gte('created_at', startIso)

    if (sort === 'oldest') q = q.order('created_at', { ascending: true })
    else if (sort === 'type')
      q = q
        .order('type', { ascending: true })
        .order('created_at', { ascending: false })
    else q = q.order('created_at', { ascending: false })

    // "Has the user EVER generated anything?" — drives the cold-start empty
    // state vs. the "no results for current filter" state. Cheap HEAD query.
    const [list, totalAll] = await Promise.all([
      q.range(offset, offset + PAGE_SIZE - 1),
      supabase
        .from('generations')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', supabaseUser.id),
    ])

    if (list.error) {
      console.error('[history] query failed', list.error)
    } else {
      items = (list.data ?? []) as HistoryItem[]
      totalCount = list.count ?? 0
    }
    unfilteredTotal = totalAll.count ?? 0
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE))

  return (
    <div className="space-y-6">
      <header className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100">
          <History className="h-6 w-6 text-slate-700" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Verlauf
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Alle Ihre Generierungen – durchsuchbar, filterbar und
            wiederverwendbar.
          </p>
        </div>
      </header>

      <HistoryClient
        items={items}
        totalCount={totalCount}
        unfilteredTotal={unfilteredTotal}
        currentPage={page}
        totalPages={totalPages}
        pageSize={PAGE_SIZE}
        currentType={typeFilter}
        currentQuery={query}
        currentSort={sort}
        currentRange={range}
      />
    </div>
  )
}
