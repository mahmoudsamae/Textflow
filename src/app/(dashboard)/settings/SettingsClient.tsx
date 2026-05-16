'use client'

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertOctagon,
  ArrowRight,
  Briefcase,
  Building2,
  Calendar,
  Check,
  CreditCard,
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Save,
  Sparkles,
  Star,
  Trash2,
  Upload,
  User as UserIcon,
  UserCircle,
  X,
  Zap,
} from 'lucide-react'
import { useClerk } from '@clerk/nextjs'
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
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
import { ToneSelector } from '@/components/shared/ToneSelector'
import { PLANS } from '@/lib/stripe'
import { cn } from '@/lib/utils'
import type { Industry, Plan, Tone } from '@/types'
import {
  deleteAccountAction,
  deleteAllDataAction,
  updateBusinessProfileAction,
  createPortalSessionAction,
  type BusinessProfileInput,
} from './actions'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const INDUSTRY_OPTIONS: Array<{ value: Industry; label: string }> = [
  { value: 'restaurant', label: 'Restaurant' },
  { value: 'cafe', label: 'Café' },
  { value: 'handwerk', label: 'Handwerk' },
  { value: 'salon', label: 'Salon' },
  { value: 'einzelhandel', label: 'Einzelhandel' },
  { value: 'dienstleistung', label: 'Dienstleistung' },
  { value: 'other', label: 'Andere' },
]

const PLAN_LABEL: Record<Plan, string> = {
  free: 'Free',
  basic: 'Basic',
  pro: 'Pro',
}

const MAX_DESCRIPTION_LENGTH = 300
const MAX_LOGO_BYTES = 5 * 1024 * 1024
const ACCEPTED_LOGO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
const ACCEPTED_LOGO_INPUT = ACCEPTED_LOGO_TYPES.join(',')

const DATE_FORMATTER = new Intl.DateTimeFormat('de-DE', {
  day: '2-digit',
  month: 'long',
  year: 'numeric',
})

const REQUIRED_DELETE_PHRASE = 'LÖSCHEN'

// ---------------------------------------------------------------------------
// Top-level component
// ---------------------------------------------------------------------------

interface SettingsClientProps {
  email: string | null
  clerkName: string | null
  memberSince: string | null
  businessProfile: {
    business_name: string
    industry: Industry | null
    city: string
    owner_name: string
    phone: string
    website: string
    description: string
    google_business_url: string
    logo_url: string | null
    default_tone: Tone | null
  }
  plan: Plan
  subscriptionStatus: string | null
  hasStripeCustomer: boolean
  generationsUsed: number
  generationsLimit: number
}

export function SettingsClient({
  email,
  clerkName,
  memberSince,
  businessProfile,
  plan,
  subscriptionStatus,
  hasStripeCustomer,
  generationsUsed,
  generationsLimit,
}: SettingsClientProps) {
  return (
    <Tabs defaultValue="profile" className="w-full">
      {/* Mobile: horizontal scrollable row. Desktop: 4-column grid. */}
      <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <TabsList className="inline-flex h-auto w-max min-w-full gap-1 p-1 sm:grid sm:w-full sm:grid-cols-4">
          <TabsTrigger
            value="profile"
            className="h-11 min-h-[44px] shrink-0 gap-2 px-4 sm:h-9 sm:px-3"
          >
            <Briefcase className="h-4 w-4" />
            <span className="hidden sm:inline">Geschäftsprofil</span>
            <span className="sm:hidden">Profil</span>
          </TabsTrigger>
          <TabsTrigger
            value="plan"
            className="h-11 min-h-[44px] shrink-0 gap-2 px-4 sm:h-9 sm:px-3"
          >
            <CreditCard className="h-4 w-4" />
            Plan
          </TabsTrigger>
          <TabsTrigger
            value="account"
            className="h-11 min-h-[44px] shrink-0 gap-2 px-4 sm:h-9 sm:px-3"
          >
            <UserCircle className="h-4 w-4" />
            Account
          </TabsTrigger>
          <TabsTrigger
            value="danger"
            className="h-11 min-h-[44px] shrink-0 gap-2 px-4 text-red-600 data-[state=active]:text-red-700 sm:h-9 sm:px-3"
          >
            <AlertOctagon className="h-4 w-4" />
            <span className="hidden sm:inline">Gefahrenzone</span>
            <span className="sm:hidden">Gefahr</span>
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="profile" className="mt-6">
        <BusinessProfileSection initial={businessProfile} />
      </TabsContent>

      <TabsContent value="plan" className="mt-6">
        <PlanSection
          plan={plan}
          subscriptionStatus={subscriptionStatus}
          hasStripeCustomer={hasStripeCustomer}
          generationsUsed={generationsUsed}
          generationsLimit={generationsLimit}
        />
      </TabsContent>

      <TabsContent value="account" className="mt-6">
        <AccountSection
          email={email}
          clerkName={clerkName}
          memberSince={memberSince}
        />
      </TabsContent>

      <TabsContent value="danger" className="mt-6">
        <DangerZoneSection />
      </TabsContent>
    </Tabs>
  )
}

// ===========================================================================
// TAB 1: Business profile
// ===========================================================================

interface BusinessProfileSectionProps {
  initial: SettingsClientProps['businessProfile']
}

function BusinessProfileSection({ initial }: BusinessProfileSectionProps) {
  const toastApi = useAppToast()
  const [pending, startTransition] = useTransition()

  const [businessName, setBusinessName] = useState(initial.business_name)
  const [industry, setIndustry] = useState<Industry>(
    initial.industry ?? 'restaurant'
  )
  const [ownerName, setOwnerName] = useState(initial.owner_name)
  const [city, setCity] = useState(initial.city)
  const [phone, setPhone] = useState(initial.phone)
  const [website, setWebsite] = useState(initial.website)
  const [description, setDescription] = useState(initial.description)
  const [googleBusinessUrl, setGoogleBusinessUrl] = useState(
    initial.google_business_url
  )
  const [logoUrl, setLogoUrl] = useState<string | null>(initial.logo_url)
  const [defaultTone, setDefaultTone] = useState<Tone>(
    initial.default_tone ?? 'friendly'
  )

  // We only send `default_tone` to the server if the user explicitly chose
  // one (or one was loaded). This avoids overwriting null with a "fake"
  // default just because the UI needs *something* to render.
  const [defaultToneDirty, setDefaultToneDirty] = useState(
    initial.default_tone !== null
  )

  const descriptionTooLong = description.length > MAX_DESCRIPTION_LENGTH

  // ----- Auto-save status indicator -----
  // `idle` → nothing pending, never saved this session
  // `dirty` → user has unsaved edits (debounce timer running)
  // `saving` → server action in flight
  // `saved` → last save succeeded; "Automatisch gespeichert ✓"
  // `error` → last save failed (toast already shown)
  type AutoSaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error'
  const [autoSaveStatus, setAutoSaveStatus] = useState<AutoSaveStatus>('idle')
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null)

  // `firstRender` lets us skip the auto-save effect on mount, which would
  // otherwise see "value changed from initial" and immediately schedule a
  // pointless write of unchanged data.
  const firstRenderRef = useRef(true)

  const buildInput = useCallback((): BusinessProfileInput => {
    const input: BusinessProfileInput = {
      business_name: businessName,
      industry,
      city,
      owner_name: ownerName,
      phone,
      website,
      description,
      google_business_url: googleBusinessUrl,
      // logo_url uses sparse semantics: null clears, undefined leaves alone.
      // We always send the current value since users expect explicit removal
      // ("X" button) to persist immediately on save.
      logo_url: logoUrl,
    }
    if (defaultToneDirty) {
      input.default_tone = defaultTone
    }
    return input
  }, [
    businessName,
    industry,
    city,
    ownerName,
    phone,
    website,
    description,
    googleBusinessUrl,
    logoUrl,
    defaultTone,
    defaultToneDirty,
  ])

  // Performs an actual save. When called by the debounce effect we silence
  // the success toast (status indicator is enough); when called via the
  // submit button (`announce: true`) we keep the toast for explicit
  // feedback.
  const runSave = useCallback(
    async (announce: boolean) => {
      if (descriptionTooLong) {
        if (announce) {
          toastApi.error(
            'Beschreibung zu lang',
            `Bitte auf maximal ${MAX_DESCRIPTION_LENGTH} Zeichen kürzen.`
          )
        }
        return
      }
      setAutoSaveStatus('saving')
      const res = await updateBusinessProfileAction(buildInput())
      if (res.success) {
        setAutoSaveStatus('saved')
        setLastSavedAt(new Date())
        if (announce) toastApi.profileSaved()
      } else {
        setAutoSaveStatus('error')
        toastApi.saveError(errorMessageForProfile(res.error))
      }
    },
    [buildInput, descriptionTooLong, toastApi]
  )

  // Debounced auto-save: any change to a tracked field starts a 2s timer.
  // The timer is cancelled on subsequent changes so we only call the server
  // once after the user stops typing.
  useEffect(() => {
    if (firstRenderRef.current) {
      firstRenderRef.current = false
      return
    }
    setAutoSaveStatus('dirty')
    const t = setTimeout(() => {
      void runSave(false)
    }, 2000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    businessName,
    industry,
    ownerName,
    city,
    phone,
    website,
    description,
    googleBusinessUrl,
    logoUrl,
    defaultTone,
    defaultToneDirty,
  ])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (descriptionTooLong) {
      toastApi.error(
        'Beschreibung zu lang',
        `Bitte auf maximal ${MAX_DESCRIPTION_LENGTH} Zeichen kürzen.`
      )
      return
    }
    startTransition(async () => {
      await runSave(true)
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Logo + identity card */}
      <SectionCard
        icon={Building2}
        iconClass="bg-blue-100 text-blue-700"
        title="Identität"
        description="Logo, Name und Branche – die Basis für jeden generierten Text."
      >
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-[auto,1fr]">
          <LogoUploader
            value={logoUrl}
            onChange={setLogoUrl}
            initials={initialsFor(businessName || ownerName || '?')}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field id="business_name" label="Geschäftsname" icon={Building2}>
              <Input
                id="business_name"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="z.B. Bäckerei Müller"
                autoComplete="organization"
              />
            </Field>
            <Field id="industry" label="Branche" icon={Briefcase}>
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
            </Field>
            <Field id="owner_name" label="Inhabername" icon={UserIcon}>
              <Input
                id="owner_name"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="z.B. Anna Müller"
                autoComplete="name"
              />
            </Field>
            <Field id="city" label="Stadt" icon={MapPin}>
              <Input
                id="city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="z.B. München"
                autoComplete="address-level2"
              />
            </Field>
          </div>
        </div>
      </SectionCard>

      {/* Contact */}
      <SectionCard
        icon={Phone}
        iconClass="bg-emerald-100 text-emerald-700"
        title="Kontakt"
        description="Wie können Sie Ihre Kundschaft erreichen?"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field id="phone" label="Telefon" icon={Phone} optional>
            <Input
              id="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="z.B. +49 89 123456"
              autoComplete="tel"
            />
          </Field>
          <Field id="website" label="Website" icon={Globe} optional>
            <Input
              id="website"
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://ihre-domain.de"
              autoComplete="url"
              inputMode="url"
            />
          </Field>
          <div className="sm:col-span-2">
            <Field
              id="google_business_url"
              label="Google Business URL"
              icon={Star}
              optional
            >
              <Input
                id="google_business_url"
                type="url"
                value={googleBusinessUrl}
                onChange={(e) => setGoogleBusinessUrl(e.target.value)}
                placeholder="https://g.page/r/..."
                inputMode="url"
              />
              <p className="mt-1.5 text-xs text-slate-500">
                Wird in Review-Antworten als Link verwendet (kommt bald).
              </p>
            </Field>
          </div>
        </div>
      </SectionCard>

      {/* About */}
      <SectionCard
        icon={UserIcon}
        iconClass="bg-amber-100 text-amber-700"
        title="Über das Geschäft"
        description="Hilft der KI, Ihren Stil und Ihre Werte besser zu treffen."
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="description">
              Beschreibung{' '}
              <span className="text-xs font-normal text-slate-400">
                (optional)
              </span>
            </Label>
            <span
              className={cn(
                'text-xs tabular-nums',
                descriptionTooLong ? 'text-red-600' : 'text-slate-500'
              )}
              aria-live="polite"
            >
              {description.length}/{MAX_DESCRIPTION_LENGTH}
            </span>
          </div>
          <Textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Womit helfen Sie Ihren Kunden? Was macht Sie besonders?"
            rows={4}
            className={cn(
              'resize-none',
              descriptionTooLong && 'border-red-300 focus-visible:ring-red-200'
            )}
            maxLength={MAX_DESCRIPTION_LENGTH + 50}
          />
        </div>
      </SectionCard>

      {/* Default tone */}
      <SectionCard
        icon={Sparkles}
        iconClass="bg-violet-100 text-violet-700"
        title="Standard-Ton"
        description="Wird in allen Generatoren als Voreinstellung gewählt."
      >
        <ToneSelector
          value={defaultTone}
          onChange={(t) => {
            setDefaultTone(t)
            setDefaultToneDirty(true)
          }}
          disabled={pending}
        />
      </SectionCard>

      {/* Submit bar */}
      <div className="sticky bottom-4 z-10 flex items-center justify-end gap-3">
        <AutoSaveIndicator status={autoSaveStatus} lastSavedAt={lastSavedAt} />
        <Button
          type="submit"
          disabled={pending || descriptionTooLong}
          size="lg"
          className="gap-2 shadow-lg"
        >
          {pending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Wird gespeichert…
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              Profil speichern
            </>
          )}
        </Button>
      </div>
    </form>
  )
}

// ---------------------------------------------------------------------------
// Auto-save status indicator — small gray text next to the submit button.
// ---------------------------------------------------------------------------

const AUTO_SAVE_TIME_FORMATTER = new Intl.DateTimeFormat('de-DE', {
  hour: '2-digit',
  minute: '2-digit',
})

interface AutoSaveIndicatorProps {
  status: 'idle' | 'dirty' | 'saving' | 'saved' | 'error'
  lastSavedAt: Date | null
}

function AutoSaveIndicator({ status, lastSavedAt }: AutoSaveIndicatorProps) {
  if (status === 'idle') return null
  if (status === 'dirty') {
    return (
      <span className="hidden text-xs text-slate-500 sm:inline">
        Ungespeicherte Änderungen…
      </span>
    )
  }
  if (status === 'saving') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
        <Loader2 className="h-3 w-3 animate-spin" />
        Wird gespeichert…
      </span>
    )
  }
  if (status === 'error') {
    return (
      <span className="text-xs text-red-600">
        Speichern fehlgeschlagen
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
      <Check className="h-3 w-3 text-emerald-600" />
      Automatisch gespeichert
      {lastSavedAt && (
        <span className="hidden text-slate-400 tabular-nums sm:inline">
          · {AUTO_SAVE_TIME_FORMATTER.format(lastSavedAt)}
        </span>
      )}
    </span>
  )
}

function errorMessageForProfile(code: string): string {
  switch (code) {
    case 'DESCRIPTION_TOO_LONG':
      return 'Die Beschreibung darf maximal 300 Zeichen lang sein.'
    case 'LOGO_TOO_LARGE':
      return 'Das Logo darf maximal 5 MB groß sein.'
    case 'INVALID_LOGO':
      return 'Bitte ein gültiges Bild (JPG, PNG, WebP) hochladen.'
    case 'INVALID_TONE':
      return 'Ungültiger Ton ausgewählt.'
    default:
      return 'Bitte erneut versuchen.'
  }
}

// ---------------------------------------------------------------------------
// LogoUploader
// ---------------------------------------------------------------------------

interface LogoUploaderProps {
  value: string | null
  onChange: (next: string | null) => void
  initials: string
}

function LogoUploader({ value, onChange, initials }: LogoUploaderProps) {
  const toastApi = useAppToast()
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isReading, setIsReading] = useState(false)

  const handleFile = useCallback(
    async (file: File) => {
      if (
        !ACCEPTED_LOGO_TYPES.includes(
          file.type as (typeof ACCEPTED_LOGO_TYPES)[number]
        )
      ) {
        toastApi.error(
          'Format nicht unterstützt',
          'Bitte JPG, PNG oder WebP hochladen.'
        )
        return
      }
      if (file.size > MAX_LOGO_BYTES) {
        toastApi.error(
          'Logo zu groß',
          `Maximalgröße: 5 MB. Ihre Datei: ${formatBytes(file.size)}.`
        )
        return
      }
      setIsReading(true)
      try {
        const dataUrl = await readFileAsDataUrl(file)
        onChange(dataUrl)
      } catch (err) {
        console.error('[LogoUploader] failed to read file', err)
        toastApi.error(
          'Bild konnte nicht geladen werden',
          'Bitte erneut versuchen.'
        )
      } finally {
        setIsReading(false)
      }
    },
    [onChange, toastApi]
  )

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) handleFile(file)
  }

  return (
    <div className="space-y-2">
      <Label className="text-xs uppercase tracking-wide text-slate-500">
        Logo
      </Label>
      <div className="flex flex-col items-center gap-3">
        {/* Avatar / preview */}
        <div
          className={cn(
            'relative flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 transition-colors',
            value
              ? 'border-slate-200 bg-slate-50'
              : 'border-dashed bg-gradient-to-br from-blue-50 to-indigo-100',
            isDragging && 'border-blue-500 ring-2 ring-blue-200'
          )}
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
          onDrop={onDrop}
        >
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={value}
              alt="Logo Vorschau"
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="text-2xl font-bold text-blue-700">{initials}</span>
          )}
          {isReading && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/70">
              <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
            </div>
          )}
        </div>

        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => inputRef.current?.click()}
            disabled={isReading}
            className="gap-1.5"
          >
            <Upload className="h-3.5 w-3.5" />
            {value ? 'Ersetzen' : 'Hochladen'}
          </Button>
          {value && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onChange(null)}
              disabled={isReading}
              className="gap-1.5 text-red-600 hover:bg-red-50 hover:text-red-700"
            >
              <X className="h-3.5 w-3.5" />
              Entfernen
            </Button>
          )}
        </div>
        <p className="max-w-[14rem] text-center text-[11px] leading-tight text-slate-500">
          JPG, PNG oder WebP – max 5 MB. Ziehen Sie das Bild auf den Kreis
          oder klicken Sie „Hochladen“.
        </p>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_LOGO_INPUT}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) handleFile(file)
            e.target.value = ''
          }}
        />
      </div>
    </div>
  )
}

// ===========================================================================
// TAB 2: Plan
// ===========================================================================

interface PlanSectionProps {
  plan: Plan
  subscriptionStatus: string | null
  hasStripeCustomer: boolean
  generationsUsed: number
  generationsLimit: number
}

function PlanSection({
  plan,
  subscriptionStatus,
  hasStripeCustomer,
  generationsUsed,
  generationsLimit,
}: PlanSectionProps) {
  if (plan === 'free') {
    return (
      <FreePlanView
        generationsUsed={generationsUsed}
        generationsLimit={generationsLimit}
      />
    )
  }
  return (
    <PaidPlanView
      plan={plan}
      subscriptionStatus={subscriptionStatus}
      hasStripeCustomer={hasStripeCustomer}
    />
  )
}

interface FreePlanViewProps {
  generationsUsed: number
  generationsLimit: number
}

function FreePlanView({ generationsUsed, generationsLimit }: FreePlanViewProps) {
  const toastApi = useAppToast()
  const [loadingPlan, setLoadingPlan] = useState<'basic' | 'pro' | null>(null)

  const safeLimit = generationsLimit > 0 ? generationsLimit : 5
  const usedClamped = Math.min(generationsUsed, safeLimit)
  const percent = Math.round((usedClamped / safeLimit) * 100)
  const isExhausted = generationsUsed >= safeLimit

  const handleUpgrade = async (planKey: 'basic' | 'pro') => {
    const priceId = PLANS[planKey].priceId
    if (!priceId) {
      toastApi.info('Kommt bald', 'Upgrade-Funktion wird bald freigeschaltet.')
      return
    }
    setLoadingPlan(planKey)
    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ priceId }),
      })
      const data: { url?: string; error?: string } = await res.json()
      if (!res.ok || !data.url) throw new Error(data.error ?? `HTTP ${res.status}`)
      window.location.href = data.url
    } catch (err) {
      console.error('[settings/plan] checkout failed', err)
      toastApi.error('Upgrade fehlgeschlagen', 'Bitte erneut versuchen.')
      setLoadingPlan(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Current usage card */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Aktueller Plan
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-slate-700">
                Free
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              5 Generierungen pro Monat. Upgraden Sie für unbegrenzten Zugang.
            </p>
          </div>
          <div className="text-right">
            <div className="text-3xl font-bold tabular-nums text-slate-900">
              {usedClamped}
              <span className="text-base font-medium text-slate-400">
                {' '}
                / {safeLimit}
              </span>
            </div>
            <p className="text-xs text-slate-500">Generierungen verwendet</p>
          </div>
        </div>
        <div className="border-t border-slate-100 px-6 py-4">
          <Progress
            value={percent}
            className={cn('h-2', isExhausted && '[&>div]:bg-red-500')}
          />
          {isExhausted && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-red-600">
              <Zap className="h-3.5 w-3.5" />
              Ihr Kontingent ist aufgebraucht. Upgraden Sie für unbegrenzte
              Generierungen.
            </p>
          )}
        </div>
      </div>

      {/* Feature comparison */}
      <FeatureComparison />

      {/* Upgrade cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <UpgradeCard
          planKey="basic"
          highlighted
          loading={loadingPlan === 'basic'}
          disabledByOther={loadingPlan !== null && loadingPlan !== 'basic'}
          onUpgrade={() => handleUpgrade('basic')}
        />
        <UpgradeCard
          planKey="pro"
          loading={loadingPlan === 'pro'}
          disabledByOther={loadingPlan !== null && loadingPlan !== 'pro'}
          onUpgrade={() => handleUpgrade('pro')}
        />
      </div>
    </div>
  )
}

function FeatureComparison() {
  const rows: Array<{ label: string; free: boolean; paid: boolean }> = [
    { label: 'Google Review Antworten', free: true, paid: true },
    { label: 'Angebot Generator', free: true, paid: true },
    { label: 'Social Media Posts', free: true, paid: true },
    { label: 'Sprach-Notiz (Voice-to-Text)', free: false, paid: true },
    { label: 'Verlauf & Favoriten', free: false, paid: true },
    { label: 'Unbegrenzte Generierungen', free: false, paid: true },
    { label: 'Priority Support', free: false, paid: true },
  ]

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 px-6 py-4">
        <h3 className="text-sm font-semibold text-slate-900">
          Was ist enthalten?
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Übersicht der Funktionen pro Plan.
        </p>
      </div>
      <ul className="divide-y divide-slate-100">
        {rows.map((row) => (
          <li
            key={row.label}
            className="grid grid-cols-[1fr,auto,auto] items-center gap-4 px-6 py-3 text-sm"
          >
            <span className="text-slate-700">{row.label}</span>
            <span className="w-16 text-center">
              {row.free ? (
                <Check className="mx-auto h-4 w-4 text-green-600" />
              ) : (
                <Lock className="mx-auto h-4 w-4 text-slate-300" />
              )}
              <span className="block text-[10px] uppercase tracking-wide text-slate-400">
                Free
              </span>
            </span>
            <span className="w-16 text-center">
              <Check className="mx-auto h-4 w-4 text-blue-600" />
              <span className="block text-[10px] uppercase tracking-wide text-slate-400">
                Basic+
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

interface UpgradeCardProps {
  planKey: 'basic' | 'pro'
  highlighted?: boolean
  loading: boolean
  disabledByOther: boolean
  onUpgrade: () => void
}

function UpgradeCard({
  planKey,
  highlighted = false,
  loading,
  disabledByOther,
  onUpgrade,
}: UpgradeCardProps) {
  const plan = PLANS[planKey]
  const unavailable = !plan.priceId
  const disabled = loading || disabledByOther

  return (
    <div
      className={cn(
        'relative flex flex-col rounded-xl border-2 bg-white p-6 shadow-sm transition-shadow',
        highlighted
          ? 'border-blue-500 ring-1 ring-blue-100'
          : 'border-slate-200 hover:border-slate-300'
      )}
    >
      {highlighted && (
        <span className="absolute -top-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 rounded-full bg-blue-600 px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-white">
          <Sparkles className="h-3 w-3" />
          Beliebteste Wahl
        </span>
      )}
      <h3
        className={cn(
          'text-lg font-bold',
          highlighted ? 'text-blue-700' : 'text-slate-900'
        )}
      >
        {plan.name}
      </h3>
      <div className="mt-1 flex items-baseline gap-1">
        <span className="text-3xl font-bold tabular-nums text-slate-900">
          {plan.price}€
        </span>
        <span className="text-sm text-slate-500">/Monat</span>
      </div>
      <ul className="mt-4 flex-1 space-y-2">
        {plan.features.map((feature) => (
          <li
            key={feature}
            className="flex items-start gap-2 text-sm text-slate-700"
          >
            <Check
              className={cn(
                'mt-0.5 h-4 w-4 shrink-0',
                highlighted ? 'text-blue-600' : 'text-green-600'
              )}
            />
            <span>{feature}</span>
          </li>
        ))}
      </ul>
      <Button
        type="button"
        onClick={onUpgrade}
        disabled={disabled}
        className={cn(
          'mt-6 w-full gap-2',
          highlighted
            ? 'bg-blue-600 hover:bg-blue-700'
            : 'bg-slate-900 hover:bg-slate-800'
        )}
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Wird geladen…
          </>
        ) : unavailable ? (
          <>
            Kommt bald
            <ArrowRight className="h-4 w-4" />
          </>
        ) : (
          <>
            Jetzt upgraden
            <ArrowRight className="h-4 w-4" />
          </>
        )}
      </Button>
    </div>
  )
}

interface PaidPlanViewProps {
  plan: Plan
  subscriptionStatus: string | null
  hasStripeCustomer: boolean
}

function PaidPlanView({
  plan,
  subscriptionStatus,
  hasStripeCustomer,
}: PaidPlanViewProps) {
  const toastApi = useAppToast()
  const [pending, startTransition] = useTransition()

  const handlePortal = () => {
    startTransition(async () => {
      const res = await createPortalSessionAction()
      if (res.success) {
        window.location.href = res.data.url
      } else {
        toastApi.error(
          'Stripe-Portal nicht verfügbar',
          res.error === 'NO_STRIPE_CUSTOMER'
            ? 'Es ist noch kein aktives Abo vorhanden.'
            : 'Bitte erneut versuchen.'
        )
      }
    })
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-gradient-to-br from-blue-50 via-white to-indigo-50 p-6 shadow-sm">
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900">
              {PLAN_LABEL[plan]}-Plan aktiv
            </h2>
            {subscriptionStatus && (
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
                  subscriptionStatus === 'active'
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-amber-100 text-amber-700'
                )}
              >
                {subscriptionStatus}
              </span>
            )}
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Unbegrenzte Generierungen, alle Tools und Priority Support.
          </p>
        </div>
        <Button
          type="button"
          onClick={handlePortal}
          disabled={pending || !hasStripeCustomer}
          className="gap-2"
          size="lg"
        >
          {pending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Wird geladen…
            </>
          ) : (
            <>
              <ExternalLink className="h-4 w-4" />
              Abo verwalten
            </>
          )}
        </Button>
      </div>
    </div>
  )
}

// ===========================================================================
// TAB 3: Account
// ===========================================================================

interface AccountSectionProps {
  email: string | null
  clerkName: string | null
  memberSince: string | null
}

function AccountSection({
  email,
  clerkName,
  memberSince,
}: AccountSectionProps) {
  const toastApi = useAppToast()
  const clerk = useClerk()
  const [signingOut, setSigningOut] = useState(false)

  const memberSinceLabel = useMemo(() => {
    if (!memberSince) return null
    const date = new Date(memberSince)
    if (Number.isNaN(date.getTime())) return null
    return DATE_FORMATTER.format(date)
  }, [memberSince])

  const handleChangePassword = () => {
    try {
      // Clerk's hosted profile modal lets the user update their password.
      clerk.openUserProfile()
    } catch (err) {
      console.error('[settings/account] openUserProfile failed', err)
      toastApi.error(
        'Profil konnte nicht geöffnet werden',
        'Bitte erneut versuchen.'
      )
    }
  }

  const handleSignOut = async () => {
    setSigningOut(true)
    try {
      await clerk.signOut({ redirectUrl: '/' })
    } catch (err) {
      console.error('[settings/account] signOut failed', err)
      toastApi.error('Abmelden fehlgeschlagen', 'Bitte erneut versuchen.')
      setSigningOut(false)
    }
  }

  return (
    <SectionCard
      icon={UserCircle}
      iconClass="bg-slate-100 text-slate-700"
      title="Kontodaten"
      description="Werden über Ihren Clerk-Account verwaltet."
    >
      <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
        <ReadonlyField icon={Mail} label="E-Mail" value={email} />
        <ReadonlyField icon={UserIcon} label="Name" value={clerkName} />
        <ReadonlyField
          icon={Calendar}
          label="Mitglied seit"
          value={memberSinceLabel}
        />
      </dl>

      <div className="my-6 h-px bg-slate-100" />

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button
          type="button"
          variant="outline"
          onClick={handleChangePassword}
          className="gap-2"
        >
          <Lock className="h-4 w-4" />
          Passwort ändern
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={handleSignOut}
          disabled={signingOut}
          className="gap-2 text-slate-700 hover:bg-slate-50"
        >
          {signingOut ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Wird abgemeldet…
            </>
          ) : (
            <>
              <LogOut className="h-4 w-4" />
              Abmelden
            </>
          )}
        </Button>
      </div>
    </SectionCard>
  )
}

// ===========================================================================
// TAB 4: Danger zone
// ===========================================================================

type DangerAction = 'delete-data' | 'delete-account'

interface DangerDialogConfig {
  action: DangerAction
  title: string
  description: string
  confirmLabel: string
  successTitle: string
  successDescription: string
}

const DANGER_CONFIGS: Record<DangerAction, DangerDialogConfig> = {
  'delete-data': {
    action: 'delete-data',
    title: 'Alle Generierungen löschen?',
    description:
      'Diese Aktion entfernt alle Ihre Generierungen und Geschäftsprofile unwiderruflich. Ihr Konto und Ihr Plan bleiben erhalten.',
    confirmLabel: 'Endgültig löschen',
    successTitle: 'Daten gelöscht',
    successDescription:
      'Generierungen und Geschäftsprofile wurden entfernt.',
  },
  'delete-account': {
    action: 'delete-account',
    title: 'Konto endgültig löschen?',
    description:
      'Alle Ihre Daten und Ihr Login werden dauerhaft gelöscht. Diese Aktion kann nicht rückgängig gemacht werden.',
    confirmLabel: 'Konto löschen',
    successTitle: 'Konto gelöscht',
    successDescription: 'Sie werden jetzt abgemeldet.',
  },
}

function DangerZoneSection() {
  const toastApi = useAppToast()
  const router = useRouter()
  const clerk = useClerk()
  const [pending, startTransition] = useTransition()

  const [activeAction, setActiveAction] = useState<DangerAction | null>(null)
  const [confirmText, setConfirmText] = useState('')

  const config = activeAction ? DANGER_CONFIGS[activeAction] : null
  const canConfirm =
    confirmText.trim().toUpperCase() === REQUIRED_DELETE_PHRASE

  const closeDialog = () => {
    if (pending) return
    setActiveAction(null)
    setConfirmText('')
  }

  const handleConfirm = () => {
    if (!canConfirm || !config) return

    startTransition(async () => {
      if (config.action === 'delete-data') {
        const res = await deleteAllDataAction()
        if (res.success) {
          toastApi.success(config.successTitle, config.successDescription)
          setActiveAction(null)
          setConfirmText('')
          router.refresh()
        } else {
          toastApi.deleteError()
        }
        return
      }

      // delete-account
      const res = await deleteAccountAction()
      if (res.success) {
        toastApi.success(config.successTitle, config.successDescription)
        // Clerk session is invalid at this point; force a fresh sign-out so
        // local cookies/state are wiped and the user lands on the homepage.
        try {
          await clerk.signOut({ redirectUrl: '/' })
        } catch {
          window.location.href = '/'
        }
      } else {
        toastApi.error(
          'Konto löschen fehlgeschlagen',
          res.error === 'CLERK_DELETE_FAILED'
            ? 'Ihre Daten wurden entfernt, aber Ihr Login besteht noch. Bitte später erneut versuchen.'
            : 'Bitte erneut versuchen.'
        )
      }
    })
  }

  return (
    <>
      <div className="space-y-4">
        <DangerCard
          title="Alle Generierungen löschen"
          description="Entfernt unwiderruflich alle Ihre Generierungen und Geschäftsprofile. Ihr Konto bleibt bestehen, der Zähler wird zurückgesetzt."
          buttonLabel="Alle Generierungen löschen"
          onClick={() => setActiveAction('delete-data')}
        />
        <DangerCard
          title="Konto löschen"
          description="Löscht Ihr Konto vollständig: Login, Daten, Abos. Diese Aktion kann nicht rückgängig gemacht werden."
          buttonLabel="Konto löschen"
          onClick={() => setActiveAction('delete-account')}
        />
      </div>

      <Dialog
        open={activeAction !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) closeDialog()
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-700">
              <AlertOctagon className="h-5 w-5" />
              {config?.title ?? ''}
            </DialogTitle>
            <DialogDescription>{config?.description ?? ''}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="confirm">
              Tippen Sie{' '}
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-sm font-bold text-slate-900">
                LÖSCHEN
              </span>{' '}
              zur Bestätigung
            </Label>
            <Input
              id="confirm"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="LÖSCHEN"
              autoFocus
              autoComplete="off"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={closeDialog}
              disabled={pending}
            >
              Abbrechen
            </Button>
            <Button
              type="button"
              onClick={handleConfirm}
              disabled={!canConfirm || pending}
              className="bg-red-600 hover:bg-red-700"
            >
              {pending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Wird gelöscht…
                </>
              ) : (
                config?.confirmLabel
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

interface DangerCardProps {
  title: string
  description: string
  buttonLabel: string
  onClick: () => void
}

function DangerCard({
  title,
  description,
  buttonLabel,
  onClick,
}: DangerCardProps) {
  return (
    <div className="rounded-xl border-2 border-red-200 bg-red-50 p-6">
      <div className="flex items-start gap-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-100">
          <AlertOctagon className="h-5 w-5 text-red-600" />
        </div>
        <div className="flex-1">
          <h2 className="text-base font-semibold text-red-900">{title}</h2>
          <p className="mt-1 text-sm text-red-700">{description}</p>
          <Button
            type="button"
            variant="destructive"
            onClick={onClick}
            className="mt-4 gap-2"
          >
            <Trash2 className="h-4 w-4" />
            {buttonLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}

// ===========================================================================
// Shared layout primitives
// ===========================================================================

interface SectionCardProps {
  icon: React.ComponentType<{ className?: string }>
  iconClass: string
  title: string
  description?: string
  children: React.ReactNode
}

function SectionCard({
  icon: Icon,
  iconClass,
  title,
  description,
  children,
}: SectionCardProps) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="flex items-start gap-3 border-b border-slate-100 px-6 py-4">
        <div
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
            iconClass
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
          {description && (
            <p className="mt-0.5 text-xs text-slate-500">{description}</p>
          )}
        </div>
      </header>
      <div className="p-6">{children}</div>
    </section>
  )
}

interface FieldProps {
  id: string
  label: string
  icon?: React.ComponentType<{ className?: string }>
  optional?: boolean
  children: React.ReactNode
}

function Field({ id, label, icon: Icon, optional, children }: FieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="flex items-center gap-1.5">
        {Icon && <Icon className="h-3.5 w-3.5 text-slate-400" />}
        {label}
        {optional && (
          <span className="text-xs font-normal text-slate-400">(optional)</span>
        )}
      </Label>
      {children}
    </div>
  )
}

interface ReadonlyFieldProps {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: string | null
}

function ReadonlyField({ icon: Icon, label, value }: ReadonlyFieldProps) {
  return (
    <div>
      <dt className="flex items-center gap-1.5 text-xs uppercase tracking-wide text-slate-500">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </dt>
      <dd className="mt-1 text-sm font-medium text-slate-900">
        {value ?? <span className="text-slate-400">—</span>}
      </dd>
    </div>
  )
}

// ===========================================================================
// Utilities
// ===========================================================================

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}
