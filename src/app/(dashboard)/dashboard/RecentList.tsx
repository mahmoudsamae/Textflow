'use client'

import { useState } from 'react'
import { Copy, Check } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { useAppToast } from '@/hooks/useAppToast'
import { cn } from '@/lib/utils'
import {
  TYPE_ICON,
  TYPE_LABEL,
  TYPE_THEME,
  formatRelativeTime,
} from '@/lib/generation-types'
import type { GenerationType } from '@/types'

export interface RecentRow {
  id: string
  type: GenerationType
  output: string
  created_at: string
}

interface RecentListProps {
  rows: RecentRow[]
}

export function RecentList({ rows }: RecentListProps) {
  const [activeRow, setActiveRow] = useState<RecentRow | null>(null)

  return (
    <>
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {rows.map((row) => (
          <RecentItem
            key={row.id}
            row={row}
            onOpen={() => setActiveRow(row)}
          />
        ))}
      </ul>

      <DetailsDialog
        row={activeRow}
        onClose={() => setActiveRow(null)}
      />
    </>
  )
}

// ---------------------------------------------------------------------------
// Single row
// ---------------------------------------------------------------------------

interface RecentItemProps {
  row: RecentRow
  onOpen: () => void
}

function RecentItem({ row, onOpen }: RecentItemProps) {
  const toastApi = useAppToast()
  const [copied, setCopied] = useState(false)
  const Icon = TYPE_ICON[row.type] ?? TYPE_ICON.email
  const theme = TYPE_THEME[row.type] ?? TYPE_THEME.email

  const handleCopy = async (e: React.MouseEvent) => {
    // The whole row is clickable to open the modal. Stop the click bubbling
    // so copying doesn't simultaneously open the dialog.
    e.stopPropagation()
    try {
      await navigator.clipboard.writeText(row.output)
      setCopied(true)
      toastApi.copied()
      setTimeout(() => setCopied(false), 1500)
    } catch (err) {
      console.error('[RecentList] clipboard write failed', err)
      toastApi.copyError()
    }
  }

  return (
    <li>
      <div
        onClick={onOpen}
        className="group flex w-full cursor-pointer items-start gap-3 px-5 py-4 text-left transition-colors hover:bg-slate-50 focus:bg-slate-50 focus:outline-none"
      >
        {/* Coloured icon container */}
        <div
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg',
            theme.iconBg,
            theme.iconFg
          )}
        >
          <Icon className="h-5 w-5" />
        </div>

        {/* Body */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-3">
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
                theme.pillBg,
                theme.pillFg
              )}
            >
              {TYPE_LABEL[row.type] ?? row.type}
            </span>
            <span className="shrink-0 text-xs text-slate-400">
              {formatRelativeTime(row.created_at)}
            </span>
          </div>
          <p className="mt-1.5 line-clamp-2 text-sm text-slate-700">
            {truncate(row.output, 120)}
          </p>
        </div>

        {/* Inline copy button */}
        <button
          type="button"
          onClick={handleCopy}
          aria-label="In Zwischenablage kopieren"
          className={cn(
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 transition-all',
            'hover:bg-slate-100 hover:text-slate-700',
            'focus:bg-slate-100 focus:text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-200',
            // Only fade in on hover for desktop — always visible on mobile so
            // touch users can find it.
            'md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100'
          )}
        >
          {copied ? (
            <Check className="h-4 w-4 text-emerald-600" />
          ) : (
            <Copy className="h-4 w-4" />
          )}
        </button>
      </div>
    </li>
  )
}

// ---------------------------------------------------------------------------
// Details modal
// ---------------------------------------------------------------------------

interface DetailsDialogProps {
  row: RecentRow | null
  onClose: () => void
}

function DetailsDialog({ row, onClose }: DetailsDialogProps) {
  const toastApi = useAppToast()
  const [copied, setCopied] = useState(false)

  // We always render the dialog, but its content updates only when `row`
  // changes. Returning null for the inner content keeps Radix happy.
  const isOpen = row !== null
  const Icon = row ? TYPE_ICON[row.type] ?? TYPE_ICON.email : null
  const theme = row ? TYPE_THEME[row.type] ?? TYPE_THEME.email : null

  const handleCopy = async () => {
    if (!row) return
    try {
      await navigator.clipboard.writeText(row.output)
      setCopied(true)
      toastApi.copied()
      setTimeout(() => setCopied(false), 1500)
    } catch (err) {
      console.error('[RecentList] modal clipboard write failed', err)
      toastApi.copyError()
    }
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          setCopied(false)
          onClose()
        }
      }}
    >
      <DialogContent className="max-w-2xl">
        {row && Icon && theme ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-3">
                <div
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-lg',
                    theme.iconBg,
                    theme.iconFg
                  )}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="flex flex-col items-start gap-0.5">
                  <span className="text-base font-semibold text-slate-900">
                    {TYPE_LABEL[row.type] ?? row.type}
                  </span>
                  <span className="text-xs font-normal text-slate-500">
                    {formatRelativeTime(row.created_at)}
                  </span>
                </div>
              </DialogTitle>
            </DialogHeader>

            <div className="mt-2 max-h-[60vh] overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-800">
                {row.output}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
              >
                Schließen
              </Button>
              <Button
                type="button"
                onClick={handleCopy}
                className="gap-2"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4" />
                    Kopiert
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Kopieren
                  </>
                )}
              </Button>
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

// ---------------------------------------------------------------------------
// Local helpers
// ---------------------------------------------------------------------------

function truncate(text: string, max: number): string {
  if (text.length <= max) return text
  return text.slice(0, max).trimEnd() + '…'
}
