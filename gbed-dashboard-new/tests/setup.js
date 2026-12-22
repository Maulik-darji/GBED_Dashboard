// Imported FIRST by every test file. Sets up a known, fake environment so the
// server code can be tested without Vercel, a network, or real secrets.
// Everything here is test-only data.
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { randomBytes, scryptSync } from 'node:crypto'

// Same format as api/_lib/crypto.js hashSecret(), done synchronously here so the
// environment is ready before any server module is imported.
const hash = (code) => {
  const salt = randomBytes(16)
  const key = scryptSync(code, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 })
  return `scrypt:${salt.toString('base64url')}:${key.toString('base64url')}`
}

export const TEST_USERS = {
  admin: { email: 'admin@test.patelinfra.com', password: 'admin-test-password-1', role: 'admin' },
  team: { email: 'team@test.patelinfra.com', password: 'team-test-password-2', role: 'team' },
}

process.env.NODE_ENV = 'test'
process.env.LOG_LEVEL = process.env.TEST_LOG_LEVEL || 'silent' // TEST_LOG_LEVEL=debug npm test to see logs
process.env.SESSION_SECRET = 'test-secret-that-is-long-enough-0123456789-abcdefghijklmnop'
process.env.APP_ORIGIN = 'http://localhost:5173'
// Sign-ups and access rules go to a fresh folder per test run, never .data/
const dataDir = mkdtempSync(path.join(tmpdir(), 'gbed-test-'))
process.env.ACCOUNTS_FILE = path.join(dataDir, 'accounts.json')
process.env.ACCESS_FILE = path.join(dataDir, 'access.json')
process.env.POSTER_FILE = path.join(dataDir, 'poster-posts.json')
process.env.REMOVED_FILE = path.join(dataDir, 'removed-posts.json')
process.env.NAMES_FILE = path.join(dataDir, 'names.json')
process.env.AI_USAGE_FILE = path.join(dataDir, 'ai-usage.json')
process.env.CHATS_FILE = path.join(dataDir, 'poster-chats.json')
process.env.CLAUDE_SPEND_FILE = path.join(dataDir, 'claude-spend.json')
process.env.GBED_USERS = JSON.stringify([
  { id: 1, name: 'Test Admin', department: 'QA', ...strip(TEST_USERS.admin), codeHash: hash(TEST_USERS.admin.password) },
  { id: 2, name: 'Test Team', department: 'QA', ...strip(TEST_USERS.team), codeHash: hash(TEST_USERS.team.password) },
  { id: 3, name: 'Broken entry', email: 'broken@test.patelinfra.com', role: 'superuser' }, // must be ignored
])
// Integrations start unconfigured
for (const k of ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'ENTRA_ENABLED', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'VERCEL', 'GROQ_API_KEY', 'GROQ_MODEL', 'ANTHROPIC_API_KEY', 'AI_PROVIDER', 'PLUGIN_KEY', 'LINKEDIN_ACCESS_TOKEN', 'LINKEDIN_AUTHOR_URN', 'PUBLISH_DRY_RUN']) {
  delete process.env[k]
}

function strip({ password: _password, ...rest }) {
  return rest
}
