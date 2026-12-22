// Hard limit on what AI may cost, for every provider and every person together.
//
// Before each request to a provider the most it could cost is added to a saved
// total; if that would pass a limit, the request is never sent. Afterwards the
// total is corrected to what was really used. When the real cost is unknown (a
// timeout, a broken reply) the highest figure stays, so the total can be too
// high but not too low. If the total can't be read or saved, AI stops.
//
//   AI_DAILY_LIMIT_INR     rupees per day, default 500     (0 = AI off)
//   AI_MONTHLY_LIMIT_INR   rupees per month, default 5000
//
// A typing mistake in those can't open the tap: see CEILING. Saved in Supabase
// (app_settings 'ai_usage'), which the main and the personal site share, or in
// .data/ai-usage.json (development). This is the site's own estimate: also set a
// spending limit with the provider, which covers a stolen key too.
// Keep this file the same in gbed-dashboard and gbed-personal.
import path from 'node:path'
import { HttpError } from './http.js'
import { changeSetting, readSetting } from './settings.js'

const KEY = 'ai_usage'
const file = () => process.env.AI_USAGE_FILE || path.resolve('.data', 'ai-usage.json')

const CEILING = { day: 10_000, month: 100_000 } // rupees; no setting can go above these
const DEFAULT = { day: 500, month: 5000 }
const MAX_CALLS = 500 // requests a day, in case a price below is ever wrong
const INR_PER_USD = 120 // on the high side on purpose: about 100, plus 18% GST

// US dollars per million tokens [input, output]. Checked December 2026.
const PRICES = {
  'openai/gpt-oss-120b': [0.33, 0.71],
  'openai/gpt-oss-20b': [0.17, 0.36],
  'claude-fable-5-2': [8, 40],
  'claude-opus-5-5': [4, 20],
  'claude-opus-5': [5, 25],
  'claude-opus-4-8': [5, 25],
  'claude-sonnet-5-5': [2, 10],
  'claude-sonnet-5': [2, 10],
  'claude-haiku-5-5': [0.1, 0.5],
}
// A model that is not listed counts as a very expensive one until it is added
const UNKNOWN = [16, 80]

// Haiku 5.5 costs five times as much for a prompt over 100,000 tokens
const LONG_PROMPT = { 'claude-haiku-5-5': [100_000, [0.5, 2.5]] }

/** What a request costs, in US dollars. */
export function costOf(model, inputTokens, outputTokens) {
  const long = LONG_PROMPT[model]
  const [input, output] = long && inputTokens > long[0] ? long[1] : Object.hasOwn(PRICES, model) ? PRICES[model] : UNKNOWN
  return (inputTokens * input + outputTokens * output) / 1e6
}

/** The most tokens a request body can be: a token is never less than one byte. */
export const maxTokensIn = (payload) => Buffer.byteLength(JSON.stringify(payload)) + 500

function limitOf(name, period) {
  const raw = process.env[name]?.trim()
  const value = raw ? Number(raw) : DEFAULT[period]
  // Not a number ("5,000", "unlimited"): the default, never "no limit"
  return Math.min(Number.isFinite(value) && value >= 0 ? value : DEFAULT[period], CEILING[period])
}
const limits = () => ({ day: limitOf('AI_DAILY_LIMIT_INR', 'day'), month: limitOf('AI_MONTHLY_LIMIT_INR', 'month') })

// Days and months as in India, whatever the server's clock is set to
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })

/** The saved totals (rupees), with a finished day or month back at zero. */
function current(saved) {
  const day = today()
  const month = day.slice(0, 7)
  const n = (v) => {
    if (v === undefined) return 0
    if (!Number.isFinite(v)) throw new Error('ai_usage is damaged')
    return v
  }
  return {
    day,
    month,
    dayInr: saved?.day === day ? n(saved.dayInr) : 0,
    dayCalls: saved?.day === day ? n(saved.dayCalls) : 0,
    monthInr: saved?.month === month ? n(saved.monthInr) : 0,
  }
}

const refuse = (text) => new HttpError(429, `${text} An admin can see the limits in Settings → Integrations.`)

/**
 * Set aside the most a request can cost. Throws when that passes a limit: then
 * the request must not be sent. Afterwards call settle(realDollars), or don't
 * when the real cost is unknown.
 * @param {number} usd
 */
export async function reserve(usd, log) {
  if (!Number.isFinite(usd) || usd < 0) throw new Error('reserve: bad cost')
  const inr = usd * INR_PER_USD
  const max = limits()
  let at
  try {
    await changeSetting(KEY, file(), (saved) => {
      at = current(saved)
      if (at.dayCalls >= MAX_CALLS) throw refuse('Today’s limit on AI requests is reached. It starts again tomorrow.')
      if (at.dayInr + inr > max.day) throw refuse('Today’s AI spending limit is reached. It starts again tomorrow.')
      if (at.monthInr + inr > max.month) throw refuse('This month’s AI spending limit is reached.')
      return { ...at, dayInr: at.dayInr + inr, dayCalls: at.dayCalls + 1, monthInr: at.monthInr + inr }
    })
  } catch (err) {
    if (err.status === 429) {
      log?.warn('ai.limit_reached', { dayInr: at?.dayInr, monthInr: at?.monthInr, dayCalls: at?.dayCalls, requestInr: inr })
      throw err
    }
    log?.error('ai.budget_unavailable', { reason: err?.message })
    throw new HttpError(502, 'AI is paused because its spending could not be checked. Try again in a minute.')
  }
  return {
    async settle(realUsd) {
      if (!Number.isFinite(realUsd) || realUsd < 0) return // unknown: the highest figure stays
      const change = realUsd * INR_PER_USD - inr
      try {
        await changeSetting(KEY, file(), (saved) => {
          const now = current(saved)
          // Set aside before midnight and finished after: only count what is extra
          const add = (total, same) => Math.max(0, total + (same ? change : Math.max(0, change)))
          return { ...now, dayInr: add(now.dayInr, now.day === at.day), monthInr: add(now.monthInr, now.month === at.month) }
        })
      } catch (err) {
        log?.warn('ai.settle_failed', { reason: err?.message })
      }
    },
  }
}

/** For Settings → Integrations: rupees used, and the limits. */
export async function budgetStatus() {
  const { dayInr, monthInr, dayCalls } = current(await readSetting(KEY, file()))
  const max = limits()
  return { dayInr, monthInr, dayCalls, dayLimitInr: max.day, monthLimitInr: max.month, maxCalls: MAX_CALLS }
}
