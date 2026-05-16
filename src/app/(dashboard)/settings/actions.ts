'use server'

import { revalidatePath } from 'next/cache'
import { auth, clerkClient } from '@clerk/nextjs/server'
import {
  createServerSupabaseClient,
  ensureUserInDb,
} from '@/lib/supabase'
import { createPortalSession } from '@/lib/stripe'
import type { Industry, Tone } from '@/types'

export type ActionResult<T = void> =
  | ({ success: true } & (T extends void ? Record<never, never> : { data: T }))
  | { success: false; error: string }

// ---------------------------------------------------------------------------
// Constants — kept in sync with the Supabase check constraints + frontend.
// ---------------------------------------------------------------------------

const MAX_DESCRIPTION_LENGTH = 300
const MAX_LOGO_BYTES = 5 * 1024 * 1024 // 5 MB, applied to base64 source bytes
// Allow a generous payload margin: base64 encoding inflates size ~33%, so a
// 5 MB image is ~6.7 MB as a data URL.
const MAX_LOGO_DATA_URL_CHARS = Math.ceil((MAX_LOGO_BYTES * 4) / 3) + 256

const ALLOWED_TONES: Tone[] = ['formal', 'friendly', 'professional']

// ---------------------------------------------------------------------------
// Business profile
// ---------------------------------------------------------------------------

export interface BusinessProfileInput {
  business_name?: string
  industry?: Industry | null
  city?: string
  owner_name?: string
  phone?: string
  website?: string
  description?: string
  google_business_url?: string
  /**
   * Either a data URL ("data:image/png;base64,...") to upload, or `null` to
   * clear the logo, or `undefined` to leave the existing value unchanged.
   */
  logo_url?: string | null
  /**
   * Either a tone to set as default, or `null` to clear, or `undefined` to
   * leave unchanged.
   */
  default_tone?: Tone | null
}

function emptyToNull(value: string | undefined): string | null | undefined {
  if (value === undefined) return undefined
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

export async function updateBusinessProfileAction(
  input: BusinessProfileInput
): Promise<ActionResult> {
  const { userId } = await auth()
  if (!userId) return { success: false, error: 'UNAUTHORIZED' }

  const user = await ensureUserInDb(userId)
  if (!user) return { success: false, error: 'USER_NOT_FOUND' }

  // Build the update payload using sparse semantics so each field can be
  // either "explicitly cleared" (null), "set to a value", or "left alone"
  // (undefined → key omitted entirely from the update).
  const update: Record<string, string | null> = {}

  const assign = (key: string, value: string | null | undefined) => {
    if (value !== undefined) update[key] = value
  }

  assign('business_name', emptyToNull(input.business_name))
  assign('city', emptyToNull(input.city))
  assign('owner_name', emptyToNull(input.owner_name))
  assign('phone', emptyToNull(input.phone))
  assign('website', emptyToNull(input.website))
  assign('google_business_url', emptyToNull(input.google_business_url))

  // Description: trim + length cap.
  if (input.description !== undefined) {
    const trimmed = input.description.trim()
    if (trimmed.length > MAX_DESCRIPTION_LENGTH) {
      return { success: false, error: 'DESCRIPTION_TOO_LONG' }
    }
    update.description = trimmed.length > 0 ? trimmed : null
  }

  // Industry: explicit null support.
  if (input.industry !== undefined) update.industry = input.industry

  // Default tone: validate against allowed set.
  if (input.default_tone !== undefined) {
    if (input.default_tone === null) {
      update.default_tone = null
    } else if (ALLOWED_TONES.includes(input.default_tone)) {
      update.default_tone = input.default_tone
    } else {
      return { success: false, error: 'INVALID_TONE' }
    }
  }

  // Logo: validate data URL shape + size before persisting.
  if (input.logo_url !== undefined) {
    if (input.logo_url === null || input.logo_url.length === 0) {
      update.logo_url = null
    } else {
      if (!input.logo_url.startsWith('data:image/')) {
        return { success: false, error: 'INVALID_LOGO' }
      }
      if (input.logo_url.length > MAX_LOGO_DATA_URL_CHARS) {
        return { success: false, error: 'LOGO_TOO_LARGE' }
      }
      update.logo_url = input.logo_url
    }
  }

  if (Object.keys(update).length === 0) {
    // Nothing to do — treat as success so the UI stays simple.
    return { success: true }
  }

  const supabase = createServerSupabaseClient()
  const { error } = await supabase
    .from('users')
    .update(update)
    .eq('id', user.id)

  if (error) {
    console.error('[settings/actions] update profile failed', error)
    return { success: false, error: 'UPDATE_FAILED' }
  }

  revalidatePath('/settings')
  revalidatePath('/dashboard')
  return { success: true }
}

// ---------------------------------------------------------------------------
// Stripe portal (existing)
// ---------------------------------------------------------------------------

export async function createPortalSessionAction(): Promise<
  ActionResult<{ url: string }>
> {
  const { userId } = await auth()
  if (!userId) return { success: false, error: 'UNAUTHORIZED' }

  const user = await ensureUserInDb(userId)
  if (!user) return { success: false, error: 'USER_NOT_FOUND' }
  if (!user.stripe_customer_id) {
    return { success: false, error: 'NO_STRIPE_CUSTOMER' }
  }

  try {
    const url = await createPortalSession(user.stripe_customer_id)
    return { success: true, data: { url } }
  } catch (err) {
    console.error('[settings/actions] portal session failed', err)
    return { success: false, error: 'PORTAL_FAILED' }
  }
}

// ---------------------------------------------------------------------------
// Danger zone
// ---------------------------------------------------------------------------

export async function deleteAllDataAction(): Promise<ActionResult> {
  const { userId } = await auth()
  if (!userId) return { success: false, error: 'UNAUTHORIZED' }

  const user = await ensureUserInDb(userId)
  if (!user) return { success: false, error: 'USER_NOT_FOUND' }

  const supabase = createServerSupabaseClient()

  // Delete generations + business profiles. Keep the user row so the account
  // continues to exist (limit, plan, Stripe links etc remain intact).
  const [gens, profiles] = await Promise.all([
    supabase.from('generations').delete().eq('user_id', user.id),
    supabase.from('business_profiles').delete().eq('user_id', user.id),
  ])

  if (gens.error || profiles.error) {
    console.error(
      '[settings/actions] delete-all failed',
      gens.error,
      profiles.error
    )
    return { success: false, error: 'DELETE_FAILED' }
  }

  // Reset usage counter so the user starts fresh on free.
  await supabase
    .from('users')
    .update({ generations_used: 0 })
    .eq('id', user.id)

  revalidatePath('/settings')
  revalidatePath('/dashboard')
  revalidatePath('/history')
  return { success: true }
}

/**
 * Permanently delete the user's Clerk account *and* their Supabase row.
 *
 * Order matters:
 *   1. Wipe Supabase data first (generations, profiles, user row). The
 *      `on delete cascade` on child tables handles dependents automatically
 *      when we delete the user row, but we delete children explicitly for
 *      clarity and to never leave orphans if the cascade has been altered.
 *   2. Delete the Clerk user. This signs them out across all sessions and
 *      revokes future logins. Even if this step fails, their data is gone.
 */
export async function deleteAccountAction(): Promise<ActionResult> {
  const { userId } = await auth()
  if (!userId) return { success: false, error: 'UNAUTHORIZED' }

  const user = await ensureUserInDb(userId)
  if (!user) return { success: false, error: 'USER_NOT_FOUND' }

  const supabase = createServerSupabaseClient()

  // 1. Supabase: drop dependent rows then the user row.
  const [gens, profiles] = await Promise.all([
    supabase.from('generations').delete().eq('user_id', user.id),
    supabase.from('business_profiles').delete().eq('user_id', user.id),
  ])
  if (gens.error || profiles.error) {
    console.error(
      '[settings/actions] deleteAccount: dependent delete failed',
      gens.error,
      profiles.error
    )
    return { success: false, error: 'DELETE_DEPENDENTS_FAILED' }
  }

  const { error: userDeleteError } = await supabase
    .from('users')
    .delete()
    .eq('id', user.id)

  if (userDeleteError) {
    console.error(
      '[settings/actions] deleteAccount: user row delete failed',
      userDeleteError
    )
    return { success: false, error: 'DELETE_USER_ROW_FAILED' }
  }

  // 2. Clerk: remove the auth account. In v6 `clerkClient` is a function
  //    returning a promise.
  try {
    const client = await clerkClient()
    await client.users.deleteUser(userId)
  } catch (err) {
    console.error('[settings/actions] deleteAccount: Clerk delete failed', err)
    // Supabase data is already gone, but Clerk still owns the auth account.
    // Surface a distinct error so the UI can ask the user to sign out + retry.
    return { success: false, error: 'CLERK_DELETE_FAILED' }
  }

  return { success: true }
}
