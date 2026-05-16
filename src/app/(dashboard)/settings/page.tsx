import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Settings as SettingsIcon } from 'lucide-react'
import { auth, currentUser } from '@clerk/nextjs/server'
import { ensureUserInDb } from '@/lib/supabase'
import { SettingsClient } from './SettingsClient'

export const metadata: Metadata = {
  title: 'Einstellungen',
  description: 'Geschäftsprofil, Plan und Konto verwalten.',
}

export const dynamic = 'force-dynamic'

export default async function SettingsPage() {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const [clerkUser, supabaseUser] = await Promise.all([
    currentUser(),
    ensureUserInDb(userId),
  ])

  const clerkName = clerkUser
    ? [clerkUser.firstName, clerkUser.lastName]
        .filter(Boolean)
        .join(' ') || (clerkUser.username ?? null)
    : null

  // Prefer Clerk's auth-created timestamp (`createdAt` is a number in ms).
  // Fall back to the Supabase row's creation time so the UI always has
  // something to show, even on fresh accounts before sync has run.
  const memberSince =
    (clerkUser?.createdAt && new Date(clerkUser.createdAt).toISOString()) ||
    supabaseUser?.created_at ||
    null

  return (
    <div className="space-y-6">
      <header className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100">
          <SettingsIcon className="h-6 w-6 text-slate-700" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Einstellungen
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Geschäftsprofil, Plan und Konto verwalten.
          </p>
        </div>
      </header>

      <SettingsClient
        email={clerkUser?.primaryEmailAddress?.emailAddress ?? null}
        clerkName={clerkName}
        memberSince={memberSince}
        businessProfile={{
          business_name: supabaseUser?.business_name ?? '',
          industry: supabaseUser?.industry ?? null,
          city: supabaseUser?.city ?? '',
          owner_name: supabaseUser?.owner_name ?? '',
          phone: supabaseUser?.phone ?? '',
          website: supabaseUser?.website ?? '',
          description: supabaseUser?.description ?? '',
          google_business_url: supabaseUser?.google_business_url ?? '',
          logo_url: supabaseUser?.logo_url ?? null,
          default_tone: supabaseUser?.default_tone ?? null,
        }}
        plan={supabaseUser?.plan ?? 'free'}
        subscriptionStatus={supabaseUser?.subscription_status ?? null}
        hasStripeCustomer={Boolean(supabaseUser?.stripe_customer_id)}
        generationsUsed={supabaseUser?.generations_used ?? 0}
        generationsLimit={supabaseUser?.generations_limit ?? 5}
      />
    </div>
  )
}
