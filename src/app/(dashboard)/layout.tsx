import { redirect } from 'next/navigation'
import { auth } from '@clerk/nextjs/server'
import { Sidebar } from '@/components/layout/Sidebar'
import { PageTransition } from '@/components/layout/PageTransition'
import { ensureUserInDb } from '@/lib/supabase'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { userId } = await auth()
  if (!userId) {
    redirect('/sign-in')
  }

  // Auto-sync the Clerk user into our Supabase `users` table on first visit.
  // This is a safety net so the app works even when the Clerk webhook isn't
  // wired up (typical for local dev without an ngrok tunnel).
  const user = await ensureUserInDb(userId)

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar
        plan={user?.plan ?? 'free'}
        generationsUsed={user?.generations_used ?? 0}
        generationsLimit={user?.generations_limit ?? 5}
      />
      <main className="flex-1 overflow-y-auto bg-slate-50 px-4 pt-[calc(3.5rem+1rem)] pb-[calc(4rem+env(safe-area-inset-bottom))] md:ml-[260px] md:p-8">
        <PageTransition>{children}</PageTransition>
      </main>
    </div>
  )
}
