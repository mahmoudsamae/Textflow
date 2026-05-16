'use client'

import dynamic from 'next/dynamic'

// Load Clerk's <SignIn /> on the client only. Clerk's widget renders different
// markup on the server vs. the client (it reads browser state like cookies and
// dark mode), which causes a React hydration mismatch on the auth pages.
// Disabling SSR for this component avoids the mismatch entirely.
const SignIn = dynamic(
  () => import('@clerk/nextjs').then((mod) => mod.SignIn),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[480px] w-full max-w-md items-center justify-center rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" />
      </div>
    ),
  }
)

export function ClerkSignInClient() {
  return (
    <SignIn
      path="/sign-in"
      routing="path"
      signUpUrl="/sign-up"
      forceRedirectUrl="/dashboard"
      fallbackRedirectUrl="/dashboard"
      appearance={{
        variables: {
          colorPrimary: '#2563eb',
          borderRadius: '0.5rem',
        },
      }}
    />
  )
}
