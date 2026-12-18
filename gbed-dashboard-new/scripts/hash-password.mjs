#!/usr/bin/env node
// Turns a password into the hash stored as codeHash in GBED_USERS (the
// built-in people). Everyone else gets their password from Settings → Users.
//   npm run hash-password -- 'my long password'
import { hashSecret } from '../api/_lib/crypto.js'
import { passwordProblem } from '../api/_lib/passwordAuth.js'

const given = process.argv[2]
const problem = passwordProblem(given)
if (problem) {
  console.error(given === undefined ? "Give the password: npm run hash-password -- 'your password'" : problem)
  process.exit(1)
}
console.log(`codeHash: ${await hashSecret(given)}`)
