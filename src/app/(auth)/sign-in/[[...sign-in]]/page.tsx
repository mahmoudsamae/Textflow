import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { auth } from '@clerk/nextjs/server'
import { ClerkSignInClient } from '@/components/auth/ClerkSignInClient'

export const metadata: Metadata = {
  title: 'Anmelden',
  description: 'Melden Sie sich bei TextFlow.de an.',
}

export default async function SignInPage() {
  // Server-side guard: signed-in users skip the widget entirely.
  const { userId } = await auth()
  if (userId) {
    redirect('/dashboard')
  }

  return (
    <div className="flex justify-center">
      <ClerkSignInClient />
    </div>
  )
}
