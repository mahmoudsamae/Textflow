import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { FileText } from 'lucide-react'
import { auth, currentUser } from '@clerk/nextjs/server'
import { ensureUserInDb } from '@/lib/supabase'
import { AngebotGenerator } from '@/components/generators/AngebotGenerator'

export const metadata: Metadata = {
  title: 'Angebot Generator',
  description:
    'Professionelle Angebote für Ihre Kunden in Sekunden – fertig zum Versenden.',
}

export const dynamic = 'force-dynamic'

export default async function AngebotePage() {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  // Pull the user's Settings profile so we can pre-fill the form *and* embed
  // contact info (city, phone, email, website) into the generated PDF.
  const [clerkUser, supabaseUser] = await Promise.all([
    currentUser(),
    ensureUserInDb(userId),
  ])

  const email = clerkUser?.primaryEmailAddress?.emailAddress ?? null

  return (
    <div className="space-y-6">
      <header className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-100">
          <FileText className="h-6 w-6 text-blue-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Angebot Generator
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Strukturierte, professionelle Angebote für Ihre Kunden – inkl.
            MwSt., Gültigkeit und Unterschrift.
          </p>
        </div>
      </header>

      <AngebotGenerator
        profile={{
          business_name: supabaseUser?.business_name ?? null,
          owner_name: supabaseUser?.owner_name ?? null,
          city: supabaseUser?.city ?? null,
          phone: supabaseUser?.phone ?? null,
          website: supabaseUser?.website ?? null,
          email,
        }}
      />
    </div>
  )
}
