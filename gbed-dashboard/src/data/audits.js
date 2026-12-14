// Demo audit data for the Audit platform on Home.
import { groupCompanies } from '../config/companies'
import { addDays, todayISO } from '../utils/date'

const day = (offset) => addDays(todayISO(), offset)

// Findings = problems an audit found. [title, audit, severity, status, raised (days ago), due (days from now)]
const findingRows = [
  ['Fire extinguishers past inspection date — Tower B', 'Site audit', 'Critical', 'open', 9, 1],
  ['Emergency exit blocked by material — Metro casting yard', 'Site audit', 'Critical', 'open', 3, 2],
  ['Two vendor invoices missing GST details', 'Finance audit', 'High', 'open', 6, 3],
  ['Crane load test certificate not uploaded', 'Plant audit', 'High', 'open', 4, 5],
  ['Scaffolding tags missing on level 7', 'Site audit', 'High', 'open', 2, 9],
  ['First-aid kits incomplete at Site 2', 'Site audit', 'Medium', 'open', 3, 10],
  ['Material register not signed for November', 'Store audit', 'Medium', 'open', 2, 12],
  ['Harness inspection log out of date', 'Site audit', 'High', 'closed', 30, -20],
  ['Diesel stock mismatch at yard', 'Store audit', 'High', 'closed', 28, -18],
  ['Labour attendance not matching gate entries', 'HR audit', 'Medium', 'closed', 27, -15],
  ['Excavator service overdue', 'Plant audit', 'Medium', 'closed', 25, -14],
  ['Missing toolbox talk records for a week', 'Site audit', 'Medium', 'closed', 24, -12],
  ['Petty cash bills not attached', 'Finance audit', 'Medium', 'closed', 22, -11],
  ['Site signage faded at Gate 2', 'Site audit', 'Medium', 'closed', 21, -10],
  ['Two workers without ID cards at the gate', 'Security audit', 'Low', 'closed', 20, -9],
  ['Drawing register version not updated', 'QA audit', 'Low', 'closed', 19, -8],
  ['Waste bins not labelled', 'Environment audit', 'Low', 'closed', 18, -7],
  ['Visitor log missing signatures', 'Security audit', 'Low', 'closed', 16, -6],
  ['Cube test reports filed late', 'QA audit', 'Low', 'closed', 15, -5],
  ['Canteen hygiene checklist incomplete', 'HR audit', 'Low', 'closed', 14, -5],
  ['Lighting weak in basement level 2', 'Site audit', 'Low', 'closed', 13, -4],
  ['Expired chemicals in store', 'Store audit', 'Low', 'closed', 12, -3],
  ['Overtime approvals missing for 3 workers', 'HR audit', 'Low', 'closed', 10, -3],
  ['Generator log not filled for 2 days', 'Plant audit', 'Low', 'closed', 9, -2],
  ['Noise readings not recorded', 'Environment audit', 'Low', 'closed', 8, -2],
  ['Old purchase orders not archived', 'Finance audit', 'Low', 'closed', 6, -1],
]

const patelInfraFindings = findingRows.map(([title, audit, severity, status, raised, due], i) => ({
  id: i + 1, company: 'pil', title, audit, severity, status, raised: day(-raised), due: day(due),
}))

// Checks that passed with no problem
const passedTitles = [
  'Fire safety equipment — Riverfront Bridge', 'PPE availability — Tower B', 'Vendor payment approvals', 'Crane operator licences',
  'Concrete cube testing schedule', 'Labour welfare facilities', 'Site drainage before monsoon', 'Electrical panel earthing',
  'Store inventory count — Site 2', 'Excavator daily checklists', 'Purchase order approvals', 'Drinking water quality',
  'First-aid training records', 'Barricading on NH-48', 'Wage register — November', 'Scaffolding inspection — Tower A',
  'Document control — QA', 'Security guard rota', 'Waste segregation — Metro yard', 'Diesel issue register',
  'Lifting gear certificates', 'Medical check-up records', 'Night-work permits', 'Bank reconciliation — October',
  'Material test certificates', 'Environmental clearance file', 'Site office fire drill', 'Toolbox talk records',
  'Vehicle fitness certificates', 'Contract labour licences', 'Rebar inspection — slab 9', 'Insurance policy validity',
  'Hot-work permits', 'Batching plant calibration', 'Gate pass system',
]
const patelInfraChecks = passedTitles.map((title, i) => ({
  id: i + 1, company: 'pil', title, audit: title.includes('register') || title.includes('payment') || title.includes('Bank') || title.includes('Purchase') ? 'Finance audit' : 'Site audit',
  checked: day(-(i % 28) - 1),
}))

// SAMPLE: the other group companies get a smaller mix of the same kinds of
// findings and checks, so each company's audit page looks different.
const plain = (title) => title.split(' — ')[0]
const others = groupCompanies.filter((c) => c.id !== 'pil')

const otherFindings = others.flatMap((c, n) => {
  const open = findingRows.filter((r) => r[3] === 'open').filter((_, i) => (i + n) % 3 !== 0).slice(0, 2 + (n % 4))
  const closed = findingRows.filter((r) => r[3] === 'closed').filter((_, i) => (i + n) % 2 === 0)
  return [...open, ...closed].map(([title, audit, severity, status, raised, due], i) => ({
    id: `${c.id}-f${i}`, company: c.id, title: plain(title), audit, severity, status,
    raised: day(-(raised + (n % 3))), due: day(due + (n % 2)),
  }))
})

const otherChecks = others.flatMap((c, n) =>
  passedTitles.filter((_, i) => (i + n) % 2 === 0).slice(0, 10 + n * 2).map((title, i) => ({
    id: `${c.id}-p${i}`, company: c.id, title: plain(title), audit: 'Site audit', checked: day(-((i + n) % 28) - 1),
  })),
)

export const findings = [...patelInfraFindings, ...otherFindings]
export const passedChecks = [...patelInfraChecks, ...otherChecks]
