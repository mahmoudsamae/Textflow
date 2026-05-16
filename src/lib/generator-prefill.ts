/**
 * Cross-generator handoff via `sessionStorage`.
 *
 * The Voice generator can polish a dictated note into clean text, then send
 * the user to the Review or Social generator with that text pre-loaded.
 * Persisting through `sessionStorage` keeps the payload off the URL (where it
 * would be visible, length-limited and ugly) while still surviving the
 * client-side navigation that Next.js' `router.push` performs.
 *
 * Sessions are intentionally cleared on consume: a single pre-fill should
 * never silently re-apply if the user navigates back later. We also expire
 * stale entries after `PREFILL_TTL_MS` to avoid "ghost" text appearing in a
 * generator the user opened hours ago from a different tab.
 */

import type { GenerationType } from '@/types'

export type PrefillTarget = Extract<GenerationType, 'review' | 'social'>

/** Where the pre-fill came from. Drives the in-page notification copy. */
export type PrefillSource = 'voice'

interface PrefillPayload {
  source: PrefillSource
  text: string
  /** Unix ms timestamp at which the payload was stored. */
  ts: number
}

const STORAGE_KEY_PREFIX = 'textflow:prefill:'
const PREFILL_TTL_MS = 5 * 60 * 1000 // 5 minutes — generous, but not "forever"

function keyFor(target: PrefillTarget): string {
  return `${STORAGE_KEY_PREFIX}${target}`
}

/**
 * Store a pre-fill payload for the given target generator. Safe to call from
 * client-only code; no-ops if `sessionStorage` is unavailable (SSR, private
 * browsing modes, etc.).
 */
export function setPrefill(
  target: PrefillTarget,
  text: string,
  source: PrefillSource = 'voice'
): void {
  if (typeof window === 'undefined') return
  try {
    const payload: PrefillPayload = {
      source,
      text,
      ts: Date.now(),
    }
    window.sessionStorage.setItem(keyFor(target), JSON.stringify(payload))
  } catch (err) {
    console.warn('[generator-prefill] setItem failed', err)
  }
}

/**
 * Read and remove the pre-fill payload for the given target. Returns `null`
 * if no payload exists, the payload has expired, or storage is unavailable.
 *
 * The "consume on read" semantics are important: it prevents a stale payload
 * from re-applying if React StrictMode mounts twice or if the user reloads
 * the page.
 */
export function consumePrefill(
  target: PrefillTarget
): PrefillPayload | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(keyFor(target))
    if (!raw) return null

    // Remove eagerly — even if parsing fails, we don't want to leave a
    // poisoned entry behind.
    window.sessionStorage.removeItem(keyFor(target))

    const parsed = JSON.parse(raw) as Partial<PrefillPayload>
    if (
      typeof parsed.text !== 'string' ||
      typeof parsed.ts !== 'number' ||
      typeof parsed.source !== 'string'
    ) {
      return null
    }
    if (Date.now() - parsed.ts > PREFILL_TTL_MS) {
      return null
    }
    return parsed as PrefillPayload
  } catch (err) {
    console.warn('[generator-prefill] consume failed', err)
    return null
  }
}

/**
 * Human-readable description for the "Übernommen aus …" banner. Kept here so
 * every generator surfaces identical wording without copy-paste drift.
 */
export const PREFILL_SOURCE_LABEL: Record<PrefillSource, string> = {
  voice: 'Sprach-Notiz',
}
