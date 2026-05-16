/**
 * Simple in-memory rate limiter.
 *
 * Uses a fixed-window counter keyed by an arbitrary identifier (typically a
 * Clerk user id). Buckets reset when their window expires.
 *
 * Limitations:
 * - Per-process state. On serverless platforms with multiple instances
 *   (e.g. Vercel Functions) the limit applies per instance, not globally.
 *   For production-grade limiting, swap this out for Upstash Ratelimit /
 *   Redis-backed counters.
 * - Lazy cleanup only (stale buckets get overwritten on next access). The
 *   map size is bounded by the number of *recently active* keys, which is
 *   acceptable for normal usage.
 */

export interface RateLimitResult {
  /** True when the request is permitted. */
  allowed: boolean
  /** Remaining quota in the current window. */
  remaining: number
  /** Milliseconds until the current window resets. */
  resetIn: number
  /** The configured maximum for the window. */
  limit: number
}

interface Bucket {
  count: number
  windowStart: number
}

const buckets = new Map<string, Bucket>()

export interface RateLimitOptions {
  /** Maximum requests per window. */
  limit: number
  /** Window length in milliseconds. */
  windowMs: number
}

export function checkRateLimit(
  key: string,
  { limit, windowMs }: RateLimitOptions
): RateLimitResult {
  const now = Date.now()
  const bucket = buckets.get(key)

  if (!bucket || now - bucket.windowStart >= windowMs) {
    buckets.set(key, { count: 1, windowStart: now })
    return { allowed: true, remaining: limit - 1, resetIn: windowMs, limit }
  }

  if (bucket.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      resetIn: windowMs - (now - bucket.windowStart),
      limit,
    }
  }

  bucket.count += 1
  return {
    allowed: true,
    remaining: limit - bucket.count,
    resetIn: windowMs - (now - bucket.windowStart),
    limit,
  }
}

/** Test helper — clears all buckets. Not exported for general use. */
export function __resetRateLimitBuckets(): void {
  buckets.clear()
}
