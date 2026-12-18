// Structured server logging.
//
// Every line is one JSON object, so Vercel → Logs (or any log tool) can search
// and filter by field, e.g. requestId:"a1b2..." or event:"auth.login.failed".
//
//   {"time":"…","level":"warn","event":"auth.login.failed","requestId":"…","ip":"…","email":"pr***@patelinfra.com"}
//
// Levels: debug < info < warn < error. Set LOG_LEVEL in the environment
// (default "info"; use "debug" while investigating a problem; the tests use "silent").
// Locally (not production) lines are printed in a shorter, readable form.
//
// SAFETY: fields whose names look secret (code, password, token, secret,
// cookie, authorization, key, hash) are always replaced with "[redacted]".

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 }
const SECRET_FIELD = /code|pass|token|secret|cookie|authori[sz]ation|key|hash/i

const threshold = () => LEVELS[String(process.env.LOG_LEVEL || 'info').toLowerCase()] ?? LEVELS.info
const pretty = () => process.env.NODE_ENV !== 'production' && process.env.VERCEL !== '1'

/** "priya.shah@patelinfra.com" → "pr***@patelinfra.com": enough to recognise, not to harvest. */
export function maskEmail(email) {
  const [name, domain] = String(email || '').split('@')
  if (!domain) return '***'
  return `${name.slice(0, 2)}***@${domain}`
}

function clean(fields) {
  const out = {}
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined) continue
    if (SECRET_FIELD.test(k)) out[k] = '[redacted]'
    else if (v instanceof Error) out[k] = { message: v.message, stack: v.stack }
    else out[k] = v
  }
  return out
}

function write(level, event, fields) {
  if (LEVELS[level] < threshold()) return
  const entry = { time: new Date().toISOString(), level, event, ...clean(fields) }
  const stream = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log

  if (pretty()) {
    const { time, level: l, event: e, ...rest } = entry
    const extra = Object.keys(rest).length ? ' ' + JSON.stringify(rest) : ''
    stream(`${time.slice(11, 23)} ${l.toUpperCase().padEnd(5)} ${e}${extra}`)
  } else {
    stream(JSON.stringify(entry))
  }
}

/**
 * Make a logger. `base` fields (like the requestId) are added to every line.
 * @param {Record<string, unknown>} base
 */
export function createLogger(base = {}) {
  return {
    debug: (event, fields = {}) => write('debug', event, { ...base, ...fields }),
    info: (event, fields = {}) => write('info', event, { ...base, ...fields }),
    warn: (event, fields = {}) => write('warn', event, { ...base, ...fields }),
    error: (event, fields = {}) => write('error', event, { ...base, ...fields }),
    child: (more) => createLogger({ ...base, ...more }),
  }
}

/** Logger for code that runs outside a request (start-up, config checks). */
export const log = createLogger()
