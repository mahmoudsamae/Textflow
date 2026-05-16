'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Share2,
  Loader2,
  Camera,
  ThumbsUp,
  Globe2,
  Upload,
  X,
  Copy,
  ExternalLink,
  Heart,
  MessageCircle,
  Send,
  Bookmark,
  MoreHorizontal,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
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
  Platform,
  SocialData,
  Tone,
} from '@/types'

export interface SocialGeneratorProps {
  /** Defaults from Settings → Geschäftsprofil. Used to pre-fill the form. */
  profile: {
    business_name: string | null
    industry: Industry | null
    city: string | null
    default_tone: Tone | null
  }
}

// ---------------------------------------------------------------------------
// Image upload constants
// ---------------------------------------------------------------------------

const MAX_IMAGE_BYTES = 5 * 1024 * 1024 // 5 MB
const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
const ACCEPTED_INPUT = ACCEPTED_IMAGE_TYPES.join(',')

interface UploadedImage {
  /** Original filename, used in copy + UI display. */
  name: string
  /** Byte size, used in UI display. */
  size: number
  /** Data URL (base64) — ready to use as <img src> without server upload. */
  dataUrl: string
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

const INDUSTRY_OPTIONS: Array<{ value: Industry; label: string }> = [
  { value: 'restaurant', label: 'Restaurant' },
  { value: 'cafe', label: 'Café' },
  { value: 'handwerk', label: 'Handwerk' },
  { value: 'salon', label: 'Salon' },
  { value: 'einzelhandel', label: 'Einzelhandel' },
  { value: 'dienstleistung', label: 'Dienstleistung' },
  { value: 'other', label: 'Andere' },
]

interface PlatformOption {
  value: Platform
  label: string
  icon: LucideIcon
  wordLimit: number
  iconClass: string
  selectedClass: string
}

const PLATFORM_OPTIONS: PlatformOption[] = [
  {
    value: 'instagram',
    label: 'Instagram',
    icon: Camera,
    wordLimit: 150,
    iconClass: 'text-pink-600',
    selectedClass: 'border-pink-500 bg-pink-50 text-pink-700',
  },
  {
    value: 'facebook',
    label: 'Facebook',
    icon: ThumbsUp,
    wordLimit: 250,
    iconClass: 'text-blue-600',
    selectedClass: 'border-blue-500 bg-blue-50 text-blue-700',
  },
  {
    value: 'both',
    label: 'Beides',
    icon: Globe2,
    wordLimit: 150,
    iconClass: 'text-violet-600',
    selectedClass: 'border-violet-500 bg-violet-50 text-violet-700',
  },
]

function countWords(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return trimmed.split(/\s+/).length
}

export function SocialGenerator({ profile }: SocialGeneratorProps) {
  const toastApi = useAppToast()

  const [businessName, setBusinessName] = useState(profile.business_name ?? '')
  const [industry, setIndustry] = useState<Industry>(
    profile.industry ?? 'restaurant'
  )
  const [city, setCity] = useState(profile.city ?? '')
  const [topic, setTopic] = useState('')
  const [platform, setPlatform] = useState<Platform>('instagram')
  const [specialOffer, setSpecialOffer] = useState('')
  const [tone, setTone] = useState<Tone>(profile.default_tone ?? 'friendly')

  // Show "Aus Profil" badge only while a field still mirrors the profile
  // value. The badge auto-hides as soon as the user edits the field.
  const businessNameFromProfile =
    !!profile.business_name && businessName === profile.business_name
  const industryFromProfile =
    !!profile.industry && industry === profile.industry
  const cityFromProfile = !!profile.city && city === profile.city
  const toneFromProfile =
    !!profile.default_tone && tone === profile.default_tone

  const [isLoading, setIsLoading] = useState(false)
  const [output, setOutput] = useState('')
  const [showUpgrade, setShowUpgrade] = useState(false)

  // Scroll the result/preview block into view after generation. On mobile the
  // form and preview are stacked, so without this the freshly created post
  // would otherwise be hidden well below the fold.
  const resultRef = useScrollToResult<HTMLDivElement>(output)

  // Cross-generator pre-fill banner — set when the Voice generator hands off
  // polished text to this page.
  const [prefillSource, setPrefillSource] = useState<PrefillSource | null>(null)

  // Consume any pending pre-fill exactly once after mount. `consumePrefill`
  // clears the storage entry, so this won't re-fire on hot reload or back/
  // forward navigation.
  useEffect(() => {
    const payload = consumePrefill('social')
    if (!payload) return
    setTopic(payload.text)
    setPrefillSource(payload.source)
    toastApi.success(
      '✓ Text aus Sprach-Notiz übernommen',
      'Sie können das Post-Thema bei Bedarf weiter anpassen.'
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Image upload state — held in memory as base64 only; never uploaded.
  const [image, setImage] = useState<UploadedImage | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const handleFile = useCallback(
    async (file: File) => {
      if (!ACCEPTED_IMAGE_TYPES.includes(file.type as (typeof ACCEPTED_IMAGE_TYPES)[number])) {
        toastApi.error(
          'Format nicht unterstützt',
          'Bitte JPG, PNG oder WebP hochladen.'
        )
        return
      }
      if (file.size > MAX_IMAGE_BYTES) {
        toastApi.error(
          'Bild zu groß',
          `Maximalgröße: 5 MB. Ihre Datei: ${formatBytes(file.size)}.`
        )
        return
      }
      try {
        const dataUrl = await readFileAsDataUrl(file)
        setImage({ name: file.name, size: file.size, dataUrl })
      } catch (err) {
        console.error('[SocialGenerator] failed to read file', err)
        toastApi.error(
          'Bild konnte nicht geladen werden',
          'Bitte erneut versuchen.'
        )
      }
    },
    [toastApi]
  )

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) handleFile(file)
  }

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
    // Reset so selecting the same file again still fires onChange.
    e.target.value = ''
  }

  const removeImage = () => setImage(null)

  const wordLimit = useMemo(
    () =>
      PLATFORM_OPTIONS.find((p) => p.value === platform)?.wordLimit ?? 150,
    [platform]
  )

  const topicWords = useMemo(() => countWords(topic), [topic])
  const outputWords = useMemo(() => countWords(output), [output])

  const performGeneration = async () => {
    if (isLoading) return

    if (!businessName.trim() || !topic.trim()) {
      toastApi.error(
        'Bitte alle Pflichtfelder ausfüllen',
        'Geschäftsname und Post-Thema sind erforderlich.'
      )
      return
    }

    setIsLoading(true)
    setOutput('')

    try {
      const data: SocialData = {
        business_name: businessName.trim(),
        industry,
        city: city.trim() || undefined,
        topic: topic.trim(),
        platform,
        special_offer: specialOffer.trim() || undefined,
        tone,
      }

      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'social', data, tone }),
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
      if (json.generations_remaining === 1) {
        toastApi.limitWarning(1)
      }
    } catch (err) {
      console.error('[SocialGenerator] generation failed', err)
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

  /**
   * Copy generated text plus a note about the uploaded image (if any) to the
   * clipboard. The image itself can't be copied via the clipboard API in a
   * cross-browser way, so we include a "[Bild: filename]" note so the user
   * knows to upload it manually on Instagram/Facebook.
   */
  const handleCopyAll = async () => {
    if (!output) return
    const parts: string[] = []
    if (image) {
      parts.push(`[Bild zum Hochladen: ${image.name}]`)
      parts.push('')
    }
    parts.push(output)
    const payload = parts.join('\n')
    try {
      await navigator.clipboard.writeText(payload)
      toastApi.success(
        '✓ In Zwischenablage kopiert!',
        image
          ? 'Vergessen Sie nicht, das Bild manuell hochzuladen.'
          : undefined
      )
    } catch (err) {
      console.error('[SocialGenerator] clipboard write failed', err)
      toastApi.copyError()
    }
  }

  const handleOpenInstagram = () => {
    window.open('https://www.instagram.com', '_blank', 'noopener,noreferrer')
  }

  const handleOpenFacebook = () => {
    window.open('https://www.facebook.com', '_blank', 'noopener,noreferrer')
  }

  // Preview tab default — driven by the chosen platform.
  const previewDefault: 'instagram' | 'facebook' =
    platform === 'facebook' ? 'facebook' : 'instagram'

  const previewBusinessName = businessName.trim() || 'Ihr Geschäft'

  return (
    <>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
        >
          <ProfileEditLink className="ml-auto flex w-fit" />

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Label htmlFor="business_name">Geschäftsname</Label>
              {businessNameFromProfile && <ProfileBadge />}
            </div>
            <Input
              id="business_name"
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="z.B. Bäckerei Müller"
              autoComplete="organization"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Label htmlFor="industry">Branche</Label>
              {industryFromProfile && <ProfileBadge />}
            </div>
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

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Label htmlFor="city">
                Stadt{' '}
                <span className="text-xs font-normal text-slate-400">
                  (optional)
                </span>
              </Label>
              {cityFromProfile && <ProfileBadge />}
            </div>
            <Input
              id="city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="z.B. München"
              autoComplete="address-level2"
            />
            <p className="text-xs text-slate-500">
              Wenn angegeben, baut die KI lokalen Bezug ein.
            </p>
          </div>

          {/* Platform toggle */}
          <div className="space-y-2">
            <Label>Plattform</Label>
            <div
              role="radiogroup"
              aria-label="Plattform"
              className="grid grid-cols-3 gap-2"
            >
              {PLATFORM_OPTIONS.map((opt) => {
                const selected = opt.value === platform
                const Icon = opt.icon
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={isLoading}
                    onClick={() => setPlatform(opt.value)}
                    className={cn(
                      'flex flex-col items-center gap-1.5 rounded-lg border-2 bg-white px-3 py-3 transition-all focus:outline-none focus:ring-2 focus:ring-blue-200',
                      selected
                        ? opt.selectedClass + ' shadow-sm'
                        : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50',
                      isLoading && 'cursor-not-allowed opacity-50'
                    )}
                  >
                    <Icon
                      className={cn('h-5 w-5', selected ? '' : opt.iconClass)}
                    />
                    <span className="text-xs font-semibold">{opt.label}</span>
                    <span className="text-[10px] text-slate-500">
                      max {opt.wordLimit} W.
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Image upload — base64 only, never sent to the server. */}
          <div className="space-y-2">
            <Label>
              Bild{' '}
              <span className="text-xs font-normal text-slate-400">
                (optional, max 5 MB)
              </span>
            </Label>
            {image ? (
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                {/* Preview thumbnail */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image.dataUrl}
                  alt={image.name}
                  className="h-16 w-16 shrink-0 rounded-md object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {image.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatBytes(image.size)}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={removeImage}
                  aria-label="Bild entfernen"
                  className="h-8 w-8 shrink-0 p-0 text-slate-500 hover:bg-red-50 hover:text-red-600"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div
                onDragEnter={(e) => {
                  e.preventDefault()
                  setIsDragging(true)
                }}
                onDragOver={(e) => {
                  e.preventDefault()
                  if (!isDragging) setIsDragging(true)
                }}
                onDragLeave={(e) => {
                  e.preventDefault()
                  setIsDragging(false)
                }}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    fileInputRef.current?.click()
                  }
                }}
                aria-label="Bild hochladen"
                className={cn(
                  'flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed bg-white px-4 py-6 text-center transition-colors focus:outline-none focus:ring-2 focus:ring-blue-200',
                  isDragging
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-slate-300 hover:border-slate-400 hover:bg-slate-50'
                )}
              >
                <Upload className="h-6 w-6 text-slate-400" />
                <div>
                  <p className="text-sm font-medium text-slate-700">
                    Bild hierher ziehen oder{' '}
                    <span className="text-blue-600">durchsuchen</span>
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    JPG, PNG oder WebP – max 5 MB
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_INPUT}
                  className="hidden"
                  onChange={handleFileInputChange}
                />
              </div>
            )}
          </div>

          {/* Topic */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="topic">Worum geht es im Post?</Label>
              <span
                className={cn(
                  'text-xs tabular-nums',
                  topicWords > wordLimit ? 'text-red-600' : 'text-slate-500'
                )}
              >
                {topicWords} Wörter
              </span>
            </div>
            {prefillSource && (
              <PrefillBanner
                source={prefillSource}
                onDismiss={() => setPrefillSource(null)}
              />
            )}
            <Textarea
              id="topic"
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="z.B. Neue Frühlingskarte mit saisonalen Spezialitäten startet diese Woche..."
              rows={4}
              className="resize-none"
            />
            <p className="text-xs text-slate-500">
              Empfohlene Länge für die Generierung: max {wordLimit} Wörter.
            </p>
          </div>

          {/* Special offer */}
          <div className="space-y-2">
            <Label htmlFor="special_offer">
              Besondere Aktion{' '}
              <span className="text-xs font-normal text-slate-400">
                (optional)
              </span>
            </Label>
            <Input
              id="special_offer"
              value={specialOffer}
              onChange={(e) => setSpecialOffer(e.target.value)}
              placeholder='z.B. "20% Rabatt diese Woche"'
            />
          </div>

          {/* Tone */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Label>Ton des Posts</Label>
              {toneFromProfile && <ProfileBadge />}
            </div>
            <ToneSelector
              value={tone}
              onChange={setTone}
              disabled={isLoading}
            />
          </div>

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
                <Share2 className="h-4 w-4" />
                Post erstellen
              </>
            )}
          </Button>
        </form>

        {/* Result + preview column */}
        <div
          ref={resultRef}
          className="scroll-mt-20 space-y-4 lg:sticky lg:top-8 lg:self-start"
        >
          <GenerationResult
            output={output}
            type="social"
            isLoading={isLoading}
            onRegenerate={performGeneration}
            onSaveFavorite={handleSaveFavorite}
          />
          {output && (
            <p
              className={cn(
                'text-right text-xs tabular-nums',
                outputWords > wordLimit ? 'text-amber-600' : 'text-slate-500'
              )}
            >
              {outputWords} Wörter (Limit: {wordLimit})
            </p>
          )}

          {/* Copy + open buttons (only after generation) */}
          {output && (
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                onClick={handleCopyAll}
                className="flex-1 gap-2"
              >
                <Copy className="h-4 w-4" />
                Alles kopieren
              </Button>
              <Button
                type="button"
                onClick={handleOpenInstagram}
                className="flex-1 gap-2 bg-gradient-to-r from-pink-500 to-purple-600 text-white hover:opacity-90"
              >
                <ExternalLink className="h-4 w-4" />
                Für Instagram öffnen
              </Button>
              <Button
                type="button"
                onClick={handleOpenFacebook}
                className="flex-1 gap-2 bg-[#1877F2] text-white hover:bg-[#0d65d9]"
              >
                <ExternalLink className="h-4 w-4" />
                Für Facebook öffnen
              </Button>
            </div>
          )}

          {/* Preview — only after generation */}
          {output && (
            <PostPreview
              defaultTab={previewDefault}
              businessName={previewBusinessName}
              text={output}
              imageDataUrl={image?.dataUrl ?? null}
            />
          )}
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
// Post preview — looks like a real Instagram / Facebook card so the user can
// see how the generated text will appear with their image before publishing.
// ---------------------------------------------------------------------------

interface PostPreviewProps {
  defaultTab: 'instagram' | 'facebook'
  businessName: string
  text: string
  imageDataUrl: string | null
}

function PostPreview({
  defaultTab,
  businessName,
  text,
  imageDataUrl,
}: PostPreviewProps) {
  // Split the generated text into body + hashtags so we can color hashtags
  // blue (matches the typical look on Instagram / Facebook posts).
  const { body, hashtags } = useMemo(() => splitHashtags(text), [text])
  const initials = useMemo(() => initialsFor(businessName), [businessName])

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900">Vorschau</h3>
        <span className="text-xs text-slate-500">
          So sieht Ihr Post live aus
        </span>
      </div>

      <Tabs defaultValue={defaultTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="instagram" className="gap-1.5">
            <Camera className="h-3.5 w-3.5" />
            Instagram
          </TabsTrigger>
          <TabsTrigger value="facebook" className="gap-1.5">
            <ThumbsUp className="h-3.5 w-3.5" />
            Facebook
          </TabsTrigger>
        </TabsList>

        <TabsContent value="instagram" className="mt-4">
          <InstagramPreview
            businessName={businessName}
            initials={initials}
            body={body}
            hashtags={hashtags}
            imageDataUrl={imageDataUrl}
          />
        </TabsContent>

        <TabsContent value="facebook" className="mt-4">
          <FacebookPreview
            businessName={businessName}
            initials={initials}
            body={body}
            hashtags={hashtags}
            imageDataUrl={imageDataUrl}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}

interface PreviewBodyProps {
  businessName: string
  initials: string
  body: string
  hashtags: string[]
  imageDataUrl: string | null
}

function InstagramPreview({
  businessName,
  initials,
  body,
  hashtags,
  imageDataUrl,
}: PreviewBodyProps) {
  return (
    <div className="mx-auto w-full max-w-sm overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      {/* Header */}
      <div className="flex items-center gap-2.5 px-3 py-2.5">
        <Avatar initials={initials} variant="instagram" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-900">
            {businessName.toLowerCase().replace(/\s+/g, '')}
          </p>
          <p className="text-[11px] text-slate-500">Gesponsert</p>
        </div>
        <MoreHorizontal className="h-4 w-4 text-slate-500" />
      </div>

      {/* Square image (1:1) */}
      <div className="relative aspect-square w-full bg-slate-100">
        {imageDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageDataUrl}
            alt=""
            className="h-full w-full object-cover"
          />
        ) : (
          <GradientPlaceholder variant="instagram" />
        )}
      </div>

      {/* Action bar */}
      <div className="flex items-center justify-between px-3 pt-2.5">
        <div className="flex items-center gap-3">
          <Heart className="h-5 w-5 text-slate-900" />
          <MessageCircle className="h-5 w-5 text-slate-900" />
          <Send className="h-5 w-5 text-slate-900" />
        </div>
        <Bookmark className="h-5 w-5 text-slate-900" />
      </div>

      {/* Caption */}
      <div className="space-y-1 px-3 pb-3 pt-1.5">
        <p className="text-xs text-slate-700">
          <span className="font-semibold text-slate-900">
            {businessName.toLowerCase().replace(/\s+/g, '')}
          </span>{' '}
          <span className="whitespace-pre-wrap">{body}</span>
        </p>
        {hashtags.length > 0 && (
          <p className="text-xs leading-relaxed">
            {hashtags.map((tag, i) => (
              <span key={i} className="text-blue-700">
                {tag}{' '}
              </span>
            ))}
          </p>
        )}
      </div>
    </div>
  )
}

function FacebookPreview({
  businessName,
  initials,
  body,
  hashtags,
  imageDataUrl,
}: PreviewBodyProps) {
  return (
    <div className="mx-auto w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      {/* Header */}
      <div className="flex items-center gap-2.5 px-3 py-2.5">
        <Avatar initials={initials} variant="facebook" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-900">
            {businessName}
          </p>
          <p className="text-[11px] text-slate-500">
            Gerade eben · <span aria-hidden>🌐</span>
          </p>
        </div>
        <MoreHorizontal className="h-4 w-4 text-slate-500" />
      </div>

      {/* Horizontal layout: image left, text right (on >sm) */}
      <div className="flex flex-col sm:flex-row">
        <div className="relative aspect-video w-full bg-slate-100 sm:aspect-square sm:w-40 sm:shrink-0">
          {imageDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageDataUrl}
              alt=""
              className="h-full w-full object-cover"
            />
          ) : (
            <GradientPlaceholder variant="facebook" />
          )}
        </div>
        <div className="flex flex-1 flex-col gap-2 p-3">
          <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-800">
            {body}
          </p>
          {hashtags.length > 0 && (
            <p className="text-xs leading-relaxed">
              {hashtags.map((tag, i) => (
                <span key={i} className="text-blue-600">
                  {tag}{' '}
                </span>
              ))}
            </p>
          )}
        </div>
      </div>

      {/* Action bar */}
      <div className="grid grid-cols-3 border-t border-slate-100 px-1 py-1.5 text-xs text-slate-600">
        <div className="flex items-center justify-center gap-1.5 py-1.5">
          <ThumbsUp className="h-4 w-4" />
          <span className="font-medium">Gefällt mir</span>
        </div>
        <div className="flex items-center justify-center gap-1.5 py-1.5">
          <MessageCircle className="h-4 w-4" />
          <span className="font-medium">Kommentieren</span>
        </div>
        <div className="flex items-center justify-center gap-1.5 py-1.5">
          <Send className="h-4 w-4" />
          <span className="font-medium">Teilen</span>
        </div>
      </div>
    </div>
  )
}

function Avatar({
  initials,
  variant,
}: {
  initials: string
  variant: 'instagram' | 'facebook'
}) {
  return (
    <div
      className={cn(
        'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white',
        variant === 'instagram'
          ? 'bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-600 ring-2 ring-white'
          : 'bg-[#1877F2]'
      )}
    >
      {initials}
    </div>
  )
}

function GradientPlaceholder({
  variant,
}: {
  variant: 'instagram' | 'facebook'
}) {
  return (
    <div
      className={cn(
        'flex h-full w-full items-center justify-center',
        variant === 'instagram'
          ? 'bg-gradient-to-br from-amber-300 via-pink-400 to-purple-500'
          : 'bg-gradient-to-br from-blue-300 to-blue-600'
      )}
    >
      <Camera className="h-10 w-10 text-white/80" />
    </div>
  )
}

/**
 * Pull trailing hashtags out of the AI-generated text so we can render them
 * separately (blue). Handles both inline hashtags within sentences and the
 * more common "block at the end of the post" pattern.
 *
 * Strategy: collect *trailing* hashtag tokens — i.e. the longest suffix that
 * consists only of #word tokens and whitespace. Anything else stays in body.
 */
function splitHashtags(text: string): { body: string; hashtags: string[] } {
  const trimmed = text.trim()
  if (!trimmed) return { body: '', hashtags: [] }

  const tokens = trimmed.split(/\s+/)
  let firstHashtagIndex = tokens.length
  for (let i = tokens.length - 1; i >= 0; i--) {
    if (/^#[\w\u00C0-\u024F]+/.test(tokens[i])) {
      firstHashtagIndex = i
    } else {
      break
    }
  }

  if (firstHashtagIndex >= tokens.length) {
    return { body: trimmed, hashtags: [] }
  }

  const body = tokens.slice(0, firstHashtagIndex).join(' ').trim()
  const hashtags = tokens.slice(firstHashtagIndex)
  return { body, hashtags }
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

interface PrefillBannerProps {
  source: PrefillSource
  onDismiss: () => void
}

/**
 * Soft confirmation that the topic textarea was pre-loaded via a cross-
 * generator handoff. Dismissible because the banner becomes noise once the
 * user starts editing the text.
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
