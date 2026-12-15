import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scryptAsync = promisify(scrypt)
// N=2^15 makes each guess cost ~50ms of CPU; maxmem raised to fit.
const PARAMS = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }
const KEYLEN = 32

export const b64url = (buf) => Buffer.from(buf).toString('base64url')

// "scrypt:<salt>:<hash>", both base64url
export async function hashSecret(secret) {
  const salt = randomBytes(16)
  const hash = await scryptAsync(String(secret), salt, KEYLEN, PARAMS)
  return `scrypt:${b64url(salt)}:${b64url(hash)}`
}

// A fixed hash, checked when the email is unknown, so a wrong email takes as
// long as a wrong code and the timing never reveals who has an account.
const DUMMY = 'scrypt:AAAAAAAAAAAAAAAAAAAAAA:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'

export async function verifySecret(secret, stored) {
  const parts = typeof stored === 'string' ? stored.split(':') : []
  const real = parts.length === 3 && parts[0] === 'scrypt' && parts[1] && parts[2]
  const [, saltB64, hashB64] = real ? parts : DUMMY.split(':')
  const expected = Buffer.from(hashB64, 'base64url')
  const actual = await scryptAsync(String(secret), Buffer.from(saltB64, 'base64url'), KEYLEN, PARAMS)
  return Boolean(real) && expected.length === KEYLEN && timingSafeEqual(expected, actual)
}

export function hmac(secret, data) {
  return createHmac('sha256', secret).update(data).digest()
}

export function safeEqual(a, b) {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

export const randomToken = (bytes = 32) => b64url(randomBytes(bytes))
export const sha256 = (data) => createHash('sha256').update(data).digest()
