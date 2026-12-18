// Email + password sign-in, with accounts made by IT (no self sign-up, no email
// sent by the dashboard, so no SMTP is needed).
//
// How a person gets in:
//   1. An admin adds them in Settings → Users. The server makes a random
//      temporary password and shows it to the admin ONCE.
//   2. IT sends it to the person themselves (Outlook, Teams…).
//   3. The person signs in with it and must choose their own password before
//      they can open anything else. Temporary passwords stop working after
//      TEMP_PASSWORD_HOURS if they are not used.
//   4. Forgot it? IT presses "Reset password" and the same thing happens again.
//
// Passwords are stored only as scrypt hashes (crypto.js): built-in people in
// GBED_USERS (codeHash, from `npm run hash-password`), everyone else in the
// accounts store (accounts.js). The browser never sees a hash.

import { randomInt } from 'node:crypto'
import { verifySecret } from './crypto.js'

export const TEMP_PASSWORD_HOURS = 72

/**
 * Check a password against a stored hash. Runs the full hash check even when
 * there is no hash (unknown email), so timing never shows who has an account.
 */
export async function checkPassword(password, storedHash) {
  return verifySecret(password, storedHash)
}

// No look-alike characters (0/O, 1/l/I), so a password read out loud or typed
// from a message is easy to get right.
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const LOWER = 'abcdefghijkmnpqrstuvwxyz'
const DIGIT = '23456789'
const ALL = UPPER + LOWER + DIGIT

/**
 * A random temporary password like "Kp7m-Qx4r-Tz9w": three groups of four,
 * with an uppercase letter, a lowercase letter and a number (≈67 bits).
 */
export function temporaryPassword() {
  for (;;) {
    const groups = Array.from({ length: 3 }, () => Array.from({ length: 4 }, () => ALL[randomInt(ALL.length)]).join(''))
    const p = groups.join('-')
    if (/[A-Z]/.test(p) && /[a-z]/.test(p) && /\d/.test(p)) return p
  }
}

/** When a temporary password made now stops working (ISO time). */
export const temporaryExpiry = (now = Date.now()) => new Date(now + TEMP_PASSWORD_HOURS * 3600 * 1000).toISOString()

/** Is this account's temporary password past its expiry? */
export const temporaryExpired = (account, now = Date.now()) =>
  Boolean(account?.mustChange && account.tempExpiresAt && Date.parse(account.tempExpiresAt) < now)

// The rules live in one file shared with the "set your password" page, so the
// checklist the person sees and what the server accepts are always the same.
export { passwordProblem } from '../../src/utils/passwordRules.js'
