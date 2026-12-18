#!/usr/bin/env node
// Local fallback only, for when Supabase is not set up yet: turns a password
// into the hash stored as codeHash in GBED_USERS.
//   npm run hash-password -- 'my long password'
// Once SUPABASE_URL and SUPABASE_ANON_KEY are set, passwords are checked by
// Supabase and this hash is ignored.
import { hashSecret } from '../api/_lib/crypto.js'
import { passwordProblem } from '../api/_lib/passwordAuth.js'

const given = process.argv[2]
const problem = passwordProblem(given)
if (problem) {
  console.error(given === undefined ? "Give the password: npm run hash-password -- 'your password'" : problem)
  process.exit(1)
}
console.log(`codeHash: ${await hashSecret(given)}`)
