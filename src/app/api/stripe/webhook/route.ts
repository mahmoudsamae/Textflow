import { headers } from 'next/headers'
import type Stripe from 'stripe'
import { stripe, PLANS } from '@/lib/stripe'
import { createServerSupabaseClient } from '@/lib/supabase'
import type { Plan } from '@/types'

// Force dynamic rendering — webhooks must always execute and never be cached.
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

function planFromPriceId(priceId: string | null | undefined): Plan | null {
  if (!priceId) return null
  if (priceId === PLANS.basic.priceId) return 'basic'
  if (priceId === PLANS.pro.priceId) return 'pro'
  return null
}

function asString(value: string | { id: string } | null | undefined): string | null {
  if (!value) return null
  return typeof value === 'string' ? value : value.id
}

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!secret) {
    console.error('[stripe/webhook] STRIPE_WEBHOOK_SECRET is not set')
    return new Response('Server misconfigured', { status: 500 })
  }

  const signature = headers().get('stripe-signature')
  if (!signature) {
    return new Response('Missing stripe-signature header', { status: 400 })
  }

  // Stripe requires the EXACT raw request body bytes for signature verification.
  // Do not parse to JSON before this step.
  const rawBody = await req.text()

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, secret)
  } catch (err) {
    console.error('[stripe/webhook] signature verification failed', err)
    return new Response('Invalid signature', { status: 400 })
  }

  try {
    const supabase = createServerSupabaseClient()

    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session
        const userId = session.metadata?.userId
        if (!userId) {
          console.error(
            `[stripe/webhook] checkout.session.completed missing metadata.userId (session=${session.id})`
          )
          break
        }

        const customerId = asString(session.customer)
        const subscriptionId = asString(session.subscription)

        // Resolve plan + priceId by inspecting the new subscription.
        let plan: Plan = 'basic'
        let priceId: string | null = null
        if (subscriptionId) {
          const sub = await stripe.subscriptions.retrieve(subscriptionId)
          priceId = sub.items.data[0]?.price.id ?? null
          plan = planFromPriceId(priceId) ?? 'basic'
        }

        const { error } = await supabase
          .from('users')
          .update({
            plan,
            stripe_customer_id: customerId,
            stripe_subscription_id: subscriptionId,
            stripe_price_id: priceId,
            generations_limit: -1,
            subscription_status: 'active',
          })
          .eq('id', userId)

        if (error) {
          console.error('[stripe/webhook] user upgrade update failed', error)
          return new Response('DB update failed', { status: 500 })
        }
        break
      }

      case 'customer.subscription.updated': {
        const sub = event.data.object as Stripe.Subscription
        const userId = sub.metadata?.userId

        const query = supabase
          .from('users')
          .update({ subscription_status: sub.status })

        const { error } = userId
          ? await query.eq('id', userId)
          : await query.eq('stripe_subscription_id', sub.id)

        if (error) {
          console.error(
            '[stripe/webhook] subscription status update failed',
            error
          )
          return new Response('DB update failed', { status: 500 })
        }
        break
      }

      case 'customer.subscription.deleted': {
        const sub = event.data.object as Stripe.Subscription
        const userId = sub.metadata?.userId

        const query = supabase.from('users').update({
          plan: 'free',
          generations_limit: 5,
          subscription_status: 'inactive',
          stripe_subscription_id: null,
          stripe_price_id: null,
        })

        const { error } = userId
          ? await query.eq('id', userId)
          : await query.eq('stripe_subscription_id', sub.id)

        if (error) {
          console.error('[stripe/webhook] subscription downgrade failed', error)
          return new Response('DB update failed', { status: 500 })
        }
        break
      }

      default:
        // Acknowledge unhandled events so Stripe doesn't retry them.
        break
    }

    return new Response('OK', { status: 200 })
  } catch (err) {
    console.error('[stripe/webhook] handler error', err)
    return new Response('Internal error', { status: 500 })
  }
}
