'use client'

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useTransition,
} from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import {
  Search,
  Heart,
  Trash2,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  X,
  Loader2,
  MessageCircle,
  Pencil,
  ChevronDown,
  ChevronUp,
  Save,
  Star,
  FileText,
  Share2,
  Mic,
} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useAppToast } from '@/hooks/useAppToast'
import { cn } from '@/lib/utils'
import {
  TYPE_ICON,
  TYPE_LABEL,
  TYPE_THEME,
  formatRelativeTime,
} from '@/lib/generation-types'
import type { GenerationType } from '@/types'
import {
  toggleFavoriteAction,
  deleteGenerationAction,
  updateGenerationAction,
  bulkDeleteGenerationsAction,
  bulkToggleFavoriteAction,
} from './actions'

export interface HistoryItem {
  id: string
  type: GenerationType
  output: string
  is_favorite: boolean
  created_at: string
  tone: string | null
}

type SortOption = 'newest' | 'oldest' | 'type'
type TypeFilter = GenerationType | 'all'
type DateRange = 'all' | 'today' | 'week' | 'month'

const FILTER_TABS: Array<{ value: TypeFilter; label: string }> = [
  { value: 'all', label: 'Alle' },
  { value: 'review', label: 'Reviews' },
  { value: 'angebot', label: 'Angebote' },
  { value: 'social', label: 'Social' },
  { value: 'voice', label: 'Voice' },
]

const RANGE_TABS: Array<{ value: DateRange; label: string }> = [
  { value: 'today', label: 'Heute' },
  { value: 'week', label: 'Diese Woche' },
  { value: 'month', label: 'Dieser Monat' },
  { value: 'all', label: 'Alle' },
]

const ROW_TRUNCATE = 150

function truncate(text: string, max: number): string {
  if (text.length <= max) return text
  return text.slice(0, max).trimEnd() + '…'
}

interface HistoryClientProps {
  items: HistoryItem[]
  totalCount: number
  /** Total generations the user has *ever* created, ignoring filters. */
  unfilteredTotal: number
  currentPage: number
  totalPages: number
  pageSize: number
  currentType: TypeFilter
  currentQuery: string
  currentSort: SortOption
  currentRange: DateRange
}

export function HistoryClient({
  items,
  totalCount,
  unfilteredTotal,
  currentPage,
  totalPages,
  pageSize,
  currentType,
  currentQuery,
  currentSort,
  currentRange,
}: HistoryClientProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const toastApi = useAppToast()

  const [searchInput, setSearchInput] = useState(currentQuery)
  const [deleteTarget, setDeleteTarget] = useState<HistoryItem | null>(null)
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkPending, startBulkTransition] = useTransition()

  // Items the user has just deleted — hidden from the UI immediately for an
  // optimistic feel. On server failure we remove the entry to bring them
  // back. On server success we just let `router.refresh()` pull fresh data,
  // and then drop the IDs since the rows are gone for real.
  const [optimisticallyDeleted, setOptimisticallyDeleted] = useState<Set<string>>(
    new Set()
  )

  // Filter the rows shown by the optimistic-delete set. This is a tiny
  // computation so we don't bother memoising.
  const visibleItems = items.filter((i) => !optimisticallyDeleted.has(i.id))

  // Drop optimistic-delete entries whose IDs no longer appear in `items`
  // (i.e. the server-side delete has propagated and the row is gone).
  useEffect(() => {
    if (optimisticallyDeleted.size === 0) return
    const stillPresent = new Set(items.map((i) => i.id))
    setOptimisticallyDeleted((prev) => {
      let changed = false
      const next = new Set<string>()
      prev.forEach((id) => {
        if (stillPresent.has(id)) next.add(id)
        else changed = true
      })
      return changed ? next : prev
    })
  }, [items, optimisticallyDeleted.size])

  // Keep search input in sync if the user navigates back/forward.
  useEffect(() => {
    setSearchInput(currentQuery)
  }, [currentQuery])

  // Clear selection whenever the visible result-set changes (filter/page/etc.)
  // so stale selections never leak across views.
  const itemsKey = useMemo(() => items.map((i) => i.id).join(','), [items])
  useEffect(() => {
    setSelectedIds(new Set())
  }, [itemsKey])

  const updateParams = useCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams?.toString() ?? '')
      for (const [k, v] of Object.entries(updates)) {
        if (v === null || v === '') params.delete(k)
        else params.set(k, v)
      }
      const qs = params.toString()
      router.push(qs ? `${pathname}?${qs}` : pathname)
    },
    [router, pathname, searchParams]
  )

  // Debounced URL sync for the search input (300 ms).
  useEffect(() => {
    if (searchInput === currentQuery) return
    const t = setTimeout(() => {
      updateParams({ q: searchInput || null, page: null })
    }, 300)
    return () => clearTimeout(t)
  }, [searchInput, currentQuery, updateParams])

  const handleRequestDelete = useCallback((item: HistoryItem) => {
    setDeleteTarget(item)
  }, [])

  // Confirmed delete — runs after the user clicks "Löschen" in the dialog.
  // The row is hidden from the list immediately (optimistic UI), the dialog
  // is closed, and only then do we round-trip the server action. If the
  // delete fails, we surface a toast and the row reappears.
  const handleConfirmDelete = useCallback(
    (item: HistoryItem) => {
      setOptimisticallyDeleted((prev) => {
        const next = new Set(prev)
        next.add(item.id)
        return next
      })
      setDeleteTarget(null)
      void (async () => {
        const result = await deleteGenerationAction(item.id)
        if (result.success) {
          toastApi.generationDeleted()
          router.refresh()
        } else {
          // Roll back so the user sees their row again.
          setOptimisticallyDeleted((prev) => {
            const next = new Set(prev)
            next.delete(item.id)
            return next
          })
          toastApi.deleteError()
        }
      })()
    },
    [router, toastApi]
  )

  // ----- selection helpers -----
  const handleToggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const allSelected =
    visibleItems.length > 0 && selectedIds.size === visibleItems.length
  const someSelected = selectedIds.size > 0 && !allSelected

  const handleToggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(visibleItems.map((i) => i.id)))
    }
  }

  const handleClearSelection = () => setSelectedIds(new Set())

  // ----- bulk action handlers -----
  const handleBulkFavorite = (nextValue: boolean) => {
    if (selectedIds.size === 0) return
    const ids = Array.from(selectedIds)
    startBulkTransition(async () => {
      const res = await bulkToggleFavoriteAction(ids, nextValue)
      if (res.success) {
        if (nextValue) {
          toastApi.success(`✓ ${res.data.updated} als Favorit markiert`)
        } else {
          toastApi.success(`✓ ${res.data.updated} aus Favoriten entfernt`)
        }
        setSelectedIds(new Set())
        router.refresh()
      } else {
        toastApi.error('Aktion fehlgeschlagen', 'Bitte erneut versuchen.')
      }
    })
  }

  const handleBulkDelete = () => {
    if (selectedIds.size === 0) return
    const ids = Array.from(selectedIds)
    // Optimistically hide the selected rows + clear selection + close dialog
    // *before* the server round-trip so the UI feels instant.
    setOptimisticallyDeleted((prev) => {
      const next = new Set(prev)
      for (const id of ids) next.add(id)
      return next
    })
    setSelectedIds(new Set())
    setBulkDeleteOpen(false)
    startBulkTransition(async () => {
      const res = await bulkDeleteGenerationsAction(ids)
      if (res.success) {
        toastApi.bulkDeleted(res.data.deleted)
        router.refresh()
      } else {
        // Roll back the optimistic delete on failure.
        setOptimisticallyDeleted((prev) => {
          const next = new Set(prev)
          for (const id of ids) next.delete(id)
          return next
        })
        toastApi.deleteError()
      }
    })
  }

  const { showingFrom, showingTo } = useMemo(
    () => ({
      showingFrom: totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1,
      showingTo: Math.min(currentPage * pageSize, totalCount),
    }),
    [totalCount, currentPage, pageSize]
  )

  const hasActiveFilter =
    currentType !== 'all' ||
    currentRange !== 'all' ||
    currentQuery.length > 0

  // ----- determine which empty state to show (if any) -----
  // We base the "empty" check on the visible (post-optimistic-delete) list
  // so the empty state appears immediately when the last row is removed.
  const isEmpty = visibleItems.length === 0
  const isColdStart = isEmpty && unfilteredTotal === 0
  const isFilteredEmpty = isEmpty && !isColdStart

  return (
    <div className="space-y-4">
      {/* Search + sort */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Im Verlauf suchen…"
              className="pl-9 pr-9"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                aria-label="Suche zurücksetzen"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <Select
            value={currentSort}
            onValueChange={(v) => updateParams({ sort: v, page: null })}
          >
            <SelectTrigger className="sm:w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Neueste zuerst</SelectItem>
              <SelectItem value="oldest">Älteste zuerst</SelectItem>
              <SelectItem value="type">Nach Typ</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Type filter row */}
        <div>
          <span className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
            Typ
          </span>
          <div className="flex flex-wrap gap-2">
            {FILTER_TABS.map((tab) => {
              const active = tab.value === currentType
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() =>
                    updateParams({
                      type: tab.value === 'all' ? null : tab.value,
                      page: null,
                    })
                  }
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                    active
                      ? 'border-blue-500 bg-blue-500 text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                  )}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Date range row */}
        <div>
          <span className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
            Zeitraum
          </span>
          <div className="flex flex-wrap gap-2">
            {RANGE_TABS.map((tab) => {
              const active = tab.value === currentRange
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() =>
                    updateParams({
                      range: tab.value === 'all' ? null : tab.value,
                      page: null,
                    })
                  }
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                    active
                      ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                  )}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Result count + Select-all */}
      {!isColdStart && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-sm">
          <div className="flex items-center gap-3">
            {visibleItems.length > 0 && (
              <SelectAllCheckbox
                allSelected={allSelected}
                someSelected={someSelected}
                onToggle={handleToggleSelectAll}
              />
            )}
            <p className="text-sm text-slate-600 tabular-nums">
              <span className="font-semibold text-slate-900">
                {Math.max(0, totalCount - optimisticallyDeleted.size)}
              </span>{' '}
              {totalCount - optimisticallyDeleted.size === 1
                ? 'Generierung'
                : 'Generierungen'}{' '}
              gefunden
            </p>
          </div>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('')
                router.push(pathname)
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              <X className="h-3 w-3" />
              Filter zurücksetzen
            </button>
          )}
        </div>
      )}

      {/* Bulk action bar */}
      {selectedIds.size > 0 && (
        <BulkActionBar
          count={selectedIds.size}
          pending={bulkPending}
          onFavoriteOn={() => handleBulkFavorite(true)}
          onFavoriteOff={() => handleBulkFavorite(false)}
          onDelete={() => setBulkDeleteOpen(true)}
          onClear={handleClearSelection}
        />
      )}

      {/* List */}
      {isColdStart ? (
        <ColdStartEmpty />
      ) : isFilteredEmpty ? (
        <FilteredEmpty
          searchTerm={currentQuery}
          onClear={() => {
            setSearchInput('')
            router.push(pathname)
          }}
        />
      ) : (
        <ul className="space-y-2">
          {visibleItems.map((item) => (
            <HistoryRow
              key={item.id}
              item={item}
              isSelected={selectedIds.has(item.id)}
              onToggleSelect={handleToggleSelect}
              onRequestDelete={handleRequestDelete}
            />
          ))}
        </ul>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <p className="text-xs text-slate-500 tabular-nums">
            {showingFrom}–{showingTo} von {totalCount}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() =>
                updateParams({ page: String(Math.max(1, currentPage - 1)) })
              }
              className="gap-1"
            >
              <ChevronLeft className="h-4 w-4" />
              Zurück
            </Button>
            <span className="text-sm font-medium text-slate-700 tabular-nums">
              Seite {currentPage} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages}
              onClick={() => updateParams({ page: String(currentPage + 1) })}
              className="gap-1"
            >
              Weiter
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Single-delete confirm */}
      <DeleteDialog
        item={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      {/* Bulk-delete confirm */}
      <BulkDeleteDialog
        open={bulkDeleteOpen}
        count={selectedIds.size}
        pending={bulkPending}
        onClose={() => setBulkDeleteOpen(false)}
        onConfirm={handleBulkDelete}
      />
    </div>
  )
}

// ===========================================================================
// Select-all checkbox (tri-state)
// ===========================================================================

interface SelectAllCheckboxProps {
  allSelected: boolean
  someSelected: boolean
  onToggle: () => void
}

function SelectAllCheckbox({
  allSelected,
  someSelected,
  onToggle,
}: SelectAllCheckboxProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      role="checkbox"
      aria-checked={allSelected ? 'true' : someSelected ? 'mixed' : 'false'}
      className={cn(
        'flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 transition-colors',
        allSelected || someSelected
          ? 'border-blue-600 bg-blue-600 text-white'
          : 'border-slate-300 bg-white hover:border-slate-400'
      )}
      title="Alle auswählen"
    >
      {allSelected ? (
        <Check className="h-3.5 w-3.5" />
      ) : someSelected ? (
        <span className="block h-0.5 w-2.5 bg-white" />
      ) : null}
    </button>
  )
}

// ===========================================================================
// Bulk action bar
// ===========================================================================

interface BulkActionBarProps {
  count: number
  pending: boolean
  onFavoriteOn: () => void
  onFavoriteOff: () => void
  onDelete: () => void
  onClear: () => void
}

function BulkActionBar({
  count,
  pending,
  onFavoriteOn,
  onFavoriteOff,
  onDelete,
  onClear,
}: BulkActionBarProps) {
  return (
    <div className="sticky top-[calc(3.5rem+0.5rem)] z-10 flex flex-wrap items-center gap-3 rounded-xl border-2 border-blue-300 bg-blue-50 px-4 py-2.5 shadow-md md:top-2">
      <div className="flex items-center gap-2">
        <span className="inline-flex h-7 min-w-[1.75rem] items-center justify-center rounded-full bg-blue-600 px-2 text-xs font-bold text-white tabular-nums">
          {count}
        </span>
        <span className="text-sm font-medium text-blue-900">
          ausgewählt
        </span>
      </div>

      <div className="h-5 w-px bg-blue-200" />

      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={onFavoriteOn}
        disabled={pending}
        className="gap-1.5 border-rose-200 bg-white text-rose-700 hover:bg-rose-50"
      >
        <Heart className="h-3.5 w-3.5" />
        Als Favorit markieren
      </Button>

      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={onFavoriteOff}
        disabled={pending}
        className="gap-1.5"
      >
        <Heart className="h-3.5 w-3.5" />
        Favorit entfernen
      </Button>

      <Button
        type="button"
        size="sm"
        variant="destructive"
        onClick={onDelete}
        disabled={pending}
        className="gap-1.5"
      >
        {pending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Trash2 className="h-3.5 w-3.5" />
        )}
        Löschen
      </Button>

      <button
        type="button"
        onClick={onClear}
        disabled={pending}
        aria-label="Auswahl aufheben"
        className="ml-auto inline-flex h-7 w-7 items-center justify-center rounded-md text-blue-700 hover:bg-blue-100"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  )
}

// ===========================================================================
// Row
// ===========================================================================

interface HistoryRowProps {
  item: HistoryItem
  isSelected: boolean
  onToggleSelect: (id: string) => void
  onRequestDelete: (item: HistoryItem) => void
}

const HistoryRow = memo(function HistoryRow({
  item,
  isSelected,
  onToggleSelect,
  onRequestDelete,
}: HistoryRowProps) {
  const toastApi = useAppToast()

  // Local optimistic state — survives until parent re-renders with fresh
  // server data, at which point the effects below resync.
  const [copied, setCopied] = useState(false)
  const [optimisticFav, setOptimisticFav] = useState(item.is_favorite)
  const [optimisticOutput, setOptimisticOutput] = useState(item.output)
  const [favPending, startFavTransition] = useTransition()

  const [expanded, setExpanded] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editValue, setEditValue] = useState(item.output)
  const [savePending, startSaveTransition] = useTransition()

  // Resync local state if the server returns updated rows.
  useEffect(() => {
    setOptimisticFav(item.is_favorite)
  }, [item.is_favorite])
  useEffect(() => {
    setOptimisticOutput(item.output)
    setEditValue(item.output)
  }, [item.output])

  const Icon = TYPE_ICON[item.type] ?? MessageCircle
  const theme = TYPE_THEME[item.type] ?? TYPE_THEME.email

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(optimisticOutput)
      setCopied(true)
      toastApi.copied()
      setTimeout(() => setCopied(false), 1500)
    } catch (err) {
      console.error('[history] copy failed', err)
      toastApi.copyError()
    }
  }

  const handleToggleFavorite = () => {
    const next = !optimisticFav
    setOptimisticFav(next)
    startFavTransition(async () => {
      const result = await toggleFavoriteAction(item.id, next)
      if (result.success) {
        if (next) toastApi.favoriteSaved()
        else toastApi.favoriteRemoved()
      } else {
        setOptimisticFav(!next) // rollback
        toastApi.error('Favorit konnte nicht gespeichert werden')
      }
    })
  }

  const handleStartEdit = () => {
    setEditValue(optimisticOutput)
    setEditing(true)
    setExpanded(true)
  }

  const handleCancelEdit = () => {
    setEditValue(optimisticOutput)
    setEditing(false)
  }

  const handleSaveEdit = () => {
    const trimmed = editValue.trim()
    if (!trimmed) {
      toastApi.error('Text darf nicht leer sein')
      return
    }
    startSaveTransition(async () => {
      const result = await updateGenerationAction(item.id, trimmed)
      if (result.success) {
        setOptimisticOutput(trimmed)
        setEditing(false)
        toastApi.changesSaved()
      } else {
        toastApi.saveError(
          result.error === 'OUTPUT_TOO_LONG'
            ? 'Der Text ist zu lang (max. 10.000 Zeichen).'
            : 'Bitte erneut versuchen.'
        )
      }
    })
  }

  const editingDirty = editing && editValue.trim() !== optimisticOutput.trim()

  return (
    <li
      className={cn(
        'rounded-xl border bg-white p-4 shadow-sm transition-all',
        isSelected
          ? 'border-blue-400 ring-2 ring-blue-100'
          : 'border-slate-200 hover:shadow-md'
      )}
    >
      <div className="flex items-start gap-3 sm:gap-4">
        {/* Row checkbox */}
        <RowCheckbox
          checked={isSelected}
          onChange={() => onToggleSelect(item.id)}
        />

        {/* Type icon */}
        <div
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
            theme.iconBg,
            theme.iconFg
          )}
        >
          <Icon className="h-4 w-4" />
        </div>

        <div className="min-w-0 flex-1">
          {/* Header */}
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
                theme.pillBg,
                theme.pillFg
              )}
            >
              {TYPE_LABEL[item.type] ?? item.type}
            </span>
            {item.tone && (
              <span className="text-[10px] uppercase tracking-wide text-slate-400">
                {item.tone}
              </span>
            )}
            <span className="ml-auto shrink-0 text-xs text-slate-400 tabular-nums">
              {formatRelativeTime(item.created_at)}
            </span>
          </div>

          {/* Body — three modes: truncated, expanded full text, edit textarea */}
          {editing ? (
            <div className="mt-3 space-y-2">
              <Textarea
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                rows={10}
                className="resize-y leading-relaxed"
                disabled={savePending}
                autoFocus
              />
              <div className="flex flex-wrap items-center justify-end gap-2">
                <span
                  className={cn(
                    'mr-auto text-xs tabular-nums',
                    editValue.length > 10000
                      ? 'text-red-600'
                      : 'text-slate-400'
                  )}
                >
                  {editValue.length} Zeichen
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCancelEdit}
                  disabled={savePending}
                >
                  Abbrechen
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleSaveEdit}
                  disabled={
                    savePending ||
                    !editingDirty ||
                    editValue.trim().length === 0
                  }
                  className="gap-1.5"
                >
                  {savePending ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Wird gespeichert…
                    </>
                  ) : (
                    <>
                      <Save className="h-3.5 w-3.5" />
                      Speichern
                    </>
                  )}
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              className="mt-2 block w-full text-left"
              aria-expanded={expanded}
              aria-label={expanded ? 'Einklappen' : 'Vollständigen Text anzeigen'}
            >
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">
                {expanded
                  ? optimisticOutput
                  : truncate(optimisticOutput, ROW_TRUNCATE)}
              </p>
            </button>
          )}

          {/* Action row */}
          {!editing && (
            <div className="mt-3 flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setExpanded((e) => !e)}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 px-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
              >
                {expanded ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" />
                    Schließen
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" />
                    Erweitern
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleCopy}
                aria-label="Kopieren"
                className={cn(
                  'inline-flex h-8 items-center gap-1 rounded-md border px-2 text-xs font-medium transition-colors',
                  copied
                    ? 'border-green-300 bg-green-50 text-green-700'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                )}
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Kopiert
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Kopieren
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleStartEdit}
                aria-label="Bearbeiten"
                className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 px-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
              >
                <Pencil className="h-3.5 w-3.5" />
                Bearbeiten
              </button>

              <button
                type="button"
                onClick={handleToggleFavorite}
                disabled={favPending}
                aria-label={
                  optimisticFav ? 'Favorit entfernen' : 'Als Favorit speichern'
                }
                aria-pressed={optimisticFav}
                className={cn(
                  'inline-flex h-8 w-8 items-center justify-center rounded-md border transition-colors',
                  optimisticFav
                    ? 'border-rose-300 bg-rose-50 text-rose-600 hover:bg-rose-100'
                    : 'border-slate-200 text-slate-400 hover:bg-slate-50 hover:text-rose-500',
                  favPending && 'opacity-60'
                )}
              >
                <Heart
                  className={cn(
                    'h-4 w-4 transition-all',
                    optimisticFav && 'fill-rose-500 text-rose-500'
                  )}
                />
              </button>

              <button
                type="button"
                onClick={() => onRequestDelete(item)}
                aria-label="Löschen"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-400 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </li>
  )
})

// ===========================================================================
// Row checkbox
// ===========================================================================

function RowCheckbox({
  checked,
  onChange,
}: {
  checked: boolean
  onChange: () => void
}) {
  return (
    <button
      type="button"
      onClick={onChange}
      role="checkbox"
      aria-checked={checked}
      className={cn(
        'mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 transition-colors',
        checked
          ? 'border-blue-600 bg-blue-600 text-white'
          : 'border-slate-300 bg-white hover:border-slate-400'
      )}
    >
      {checked && <Check className="h-3.5 w-3.5" />}
    </button>
  )
}

// ===========================================================================
// Delete confirmation dialogs
// ===========================================================================

interface DeleteDialogProps {
  item: HistoryItem | null
  onClose: () => void
  onConfirm: (item: HistoryItem) => void
}

function DeleteDialog({ item, onClose, onConfirm }: DeleteDialogProps) {
  const handleConfirm = () => {
    if (!item) return
    // Confirm fires synchronously — the parent immediately hides the row
    // (optimistic UI) and runs the server action in the background. No
    // pending state is needed inside the dialog because we're not waiting
    // for anything: the dialog just closes.
    onConfirm(item)
  }

  return (
    <Dialog
      open={!!item}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Generierung löschen?</DialogTitle>
          <DialogDescription>
            Diese Generierung wird unwiderruflich entfernt. Möchten Sie wirklich
            fortfahren?
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Abbrechen
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            className="bg-red-600 hover:bg-red-700"
          >
            Löschen
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

interface BulkDeleteDialogProps {
  open: boolean
  count: number
  pending: boolean
  onClose: () => void
  onConfirm: () => void
}

function BulkDeleteDialog({
  open,
  count,
  pending,
  onClose,
  onConfirm,
}: BulkDeleteDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o && !pending) onClose()
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{count} Generierungen löschen?</DialogTitle>
          <DialogDescription>
            Diese Aktion kann nicht rückgängig gemacht werden. Alle
            ausgewählten Generierungen werden dauerhaft entfernt.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={pending}
          >
            Abbrechen
          </Button>
          <Button
            type="button"
            onClick={onConfirm}
            disabled={pending}
            className="bg-red-600 hover:bg-red-700"
          >
            {pending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Wird gelöscht…
              </>
            ) : (
              `${count} löschen`
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ===========================================================================
// Empty states
// ===========================================================================

/** "User has filters active but no rows match." */
interface FilteredEmptyProps {
  searchTerm: string
  onClear: () => void
}

function FilteredEmpty({ searchTerm, onClear }: FilteredEmptyProps) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-slate-100">
        <Search className="h-7 w-7 text-slate-400" />
      </div>
      <h3 className="text-base font-semibold text-slate-900">
        {searchTerm
          ? `Keine Ergebnisse für „${truncate(searchTerm, 40)}“`
          : 'Keine passenden Generierungen'}
      </h3>
      <p className="mx-auto mt-2 max-w-sm text-sm text-slate-500">
        Versuchen Sie einen anderen Suchbegriff oder setzen Sie die Filter
        zurück.
      </p>
      <Button
        type="button"
        variant="outline"
        onClick={onClear}
        className="mt-4 gap-1.5"
      >
        <X className="h-3.5 w-3.5" />
        Filter zurücksetzen
      </Button>
    </div>
  )
}

/** "User has never generated anything yet." */
function ColdStartEmpty() {
  return (
    <div className="rounded-2xl border-2 border-dashed border-blue-200 bg-gradient-to-br from-blue-50 via-white to-indigo-50 px-6 py-14 text-center">
      <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-lg shadow-blue-200">
        <Sparkles className="h-10 w-10 text-white" />
      </div>
      <h3 className="text-lg font-bold text-slate-900">
        Noch keine Generierungen
      </h3>
      <p className="mx-auto mt-2 max-w-sm text-sm text-slate-600">
        Legen Sie jetzt los! Wählen Sie eines der Tools und erstellen Sie
        Ihren ersten Text in Sekunden.
      </p>

      <div className="mx-auto mt-6 grid max-w-md grid-cols-2 gap-3">
        <ColdStartCta
          href="/reviews"
          icon={Star}
          label="Review beantworten"
          iconClass="bg-amber-100 text-amber-700"
        />
        <ColdStartCta
          href="/angebote"
          icon={FileText}
          label="Angebot erstellen"
          iconClass="bg-blue-100 text-blue-700"
        />
        <ColdStartCta
          href="/social"
          icon={Share2}
          label="Social Post"
          iconClass="bg-pink-100 text-pink-700"
        />
        <ColdStartCta
          href="/voice"
          icon={Mic}
          label="Sprach-Notiz"
          iconClass="bg-purple-100 text-purple-700"
        />
      </div>
    </div>
  )
}

interface ColdStartCtaProps {
  href: string
  icon: typeof Star
  label: string
  iconClass: string
}

function ColdStartCta({ href, icon: Icon, label, iconClass }: ColdStartCtaProps) {
  return (
    <Link
      href={href}
      className="group inline-flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:text-slate-900 hover:shadow-md"
    >
      <span
        className={cn(
          'flex h-8 w-8 items-center justify-center rounded-lg transition-transform group-hover:scale-110',
          iconClass
        )}
      >
        <Icon className="h-4 w-4" />
      </span>
      <span className="text-left">{label}</span>
    </Link>
  )
}
