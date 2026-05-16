'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

// ---------------------------------------------------------------------------
// Web Speech API type declarations
//
// The Web Speech API is not part of lib.dom.d.ts in TypeScript. We declare
// the minimal shape we use so consumers don't need to cast through `unknown`.
// These declarations are global so any other client component can rely on
// `window.SpeechRecognition` / `window.webkitSpeechRecognition` being typed.
// ---------------------------------------------------------------------------

interface SpeechRecognitionAlternative {
  readonly transcript: string
  readonly confidence: number
}

interface SpeechRecognitionResult {
  readonly isFinal: boolean
  readonly length: number
  readonly [index: number]: SpeechRecognitionAlternative
}

interface SpeechRecognitionResultList {
  readonly length: number
  readonly [index: number]: SpeechRecognitionResult
}

interface SpeechRecognitionEvent extends Event {
  readonly resultIndex: number
  readonly results: SpeechRecognitionResultList
}

interface SpeechRecognitionErrorEvent extends Event {
  readonly error: string
  readonly message?: string
}

interface SpeechRecognition extends EventTarget {
  continuous: boolean
  interimResults: boolean
  lang: string
  maxAlternatives: number
  start(): void
  stop(): void
  abort(): void
  onresult: ((event: SpeechRecognitionEvent) => void) | null
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null
  onend: ((event: Event) => void) | null
  onstart: ((event: Event) => void) | null
}

interface SpeechRecognitionConstructor {
  new (): SpeechRecognition
}

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor
    webkitSpeechRecognition?: SpeechRecognitionConstructor
  }
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export interface UseVoiceReturn {
  isRecording: boolean
  transcript: string
  isSupported: boolean
  startRecording: () => void
  stopRecording: () => void
  resetTranscript: () => void
  error: string | null
}

const DEFAULT_LANG = 'de-DE'

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null
}

function germanErrorMessage(code: string): string | null {
  switch (code) {
    // 'aborted' is fired on user-initiated stop/abort and is not an error.
    case 'aborted':
      return null
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Mikrofonzugriff verweigert. Bitte in den Browser-Einstellungen erlauben.'
    case 'no-speech':
      return 'Keine Sprache erkannt – bitte lauter oder näher am Mikrofon sprechen.'
    case 'audio-capture':
      return 'Kein Mikrofon gefunden.'
    case 'network':
      return 'Netzwerkfehler bei der Spracherkennung.'
    case 'language-not-supported':
      return 'Deutsch wird von Ihrem Browser für die Spracherkennung nicht unterstützt.'
    default:
      return `Fehler bei der Spracherkennung (${code}).`
  }
}

/**
 * useVoice
 *
 * Wraps the browser Web Speech API for live German dictation.
 * - `transcript` exposes accumulated final text plus the current
 *   interim chunk in a single string.
 * - `isSupported` is `false` during SSR and on browsers without
 *   `SpeechRecognition` (e.g. Firefox).
 * - The hook aborts recognition on unmount and cleans up handlers.
 */
export function useVoice(): UseVoiceReturn {
  const [isSupported, setIsSupported] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [error, setError] = useState<string | null>(null)

  const recognitionRef = useRef<SpeechRecognition | null>(null)
  const finalTranscriptRef = useRef('')

  useEffect(() => {
    setIsSupported(getSpeechRecognitionCtor() !== null)
  }, [])

  const teardown = useCallback(() => {
    const recognition = recognitionRef.current
    if (!recognition) return
    recognition.onresult = null
    recognition.onerror = null
    recognition.onend = null
    recognition.onstart = null
    try {
      recognition.abort()
    } catch {
      /* noop */
    }
    recognitionRef.current = null
  }, [])

  useEffect(() => {
    return () => {
      teardown()
    }
  }, [teardown])

  const startRecording = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor()
    if (!Ctor) {
      setError(
        'Spracherkennung wird von diesem Browser nicht unterstützt. Bitte verwenden Sie Chrome, Edge oder Safari.'
      )
      return
    }

    // Cancel any previous session before starting a new one.
    teardown()

    const recognition = new Ctor()
    recognition.lang = DEFAULT_LANG
    recognition.continuous = true
    recognition.interimResults = true

    recognition.onresult = (event) => {
      let interim = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i]
        const piece = result[0]?.transcript ?? ''
        if (result.isFinal) {
          finalTranscriptRef.current = (
            finalTranscriptRef.current + ' ' + piece
          ).trim()
        } else {
          interim += piece
        }
      }
      const merged = interim
        ? `${finalTranscriptRef.current} ${interim}`.trim()
        : finalTranscriptRef.current
      setTranscript(merged)
    }

    recognition.onerror = (event) => {
      const msg = germanErrorMessage(event.error)
      if (msg) setError(msg)
      setIsRecording(false)
    }

    recognition.onend = () => {
      setIsRecording(false)
    }

    recognitionRef.current = recognition
    setError(null)

    try {
      recognition.start()
      setIsRecording(true)
    } catch (err) {
      console.error('[useVoice] failed to start recognition', err)
      setError('Aufnahme konnte nicht gestartet werden.')
      teardown()
    }
  }, [teardown])

  const stopRecording = useCallback(() => {
    const recognition = recognitionRef.current
    if (!recognition) return
    try {
      recognition.stop()
    } catch (err) {
      console.error('[useVoice] failed to stop recognition', err)
    }
  }, [])

  const resetTranscript = useCallback(() => {
    teardown()
    finalTranscriptRef.current = ''
    setTranscript('')
    setIsRecording(false)
    setError(null)
  }, [teardown])

  return {
    isRecording,
    transcript,
    isSupported,
    startRecording,
    stopRecording,
    resetTranscript,
    error,
  }
}
