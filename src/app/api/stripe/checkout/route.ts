import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createCheckoutSession, PLANS } from '@/lib/stripe'
import { ensureUserInDb } from '@/lib/supabase'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  const { userId: clerkUserId } = await auth()
  if (!clerkUserId) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 })
  }

  let body: { priceId?: string }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'INVALID_BODY' }, { status: 400 })
  }

  const priceId = body?.priceId
  const validPriceIds = [PLANS.basic.priceId, PLANS.pro.priceId].filter(
    (v): v is string => typeof v === 'string' && v.length > 0
  )

  if (!priceId || typeof priceId !== 'string' || !validPriceIds.includes(priceId)) {
    return NextResponse.json({ error: 'INVALID_PRICE_ID' }, { status: 400 })
  }

  const user = await ensureUserInDb(clerkUserId)
  if (!user) {
    console.error(
      `[stripe/checkout] no supabase user for clerk_id=${clerkUserId}`
    )
    return NextResponse.json({ error: 'USER_NOT_FOUND' }, { status: 404 })
  }

  try {
    const url = await createCheckoutSession(user.id, priceId, user.email)
    return NextResponse.json({ url }, { status: 200 })
  } catch (err) {
    console.error('[stripe/checkout] createCheckoutSession failed', err)
    return NextResponse.json({ error: 'CHECKOUT_FAILED' }, { status: 500 })
  }
}
