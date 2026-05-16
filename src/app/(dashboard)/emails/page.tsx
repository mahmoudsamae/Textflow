import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Mail } from 'lucide-react'
import { auth } from '@clerk/nextjs/server'
import { ensureUserInDb } from '@/lib/supabase'
import { EmailGenerator } from '@/components/generators/EmailGenerator'

export const metadata: Metadata = {
  title: 'E-Mail Generator',
  description:
    'Professionelle Geschäfts-E-Mails für deutsche Kleinunternehmen – fertig formuliert in Sekunden.',
}

export const dynamic = 'force-dynamic'

export default async function EmailsPage() {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  // Pull the user's Settings profile so the generator can pre-fill the form
  // (business_name + default_tone). Other fields stay manual since they're
  // recipient-specific.
  const supabaseUser = await ensureUserInDb(userId)

  return (
    <div className="space-y-6">
      <header className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-100">
          <Mail className="h-6 w-6 text-emerald-700" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            E-Mail Generator
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Professionelle Geschäfts-E-Mails – mit passendem Betreff, Anrede,
            Haupttext und Abschluss.
          </p>
        </div>
      </header>

      <EmailGenerator
        profile={{
          business_name: supabaseUser?.business_name ?? null,
          default_tone: supabaseUser?.default_tone ?? null,
        }}
      />
    </div>
  )
}
