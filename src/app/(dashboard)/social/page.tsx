import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Share2 } from 'lucide-react'
import { auth } from '@clerk/nextjs/server'
import { ensureUserInDb } from '@/lib/supabase'
import { SocialGenerator } from '@/components/generators/SocialGenerator'

export const metadata: Metadata = {
  title: 'Social Media Posts',
  description:
    'Ansprechende Social-Media-Posts für Instagram und Facebook – mit Hashtags und Call-to-Action.',
}

export const dynamic = 'force-dynamic'

export default async function SocialPage() {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  // Pre-fill business_name, industry, city and default_tone from Settings.
  const supabaseUser = await ensureUserInDb(userId)

  return (
    <div className="space-y-6">
      <header className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-pink-100">
          <Share2 className="h-6 w-6 text-pink-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Social Media Posts
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Posts mit Aufmerksamkeit, Mehrwert und Hashtags – passend für
            Instagram, Facebook oder beide.
          </p>
        </div>
      </header>

      <SocialGenerator
        profile={{
          business_name: supabaseUser?.business_name ?? null,
          industry: supabaseUser?.industry ?? null,
          city: supabaseUser?.city ?? null,
          default_tone: supabaseUser?.default_tone ?? null,
        }}
      />
    </div>
  )
}
