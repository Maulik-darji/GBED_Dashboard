// Password rules and strength, shared by the "Choose your password" page (live checklist and
// strength meter) and the server (api/_lib/passwordAuth.js), so both always
// agree. Plain JavaScript with no imports: it runs in the browser and in Node.

export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 128

// Often-used passwords and words, compared after removing digits and symbols
// ("Password@123" counts as "password"). Lower case.
const COMMON = new Set([
  'password', 'passwort', 'passw', 'pass', 'qwerty', 'qwertyuiop', 'asdfgh', 'asdfghjkl', 'zxcvbn', 'zxcvbnm',
  'abc', 'abcd', 'abcdef', 'abcdefgh', 'iloveyou', 'letmein', 'welcome', 'admin', 'administrator', 'login',
  'master', 'monkey', 'dragon', 'sunshine', 'princess', 'football', 'cricket', 'baseball', 'superman',
  'batman', 'trustno', 'secret', 'changeme', 'default', 'user', 'test', 'guest', 'hello', 'freedom',
  'shadow', 'michael', 'india', 'bharat', 'mumbai', 'delhi', 'ahmedabad', 'gujarat', 'krishna', 'ganesh',
  'patel', 'patelinfra', 'patelinfrastructure', 'gbed', 'company', 'office',
])

// Runs of 4+ keys or letters/digits in order ("abcd", "4321", "qwer")
const SEQUENCES = ['abcdefghijklmnopqrstuvwxyz', '01234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm']
function hasSequence(lower) {
  for (const seq of SEQUENCES) {
    for (const s of [seq, [...seq].reverse().join('')]) {
      for (let i = 0; i + 4 <= s.length; i++) if (lower.includes(s.slice(i, i + 4))) return true
    }
  }
  return false
}

// Parts of the person's own name and email that must not be in the password
function personalWords({ email = '', name = '' } = {}) {
  const local = String(email).toLowerCase().split('@')[0] || ''
  return [local, ...local.split(/[^a-z0-9]+/), ...String(name).toLowerCase().split(/\s+/)]
    .filter((w) => w.length >= 3)
}

/**
 * Each rule, with whether this password meets it. Every rule is required.
 * @returns {{ id: string, label: string, ok: boolean }[]}
 */
export function passwordRules(password, who = {}) {
  const p = typeof password === 'string' ? password : ''
  const lower = p.toLowerCase()
  const letters = lower.replace(/[^a-z]/g, '')
  const mine = personalWords(who)
  return [
    { id: 'length', label: `At least ${PASSWORD_MIN} characters`, ok: p.length >= PASSWORD_MIN && p.length <= PASSWORD_MAX },
    { id: 'case', label: 'An uppercase and a lowercase letter', ok: /[a-z]/.test(p) && /[A-Z]/.test(p) },
    { id: 'number', label: 'At least one number', ok: /\d/.test(p) },
    { id: 'symbol', label: 'At least one symbol, like ! @ # $ %', ok: /[^A-Za-z0-9\s]/.test(p) },
    {
      id: 'common',
      label: 'Not a common password, your name or your email',
      ok: p.length > 0 && !COMMON.has(letters) && !COMMON.has(lower) && !mine.some((w) => lower.includes(w)),
    },
  ]
}

/** Why this password is refused (the first rule it breaks, or a weak pattern), or '' when it is fine. */
export function passwordProblem(password, who = {}) {
  if (typeof password !== 'string' || !password) return 'Choose a password.'
  if (password.length > PASSWORD_MAX) return `Use a password of at most ${PASSWORD_MAX} characters.`
  const broken = passwordRules(password, who).find((r) => !r.ok)
  if (!broken) {
    return passwordStrength(password, who) === 'weak'
      ? 'That password is easy to guess (repeated letters or a sequence like 1234). Make it longer or more mixed.'
      : ''
  }
  return {
    length: `Use a password of at least ${PASSWORD_MIN} characters.`,
    case: 'Use both uppercase and lowercase letters in the password.',
    number: 'Add at least one number to the password.',
    symbol: 'Add at least one symbol (like ! @ # $ %) to the password.',
    common: 'That password is too easy to guess: avoid common words, your name and your email.',
  }[broken.id]
}

/**
 * How hard the password is to guess: 'weak', 'medium' or 'strong' (or '' when
 * empty). Breaking any rule makes it weak. Otherwise it is judged by length,
 * the kinds of characters used, and easy patterns (repeats, sequences, years).
 * Weak passwords are refused; medium and strong are accepted.
 */
export function passwordStrength(password, who = {}) {
  const p = typeof password === 'string' ? password : ''
  if (!p) return ''
  if (passwordRules(p, who).some((r) => !r.ok)) return 'weak'

  const pool = (/[a-z]/.test(p) ? 26 : 0) + (/[A-Z]/.test(p) ? 26 : 0) + (/\d/.test(p) ? 10 : 0) + (/[^A-Za-z0-9]/.test(p) ? 33 : 0)
  let bits = p.length * Math.log2(pool || 1)
  const lower = p.toLowerCase()
  if (/(.)\1\1/.test(p)) bits -= 12 // "aaa", "111"
  if (hasSequence(lower)) bits -= 12 // "abcd", "1234", "qwer"
  if (/(19|20)\d\d/.test(p)) bits -= 8 // a year
  if (new Set(lower).size < p.length / 2) bits -= 10 // mostly the same few characters

  return bits < 40 ? 'weak' : bits < 72 ? 'medium' : 'strong'
}
