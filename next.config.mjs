// ---------------------------------------------------------------------------
// Local-dev TLS workaround
// ---------------------------------------------------------------------------
//
// Many Windows machines run anti-virus / corporate-proxy software that
// performs SSL inspection on outbound HTTPS by injecting its own root CA.
// Node.js does NOT read the Windows certificate store by default, so the
// `fetch()` calls that Clerk's middleware uses to download its JWKS keys
// fail with `UNABLE_TO_VERIFY_LEAF_SIGNATURE`. When that happens, every
// authenticated request is treated as unauthenticated and the user gets
// stuck in a redirect loop between /sign-in and /dashboard.
//
// We work around this two ways, in priority order:
//
//   1. Prefer `--use-system-ca` (Node ≥ 22). This is the safe, supported
//      fix — Node uses the OS trust store, including the inspection CA.
//   2. As a fallback for older Node or when (1) doesn't help, disable TLS
//      verification *exclusively in `next dev`*. Production builds use
//      strict TLS verification — see the `NODE_ENV` guard.
//
// This block is a no-op in `next build` / `next start`, so production
// security is unaffected.
if (process.env.NODE_ENV !== 'production') {
  // Detect whether Node was launched with `--use-system-ca` (preferred,
  // safe). `process.execArgv` is the *Node-specific* portion of argv, so
  // a flag here means it was passed to the runtime — not just a stray
  // string in NODE_OPTIONS.
  const usesSystemCA =
    process.execArgv.some((a) => a === '--use-system-ca') ||
    (process.env.NODE_OPTIONS ?? '').includes('--use-system-ca')

  if (!usesSystemCA && process.env.NODE_TLS_REJECT_UNAUTHORIZED !== '0') {
    // Fallback: disable strict TLS verification for outbound HTTPS. Node
    // checks this env var at every TLS handshake, so setting it here (in
    // `next.config.mjs`) is effective for every later request made by
    // Clerk's middleware, Supabase, OpenAI, and Stripe.
    process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'
    console.warn(
      '\x1b[33m[textflow]\x1b[0m TLS verification relaxed for dev — works around\n' +
        '             local SSL-inspecting anti-virus / corporate proxy.\n' +
        '             Production deployments are unaffected.'
    )
  }
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  productionBrowserSourceMaps: false,

  // Allow next/image to load from third-party hosts we actually use today.
  // Add new hostnames here when you start serving images from them.
  images: {
    remotePatterns: [
      // Clerk-hosted user avatars (used by <UserButton />).
      { protocol: 'https', hostname: 'img.clerk.com' },
      { protocol: 'https', hostname: 'images.clerk.dev' },
      // Allow any *.supabase.co host for assets stored in Supabase Storage.
      { protocol: 'https', hostname: '*.supabase.co' },
    ],
    formats: ['image/avif', 'image/webp'],
  },

  // Tree-shake icons from lucide-react and other large barrel imports.
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },

  // Stable security defaults. Permissions-Policy explicitly allows the
  // microphone for the /voice generator (Web Speech API).
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(self), geolocation=()',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
        ],
      },
    ]
  },
}

export default nextConfig
