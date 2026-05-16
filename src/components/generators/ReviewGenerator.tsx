'use client'

import { useEffect, useState } from 'react'
import { Wand2, Loader2, Star, Sparkles, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useAppToast } from '@/hooks/useAppToast'
import { useScrollToResult } from '@/hooks/useScrollToResult'
import { ToneSelector } from '@/components/shared/ToneSelector'
import { GenerationResult } from '@/components/shared/GenerationResult'
import { UpgradeModal } from '@/components/shared/UpgradeModal'
import {
  ProfileBadge,
  ProfileEditLink,
} from '@/components/shared/ProfileBadge'
import {
  consumePrefill,
  PREFILL_SOURCE_LABEL,
  type PrefillSource,
} from '@/lib/generator-prefill'
import { cn } from '@/lib/utils'
import type {
  GenerateResponse,
  Industry,
  ReviewData,
  ReviewLanguage,
  Tone,
} from '@/types'

const INDUSTRY_OPTIONS: Array<{ value: Industry; label: string }> = [
  { value: 'restaurant', label: 'Restaurant' },
  { value: 'cafe', label: 'Café' },
  { value: 'handwerk', label: 'Handwerk' },
  { value: 'salon', label: 'Salon' },
  { value: 'einzelhandel', label: 'Einzelhandel' },
  { value: 'dienstleistung', label: 'Dienstleistung' },
  { value: 'other', label: 'Andere' },
]

// Response language options. Flag + native label keeps the selector
// readable at a glance regardless of the user's UI language. The order
// matches the spec; German stays first since it's the default.
const LANGUAGE_OPTIONS: Array<{
  value: ReviewLanguage
  flag: string
  label: string
}> = [
  { value: 'de', flag: '🇩🇪', label: 'Deutsch' },
  { value: 'en', flag: '🇬🇧', label: 'English' },
  { value: 'tr', flag: '🇹🇷', label: 'Türkçe' },
  { value: 'es', flag: '🇦🇷', label: 'Español' },
  { value: 'fr', flag: '🇫🇷', label: 'Français' },
]

type StarValue = 1 | 2 | 3 | 4 | 5

export interface ReviewGeneratorProps {
  /** Defaults pulled from the user's Settings → Geschäftsprofil. */
  profile: {
    business_name: string | null
    industry: Industry | null
    owner_name: string | null
    default_tone: Tone | null
  }
}

export function ReviewGenerator({ profile }: ReviewGeneratorProps) {
  const toastApi = useAppToast()

  const [businessName, setBusinessName] = useState(profile.business_name ?? '')
  const [industry, setIndustry] = useState<Industry>(
    profile.industry ?? 'restaurant'
  )
  const [ownerName, setOwnerName] = useState(profile.owner_name ?? '')
  const [stars, setStars] = useState<StarValue>(5)
  const [hoverStars, setHoverStars] = useState<number | null>(null)
  const [reviewText, setReviewText] = useState('')
  const [tone, setTone] = useState<Tone>(profile.default_tone ?? 'friendly')
  const [language, setLanguage] = useState<ReviewLanguage>('de')

  const [isLoading, setIsLoading] = useState(false)
  const [output, setOutput] = useState('')
  const [showUpgrade, setShowUpgrade] = useState(false)

  // Scrolls the result section into view after a successful generation —
  // crucial on mobile where the result lives below the form.
  const resultRef = useScrollToResult<HTMLDivElement>(output)

  // Cross-generator pre-fill banner — set when the Voice generator (or any
  // future source) hands off polished text to this page.
  const [prefillSource, setPrefillSource] = useState<PrefillSource | null>(null)

  // Consume any pending pre-fill exactly once after mount. `consumePrefill`
  // clears the storage entry, so this won't re-fire on hot reload or back/
  // forward navigation.
  useEffect(() => {
    const payload = consumePrefill('review')
    if (!payload) return
    setReviewText(payload.text)
    setPrefillSource(payload.source)
    toastApi.success(
      '✓ Text aus Sprach-Notiz übernommen',
      'Sie können den Bewertungstext bei Bedarf weiter anpassen.'
    )
    // We intentionally don't depend on `toastApi` here — the hook returns a
    // memoised object, but spelling it out as a dep would just churn on every
    // render. Empty array is the correct semantics: consume-on-mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // "Still from profile" flags — the badge stays visible while the field
  // matches its profile-provided seed value, and disappears the moment the
  // user edits it. `profile.X != null` guards against showing the badge for
  // values that were just the form's hard-coded default.
  const businessNameFromProfile =
    !!profile.business_name && businessName === profile.business_name
  const industryFromProfile =
    !!profile.industry && industry === profile.industry
  const ownerNameFromProfile =
    !!profile.owner_name && ownerName === profile.owner_name
  const toneFromProfile =
    !!profile.default_tone && tone === profile.default_tone

  const performGeneration = async () => {
    if (isLoading) return
    if (!businessName.trim() || !ownerName.trim() || !reviewText.trim()) {
      toastApi.error(
        'Bitte alle Felder ausfüllen',
        'Geschäftsname, Inhabername und der Bewertungstext sind erforderlich.'
      )
      return
    }

    setIsLoading(true)
    setOutput('')

    try {
      const data: ReviewData = {
        business_name: businessName.trim(),
        industry,
        stars,
        review_text: reviewText.trim(),
        tone,
        owner_name: ownerName.trim(),
        language,
      }

      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'review', data, tone }),
      })
      const json = (await res.json()) as GenerateResponse

      if (!res.ok || !json.success) {
        if (json.error === 'LIMIT_REACHED') {
          toastApi.limitReached()
          setShowUpgrade(true)
          return
        }
        toastApi.generationError(json.error)
        return
      }

      setOutput(json.output ?? '')
      toastApi.generationSuccess()
      // Surface the soft-warning when the user has only one generation left
      // on the free plan, so they're nudged toward upgrading before they
      // actually hit the wall mid-task.
      if (json.generations_remaining === 1) {
        toastApi.limitWarning(1)
      }
    } catch (err) {
      console.error('[ReviewGenerator] generation failed', err)
      toastApi.generationError('Netzwerkfehler – bitte erneut versuchen.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    performGeneration()
  }

  const handleSaveFavorite = () => {
    toastApi.info(
      'Favorit-Funktion in Vorbereitung',
      'Diese Funktion wird in Kürze verfügbar sein.'
    )
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
        >
          <ProfileEditLink className="ml-auto flex w-fit" />

          {/* Business name */}
          <div className="space-y-2">
            <FieldLabel
              htmlFor="business_name"
              fromProfile={businessNameFromProfile}
            >
              Geschäftsname
            </FieldLabel>
            <Input
              id="business_name"
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="z.B. Bäckerei Müller"
              autoComplete="organization"
            />
          </div>

          {/* Industry */}
          <div className="space-y-2">
            <FieldLabel htmlFor="industry" fromProfile={industryFromProfile}>
              Branche
            </FieldLabel>
            <Select
              value={industry}
              onValueChange={(v) => setIndustry(v as Industry)}
            >
              <SelectTrigger id="industry">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {INDUSTRY_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Owner name */}
          <div className="space-y-2">
            <FieldLabel
              htmlFor="owner_name"
              fromProfile={ownerNameFromProfile}
            >
              Inhabername
            </FieldLabel>
            <Input
              id="owner_name"
              required
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="z.B. Anna Müller"
              autoComplete="name"
            />
          </div>

          {/* Star rating */}
          <div className="space-y-2">
            <Label>Sternebewertung des Kunden</Label>
            <div
              className="flex items-center gap-1"
              role="radiogroup"
              aria-label="Sternebewertung"
            >
              {[1, 2, 3, 4, 5].map((n) => {
                const filled =
                  hoverStars !== null ? n <= hoverStars : n <= stars
                return (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={stars === n}
                    aria-label={`${n} Sterne`}
                    onClick={() => setStars(n as StarValue)}
                    onMouseEnter={() => setHoverStars(n)}
                    onMouseLeave={() => setHoverStars(null)}
                    className="rounded-md p-1 transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-blue-200"
                  >
                    <Star
                      className={cn(
                        'h-7 w-7 transition-colors',
                        filled
                          ? 'fill-amber-400 text-amber-400'
                          : 'fill-transparent text-slate-300'
                      )}
                    />
                  </button>
                )
              })}
              <span className="ml-2 text-sm font-medium text-slate-600 tabular-nums">
                {stars} / 5
              </span>
            </div>
          </div>

          {/* Review text */}
          <div className="space-y-2">
            <Label htmlFor="review_text">Kundenbewertung</Label>
            {prefillSource && (
              <PrefillBanner
                source={prefillSource}
                onDismiss={() => setPrefillSource(null)}
              />
            )}
            <Textarea
              id="review_text"
              required
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder="Fügen Sie die Bewertung hier ein..."
              rows={5}
              className="resize-none"
            />
          </div>

          {/* Tone */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Label>Ton der Antwort</Label>
              {toneFromProfile && <ProfileBadge />}
            </div>
            <ToneSelector
              value={tone}
              onChange={setTone}
              disabled={isLoading}
            />
          </div>

          {/* Response language */}
          <div className="space-y-2">
            <Label>Antwortsprache</Label>
            <div
              className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5"
              role="radiogroup"
              aria-label="Antwortsprache"
            >
              {LANGUAGE_OPTIONS.map((opt) => {
                const selected = opt.value === language
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setLanguage(opt.value)}
                    disabled={isLoading}
                    className={cn(
                      'flex items-center justify-center gap-1.5 rounded-lg border-2 px-3 py-2.5 text-sm font-medium transition-all focus:outline-none focus:ring-2 focus:ring-blue-200',
                      selected
                        ? 'border-blue-500 bg-blue-50 text-blue-700 shadow-sm'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50',
                      isLoading && 'cursor-not-allowed opacity-60'
                    )}
                  >
                    <span className="text-base leading-none" aria-hidden>
                      {opt.flag}
                    </span>
                    <span>{opt.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Submit */}
          <Button
            type="submit"
            size="lg"
            disabled={isLoading}
            className="w-full gap-2 bg-blue-600 hover:bg-blue-700"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Wird generiert...
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4" />
                Antwort generieren
              </>
            )}
          </Button>
        </form>

        {/* Result */}
        <div ref={resultRef} className="scroll-mt-20 lg:sticky lg:top-8 lg:self-start">
          <GenerationResult
            output={output}
            type="review"
            isLoading={isLoading}
            onRegenerate={performGeneration}
            onSaveFavorite={handleSaveFavorite}
          />
        </div>
      </div>

      <UpgradeModal
        isOpen={showUpgrade}
        onClose={() => setShowUpgrade(false)}
      />
    </>
  )
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

interface FieldLabelProps {
  htmlFor: string
  fromProfile: boolean
  children: React.ReactNode
}

/**
 * Standard `<Label>` with an inline `Aus Profil` badge that fades in/out based
 * on whether the field still holds the value imported from the user's
 * Geschäftsprofil. Centralised so every generator renders it identically.
 */
function FieldLabel({ htmlFor, fromProfile, children }: FieldLabelProps) {
  return (
    <div className="flex items-center gap-2">
      <Label htmlFor={htmlFor}>{children}</Label>
      {fromProfile && <ProfileBadge />}
    </div>
  )
}

interface PrefillBannerProps {
  source: PrefillSource
  onDismiss: () => void
}

/**
 * Soft confirmation that the textarea was pre-loaded via a cross-generator
 * handoff. Dismissible because the banner becomes noise once the user
 * starts editing the text.
 */
function PrefillBanner({ source, onDismiss }: PrefillBannerProps) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-purple-200 bg-purple-50 px-3 py-2 text-xs text-purple-900">
      <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-purple-500" />
      <p className="flex-1">
        Übernommen aus{' '}
        <span className="font-semibold">{PREFILL_SOURCE_LABEL[source]}</span>.
        Sie können den Text frei bearbeiten.
      </p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Hinweis ausblenden"
        className="rounded-md p-0.5 text-purple-600 hover:bg-purple-100 hover:text-purple-900"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  )
}
