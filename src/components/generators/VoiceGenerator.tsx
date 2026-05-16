'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Mic,
  MicOff,
  Type,
  Loader2,
  Wand2,
  RotateCcw,
  AlertCircle,
  X,
  Star,
  Share2,
  ArrowRight,
  ShieldAlert,
  RefreshCw,
} from 'lucide-react'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { useAppToast } from '@/hooks/useAppToast'
import { useScrollToResult } from '@/hooks/useScrollToResult'
import { GenerationResult } from '@/components/shared/GenerationResult'
import { UpgradeModal } from '@/components/shared/UpgradeModal'
import { ProfileEditLink } from '@/components/shared/ProfileBadge'
import { setPrefill } from '@/lib/generator-prefill'
import { cn } from '@/lib/utils'
import type { GenerateResponse, VoiceData } from '@/types'

// ---------------------------------------------------------------------------
// Web Speech API minimal type declarations (not in lib.dom.d.ts).
// ---------------------------------------------------------------------------

interface SpeechRecognitionAlternativeLike {
  transcript: string
}
interface SpeechRecognitionResultLike {
  isFinal: boolean
  0: SpeechRecognitionAlternativeLike
}
interface SpeechRecognitionEventLike extends Event {
  resultIndex: number
  results: ArrayLike<SpeechRecognitionResultLike>
}
interface SpeechRecognitionErrorEventLike extends Event {
  error: string
  message?: string
}
interface SpeechRecognitionInstance {
  continuous: boolean
  interimResults: boolean
  lang: string
  start(): void
  stop(): void
  abort(): void
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null
  onend: (() => void) | null
  onstart: (() => void) | null
}
interface SpeechRecognitionConstructor {
  new (): SpeechRecognitionInstance
}

// ---------------------------------------------------------------------------

type Tab = 'record' | 'type'

const PURPOSE_OPTIONS = [
  { value: 'Kundenantwort', label: 'Kundenantwort' },
  { value: 'Angebot', label: 'Angebot' },
  { value: 'Social Media', label: 'Social Media' },
  { value: 'Interne Notiz', label: 'Interne Notiz' },
  { value: 'Sonstiges', label: 'Sonstiges' },
] as const

// Discriminated union for recording errors. Each variant maps to a
// user-friendly German message + headline rendered by `<RecordingErrorCard>`.
// `code` mirrors the underlying `SpeechRecognitionErrorEvent.error` value
// where applicable, plus our own `insecure` synthetic code for the
// HTTPS/localhost guard.
type RecordingErrorCode =
  | 'network'
  | 'not-allowed'
  | 'no-speech'
  | 'insecure'
  | 'other'

interface RecordingError {
  code: RecordingErrorCode
  /** Original error string from the API (for the "other" fallback). */
  detail?: string
}

function countWords(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return trimmed.split(/\s+/).length
}

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60)
  const secs = totalSeconds % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

/**
 * The Web Speech API only works in a "secure context" — that means HTTPS,
 * `localhost`, or `127.0.0.1`. Everywhere else the browser will either throw
 * `NotAllowedError` immediately or silently never deliver results, which
 * looks like a bug to users. Detect this BEFORE attempting to start
 * recognition so we can show a clear inline warning.
 */
function isSecureContextForVoice(): boolean {
  if (typeof window === 'undefined') return false
  if (window.location.protocol === 'https:') return true
  const host = window.location.hostname
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]'
}

export function VoiceGenerator() {
  const toastApi = useAppToast()
  const router = useRouter()
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null)

  const [tab, setTab] = useState<Tab>('record')
  const [voiceText, setVoiceText] = useState('')
  const [interimText, setInterimText] = useState('')
  const [isRecording, setIsRecording] = useState(false)
  const [purpose, setPurpose] = useState<string>('Kundenantwort')
  const [isSpeechSupported, setIsSpeechSupported] = useState(false)
  const [supportChecked, setSupportChecked] = useState(false)

  const [recordingDuration, setRecordingDuration] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [output, setOutput] = useState('')
  const [showUpgrade, setShowUpgrade] = useState(false)

  // Surface recording errors inline (next to the mic) so the user can act
  // on them without having to chase a toast that may have already
  // disappeared. A `null` value means "no current error".
  const [recordingError, setRecordingError] = useState<RecordingError | null>(
    null
  )

  // Scrolls the result into view on mobile (form and result stack vertically).
  const resultRef = useScrollToResult<HTMLDivElement>(output)

  // Detect Web Speech API support after mount, then auto-route unsupported
  // browsers to the manual-entry tab so the page is still useful.
  useEffect(() => {
    const SR =
      (window as unknown as { SpeechRecognition?: SpeechRecognitionConstructor })
        .SpeechRecognition ??
      (window as unknown as {
        webkitSpeechRecognition?: SpeechRecognitionConstructor
      }).webkitSpeechRecognition
    const supported = typeof SR === 'function'
    setIsSpeechSupported(supported)
    setSupportChecked(true)
    if (!supported) {
      setTab('type')
    }
  }, [])

  // Stop recognition on unmount.
  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort()
      } catch {
        /* noop */
      }
    }
  }, [])

  // Recording timer. Lives outside `startRecording` so React StrictMode's
  // double-mount doesn't double-count, and so the interval is cleaned up
  // reliably when the component unmounts mid-recording.
  useEffect(() => {
    if (!isRecording) {
      setRecordingDuration(0)
      return
    }
    const startedAt = Date.now()
    setRecordingDuration(0)
    const id = window.setInterval(() => {
      setRecordingDuration(Math.floor((Date.now() - startedAt) / 1000))
    }, 250)
    return () => window.clearInterval(id)
  }, [isRecording])

  const startRecording = () => {
    // Clear any previous error before attempting again. If something fails
    // below we re-set it; if start succeeds the user gets a clean panel.
    setRecordingError(null)

    // ---- Pre-flight 1: secure-context check ----
    // The Web Speech API only works on HTTPS pages (or localhost). Trying
    // to start it elsewhere will either throw NotAllowedError or silently
    // never resolve. Catch this proactively with a clear message.
    if (!isSecureContextForVoice()) {
      setRecordingError({ code: 'insecure' })
      toastApi.error(
        'Sprachaufnahme nicht möglich',
        'Sprachaufnahme funktioniert nur über HTTPS oder localhost.'
      )
      return
    }

    // ---- Pre-flight 2: API support check ----
    const SR =
      (window as unknown as { SpeechRecognition?: SpeechRecognitionConstructor })
        .SpeechRecognition ??
      (window as unknown as {
        webkitSpeechRecognition?: SpeechRecognitionConstructor
      }).webkitSpeechRecognition
    if (!SR) {
      toastApi.error(
        'Spracherkennung nicht verfügbar',
        'Bitte verwenden Sie Chrome, Edge oder Safari.'
      )
      return
    }

    const recognition = new SR()
    recognition.lang = 'de-DE'
    recognition.continuous = true
    recognition.interimResults = true

    recognition.onresult = (event) => {
      let interim = ''
      let final = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i]
        const transcript = result[0]?.transcript ?? ''
        if (result.isFinal) {
          final += transcript
        } else {
          interim += transcript
        }
      }
      if (final) {
        setVoiceText((prev) => (prev + ' ' + final).trim())
      }
      setInterimText(interim)
    }

    recognition.onstart = () => {
      // Clear any stale error indicator the moment a fresh session begins.
      setRecordingError(null)
    }

    recognition.onerror = (event) => {
      console.error('[VoiceGenerator] speech recognition error', event.error)

      // Map the API's error string onto a typed code that drives both the
      // inline `<RecordingErrorCard>` and the toast. Unknown codes fall
      // through to `other` and surface the raw string in `detail`.
      let code: RecordingErrorCode
      switch (event.error) {
        case 'network':
        case 'not-allowed':
        case 'no-speech':
          code = event.error
          break
        // Treat "service-not-allowed" the same as "not-allowed" — same fix
        // (re-grant permission). It's just a different spelling in some
        // Chromium builds.
        case 'service-not-allowed':
          code = 'not-allowed'
          break
        // "audio-capture" means no microphone hardware. We map it onto the
        // permission card for now — same user-facing fix (check settings).
        case 'audio-capture':
          code = 'not-allowed'
          break
        // "aborted" is fired when WE call .stop() / .abort(). It's not a
        // real error, just acknowledge and stay quiet.
        case 'aborted':
          setIsRecording(false)
          setInterimText('')
          return
        default:
          code = 'other'
      }

      setRecordingError({ code, detail: event.error })

      // Still fire a toast so users who scrolled the page get notified.
      const friendly = RECORDING_ERROR_MESSAGES[code]
      toastApi.error(friendly.title, friendly.body)

      setIsRecording(false)
      setInterimText('')
    }

    recognition.onend = () => {
      setIsRecording(false)
      setInterimText('')
    }

    recognitionRef.current = recognition
    try {
      recognition.start()
      setIsRecording(true)
    } catch (err) {
      console.error('[VoiceGenerator] failed to start recognition', err)
      setRecordingError({ code: 'other', detail: String(err) })
      toastApi.error(
        'Aufnahme konnte nicht gestartet werden',
        'Bitte versuchen Sie es erneut oder laden Sie die Seite neu.'
      )
    }
  }

  const stopRecording = () => {
    try {
      recognitionRef.current?.stop()
    } catch (err) {
      console.error('[VoiceGenerator] failed to stop recognition', err)
    }
  }

  const resetTranscript = () => {
    if (isRecording) stopRecording()
    setVoiceText('')
    setInterimText('')
    setRecordingError(null)
  }

  // "Erneut versuchen" — clears the error card and reuses startRecording().
  // Single source of truth for what "retry" means (re-runs pre-flight,
  // re-creates recognition, etc.).
  const retryRecording = () => {
    setRecordingError(null)
    startRecording()
  }

  const performGeneration = async () => {
    if (isLoading) return

    const text = voiceText.trim()
    if (!text) {
      toastApi.error('Bitte zuerst Text eingeben oder aufnehmen')
      return
    }

    setIsLoading(true)
    setOutput('')

    try {
      const data: VoiceData = {
        voice_text: text,
        purpose,
      }

      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'voice', data }),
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
      console.error('[VoiceGenerator] generation failed', err)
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

  const handleUseInReview = () => {
    if (!output) return
    setPrefill('review', output)
    toastApi.success(
      '✓ Text übernommen',
      'Wird im Review-Generator vorab eingefügt.'
    )
    router.push('/reviews')
  }

  const handleUseInSocial = () => {
    if (!output) return
    setPrefill('social', output)
    toastApi.success(
      '✓ Text übernommen',
      'Wird im Social-Generator vorab eingefügt.'
    )
    router.push('/social')
  }

  const hasText = voiceText.trim().length > 0

  return (
    <>
      <form
        onSubmit={handleSubmit}
        className="mx-auto max-w-2xl space-y-6"
      >
        <ProfileEditLink className="ml-auto flex w-fit" />

        {/* Unsupported-browser banner — sits ABOVE the tabs so the user sees
            it before interacting. */}
        {supportChecked && !isSpeechSupported && (
          <UnsupportedBrowserBanner />
        )}

        {/* Tabs */}
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <TabButton
            active={tab === 'record'}
            icon={Mic}
            label="Aufnehmen"
            disabled={supportChecked && !isSpeechSupported}
            onClick={() => setTab('record')}
          />
          <TabButton
            active={tab === 'type'}
            icon={Type}
            label="Eingeben"
            primary={supportChecked && !isSpeechSupported}
            onClick={() => {
              if (isRecording) stopRecording()
              setRecordingError(null)
              setTab('type')
            }}
          />
        </div>

        {/* Tab content */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 lg:p-8">
          {tab === 'record' ? (
            <RecordPanel
              isSupported={isSpeechSupported}
              isRecording={isRecording}
              voiceText={voiceText}
              interimText={interimText}
              recordingDuration={recordingDuration}
              recordingError={recordingError}
              onStart={startRecording}
              onStop={stopRecording}
              onReset={resetTranscript}
              onRetry={retryRecording}
              onDismissError={() => setRecordingError(null)}
              onSwitchToType={() => {
                setRecordingError(null)
                setTab('type')
              }}
            />
          ) : (
            <TypePanel value={voiceText} onChange={setVoiceText} />
          )}
        </div>

        {/* Purpose */}
        <div className="space-y-3">
          <Label className="text-sm font-semibold text-slate-900">
            Verwendungszweck
          </Label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
            {PURPOSE_OPTIONS.map((opt) => {
              const selected = opt.value === purpose
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPurpose(opt.value)}
                  className={cn(
                    'rounded-lg border-2 px-3 py-2.5 text-sm font-medium transition-all focus:outline-none focus:ring-2 focus:ring-blue-200',
                    selected
                      ? 'border-blue-500 bg-blue-50 text-blue-700 shadow-sm'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  )}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Submit */}
        <Button
          type="submit"
          size="lg"
          disabled={isLoading || !hasText}
          className="w-full gap-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-lg shadow-pink-100 transition-all hover:shadow-xl hover:shadow-pink-200 disabled:opacity-50"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Wird generiert...
            </>
          ) : (
            <>
              <Wand2 className="h-4 w-4" />
              In professionellen Text umwandeln
            </>
          )}
        </Button>

        {/* Result */}
        {(isLoading || output) && (
          <div ref={resultRef} className="scroll-mt-20 space-y-3 pt-2">
            <GenerationResult
              output={output}
              type="voice"
              isLoading={isLoading}
              onRegenerate={performGeneration}
              onSaveFavorite={handleSaveFavorite}
            />

            {/* Cross-generator handoff */}
            {!isLoading && output && (
              <HandoffActions
                onUseInReview={handleUseInReview}
                onUseInSocial={handleUseInSocial}
              />
            )}
          </div>
        )}
      </form>

      <UpgradeModal
        isOpen={showUpgrade}
        onClose={() => setShowUpgrade(false)}
      />
    </>
  )
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

interface TabButtonProps {
  active: boolean
  icon: typeof Mic
  label: string
  onClick: () => void
  disabled?: boolean
  /** Highlight this tab as the recommended choice. */
  primary?: boolean
}

function TabButton({
  active,
  icon: Icon,
  label,
  onClick,
  disabled = false,
  primary = false,
}: TabButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'relative inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-all focus:outline-none focus:ring-2 focus:ring-blue-200',
        active
          ? 'bg-slate-900 text-white shadow-sm'
          : 'text-slate-600 hover:bg-slate-100',
        disabled && 'cursor-not-allowed opacity-50 hover:bg-transparent'
      )}
    >
      <Icon className="h-4 w-4" />
      {label}
      {primary && !active && (
        <span className="ml-1 inline-flex items-center rounded-full bg-blue-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-blue-700">
          empfohlen
        </span>
      )}
    </button>
  )
}

// ---------------------------------------------------------------------------
// Recording-error copy table + inline card
// ---------------------------------------------------------------------------

interface RecordingErrorCopy {
  title: string
  body: string
}

const RECORDING_ERROR_MESSAGES: Record<RecordingErrorCode, RecordingErrorCopy> = {
  network: {
    title: 'Mikrofon-Fehler',
    body:
      'Bitte stellen Sie sicher, dass Sie Chrome oder Edge verwenden und eine ' +
      'Internetverbindung haben. Versuchen Sie, die Seite neu zu laden.',
  },
  'not-allowed': {
    title: 'Mikrofonzugriff verweigert',
    body:
      'Bitte erlauben Sie den Mikrofon-Zugriff in Ihren Browser-Einstellungen.',
  },
  'no-speech': {
    title: 'Keine Sprache erkannt',
    body:
      'Bitte sprechen Sie lauter oder näher ans Mikrofon und versuchen Sie es ' +
      'erneut.',
  },
  insecure: {
    title: 'Unsicherer Kontext',
    body:
      'Sprachaufnahme funktioniert nur über HTTPS oder localhost. Bitte ' +
      'rufen Sie die Seite über eine HTTPS-Adresse auf.',
  },
  other: {
    title: 'Aufnahme abgebrochen',
    body:
      'Es ist ein unerwarteter Fehler aufgetreten. Bitte versuchen Sie es ' +
      'erneut oder laden Sie die Seite neu.',
  },
}

interface RecordingErrorCardProps {
  error: RecordingError
  onRetry: () => void
  onDismiss: () => void
}

function RecordingErrorCard({
  error,
  onRetry,
  onDismiss,
}: RecordingErrorCardProps) {
  const copy = RECORDING_ERROR_MESSAGES[error.code]
  const isInsecure = error.code === 'insecure'

  return (
    <div
      role="alert"
      className="flex w-full items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-left"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-700">
        {isInsecure ? (
          <ShieldAlert className="h-5 w-5" />
        ) : (
          <AlertCircle className="h-5 w-5" />
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <div>
          <p className="text-sm font-semibold text-red-900">{copy.title}</p>
          <p className="mt-1 text-sm text-red-800">{copy.body}</p>
          {error.code === 'other' && error.detail && (
            <p className="mt-1 text-[11px] font-mono text-red-600/80">
              Code: {error.detail}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* The insecure-context case can't be fixed by retry alone (the
              page itself needs to be served over HTTPS). We still offer
              retry — useful if the URL was just typo'd — but no
              prominent CTA. */}
          <Button
            type="button"
            size="sm"
            variant="default"
            onClick={onRetry}
            className="gap-1.5 bg-red-600 hover:bg-red-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Erneut versuchen
          </Button>
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-md px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
          >
            Schließen
          </button>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Recording panel
// ---------------------------------------------------------------------------

interface RecordPanelProps {
  isSupported: boolean
  isRecording: boolean
  voiceText: string
  interimText: string
  recordingDuration: number
  recordingError: RecordingError | null
  onStart: () => void
  onStop: () => void
  onReset: () => void
  onRetry: () => void
  onDismissError: () => void
  onSwitchToType: () => void
}

function RecordPanel({
  isSupported,
  isRecording,
  voiceText,
  interimText,
  recordingDuration,
  recordingError,
  onStart,
  onStop,
  onReset,
  onRetry,
  onDismissError,
  onSwitchToType,
}: RecordPanelProps) {
  const wordCount = useMemo(() => countWords(voiceText), [voiceText])
  const hasTranscript = voiceText.length > 0 || interimText.length > 0

  if (!isSupported) {
    return (
      <div className="flex flex-col items-center gap-4 py-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-100">
          <AlertCircle className="h-7 w-7 text-amber-600" />
        </div>
        <div className="space-y-1.5">
          <p className="text-base font-semibold text-slate-900">
            Ihr Browser unterstützt keine Sprachaufnahme
          </p>
          <p className="mx-auto max-w-sm text-sm text-slate-600">
            Bitte verwenden Sie{' '}
            <span className="font-semibold text-slate-900">Chrome</span> oder{' '}
            <span className="font-semibold text-slate-900">Edge</span> für die
            Sprachaufnahme – oder tippen Sie Ihren Text einfach im Tab{' '}
            <span className="font-semibold text-slate-900">„Eingeben“</span>.
          </p>
        </div>
        <Button
          type="button"
          variant="default"
          onClick={onSwitchToType}
          className="gap-2"
        >
          <Type className="h-4 w-4" />
          Zu „Eingeben“ wechseln
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center gap-6">
      {/* Error card — sits above the mic so the user sees it first. */}
      {recordingError && !isRecording && (
        <RecordingErrorCard
          error={recordingError}
          onRetry={onRetry}
          onDismiss={onDismissError}
        />
      )}

      {/* Mic button with pulsing ring */}
      <div className="relative flex h-24 w-24 items-center justify-center">
        {isRecording && (
          <>
            {/* Outer expanding ring */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 rounded-full bg-red-400/40 animate-record-ring"
            />
            {/* Second ring, delayed for a layered effect */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 rounded-full bg-red-400/30 animate-record-ring [animation-delay:600ms]"
            />
          </>
        )}
        <button
          type="button"
          onClick={isRecording ? onStop : onStart}
          aria-label={isRecording ? 'Aufnahme stoppen' : 'Aufnahme starten'}
          aria-pressed={isRecording}
          className={cn(
            'relative z-10 flex h-20 w-20 items-center justify-center rounded-full shadow-lg transition-all focus:outline-none focus:ring-4',
            isRecording
              ? 'bg-red-500 shadow-red-200 hover:bg-red-600 focus:ring-red-200'
              : 'bg-gradient-to-br from-purple-500 to-pink-500 shadow-pink-200 hover:scale-105 hover:shadow-pink-300 focus:ring-purple-200'
          )}
        >
          {isRecording ? (
            <MicOff className="h-8 w-8 text-white" />
          ) : (
            <Mic className="h-8 w-8 text-white" />
          )}
        </button>
      </div>

      {/* Status + timer + waveform */}
      <div className="flex w-full flex-col items-center gap-3">
        <div className="flex items-center gap-2">
          {isRecording && (
            <span className="flex h-2 w-2 animate-pulse rounded-full bg-red-500" />
          )}
          <p
            className={cn(
              'text-base font-semibold transition-colors',
              isRecording ? 'text-red-600' : 'text-slate-900'
            )}
          >
            {isRecording ? 'Aufnahme läuft' : 'Aufnahme starten'}
          </p>
        </div>

        {/* Timer — reserved space so the layout doesn't jump when it appears. */}
        <div className="flex h-6 items-center">
          {isRecording ? (
            <span className="text-2xl font-bold tabular-nums text-slate-900">
              {formatDuration(recordingDuration)}
            </span>
          ) : (
            <span className="text-xs text-slate-500">
              Klicken Sie auf das Mikrofon und sprechen Sie auf Deutsch.
            </span>
          )}
        </div>

        {/* Waveform — only while recording. */}
        {isRecording && <Waveform />}
      </div>

      {/* Live transcript */}
      <div className="w-full space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-sm font-semibold text-slate-900">
            Transkript
          </Label>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 tabular-nums">
            <span>
              <span className="font-semibold text-slate-700">{wordCount}</span>{' '}
              {wordCount === 1 ? 'Wort' : 'Wörter'}
            </span>
            {hasTranscript && (
              <>
                <span className="text-slate-300">·</span>
                <button
                  type="button"
                  onClick={onReset}
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium text-slate-500 hover:bg-slate-100 hover:text-red-600"
                >
                  <X className="h-3 w-3" />
                  Transkript löschen
                </button>
              </>
            )}
          </div>
        </div>

        <div className="min-h-[140px] rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed">
          {hasTranscript ? (
            <>
              {/* Final, confirmed words: dark slate */}
              <span className="text-slate-900">{voiceText}</span>
              {interimText && (
                <span className="text-slate-400">
                  {voiceText ? ' ' : ''}
                  {interimText}
                </span>
              )}
            </>
          ) : (
            <span className="italic text-slate-400">
              Ihre Sprachnotiz erscheint hier in Echtzeit …
            </span>
          )}
        </div>

        {/* Subtle helper: legend for the two transcript colors. */}
        {hasTranscript && interimText && (
          <p className="flex items-center gap-3 text-[10px] text-slate-400">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-slate-900" />
              Erkannt
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-slate-300" />
              Wird erkannt …
            </span>
          </p>
        )}

        {/* Reset (also accessible when not recording) */}
        {voiceText && !isRecording && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-700"
          >
            <RotateCcw className="h-3 w-3" />
            Erneut starten
          </button>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Waveform visualiser (5 animated bars, staggered delays)
// ---------------------------------------------------------------------------

const WAVE_BAR_DELAYS = ['0ms', '120ms', '240ms', '360ms', '480ms'] as const

function Waveform() {
  return (
    <div
      role="presentation"
      aria-hidden
      className="flex h-8 items-center gap-1.5"
    >
      {WAVE_BAR_DELAYS.map((delay, idx) => (
        <span
          key={idx}
          style={{ animationDelay: delay }}
          className="block h-full w-1.5 origin-center rounded-full bg-gradient-to-b from-red-400 to-red-600 animate-wave-bar"
        />
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Type panel
// ---------------------------------------------------------------------------

interface TypePanelProps {
  value: string
  onChange: (value: string) => void
}

function TypePanel({ value, onChange }: TypePanelProps) {
  const wordCount = useMemo(() => countWords(value), [value])

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor="voice_text" className="text-sm font-semibold">
          Ihr Text
        </Label>
        <div className="flex items-center gap-1.5 text-xs text-slate-500 tabular-nums">
          <span>
            <span className="font-semibold text-slate-700">{wordCount}</span>{' '}
            {wordCount === 1 ? 'Wort' : 'Wörter'}
          </span>
          {value.length > 0 && (
            <>
              <span className="text-slate-300">·</span>
              <button
                type="button"
                onClick={() => onChange('')}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium text-slate-500 hover:bg-slate-100 hover:text-red-600"
              >
                <X className="h-3 w-3" />
                Transkript löschen
              </button>
            </>
          )}
        </div>
      </div>
      <Textarea
        id="voice_text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Tippen Sie Ihre Notiz hier ein – die KI poliert sie zu professionellem Deutsch …"
        rows={8}
        className="resize-none"
      />
      <p className="text-xs text-slate-500 tabular-nums">
        {value.trim().length} Zeichen
      </p>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Unsupported-browser banner
// ---------------------------------------------------------------------------

function UnsupportedBrowserBanner() {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
      <div className="text-sm">
        <p className="font-semibold text-amber-900">
          Ihr Browser unterstützt keine Sprachaufnahme
        </p>
        <p className="mt-1 text-amber-800">
          Bitte verwenden Sie <span className="font-semibold">Chrome</span> oder{' '}
          <span className="font-semibold">Edge</span>. Sie können Ihren Text
          alternativ direkt unten eingeben.
        </p>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Handoff buttons (Use in Review / Use in Social)
// ---------------------------------------------------------------------------

interface HandoffActionsProps {
  onUseInReview: () => void
  onUseInSocial: () => void
}

function HandoffActions({
  onUseInReview,
  onUseInSocial,
}: HandoffActionsProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-gradient-to-br from-purple-50 via-white to-pink-50 p-4">
      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-600">
        Text weiterverwenden
      </p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={onUseInReview}
          className="group flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-left text-sm font-medium text-slate-700 transition-all hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
            <Star className="h-4 w-4" />
          </span>
          <span className="flex-1">Als Review-Antwort verwenden</span>
          <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-700" />
        </button>
        <button
          type="button"
          onClick={onUseInSocial}
          className="group flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-left text-sm font-medium text-slate-700 transition-all hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-md"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-pink-100 text-pink-700">
            <Share2 className="h-4 w-4" />
          </span>
          <span className="flex-1">Als Social Post verwenden</span>
          <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-700" />
        </button>
      </div>
    </div>
  )
}
