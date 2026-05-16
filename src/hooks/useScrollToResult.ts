'use client'

import { useEffect, useRef } from 'react'

/**
 * Scrolls the returned ref into view whenever `output` transitions from empty
 * to non-empty.
 *
 * On mobile the form and result sections stack vertically, so the freshly
 * generated text would otherwise live below the fold. Auto-scrolling
 * surfaces it right after a successful generation. On desktop we only scroll
 * if the result is not already in the viewport, so users on wide screens
 * with side-by-side layouts aren't yanked around unexpectedly.
 */
export function useScrollToResult<T extends HTMLElement = HTMLDivElement>(
  output: string
) {
  const ref = useRef<T | null>(null)
  const wasEmpty = useRef(true)

  useEffect(() => {
    const hasOutput = output.trim().length > 0
    if (hasOutput && wasEmpty.current && ref.current) {
      // Defer one frame so the result element has been painted by the time
      // we measure / scroll.
      const id = window.requestAnimationFrame(() => {
        const el = ref.current
        if (!el) return

        // On desktop (>= md), bail out if the result is already visible.
        const isDesktop = window.matchMedia('(min-width: 768px)').matches
        if (isDesktop) {
          const rect = el.getBoundingClientRect()
          const fullyInView =
            rect.top >= 0 && rect.bottom <= window.innerHeight
          if (fullyInView) return
        }

        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
      return () => window.cancelAnimationFrame(id)
    }
    wasEmpty.current = !hasOutput
  }, [output])

  return ref
}
