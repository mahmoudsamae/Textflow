import { createBrowserClient, createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { currentUser } from '@clerk/nextjs/server'
import type { User } from '@/types'

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

export function createServerSupabaseClient() {
  const cookieStore = cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Called from a Server Component without write access.
            // Safe to ignore when middleware refreshes sessions.
          }
        },
      },
    }
  )
}

export async function getUserFromClerkId(clerkId: string): Promise<User | null> {
  const supabase = createServerSupabaseClient()

  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('clerk_id', clerkId)
    .single()

  if (error || !data) return null
  return data as User
}

/**
 * Idempotent get-or-create: looks up the user by Clerk id, and if missing,
 * inserts a row using profile data from Clerk. This is a safety net so the
 * app works even when the Clerk webhook hasn't been wired up (typical in
 * local dev without ngrok).
 *
 * Safe to call on every dashboard request — the second+ calls are a single
 * SELECT.
 */
export async function ensureUserInDb(clerkId: string): Promise<User | null> {
  const existing = await getUserFromClerkId(clerkId)
  if (existing) return existing

  console.log(`[ensureUserInDb] no row for clerk_id=${clerkId}, creating…`)

  const clerkUser = await currentUser()
  if (!clerkUser) {
    console.error(
      `[ensureUserInDb] currentUser() returned null for clerk_id=${clerkId}`
    )
    return null
  }

  const supabase = createServerSupabaseClient()

  const email =
    clerkUser.emailAddresses.find((e) => e.id === clerkUser.primaryEmailAddressId)
      ?.emailAddress ?? clerkUser.emailAddresses[0]?.emailAddress

  if (!email) {
    console.error(
      `[ensureUserInDb] no email on Clerk user ${clerkId}; emailAddresses=${JSON.stringify(
        clerkUser.emailAddresses
      )}`
    )
    return null
  }

  const name =
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim() ||
    null

  // Use upsert with onConflict on clerk_id to avoid race conditions if two
  // requests hit this path concurrently.
  const { data, error } = await supabase
    .from('users')
    .upsert(
      {
        clerk_id: clerkId,
        email,
        name,
        plan: 'free',
        generations_used: 0,
        generations_limit: 5,
      },
      { onConflict: 'clerk_id', ignoreDuplicates: false }
    )
    .select('*')
    .single()

  if (error) {
    console.error(
      `[ensureUserInDb] upsert failed for clerk_id=${clerkId}: ${error.message} | code=${error.code} | details=${error.details}`
    )
    return null
  }

  console.log(`[ensureUserInDb] ✓ created user row id=${data.id} for clerk_id=${clerkId}`)
  return data as User
}

export async function incrementGenerations(userId: string): Promise<void> {
  const supabase = createServerSupabaseClient()

  const { data: user, error: fetchError } = await supabase
    .from('users')
    .select('generations_used')
    .eq('id', userId)
    .single()

  if (fetchError || !user) {
    throw new Error(
      `Failed to load user ${userId}: ${fetchError?.message ?? 'not found'}`
    )
  }

  const { error: updateError } = await supabase
    .from('users')
    .update({ generations_used: (user.generations_used ?? 0) + 1 })
    .eq('id', userId)

  if (updateError) {
    throw new Error(
      `Failed to increment generations for ${userId}: ${updateError.message}`
    )
  }
}
