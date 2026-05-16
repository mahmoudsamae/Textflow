import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Star } from 'lucide-react'
import { auth } from '@clerk/nextjs/server'
import { ensureUserInDb } from '@/lib/supabase'
import { ReviewGenerator } from '@/components/generators/ReviewGenerator'

export const metadata: Metadata = {
  title: 'Review Antworten',
  description:
    'KI-generierte, professionelle Antworten auf Google-Bewertungen in Sekunden.',
}

export const dynamic = 'force-dynamic'

export default async function ReviewsPage() {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  // Pull the user's Settings profile so the generator can pre-fill the form
  // (business_name, industry, owner_name, default_tone).
  const supabaseUser = await ensureUserInDb(userId)

  return (
    <div className="space-y-6">
      <header className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-100">
          <Star className="h-6 w-6 fill-amber-400 text-amber-500" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Review Antworten
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Professionelle Antworten auf Google-Bewertungen in Sekunden – im
            passenden Ton für Ihr Geschäft.
          </p>
        </div>
      </header>

      <ReviewGenerator
        profile={{
          business_name: supabaseUser?.business_name ?? null,
          industry: supabaseUser?.industry ?? null,
          owner_name: supabaseUser?.owner_name ?? null,
          default_tone: supabaseUser?.default_tone ?? null,
        }}
      />
    </div>
  )
}
