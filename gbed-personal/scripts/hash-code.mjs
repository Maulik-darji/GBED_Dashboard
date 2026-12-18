#!/usr/bin/env node
// Turns a 6-digit sign-in code into the hash stored in GBED_USERS.
//   npm run hash-code            → makes a new random code and prints it with its hash
//   npm run hash-code -- 482913  → hashes the code you give
// Give the code to the person privately; store only the hash.
import { randomInt } from 'node:crypto'
import { hashSecret } from '../api/_lib/crypto.js'

const given = process.argv[2]
if (given !== undefined && !/^\d{6}$/.test(given)) {
  console.error('The code must be exactly 6 digits.')
  process.exit(1)
}
const code = given ?? String(randomInt(0, 1_000_000)).padStart(6, '0')
console.log(`code:     ${code}`)
console.log(`codeHash: ${await hashSecret(code)}`)
