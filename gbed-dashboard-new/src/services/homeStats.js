// Works out the Audit overview numbers from the actual data, and which items sit
// behind each number, so clicking a card shows exactly what was counted.

import { findings as allFindings, passedChecks as allChecks } from '../data/audits'
import { addDays, daysBetween, todayISO } from '../utils/date'

const pct = (n, total) => `${total ? Math.round((n / total) * 100) : 0}%`

// ---------- Audit: findings and checks ----------

export function auditStats(company) {
  const today = todayISO()
  const findings = allFindings.filter((f) => f.company === company)
  const passedChecks = allChecks.filter((c) => c.company === company)
  const weekEnd = addDays(today, 7)
  const open = findings.filter((f) => f.status === 'open').sort((a, b) => a.due.localeCompare(b.due))
  const due = open.filter((f) => f.due <= weekEnd)
  const closed = findings.filter((f) => f.status === 'closed').sort((a, b) => b.due.localeCompare(a.due))
  const passed = [...passedChecks].sort((a, b) => b.checked.localeCompare(a.checked))
  const totalChecks = findings.length + passedChecks.length

  const buckets = [
    { key: 'open', label: 'Open findings', tone: 'danger', kind: 'finding', items: open, note: `Oldest is ${Math.max(0, ...open.map((f) => daysBetween(f.raised, today)))} days old.`, sub: 'opened, last 8 weeks' },
    { key: 'due', label: 'Due this week', tone: 'warn', kind: 'finding', items: due, note: 'Send a reminder now.', sub: 'due in the next 7 days' },
    { key: 'passed', label: 'Passed', tone: 'good', kind: 'check', items: passed, note: 'Cleared on first check.', sub: 'passed, by week' },
    { key: 'closed', label: 'Closed', tone: 'info', kind: 'finding', items: closed, note: 'Fixed and verified.', sub: 'closed, by week' },
  ].map((b) => ({ ...b, value: b.items.length, pct: pct(b.items.length, totalChecks) }))

  const severityTone = { Critical: 'danger', High: 'warn', Medium: 'info', Low: 'good' }
  const breakdown = Object.entries(severityTone).map(([sev, tone]) => {
    const items = findings.filter((f) => f.severity === sev).sort((a, b) => a.status.localeCompare(b.status) || a.due.localeCompare(b.due))
    return { key: sev, label: sev, tone, kind: 'finding', items, value: items.length }
  })

  const critical = open.filter((f) => f.severity === 'Critical').length
  return { buckets, breakdown, total: findings.length, totalChecks, open: open.length, passed: passed.length, due: due.length, critical, openItems: open }
}
