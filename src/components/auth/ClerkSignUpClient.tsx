'use client'

import dynamic from 'next/dynamic'

// See ClerkSignInClient.tsx for the rationale behind the client-only dynamic
// import — same hydration mismatch applies to <SignUp />.
const SignUp = dynamic(
  () => import('@clerk/nextjs').then((mod) => mod.SignUp),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[480px] w-full max-w-md items-center justify-center rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" />
      </div>
    ),
  }
)

export function ClerkSignUpClient() {
  return (
    <SignUp
      path="/sign-up"
      routing="path"
      signInUrl="/sign-in"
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
