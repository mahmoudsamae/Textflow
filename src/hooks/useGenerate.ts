'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { GenerateRequest, GenerateResponse } from '@/types'

export interface UseGenerateReturn {
  generate: (request: GenerateRequest) => Promise<void>
  output: string | null
  isLoading: boolean
  error: string | null
  isLimitReached: boolean
  generationsRemaining: number | null
  reset: () => void
}

const LIMIT_ERROR_CODE = 'LIMIT_REACHED'
const GENERIC_ERROR_MESSAGE =
  'Etwas ist schiefgelaufen. Bitte versuchen Sie es erneut.'

// Map server error codes to user-facing German messages so the UI surfaces
// the real reason a generation failed (e.g. billing) instead of a generic
// "Generierung fehlgeschlagen".
const ERROR_MESSAGES: Record<string, string> = {
  INSUFFICIENT_CREDITS:
    'Das KI-Konto hat kein Guthaben mehr. Bitte den Administrator kontaktieren.',
  AI_NOT_CONFIGURED:
    'KI-Dienst ist nicht konfiguriert. Bitte den Administrator kontaktieren.',
  AI_RATE_LIMITED:
    'KI-Dienst ist gerade ausgelastet. Bitte in ein paar Minuten erneut versuchen.',
  RATE_LIMITED:
    'Zu viele Anfragen. Bitte einen Moment warten und erneut versuchen.',
  USER_NOT_FOUND:
    'Ihr Konto konnte nicht geladen werden. Bitte einmal abmelden und wieder anmelden.',
  UNAUTHORIZED:
    'Sitzung abgelaufen. Bitte erneut anmelden.',
  GENERATION_FAILED: GENERIC_ERROR_MESSAGE,
  INVALID_BODY: 'Eingabe ist ungültig. Bitte das Formular überprüfen.',
  UNSUPPORTED_TYPE: 'Dieser Generator-Typ wird nicht unterstützt.',
}

/**
 * useGenerate
 *
 * Encapsulates the lifecycle for a POST /api/generate request:
 * loading state, output, error message, free-plan limit detection
 * and the remaining-quota counter from the server response.
 *
 * Calling `generate` again while a request is in flight cancels
 * the previous one. The hook also aborts any pending request on
 * unmount, so it is safe to use in unmounting components.
 */
export function useGenerate(): UseGenerateReturn {
  const [output, setOutput] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isLimitReached, setIsLimitReached] = useState(false)
  const [generationsRemaining, setGenerationsRemaining] = useState<
    number | null
  >(null)

  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  const reset = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    setOutput(null)
    setIsLoading(false)
    setError(null)
    setIsLimitReached(false)
    setGenerationsRemaining(null)
  }, [])

  const generate = useCallback(async (request: GenerateRequest) => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setIsLoading(true)
    setError(null)
    setIsLimitReached(false)
    setOutput(null)

    let response: Response
    try {
      response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
        signal: controller.signal,
      })
    } catch (err) {
      if ((err as Error).name === 'AbortError') return
      if (controller.signal.aborted) return
      setError(GENERIC_ERROR_MESSAGE)
      setIsLoading(false)
      return
    }

    if (controller.signal.aborted) return

    let data: GenerateResponse | null = null
    try {
      data = (await response.json()) as GenerateResponse
    } catch {
      // ignored — handled below as a generic failure
    }

    if (controller.signal.aborted) return

    // Limit-reached path: surface dedicated flag so the UI can open
    // an upgrade modal instead of a plain error toast.
    if (response.status === 403 && data?.error === LIMIT_ERROR_CODE) {
      setIsLimitReached(true)
      setIsLoading(false)
      if (typeof data.generations_remaining === 'number') {
        setGenerationsRemaining(data.generations_remaining)
      }
      return
    }

    if (!response.ok || !data?.success || typeof data.output !== 'string') {
      const code = data?.error
      const message =
        (code && ERROR_MESSAGES[code]) || code || GENERIC_ERROR_MESSAGE
      setError(message)
      setIsLoading(false)
      return
    }

    setOutput(data.output)
    if (typeof data.generations_remaining === 'number') {
      setGenerationsRemaining(data.generations_remaining)
    }
    setIsLoading(false)
  }, [])

  return {
    generate,
    output,
    isLoading,
    error,
    isLimitReached,
    generationsRemaining,
    reset,
  }
}
