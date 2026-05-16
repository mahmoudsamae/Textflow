'use client'

import { usePathname } from 'next/navigation'

/**
 * Lightweight cross-route fade. We tie the wrapper's `key` to the pathname
 * so React unmounts and remounts the subtree on every navigation, which
 * makes the `animate-page-enter` keyframe play each time.
 *
 * Intentionally tiny — no framer-motion etc. — to keep the bundle small.
 * If the user has reduced-motion enabled, the animation still runs but is
 * imperceptibly fast thanks to a `motion-reduce:animate-none` modifier.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? ''
  return (
    <div key={pathname} className="animate-page-enter motion-reduce:animate-none">
      {children}
    </div>
  )
}
