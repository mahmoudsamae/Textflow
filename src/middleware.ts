import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'

const isPublicRoute = createRouteMatcher([
  '/',
  '/sign-in(.*)',
  '/sign-up(.*)',
  // Legal / static pages must always be accessible (linked from footer).
  '/datenschutz',
  '/impressum',
  '/agb',
  // Webhooks are POSTed by external services with their own signature
  // verification. They have no Clerk session and must skip auth.protect().
  '/api/stripe/webhook',
  '/api/user/sync',
])

export default clerkMiddleware(
  async (auth, req) => {
    if (!isPublicRoute(req)) {
      await auth.protect()
    }
  },
  {
    // Tolerate up to 10 minutes of clock skew between the developer's local
    // machine and Clerk's servers. Without this, a slow system clock causes
    // every Clerk JWT to look "not yet valid" and the middleware throws,
    // which Next.js surfaces as a 404 on every protected route.
    clockSkewInMs: 10 * 60 * 1000,
  }
)

export const config = {
  matcher: [
    // Skip Next.js internals and static files (anything with a file extension),
    // unless referenced in search params.
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run middleware for API and tRPC routes.
    '/(api|trpc)(.*)',
  ],
}
