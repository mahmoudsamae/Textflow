import Stripe from 'stripe'
import type { Plan } from '@/types'

let _client: Stripe | null = null

function getClient(): Stripe {
  if (!_client) {
    const apiKey = process.env.STRIPE_SECRET_KEY
    if (!apiKey) {
      throw new Error('STRIPE_SECRET_KEY environment variable is not set')
    }
    _client = new Stripe(apiKey, {
      apiVersion: '2026-04-22.dahlia',
      typescript: true,
    })
  }
  return _client
}

export const stripe = new Proxy({} as Stripe, {
  get(_target, prop) {
    return Reflect.get(getClient(), prop)
  },
})

export const PLANS = {
  free: {
    name: 'Free',
    price: 0,
    generations: 5,
    priceId: null,
    features: [
      '5 Generierungen pro Monat',
      'Google Review Antworten',
      'Angebot Generator',
      'Social Media Posts',
    ],
  },
  basic: {
    name: 'Basic',
    price: 29,
    generations: -1,
    priceId: process.env.STRIPE_BASIC_PRICE_ID,
    features: [
      'Unlimited Generierungen',
      'Alle Tools',
      'Voice Note Feature',
      'Generierungshistorie',
      'PDF Export',
      'Priority Support',
    ],
  },
  pro: {
    name: 'Pro',
    price: 79,
    generations: -1,
    priceId: process.env.STRIPE_PRO_PRICE_ID,
    features: [
      'Alles aus Basic +',
      '5 Standorte',
      '3 Team-Mitglieder',
      'Custom Brand Voice',
      'API Zugang',
      'White-Label Option',
    ],
  },
} as const satisfies Record<Plan, unknown>

export async function createCheckoutSession(
  userId: string,
  priceId: string,
  userEmail: string
): Promise<string> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL
  if (!appUrl) {
    throw new Error('NEXT_PUBLIC_APP_URL environment variable is not set')
  }

  const session = await getClient().checkout.sessions.create({
    mode: 'subscription',
    payment_method_types: ['card'],
    line_items: [{ price: priceId, quantity: 1 }],
    customer_email: userEmail,
    success_url: `${appUrl}/dashboard?success=true`,
    cancel_url: `${appUrl}/settings?canceled=true`,
    metadata: { userId },
    subscription_data: {
      metadata: { userId },
    },
  })

  if (!session.url) {
    throw new Error('Stripe checkout session was created without a URL')
  }
  return session.url
}

export async function createPortalSession(customerId: string): Promise<string> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL
  if (!appUrl) {
    throw new Error('NEXT_PUBLIC_APP_URL environment variable is not set')
  }

  const session = await getClient().billingPortal.sessions.create({
    customer: customerId,
    return_url: `${appUrl}/settings`,
  })

  return session.url
}
