import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { auth } from '@clerk/nextjs/server'
import { ClerkSignUpClient } from '@/components/auth/ClerkSignUpClient'

export const metadata: Metadata = {
  title: 'Registrieren',
  description:
    'Erstellen Sie kostenlos Ihren TextFlow.de Account — keine Kreditkarte nötig.',
}

export default async function SignUpPage() {
  // Server-side guard: signed-in users skip the widget entirely.
  const { userId } = await auth()
  if (userId) {
    redirect('/dashboard')
  }

  return (
    <div className="flex justify-center">
      <ClerkSignUpClient />
    </div>
  )
}
