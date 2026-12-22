// What this site has spent on Claude, day by day, to show roughly how much of
// the Claude credit is left. Anthropic does not let a program read the real
// balance, so this is an estimate:
//
//   CLAUDE_CREDIT_USD     the credit you had, in US dollars (Console → Billing)
//   CLAUDE_CREDIT_SINCE   optional, YYYY-MM-DD: the day you had it; spending
//                         from then on is taken off. Without it, all spending
//                         this site has recorded counts.
//
// Only requests from this site count: the same key used elsewhere, or credit
// bought later, means updating the two settings. Saved in Supabase (app_settings
// 'claude_spend') or .data/claude-spend.json (development).
import path from 'node:path'
import { changeSetting, readSetting } from './settings.js'

const KEY = 'claude_spend'
const file = () => process.env.CLAUDE_SPEND_FILE || path.resolve('.data', 'claude-spend.json')
const KEEP_DAYS = 400
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })

/** Add a request's cost (US dollars). Never stops a reply: a failure is only logged. */
export async function recordClaudeSpend(usd, log) {
  if (!Number.isFinite(usd) || usd <= 0) return
  try {
    await changeSetting(KEY, file(), (saved) => {
      const days = { ...(saved?.days || {}) }
      days[today()] = (days[today()] || 0) + usd
      const oldest = new Date(Date.now() - KEEP_DAYS * 86_400_000).toISOString().slice(0, 10)
      for (const d of Object.keys(days)) if (d < oldest) delete days[d]
      return { days }
    })
  } catch (err) {
    log?.warn('ai.claude_spend_not_saved', { reason: err?.message })
  }
}

const money = (n) => Math.round(n * 100) / 100

/** { usedUsd, creditUsd, leftUsd, since }; credit and left are null without CLAUDE_CREDIT_USD. */
export async function claudeCredit() {
  const raw = process.env.CLAUDE_CREDIT_USD?.trim()
  const credit = raw && Number.isFinite(Number(raw)) && Number(raw) >= 0 ? Number(raw) : null
  const sinceRaw = process.env.CLAUDE_CREDIT_SINCE?.trim()
  const since = /^\d{4}-\d{2}-\d{2}$/.test(sinceRaw || '') ? sinceRaw : null
  const days = (await readSetting(KEY, file()))?.days || {}
  const used = Object.entries(days).filter(([d]) => !since || d >= since).reduce((sum, [, v]) => sum + (Number.isFinite(v) ? v : 0), 0)
  return {
    usedUsd: money(used),
    creditUsd: credit,
    leftUsd: credit === null ? null : money(Math.max(0, credit - used)),
    since,
  }
}
