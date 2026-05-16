import { Webhook } from 'svix'
import { headers } from 'next/headers'
import type { WebhookEvent } from '@clerk/nextjs/server'
import { createServerSupabaseClient } from '@/lib/supabase'

// Clerk webhooks are POSTed from Clerk's servers (no user session). Signature
// verification via svix replaces the missing auth context.
export const runtime = 'nodejs'

function buildName(firstName: string | null, lastName: string | null) {
  const joined = [firstName, lastName].filter(Boolean).join(' ').trim()
  return joined.length > 0 ? joined : null
}

export async function POST(req: Request): Promise<Response> {
  const secret = process.env.CLERK_WEBHOOK_SECRET
  if (!secret) {
    console.error('[user/sync] CLERK_WEBHOOK_SECRET is not set')
    return new Response('Server misconfigured', { status: 500 })
  }

  const hdrs = headers()
  const svixId = hdrs.get('svix-id')
  const svixTimestamp = hdrs.get('svix-timestamp')
  const svixSignature = hdrs.get('svix-signature')

  if (!svixId || !svixTimestamp || !svixSignature) {
    return new Response('Missing svix headers', { status: 400 })
  }

  const rawBody = await req.text()

  let event: WebhookEvent
  try {
    const wh = new Webhook(secret)
    event = wh.verify(rawBody, {
      'svix-id': svixId,
      'svix-timestamp': svixTimestamp,
      'svix-signature': svixSignature,
    }) as WebhookEvent
  } catch (err) {
    console.error('[user/sync] signature verification failed', err)
    return new Response('Invalid signature', { status: 400 })
  }

  try {
    const supabase = createServerSupabaseClient()

    if (event.type === 'user.created') {
      const { id, email_addresses, first_name, last_name } = event.data
      const email = email_addresses?.[0]?.email_address ?? ''
      const name = buildName(first_name, last_name)

      const { error } = await supabase.from('users').insert({
        clerk_id: id,
        email,
        name,
      })

      if (error) {
        console.error('[user/sync] insert failed', error)
        return new Response('Failed to create user', { status: 500 })
      }
    } else if (event.type === 'user.updated') {
      const { id, email_addresses, first_name, last_name } = event.data
      const email = email_addresses?.[0]?.email_address ?? null
      const name = buildName(first_name, last_name)

      const { error } = await supabase
        .from('users')
        .update({ email, name })
        .eq('clerk_id', id)

      if (error) {
        console.error('[user/sync] update failed', error)
        return new Response('Failed to update user', { status: 500 })
      }
    }
    // Ignore other event types (return 200 so Svix doesn't retry).

    return new Response('OK', { status: 200 })
  } catch (err) {
    console.error('[user/sync] handler error', err)
    return new Response('Internal error', { status: 500 })
  }
}
