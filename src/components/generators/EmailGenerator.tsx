'use client'

import { useState } from 'react'
import { Wand2, Loader2 } from 'lucide-react'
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
import { cn } from '@/lib/utils'
import type {
  EmailData,
  EmailLanguage,
  EmailType,
  GenerateResponse,
  Tone,
} from '@/types'

// Visible labels for the eight supported intents — order matches the
// product spec (most-frequent intents first).
const EMAIL_TYPE_OPTIONS: Array<{ value: EmailType; label: string }> = [
  { value: 'customer_inquiry', label: 'Kundenanfrage beantworten' },
  { value: 'follow_up_offer', label: 'Angebot nachfassen' },
  { value: 'confirm_appointment', label: 'Termin bestätigen' },
  { value: 'cancel_appointment', label: 'Termin absagen' },
  { value: 'complaint_reply', label: 'Beschwerde beantworten' },
  { value: 'welcome_customer', label: 'Neue Kunden begrüßen' },
  { value: 'send_invoice', label: 'Rechnung senden' },
  { value: 'payment_reminder', label: 'Zahlungserinnerung' },
]

// Output language toggle — limited to DE/EN per spec. Flag + native label
// matches the pattern established in the Review generator.
const LANGUAGE_OPTIONS: Array<{
  value: EmailLanguage
  flag: string
  label: string
}> = [
  { value: 'de', flag: '🇩🇪', label: 'Deutsch' },
  { value: 'en', flag: '🇬🇧', label: 'English' },
]

export interface EmailGeneratorProps {
  /** Defaults pulled from the user's Settings → Geschäftsprofil. */
  profile: {
    business_name: string | null
    default_tone: Tone | null
  }
}

export function EmailGenerator({ profile }: EmailGeneratorProps) {
  const toastApi = useAppToast()

  const [businessName, setBusinessName] = useState(profile.business_name ?? '')
  const [emailType, setEmailType] = useState<EmailType>('customer_inquiry')
  const [recipientName, setRecipientName] = useState('')
  const [topic, setTopic] = useState('')
  const [context, setContext] = useState('')
  const [tone, setTone] = useState<Tone>(profile.default_tone ?? 'professional')
  const [language, setLanguage] = useState<EmailLanguage>('de')

  const [isLoading, setIsLoading] = useState(false)
  const [output, setOutput] = useState('')
  const [showUpgrade, setShowUpgrade] = useState(false)

  // Scroll the result panel into view after a successful generation —
  // critical on mobile where the result lives below the form.
  const resultRef = useScrollToResult<HTMLDivElement>(output)

  // "Aus Profil" badges — visible only while the field still holds the
  // value seeded from the saved profile.
  const businessNameFromProfile =
    !!profile.business_name && businessName === profile.business_name
  const toneFromProfile =
    !!profile.default_tone && tone === profile.default_tone

  const performGeneration = async () => {
    if (isLoading) return

    if (!businessName.trim() || !recipientName.trim() || !topic.trim()) {
      toastApi.error(
        'Bitte alle Felder ausfüllen',
        'Geschäftsname, Empfänger und das Thema sind erforderlich.'
      )
      return
    }

    setIsLoading(true)
    setOutput('')

    try {
      const data: EmailData = {
        business_name: businessName.trim(),
        email_type: emailType,
        recipient_name: recipientName.trim(),
        topic: topic.trim(),
        tone,
        language,
        // Send `undefined` rather than an empty string so the prompt
        // builder's "(keine Angaben)" fallback kicks in cleanly.
        context: context.trim() || undefined,
      }

      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'email', data, tone }),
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
      // Soft warning on the last remaining free generation so the user is
      // nudged toward upgrading before they hit the wall mid-task.
      if (json.generations_remaining === 1) {
        toastApi.limitWarning(1)
      }
    } catch (err) {
      console.error('[EmailGenerator] generation failed', err)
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

          {/* Email type */}
          <div className="space-y-2">
            <Label htmlFor="email_type">E-Mail-Typ</Label>
            <Select
              value={emailType}
              onValueChange={(v) => setEmailType(v as EmailType)}
            >
              <SelectTrigger id="email_type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EMAIL_TYPE_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Recipient name */}
          <div className="space-y-2">
            <Label htmlFor="recipient_name">Empfängername</Label>
            <Input
              id="recipient_name"
              required
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="z.B. Anna Schmidt"
              autoComplete="name"
            />
          </div>

          {/* Topic */}
          <div className="space-y-2">
            <Label htmlFor="topic">Worum geht es?</Label>
            <Textarea
              id="topic"
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Kurz beschreiben, z.B.: Kunde fragt nach Lieferzeit für Bestellung #1234"
              rows={4}
              className="resize-none"
            />
            <p className="text-xs text-slate-500">
              Eine kurze Stichpunkt-Beschreibung reicht – die KI formuliert die
              komplette E-Mail.
            </p>
          </div>

          {/* Context / important facts (optional) */}
          <div className="space-y-2">
            <Label htmlFor="context">
              Wichtige Informationen / Kontext{' '}
              <span className="text-xs font-normal text-slate-400">
                (optional)
              </span>
            </Label>
            <Textarea
              id="context"
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="z.B. Preis: 150€, Lieferzeit: 3-5 Werktage, Öffnungszeiten: Mo-Fr 9-18 Uhr..."
              rows={4}
              className="resize-none"
            />
            <p className="text-xs text-slate-500">
              Diese Informationen werden direkt in die E-Mail eingebaut.
              Fehlende Angaben erscheinen als{' '}
              <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] text-slate-700">
                [BITTE ERGÄNZEN: …]
              </code>{' '}
              im Text – so sehen Sie genau, was noch fehlt.
            </p>
          </div>

          {/* Tone */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Label>Ton der E-Mail</Label>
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
              className="grid grid-cols-2 gap-2"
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
                E-Mail generieren
              </>
            )}
          </Button>
        </form>

        {/* Result */}
        <div
          ref={resultRef}
          className="scroll-mt-20 lg:sticky lg:top-8 lg:self-start"
        >
          <GenerationResult
            output={output}
            type="email"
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
