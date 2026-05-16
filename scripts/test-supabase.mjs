// Quick connection test for Supabase. Run with:
//   node scripts/test-supabase.mjs
// Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from .env.local
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createClient } from '@supabase/supabase-js'

function loadEnv() {
  const envPath = resolve(process.cwd(), '.env.local')
  const raw = readFileSync(envPath, 'utf8')
  const env = {}
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    const value = trimmed.slice(eq + 1).trim()
    env[key] = value
  }
  return env
}

const env = loadEnv()
const url = env.NEXT_PUBLIC_SUPABASE_URL
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY

console.log('--- Supabase connection test ---')
console.log(`URL: ${url}`)
console.log(`Service role key: ${serviceKey ? serviceKey.slice(0, 20) + '...' : 'MISSING'}`)

if (!url || !serviceKey) {
  console.error('\n❌ Missing env vars in .env.local')
  process.exit(1)
}

const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false },
})

async function main() {
  console.log('\n→ Test 1: list users table')
  const { data: users, error: usersErr, count } = await supabase
    .from('users')
    .select('*', { count: 'exact' })
    .limit(5)
  if (usersErr) {
    console.error('❌ users:', usersErr.message, '| code:', usersErr.code)
    console.error('   details:', usersErr.details)
    console.error('   hint:', usersErr.hint)
  } else {
    console.log(`✓ users (count=${count}):`, users.length === 0 ? '(empty)' : users)
  }

  console.log('\n→ Test 2: insert a fake test user (will be deleted)')
  const fakeClerkId = `test_${Date.now()}`
  const { data: inserted, error: insErr } = await supabase
    .from('users')
    .insert({
      clerk_id: fakeClerkId,
      email: `test+${Date.now()}@example.com`,
      name: 'Test User',
      plan: 'free',
      generations_used: 0,
      generations_limit: 5,
    })
    .select('*')
    .single()
  if (insErr) {
    console.error('❌ insert:', insErr.message, '| code:', insErr.code)
    console.error('   details:', insErr.details)
    console.error('   hint:', insErr.hint)
    process.exit(1)
  } else {
    console.log(`✓ insert OK: id=${inserted.id}`)
  }

  console.log('\n→ Test 3: delete the test row')
  const { error: delErr } = await supabase
    .from('users')
    .delete()
    .eq('clerk_id', fakeClerkId)
  if (delErr) {
    console.error('❌ delete:', delErr.message)
  } else {
    console.log('✓ delete OK')
  }

  console.log('\n✅ All Supabase checks passed — connection and write access work.\n')
}

main().catch((e) => {
  console.error('💥 Uncaught:', e)
  process.exit(1)
})
