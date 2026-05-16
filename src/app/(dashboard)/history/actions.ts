'use server'

import { revalidatePath } from 'next/cache'
import { auth } from '@clerk/nextjs/server'
import {
  createServerSupabaseClient,
  ensureUserInDb,
} from '@/lib/supabase'

export type ActionResult<T = void> =
  | ({ success: true } & (T extends void ? Record<never, never> : { data: T }))
  | { success: false; error: string }

const MAX_OUTPUT_LENGTH = 10_000

async function requireUser() {
  const { userId } = await auth()
  if (!userId) return null
  const user = await ensureUserInDb(userId)
  return user
}

// ---------------------------------------------------------------------------
// Single-item actions (existing API surface)
// ---------------------------------------------------------------------------

export async function toggleFavoriteAction(
  id: string,
  nextValue: boolean
): Promise<ActionResult> {
  const user = await requireUser()
  if (!user) return { success: false, error: 'UNAUTHORIZED' }

  const supabase = createServerSupabaseClient()
  const { error } = await supabase
    .from('generations')
    .update({ is_favorite: nextValue })
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) {
    console.error('[history/actions] toggle favorite failed', error)
    return { success: false, error: 'UPDATE_FAILED' }
  }

  revalidatePath('/history')
  revalidatePath('/dashboard')
  return { success: true }
}

export async function deleteGenerationAction(
  id: string
): Promise<ActionResult> {
  const user = await requireUser()
  if (!user) return { success: false, error: 'UNAUTHORIZED' }

  const supabase = createServerSupabaseClient()
  const { error } = await supabase
    .from('generations')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) {
    console.error('[history/actions] delete failed', error)
    return { success: false, error: 'DELETE_FAILED' }
  }

  revalidatePath('/history')
  revalidatePath('/dashboard')
  return { success: true }
}

/**
 * Persist a user-edited version of a generation's output text.
 *
 * Server-side checks:
 *   - Auth + ownership (via `user_id` filter in the UPDATE)
 *   - Non-empty input
 *   - Hard length cap (`MAX_OUTPUT_LENGTH`) to keep the DB row small and
 *     prevent accidental megabyte-pastes from blowing up the textarea.
 */
export async function updateGenerationAction(
  id: string,
  newOutput: string
): Promise<ActionResult> {
  const user = await requireUser()
  if (!user) return { success: false, error: 'UNAUTHORIZED' }

  const trimmed = newOutput.trim()
  if (trimmed.length === 0) {
    return { success: false, error: 'EMPTY_OUTPUT' }
  }
  if (trimmed.length > MAX_OUTPUT_LENGTH) {
    return { success: false, error: 'OUTPUT_TOO_LONG' }
  }

  const supabase = createServerSupabaseClient()
  const { error } = await supabase
    .from('generations')
    .update({ output: trimmed })
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) {
    console.error('[history/actions] update output failed', error)
    return { success: false, error: 'UPDATE_FAILED' }
  }

  revalidatePath('/history')
  revalidatePath('/dashboard')
  return { success: true }
}

// ---------------------------------------------------------------------------
// Bulk actions
// ---------------------------------------------------------------------------

const MAX_BULK_IDS = 200

/**
 * Hard-delete every selected generation, scoped to the current user. Uses
 * a single `.in('id', ids)` query so the round-trip is O(1) regardless of
 * selection size (Supabase handles the IN list server-side).
 */
export async function bulkDeleteGenerationsAction(
  ids: string[]
): Promise<ActionResult<{ deleted: number }>> {
  const user = await requireUser()
  if (!user) return { success: false, error: 'UNAUTHORIZED' }

  if (ids.length === 0) return { success: true, data: { deleted: 0 } }
  if (ids.length > MAX_BULK_IDS) {
    return { success: false, error: 'TOO_MANY_IDS' }
  }

  const supabase = createServerSupabaseClient()
  const { error, count } = await supabase
    .from('generations')
    .delete({ count: 'exact' })
    .in('id', ids)
    .eq('user_id', user.id)

  if (error) {
    console.error('[history/actions] bulk delete failed', error)
    return { success: false, error: 'DELETE_FAILED' }
  }

  revalidatePath('/history')
  revalidatePath('/dashboard')
  return { success: true, data: { deleted: count ?? 0 } }
}

/**
 * Flip `is_favorite` on every selected generation in one query. `nextValue`
 * lets the same action set true or false, so the UI can offer both "Als
 * Favorit markieren" and "Favorit entfernen" without two endpoints.
 */
export async function bulkToggleFavoriteAction(
  ids: string[],
  nextValue: boolean
): Promise<ActionResult<{ updated: number }>> {
  const user = await requireUser()
  if (!user) return { success: false, error: 'UNAUTHORIZED' }

  if (ids.length === 0) return { success: true, data: { updated: 0 } }
  if (ids.length > MAX_BULK_IDS) {
    return { success: false, error: 'TOO_MANY_IDS' }
  }

  const supabase = createServerSupabaseClient()
  const { error, count } = await supabase
    .from('generations')
    .update({ is_favorite: nextValue }, { count: 'exact' })
    .in('id', ids)
    .eq('user_id', user.id)

  if (error) {
    console.error('[history/actions] bulk favorite failed', error)
    return { success: false, error: 'UPDATE_FAILED' }
  }

  revalidatePath('/history')
  revalidatePath('/dashboard')
  return { success: true, data: { updated: count ?? 0 } }
}
