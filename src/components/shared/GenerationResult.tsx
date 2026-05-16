'use client'

import { useState } from 'react'
import {
  Copy,
  Check,
  RefreshCw,
  Star,
  ThumbsUp,
  ThumbsDown,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useAppToast } from '@/hooks/useAppToast'
import { IndeterminateBar, LoadingDots } from '@/components/shared/Loading'
import type { GenerationType } from '@/types'

const TYPE_LABEL: Record<GenerationType, string> = {
  review: 'Review-Antwort',
  angebot: 'Angebot',
  social: 'Social Media Post',
  voice: 'Sprach-Notiz',
  complaint: 'Beschwerde-Antwort',
  email: 'E-Mail',
  whatsapp: 'WhatsApp-Nachricht',
}

export interface GenerationResultProps {
  output: string
  type: GenerationType
  isLoading: boolean
  onRegenerate: () => void
  onSaveFavorite: () => void
  /** Optional — fires when the user clicks a thumbs-up/down button. */
  onRate?: (rating: 1 | -1) => void
  /** Whether the result is already marked as a favorite. */
  isFavorite?: boolean
  /** Externally-controlled rating; falls back to local state if omitted. */
  rating?: 1 | -1 | null
}

export function GenerationResult({
  output,
  type,
  isLoading,
  onRegenerate,
  onSaveFavorite,
  onRate,
  isFavorite = false,
  rating: ratingProp,
}: GenerationResultProps) {
  const toast = useAppToast()
  const [copied, setCopied] = useState(false)
  const [localRating, setLocalRating] = useState<1 | -1 | null>(null)

  const rating = ratingProp ?? localRating
  const charCount = output?.length ?? 0
  const hasOutput = !isLoading && charCount > 0

  const handleCopy = async () => {
    if (!output) return
    try {
      await navigator.clipboard.writeText(output)
      setCopied(true)
      toast.copied()
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error('[GenerationResult] copy failed', err)
    }
  }

  const handleRate = (value: 1 | -1) => {
    setLocalRating(value)
    onRate?.(value)
  }

  return (
    <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      {/* Indeterminate progress bar — only visible while AI is generating. */}
      {isLoading && (
        <IndeterminateBar className="absolute inset-x-0 top-0" tone="blue" />
      )}

      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-6 sm:py-4">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-slate-900">
            {TYPE_LABEL[type]}
          </h3>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 tabular-nums">
            {isLoading ? (
              <>
                <span>Wird generiert</span>
                <LoadingDots className="text-blue-500" />
              </>
            ) : (
              `${charCount} Zeichen`
            )}
          </p>
        </div>
      </div>

      {/* Body */}
      <div className="p-4 sm:p-6">
        {isLoading ? (
          <SkeletonText />
        ) : (
          <div
            // `key` re-mounts the node when output changes — guarantees the
            // fade-in animation plays on every fresh generation, not just
            // the first one.
            key={output.slice(0, 32)}
            tabIndex={0}
            className="min-h-[180px] cursor-text select-text whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800 animate-fade-in focus:outline-none focus:ring-2 focus:ring-blue-200"
          >
            {output || (
              <span className="italic text-slate-400">
                Noch kein Ergebnis.
              </span>
            )}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/60 px-4 py-3 sm:px-6 sm:py-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={copied ? 'default' : 'outline'}
            size="sm"
            onClick={handleCopy}
            disabled={!hasOutput}
            className={cn(
              'gap-2 transition-colors',
              copied && 'bg-green-600 text-white hover:bg-green-700'
            )}
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" />
                Kopiert!
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Kopieren
              </>
            )}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRegenerate}
            disabled={isLoading}
            className="gap-2"
          >
            <RefreshCw
              className={cn('h-4 w-4', isLoading && 'animate-spin')}
            />
            Neu generieren
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onSaveFavorite}
            disabled={!hasOutput}
            className={cn(
              'gap-2',
              isFavorite &&
                'border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100 hover:text-amber-800'
            )}
          >
            <Star
              className={cn(
                'h-4 w-4',
                isFavorite && 'fill-amber-400 text-amber-500'
              )}
            />
            {isFavorite ? 'Gespeichert' : 'Favorit'}
          </Button>
        </div>

        <div className="flex items-center gap-1">
          <span className="mr-2 text-xs text-slate-500">Bewerten:</span>
          <RatingButton
            label="Hilfreich"
            active={rating === 1}
            disabled={!hasOutput}
            activeClass="border-green-500 bg-green-50 text-green-600"
            onClick={() => handleRate(1)}
          >
            <ThumbsUp className="h-4 w-4" />
          </RatingButton>
          <RatingButton
            label="Nicht hilfreich"
            active={rating === -1}
            disabled={!hasOutput}
            activeClass="border-red-500 bg-red-50 text-red-600"
            onClick={() => handleRate(-1)}
          >
            <ThumbsDown className="h-4 w-4" />
          </RatingButton>
        </div>
      </div>
    </div>
  )
}

function SkeletonText() {
  return (
    <div className="min-h-[180px] space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <div className="h-3 w-full animate-pulse rounded bg-slate-200" />
      <div className="h-3 w-[92%] animate-pulse rounded bg-slate-200" />
      <div className="h-3 w-[85%] animate-pulse rounded bg-slate-200" />
      <div className="h-3 w-[78%] animate-pulse rounded bg-slate-200" />
      <div className="h-3 w-[60%] animate-pulse rounded bg-slate-200" />
    </div>
  )
}

interface RatingButtonProps {
  label: string
  active: boolean
  disabled: boolean
  activeClass: string
  onClick: () => void
  children: React.ReactNode
}

function RatingButton({
  label,
  active,
  disabled,
  activeClass,
  onClick,
  children,
}: RatingButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      className={cn(
        'inline-flex h-9 w-9 items-center justify-center rounded-md border transition-colors',
        active
          ? activeClass
          : 'border-slate-200 text-slate-400 hover:bg-slate-100 hover:text-slate-600',
        disabled && 'cursor-not-allowed opacity-50 hover:bg-transparent'
      )}
    >
      {children}
    </button>
  )
}
