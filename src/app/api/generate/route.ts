import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import {
  generateWithAI,
  buildReviewPrompt,
  buildAngebotPrompt,
  buildSocialPrompt,
  buildVoicePrompt,
  buildComplaintPrompt,
  buildEmailPrompt,
  AIError,
} from '@/lib/ai'
import {
  createServerSupabaseClient,
  ensureUserInDb,
  incrementGenerations,
} from '@/lib/supabase'
import { checkRateLimit } from '@/lib/rate-limit'
import type {
  GenerateRequest,
  GenerateResponse,
  ReviewData,
  AngebotData,
  SocialData,
  VoiceData,
  ComplaintData,
  EmailData,
} from '@/types'

export const runtime = 'nodejs'

const RATE_LIMIT_PER_MINUTE = 10
const RATE_LIMIT_WINDOW_MS = 60_000

function jsonError(
  error: string,
  status: number,
  init?: { headers?: Record<string, string> }
) {
  const body: GenerateResponse = { success: false, error }
  return NextResponse.json(body, { status, headers: init?.headers })
}

function jsonSuccess(
  output: string,
  generations_remaining: number,
  init?: { headers?: Record<string, string> }
) {
  const body: GenerateResponse = {
    success: true,
    output,
    generations_remaining,
  }
  return NextResponse.json(body, { status: 200, headers: init?.headers })
}

function rateLimitHeaders(remaining: number, resetMs: number) {
  return {
    'X-RateLimit-Limit': String(RATE_LIMIT_PER_MINUTE),
    'X-RateLimit-Remaining': String(Math.max(0, remaining)),
    'X-RateLimit-Reset': String(Math.ceil(resetMs / 1000)),
  }
}

export async function POST(req: Request) {
  // 1. Auth — Clerk session required.
  const { userId: clerkUserId } = await auth()
  if (!clerkUserId) {
    return jsonError('UNAUTHORIZED', 401)
  }

  // 1b. Rate limit — 10 requests per minute per user.
  const rl = checkRateLimit(`generate:${clerkUserId}`, {
    limit: RATE_LIMIT_PER_MINUTE,
    windowMs: RATE_LIMIT_WINDOW_MS,
  })
  if (!rl.allowed) {
    const retryAfter = Math.ceil(rl.resetIn / 1000)
    return jsonError('RATE_LIMITED', 429, {
      headers: {
        ...rateLimitHeaders(0, rl.resetIn),
        'Retry-After': String(retryAfter),
      },
    })
  }

  // 2. Parse body.
  let body: GenerateRequest
  try {
    body = (await req.json()) as GenerateRequest
  } catch {
    return jsonError('INVALID_BODY', 400)
  }

  if (
    !body ||
    typeof body !== 'object' ||
    typeof body.type !== 'string' ||
    body.data == null ||
    typeof body.data !== 'object'
  ) {
    return jsonError('INVALID_BODY', 400)
  }

  // 3. Look up (or auto-create) the Supabase user by Clerk id.
  const user = await ensureUserInDb(clerkUserId)
  if (!user) {
    console.error(
      `[generate] no supabase user found for clerk_id=${clerkUserId} and could not auto-create`
    )
    return jsonError('USER_NOT_FOUND', 404)
  }

  // 4. Quota check — free plan only.
  if (user.plan === 'free' && user.generations_used >= user.generations_limit) {
    return jsonError('LIMIT_REACHED', 403)
  }

  // 5. Build prompts based on type.
  let prompts: { system: string; user: string }
  try {
    switch (body.type) {
      case 'review':
        prompts = buildReviewPrompt(body.data as ReviewData)
        break
      case 'angebot':
        prompts = buildAngebotPrompt(body.data as AngebotData)
        break
      case 'social':
        prompts = buildSocialPrompt(body.data as SocialData)
        break
      case 'voice':
        prompts = buildVoicePrompt(body.data as VoiceData)
        break
      case 'complaint':
        prompts = buildComplaintPrompt(body.data as ComplaintData)
        break
      case 'email':
        prompts = buildEmailPrompt(body.data as EmailData)
        break
      case 'whatsapp':
        return jsonError('UNSUPPORTED_TYPE', 400)
      default:
        return jsonError('UNSUPPORTED_TYPE', 400)
    }
  } catch (err) {
    console.error('[generate] prompt builder error', err)
    return jsonError('GENERATION_FAILED', 500)
  }

  // 6. Call the AI provider.
  let output: string
  try {
    output = await generateWithAI(prompts.system, prompts.user)
  } catch (err) {
    console.error('[generate] AI API error', err)
    if (err instanceof AIError) {
      // Map billing/auth errors to specific codes so the client can show a
      // helpful message instead of a generic failure.
      switch (err.code) {
        case 'INSUFFICIENT_CREDITS':
          return jsonError('INSUFFICIENT_CREDITS', 402)
        case 'INVALID_API_KEY':
          return jsonError('AI_NOT_CONFIGURED', 503)
        case 'RATE_LIMITED':
          return jsonError('AI_RATE_LIMITED', 429)
      }
    }
    return jsonError('GENERATION_FAILED', 502)
  }

  // 7. Persist the generation. 8. Increment usage.
  const dataWithTone = body.data as { tone?: string }
  const toneValue = body.tone ?? dataWithTone.tone ?? null

  try {
    const supabase = createServerSupabaseClient()
    const { error: insertError } = await supabase.from('generations').insert({
      user_id: user.id,
      type: body.type,
      input: body.data as unknown as Record<string, unknown>,
      output,
      tone: toneValue,
      is_favorite: false,
    })
    if (insertError) {
      console.error('[generate] failed to save generation row', insertError)
      return jsonError('GENERATION_FAILED', 500)
    }

    await incrementGenerations(user.id)
  } catch (err) {
    console.error('[generate] persistence error', err)
    return jsonError('GENERATION_FAILED', 500)
  }

  // 9. Return result + remaining quota.
  const remaining =
    user.plan === 'free'
      ? Math.max(0, user.generations_limit - user.generations_used - 1)
      : -1

  return jsonSuccess(output, remaining, {
    headers: rateLimitHeaders(rl.remaining, rl.resetIn),
  })
}
