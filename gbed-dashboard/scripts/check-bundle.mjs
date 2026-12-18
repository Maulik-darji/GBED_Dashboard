#!/usr/bin/env node
// Fails if the built site (dist/) contains anything that looks like a secret.
// Run after `npm run build`; CI runs it on every push. Exit code 1 = leak found.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

const DIST = path.resolve('dist')
const PATTERNS = [
  [/scrypt:[\w-]{10,}:[\w-]{20,}/, 'a sign-in code hash'],
  [/codeHash/, 'the codeHash field'],
  [/SESSION_SECRET|PLUGIN_KEY|SERVICE_ROLE_KEY|GBED_USERS|CLIENT_SECRET|APP_SECRET|BEARER_TOKEN|UPSTASH_REDIS_REST_TOKEN/, 'a server setting name'],
  [/eyJhbGciOi[\w-]{20,}/, 'a JWT (e.g. a Supabase key)'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key'],
  [/gsk_\w{20,}|sk-ant-[\w-]{20,}|sk-proj-[\w-]{20,}/, 'an AI key (Groq, Claude, OpenAI)'],
  [/sk_live_[\w]{10,}|AKIA[0-9A-Z]{16}/, 'a cloud / payment key'],
]

const files = (dir) => readdirSync(dir).flatMap((f) => {
  const p = path.join(dir, f)
  return statSync(p).isDirectory() ? files(p) : [p]
})

let found = 0
for (const file of files(DIST).filter((f) => /\.(js|html|css|json|txt|map)$/.test(f))) {
  const text = readFileSync(file, 'utf8')
  for (const [re, what] of PATTERNS) {
    if (re.test(text)) {
      console.error(`LEAK: ${path.relative(DIST, file)} contains ${what}`)
      found++
    }
  }
  if (file.endsWith('.map')) {
    console.error(`LEAK: source map published: ${path.relative(DIST, file)}`)
    found++
  }
}
if (found) process.exit(1)
console.log('Bundle check: no secrets found in dist/')
